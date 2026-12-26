// Avance y resultado de una serie. Todo sale de sus partidas terminadas: así
// corregir una ronda corrige también la serie.

import type { Decision, Id, Partida, Resultado, Serie } from "../datos/tipos";
import { barajar } from "./azar";
import { totales } from "./partida";

export const MIN_RONDAS = 2;
export const MIN_PARA_FINAL = 3;
const FINALISTAS = 2;

export type PasoSerie =
  | { tipo: "ronda"; numero: number }
  | { tipo: "finalistas"; entre: Id[]; seguros: Id[]; plazas: number }
  | { tipo: "final"; entre: Id[] }
  | { tipo: "empate"; entre: Id[] }
  | { tipo: "fin"; resultado: Resultado; metodo?: "partida" | Decision["metodo"] };

const mismos = (a: readonly Id[], b: readonly Id[]) => a.length === b.length && a.every((id) => b.includes(id));
const sin = (grupos: readonly Id[][], fuera: readonly Id[]) =>
  grupos.map((g) => g.filter((id) => !fuera.includes(id))).filter((g) => g.length > 0);

/** Partidas terminadas de la serie, en el orden en que se jugaron. */
export const partidasDe = (s: Serie, partidas: readonly Partida[]) =>
  partidas
    .filter((p) => p.serieId === s.id && p.estado === "terminada")
    .sort((a, b) => a.creadaEn - b.creadaEn);

/** Clasificación de las rondas: puntos acumulados o rondas ganadas. */
export function tablaSerie(s: Serie, partidas: readonly Partida[]) {
  const valor = new Map<Id, number>(s.participantes.map((x) => [x.id, 0]));
  const sumar = (id: Id, n: number) => valor.set(id, (valor.get(id) ?? 0) + n);
  for (const p of partidasDe(s, partidas).filter((x) => x.papel === "ronda")) {
    if (s.config.tipo === "puntos") for (const [id, n] of totales(p)) sumar(id, n);
    else if (!p.resultado!.empate) sumar(p.resultado!.puestos[0]![0]!, 1);
  }
  const menosEsMejor = s.config.tipo === "puntos" && s.config.gana === "menos";
  const niveles = [...new Set(valor.values())].sort((a, b) => (menosEsMejor ? a - b : b - a));
  return { valor, puestos: niveles.map((v) => [...valor].filter(([, x]) => x === v).map(([id]) => id)) };
}

/** Reparte unas plazas por orden. Si un empate las cruza, lo afinan las partidas de desempate. */
export function repartir(grupos: readonly Id[][], plazas: number, desempates: readonly Partida[]) {
  let dentro: Id[] = [];
  const cortar = (gs: readonly Id[][]): Id[] => {
    for (const g of gs) {
      const libres = plazas - dentro.length;
      if (libres === 0) return [];
      if (g.length > libres) return g;
      dentro = [...dentro, ...g];
    }
    return [];
  };
  let entre = cortar(grupos);
  let conPartida = false;
  for (const p of desempates) {
    if (entre.length === 0) break;
    const orden = p.resultado!.puestos.map((g) => g.filter((id) => entre.includes(id))).filter((g) => g.length > 0);
    // Un desempate anterior a una corrección puede no reunir a los empatados.
    if (!mismos(orden.flat(), entre)) continue;
    entre = cortar(orden);
    conPartida = true;
  }
  return { dentro, entre, conPartida };
}

export function pasoSerie(s: Serie, partidas: readonly Partida[]): PasoSerie {
  const propias = partidasDe(s, partidas);
  const jugadas = propias.filter((p) => p.papel === "ronda").length;
  if (jugadas < s.rondasPrevistas) return { tipo: "ronda", numero: jugadas + 1 };

  let grupos = tablaSerie(s, partidas).puestos;
  let desempates = propias.filter((p) => p.papel === "desempate");
  if (s.conFinal && grupos.flat().length >= MIN_PARA_FINAL) {
    const final = propias.find((p) => p.papel === "final");
    if (!final) {
      const { dentro, entre } = repartir(grupos, FINALISTAS, desempates);
      if (entre.length === 0) return { tipo: "final", entre: dentro };
      const sorteo = s.sorteoFinal;
      if (sorteo && mismos(sorteo.entre, entre)) return { tipo: "final", entre: [...dentro, ...sorteo.elegidos] };
      return { tipo: "finalistas", entre, seguros: dentro, plazas: FINALISTAS - dentro.length };
    }
    // La final decide: lo anterior solo ordena a quienes no llegaron.
    const { puestos } = final.resultado!;
    grupos = [...puestos, ...sin(grupos, puestos.flat())];
    desempates = desempates.filter((p) => p.creadaEn > final.creadaEn);
  }

  const { dentro, entre, conPartida } = repartir(grupos, 1, desempates);
  if (entre.length === 0) {
    const resultado = { puestos: [dentro, ...sin(grupos, dentro)], empate: false };
    return { tipo: "fin", resultado, ...(conPartida && { metodo: "partida" as const }) };
  }
  const { decision } = s;
  if (!decision || !mismos(decision.entre, entre)) return { tipo: "empate", entre };
  const puestos = [decision.elegidos, ...sin(grupos, decision.elegidos)];
  return { tipo: "fin", resultado: { puestos, empate: decision.metodo === "compartido" }, metodo: decision.metodo };
}

export function decidir(entre: Id[], metodo: Decision["metodo"], plazas = 1): Decision {
  return { entre, metodo, elegidos: metodo === "compartido" ? entre : barajar(entre).slice(0, plazas) };
}

/** Acaba con las rondas ya jugadas y sin final. */
export const acabarAntes = (s: Serie, partidas: readonly Partida[]): Serie => ({
  ...s,
  conFinal: false,
  rondasPrevistas: partidasDe(s, partidas).filter((p) => p.papel === "ronda").length,
});

export function nombrePapel(p: Partida, s: Serie | undefined, partidas: readonly Partida[]): string {
  if (p.papel === "final") return "Final";
  if (p.papel === "desempate") return "Desempate";
  if (p.papel !== "ronda" || !s) return "";
  const rondas = partidasDe(s, partidas).filter((x) => x.papel === "ronda");
  const i = rondas.findIndex((x) => x.id === p.id);
  return `Ronda ${i < 0 ? rondas.length + 1 : i + 1} de ${s.rondasPrevistas}`;
}

// Las estadísticas se calculan siempre a partir de las partidas terminadas.

import type { Id, Partida, Resultado } from "../datos/tipos";
import { favorYContra, totales } from "./partida";

export type Desenlace = "victoria" | "empate" | "derrota";

/** Qué obtuvo un jugador, o null si no jugó. Quien dejó su equipo no cuenta como parte de él. */
export function resultadoDe(p: Partida, jugador: Id): Desenlace | null {
  const x = p.participantes.find((y) => y.jugadores.includes(jugador));
  if (!x || p.estado !== "terminada" || !p.resultado) return null;
  if (x.jugadoresRetirados.includes(jugador)) return "derrota";
  if (!p.resultado.puestos[0]?.includes(x.id)) return "derrota";
  return p.resultado.empate ? "empate" : "victoria";
}

/**
 * Puntos de competición, de 0 a 100: la misma unidad para todos los juegos. El
 * primero recibe 100, el último 0 y los demás se reparten en medio. Quienes
 * empatan comparten el promedio. Sin rivales no hay puntos.
 */
export function competicion(puestos: Resultado["puestos"]): Map<Id, number> {
  const n = puestos.flat().length;
  const puntos = new Map<Id, number>();
  if (n < 2) return puntos;
  let delante = 0;
  for (const g of puestos) {
    const medio = delante + (g.length - 1) / 2;
    for (const id of g) puntos.set(id, (100 * (n - 1 - medio)) / (n - 1));
    delante += g.length;
  }
  return puntos;
}

/** Puntos de competición de un jugador, o null si no jugó o no tuvo rivales. */
export function competicionDe(p: Partida, jugador: Id): number | null {
  const x = p.participantes.find((y) => y.jugadores.includes(jugador));
  const puntos = x && p.resultado && competicion(p.resultado.puestos).get(x.id);
  if (puntos === undefined) return null;
  return x!.jugadoresRetirados.includes(jugador) ? 0 : puntos;
}

export interface Filtro {
  juego?: Id;
  jugador?: Id;
  desde?: number;
  /** Sin incluir. */
  hasta?: number;
}

export const filtrar = (partidas: readonly Partida[], f: Filtro) =>
  partidas.filter(
    (p) =>
      p.estado === "terminada" &&
      (!f.juego || p.juegoId === f.juego) &&
      (!f.jugador || p.participantes.some((x) => x.jugadores.includes(f.jugador!))) &&
      p.terminadaEn! >= (f.desde ?? 0) &&
      p.terminadaEn! < (f.hasta ?? Infinity),
  );

export interface Resumen {
  jugador: Id;
  jugadas: number;
  victorias: number;
  empates: number;
  /** De 0 a 100. */
  porcentaje: number;
  racha: number;
  mejorRacha: number;
  /** Suma de puntos de competición, y su media por partida. */
  puntos: number;
  media: number;
}

const enOrden = (partidas: readonly Partida[]) => [...partidas].sort((a, b) => a.terminadaEn! - b.terminadaEn!);

export function resumir(partidas: readonly Partida[]): Resumen[] {
  const lista = new Map<Id, Resumen>();
  for (const p of enOrden(partidas))
    for (const jugador of p.participantes.flatMap((x) => x.jugadores)) {
      const r = lista.get(jugador) ?? { jugador, jugadas: 0, victorias: 0, empates: 0, porcentaje: 0, racha: 0, mejorRacha: 0, puntos: 0, media: 0 };
      lista.set(jugador, r);
      const que = resultadoDe(p, jugador);
      r.jugadas++;
      if (que === "victoria") r.victorias++;
      if (que === "empate") r.empates++;
      r.racha = que === "victoria" ? r.racha + 1 : 0;
      r.mejorRacha = Math.max(r.mejorRacha, r.racha);
      r.puntos += competicionDe(p, jugador) ?? 0;
      r.media = r.puntos / r.jugadas;
      r.porcentaje = Math.round((100 * r.victorias) / r.jugadas);
    }
  return [...lista.values()].sort(
    (a, b) => Math.round(1e6 * (b.puntos - a.puntos)) || b.victorias - a.victorias || b.porcentaje - a.porcentaje || a.jugadas - b.jugadas,
  );
}

// ---------- Clasificación de cada juego ----------

export interface FilaJuego {
  jugador: Id;
  jugadas: number;
  ganadas: number;
  empates: number;
  perdidas: number;
  /** De 0 a 100. */
  porcentaje: number;
  /** Por manos. No incluye las partidas que no registraron los puntos en contra. */
  favor: number;
  contra: number;
  /** Puntuación natural: 1 por victoria y 0,5 por empate. */
  duelos: number;
  /** Puntuación natural de los juegos por puntos. */
  total: number;
  mejor: number | null;
  /** Veces que quedó en cada puesto, del primero al tercero. */
  podio: [number, number, number];
  puestoMedio: number;
  quiebras: number;
  mejorPatrimonio: number | null;
  /** Suma de puntos de competición: ordena los juegos sin puntuación propia. */
  competicion: number;
}

/** Puesto, contando los empates: tras dos primeros viene un tercero. */
const puestoDe = (p: Partida, id: Id) => {
  const i = p.resultado!.puestos.findIndex((g) => g.includes(id));
  return 1 + p.resultado!.puestos.slice(0, i).flat().length;
};

/** Clasificación de un solo juego. `sinContra` cuenta las partidas sin puntos en contra. */
export function clasificarJuego(partidas: readonly Partida[]) {
  const orden = enOrden(partidas);
  const config = orden.at(-1)?.config;
  const porManos = config?.tipo === "puntos" && config.porManos === true;
  const menos = config?.gana === "menos";
  const filas = new Map<Id, FilaJuego>();
  let sinContra = 0;
  for (const p of orden) {
    const fyc = favorYContra(p);
    if (porManos && !fyc) sinContra++;
    const suma = p.config.tipo === "puntos" ? totales(p) : null;
    for (const x of p.participantes)
      for (const jugador of x.jugadores) {
        const f: FilaJuego = filas.get(jugador) ?? {
          jugador, jugadas: 0, ganadas: 0, empates: 0, perdidas: 0, porcentaje: 0, favor: 0, contra: 0, duelos: 0, total: 0,
          mejor: null, podio: [0, 0, 0], puestoMedio: 0, quiebras: 0, mejorPatrimonio: null, competicion: 0,
        };
        filas.set(jugador, f);
        const que = resultadoDe(p, jugador);
        // Quien dejó su equipo no comparte el puesto que este alcanzó.
        const puesto = x.jugadoresRetirados.includes(jugador) ? p.participantes.length : puestoDe(p, x.id);
        f.puestoMedio = (f.puestoMedio * f.jugadas + puesto) / (f.jugadas + 1);
        f.jugadas++;
        if (que === "victoria") f.ganadas++;
        else if (que === "empate") f.empates++;
        else f.perdidas++;
        f.duelos = f.ganadas + f.empates / 2;
        f.porcentaje = Math.round((100 * f.ganadas) / f.jugadas);
        if (puesto <= 3) f.podio[puesto - 1]!++;
        if (x.estado === "eliminado") f.quiebras++;
        const { favor = 0, contra = 0 } = fyc?.get(x.id) ?? {};
        f.favor += favor;
        f.contra += contra;
        if (suma) {
          const n = suma.get(x.id)!;
          f.total += n;
          f.mejor = f.mejor === null ? n : menos ? Math.min(f.mejor, n) : Math.max(f.mejor, n);
        }
        const dinero = p.patrimonios?.[x.id];
        if (dinero !== undefined) f.mejorPatrimonio = Math.max(f.mejorPatrimonio ?? 0, dinero);
        f.competicion += competicionDe(p, jugador) ?? 0;
      }
  }
  const lista = [...filas.values()].sort((a, b) =>
    porManos
      ? b.ganadas - a.ganadas || b.favor - b.contra - (a.favor - a.contra) || b.favor - a.favor
      : config?.tipo === "resultado"
        ? b.duelos - a.duelos || b.ganadas - a.ganadas || a.jugadas - b.jugadas
        : Math.round(1e6 * (b.competicion - a.competicion)) || b.ganadas - a.ganadas || a.jugadas - b.jugadas,
  );
  return { filas: lista, porManos, sinContra, tipo: config?.tipo ?? "puntos" };
}

// ---------- Elo ----------

export const ELO_INICIAL = 1500;
const ELO_K = 32;

export interface PasoElo {
  partida: Id;
  en: number;
  elo: number;
  cambio: number;
}

/**
 * Elo de un solo juego. Con varios participantes, cada uno se compara con todos los
 * demás y la variación se reparte entre ellos. Un equipo vale el promedio de sus
 * integrantes. Necesita todas las partidas: con un filtro, el nivel sería otro.
 */
export function historialElo(partidas: readonly Partida[], juego: Id): Map<Id, PasoElo[]> {
  const historia = new Map<Id, PasoElo[]>();
  const nivel = (id: Id) => historia.get(id)?.at(-1)?.elo ?? ELO_INICIAL;
  for (const p of enOrden(partidas)) {
    if (p.juegoId !== juego || !p.resultado || p.participantes.length < 2) continue;
    const equipos = p.participantes.map((x) => ({
      x,
      puesto: puestoDe(p, x.id),
      elo: x.jugadores.reduce((n, id) => n + nivel(id), 0) / x.jugadores.length,
    }));
    const pasos: [Id, PasoElo][] = [];
    for (const yo of equipos) {
      const rivales = equipos.filter((o) => o !== yo);
      const media = (f: (o: (typeof equipos)[number]) => number) => rivales.reduce((n, o) => n + f(o), 0) / rivales.length;
      const esperado = media((o) => 1 / (1 + 10 ** ((o.elo - yo.elo) / 400)));
      const logrado = media((o) => (yo.puesto < o.puesto ? 1 : yo.puesto === o.puesto ? 0.5 : 0));
      for (const id of yo.x.jugadores) {
        const cambio = ELO_K * ((yo.x.jugadoresRetirados.includes(id) ? 0 : logrado) - esperado);
        pasos.push([id, { partida: p.id, en: p.terminadaEn!, elo: nivel(id) + cambio, cambio }]);
      }
    }
    for (const [id, paso] of pasos) historia.set(id, [...(historia.get(id) ?? []), paso]);
  }
  return historia;
}

/** Juegos por número de partidas, con sus jugadores de mejor a peor. */
export function porJuego(partidas: readonly Partida[]) {
  const juegos = new Map<Id, Partida[]>();
  for (const p of enOrden(partidas)) juegos.set(p.juegoId, [...(juegos.get(p.juegoId) ?? []), p]);
  return [...juegos]
    .map(([id, suyas]) => ({ id, nombre: suyas.at(-1)!.juegoNombre, jugadas: suyas.length, resumen: resumir(suyas) }))
    .sort((a, b) => b.jugadas - a.jugadas);
}

/** Partidas en las que dos personas fueron rivales. */
export function caraACara(partidas: readonly Partida[], a: Id, b: Id) {
  const r = { jugadas: 0, a: 0, b: 0, empates: 0, otros: 0 };
  for (const p of partidas) {
    const [x, y] = [a, b].map((id) => p.participantes.find((z) => z.jugadores.includes(id)));
    if (!x || !y || x === y) continue;
    r.jugadas++;
    const [ra, rb] = [resultadoDe(p, a), resultadoDe(p, b)];
    if (ra === "victoria") r.a++;
    else if (rb === "victoria") r.b++;
    else if (ra === "empate" && rb === "empate") r.empates++;
    else r.otros++;
  }
  return r;
}

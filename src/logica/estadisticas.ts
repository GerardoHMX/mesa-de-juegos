// Las estadísticas se calculan siempre a partir de las partidas terminadas.

import type { Id, Partida } from "../datos/tipos";

export type Desenlace = "victoria" | "empate" | "derrota";

/** Qué obtuvo un jugador, o null si no jugó. Quien dejó su equipo no cuenta como parte de él. */
export function resultadoDe(p: Partida, jugador: Id): Desenlace | null {
  const x = p.participantes.find((y) => y.jugadores.includes(jugador));
  if (!x || p.estado !== "terminada" || !p.resultado) return null;
  if (x.jugadoresRetirados.includes(jugador)) return "derrota";
  if (!p.resultado.puestos[0]?.includes(x.id)) return "derrota";
  return p.resultado.empate ? "empate" : "victoria";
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
}

const enOrden = (partidas: readonly Partida[]) => [...partidas].sort((a, b) => a.terminadaEn! - b.terminadaEn!);

export function resumir(partidas: readonly Partida[]): Resumen[] {
  const lista = new Map<Id, Resumen>();
  for (const p of enOrden(partidas))
    for (const jugador of p.participantes.flatMap((x) => x.jugadores)) {
      const r = lista.get(jugador) ?? { jugador, jugadas: 0, victorias: 0, empates: 0, porcentaje: 0, racha: 0, mejorRacha: 0 };
      lista.set(jugador, r);
      const que = resultadoDe(p, jugador);
      r.jugadas++;
      if (que === "victoria") r.victorias++;
      if (que === "empate") r.empates++;
      r.racha = que === "victoria" ? r.racha + 1 : 0;
      r.mejorRacha = Math.max(r.mejorRacha, r.racha);
      r.porcentaje = Math.round((100 * r.victorias) / r.jugadas);
    }
  return [...lista.values()].sort(
    (a, b) => b.victorias - a.victorias || b.porcentaje - a.porcentaje || a.jugadas - b.jugadas,
  );
}

/** Juegos por número de partidas, con sus jugadores de más a menos victorias. */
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

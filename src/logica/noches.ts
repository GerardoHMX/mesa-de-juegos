// Clasificación de una noche por puntos de competición. Una serie cuenta como una
// sola partida, en la noche en la que acaba.

import type { Decision, Id, Noche, Partida, Serie } from "../datos/tipos";
import { competicion, competicionDe, resultadoDe } from "./estadisticas";
import { partidasDe, pasoSerie, repartir } from "./series";

export interface FilaNoche {
  jugador: Id;
  /** Puntos de competición. */
  puntos: number;
  victorias: number;
  empates: number;
  jugadas: number;
}

export interface Clasificacion {
  filas: FilaNoche[];
  /** Vacío si nadie ha ganado nada todavía. */
  ganadores: Id[];
  /** Empate por resolver. */
  pendiente: boolean;
  metodo?: "partida" | Decision["metodo"];
}

export const partidasDeNoche = (n: Noche, partidas: readonly Partida[]) =>
  partidas
    .filter((p) => p.nocheId === n.id && p.estado === "terminada")
    .sort((a, b) => a.terminadaEn! - b.terminadaEn!);

export function clasificar(n: Noche, partidas: readonly Partida[], series: readonly Serie[]): Clasificacion {
  const suyas = partidasDeNoche(n, partidas);
  const filas = new Map<Id, FilaNoche>();
  const fila = (jugador: Id) => {
    const f = filas.get(jugador) ?? { jugador, puntos: 0, victorias: 0, empates: 0, jugadas: 0 };
    filas.set(jugador, f);
    return f;
  };
  for (const p of suyas) {
    const suelta = !p.serieId && p.papel !== "desempate";
    for (const id of p.participantes.flatMap((x) => x.jugadores)) {
      const f = fila(id);
      f.jugadas++;
      if (!suelta) continue;
      f.puntos += competicionDe(p, id) ?? 0;
      const r = resultadoDe(p, id);
      if (r === "victoria") f.victorias++;
      if (r === "empate") f.empates++;
    }
  }
  for (const s of series) {
    if (partidasDe(s, partidas).at(-1)?.nocheId !== n.id) continue;
    const paso = pasoSerie(s, partidas);
    if (paso.tipo !== "fin") continue;
    const puntos = competicion(paso.resultado.puestos);
    for (const x of s.participantes)
      for (const id of x.jugadores) {
        const f = fila(id);
        f.puntos += puntos.get(x.id) ?? 0;
        if (paso.resultado.puestos[0]!.includes(x.id)) f.victorias++;
      }
  }

  // Sin redondear, dos sumas iguales podrían diferir en la última cifra.
  for (const f of filas.values()) f.puntos = Math.round(f.puntos * 1e6) / 1e6;
  const orden = [...filas.values()].sort(comparar);
  if (orden.every((f) => f.victorias === 0)) return { filas: orden, ganadores: [], pendiente: false };
  const primeros = orden.filter((f) => comparar(f, orden[0]!) === 0).map((f) => f.jugador);
  const contadas = suyas.filter((p) => p.papel !== "desempate" || p.serieId);
  const desempates = suyas
    .filter((p) => p.papel === "desempate" && !p.serieId && p.terminadaEn! >= (contadas.at(-1)?.terminadaEn ?? 0))
    .map(porJugadores);
  const { dentro, entre } = repartir([primeros], 1, desempates);
  if (primeros.length === 1) return { filas: orden, ganadores: primeros, pendiente: false };
  if (entre.length === 0) return { filas: orden, ganadores: dentro, pendiente: false, metodo: "partida" };
  const d = n.decision;
  if (d && d.entre.length === entre.length && d.entre.every((id) => entre.includes(id)))
    return { filas: orden, ganadores: d.elegidos, pendiente: false, metodo: d.metodo };
  // Una noche cerrada sin decidir se comparte, por ejemplo tras corregir una partida.
  if (n.estado === "cerrada") return { filas: orden, ganadores: entre, pendiente: false, metodo: "compartido" };
  return { filas: orden, ganadores: entre, pendiente: true };
}

/** Con los mismos puntos, va delante quien tiene más victorias. */
export const comparar = (a: FilaNoche, b: FilaNoche) => b.puntos - a.puntos || b.victorias - a.victorias;

/** La noche es de cada jugador, aunque el desempate se juegue por equipos. */
const porJugadores = (p: Partida): Partida => ({
  ...p,
  resultado: {
    ...p.resultado!,
    puestos: p.resultado!.puestos.map((g) => g.flatMap((id) => p.participantes.find((x) => x.id === id)!.jugadores)),
  },
});

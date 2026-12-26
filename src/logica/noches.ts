// Victorias de una noche. Una serie cuenta como una sola victoria, en la noche
// en la que acaba.

import type { Decision, Id, Noche, Partida, Serie } from "../datos/tipos";
import { resultadoDe } from "./estadisticas";
import { partidasDe, pasoSerie, repartir } from "./series";

export interface FilaNoche {
  jugador: Id;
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
    const f = filas.get(jugador) ?? { jugador, victorias: 0, empates: 0, jugadas: 0 };
    filas.set(jugador, f);
    return f;
  };
  for (const p of suyas) {
    const suelta = !p.serieId && p.papel !== "desempate";
    for (const id of p.participantes.flatMap((x) => x.jugadores)) {
      const f = fila(id);
      f.jugadas++;
      if (!suelta) continue;
      const r = resultadoDe(p, id);
      if (r === "victoria") f.victorias++;
      if (r === "empate") f.empates++;
    }
  }
  for (const s of series) {
    if (partidasDe(s, partidas).at(-1)?.nocheId !== n.id) continue;
    const paso = pasoSerie(s, partidas);
    if (paso.tipo !== "fin") continue;
    for (const x of s.participantes)
      if (paso.resultado.puestos[0]!.includes(x.id)) for (const id of x.jugadores) fila(id).victorias++;
  }

  const orden = [...filas.values()].sort((a, b) => b.victorias - a.victorias);
  const maximo = orden[0]?.victorias ?? 0;
  if (maximo === 0) return { filas: orden, ganadores: [], pendiente: false };
  const primeros = orden.filter((f) => f.victorias === maximo).map((f) => f.jugador);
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

/** La noche es de cada jugador, aunque el desempate se juegue por equipos. */
const porJugadores = (p: Partida): Partida => ({
  ...p,
  resultado: {
    ...p.resultado!,
    puestos: p.resultado!.puestos.map((g) => g.flatMap((id) => p.participantes.find((x) => x.id === id)!.jugadores)),
  },
});

import { useState } from "preact/hooks";
import type { Id, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { ELO_INICIAL, historialElo } from "../logica/estadisticas";
import { desenlace, fechaInicial } from "./Noche";
import { conSigno } from "./TablaJuego";

const ANCHO = 320;
const ALTO = 130;
const MARGEN = 8;

/** Elo de una persona en un juego, partida a partida. */
export function Evolucion({ jugador, juego, partidas, verPartida }: {
  jugador: Id;
  juego: Id;
  /** Las que pasan los filtros. */
  partidas: readonly Partida[];
  verPartida: (id: Id) => void;
}) {
  const tienda = useTienda();
  const [elegido, setElegido] = useState<number>();
  const visibles = new Map(partidas.map((p) => [p.id, p]));
  const todos = historialElo(tienda.terminadas, juego).get(jugador) ?? [];
  const pasos = todos.filter((x) => visibles.has(x.partida));
  if (pasos.length === 0) return <p class="nota">No hay partidas con rivales para calcular su Elo.</p>;

  const previo = pasos[0]!.elo - pasos[0]!.cambio;
  const valores = [previo, ...pasos.map((x) => x.elo)];
  const min = Math.min(...valores, ELO_INICIAL) - 5;
  const max = Math.max(...valores, ELO_INICIAL) + 5;
  const x = (i: number) => MARGEN + (i * (ANCHO - 2 * MARGEN)) / (valores.length - 1);
  const y = (v: number) => MARGEN + ((max - v) * (ALTO - 2 * MARGEN)) / (max - min);
  const i = Math.min(elegido ?? valores.length - 1, valores.length - 1);
  const mejor = Math.max(...todos.map((p) => p.elo));
  const senalar = (e: PointerEvent) => {
    const r = (e.currentTarget as Element).getBoundingClientRect();
    const parte = ((e.clientX - r.left) / r.width) * ANCHO;
    const k = Math.round(((parte - MARGEN) * (valores.length - 1)) / (ANCHO - 2 * MARGEN));
    setElegido(Math.max(0, Math.min(valores.length - 1, k)));
  };

  return (
    <>
      <div class="cara-a-cara elo">
        <div>
          <strong>{Math.round(valores[i]!)}</strong>
          <span>{i === 0 ? "Al empezar" : i === valores.length - 1 ? "Elo ahora" : fechaInicial(pasos[i - 1]!.en)}</span>
        </div>
        <div>
          <strong>{Math.round(mejor)}</strong>
          <span>Su mejor Elo</span>
        </div>
      </div>
      <svg
        class="grafica"
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        role="img"
        aria-label={`Elo de ${Math.round(previo)} a ${Math.round(valores.at(-1)!)} en ${pasos.length} partidas. El detalle está en la lista.`}
        onPointerDown={senalar}
        onPointerMove={senalar}
        onPointerLeave={() => setElegido(undefined)}
      >
        <path class="base" d={`M0 ${y(ELO_INICIAL)}H${ANCHO}`} />
        <path class="base cursor" d={`M${x(i)} 0V${ALTO}`} />
        <path class="linea" d={valores.map((v, k) => `${k ? "L" : "M"}${x(k)} ${y(v)}`).join("")} />
        <circle cx={x(i)} cy={y(valores[i]!)} r="5" />
      </svg>
      <p>La línea horizontal marca los {ELO_INICIAL} puntos con los que empieza todo el mundo.</p>
      <ul class="lista evolucion">
        {[...pasos].reverse().map((p) => (
          <li key={p.partida}>
            <button type="button" onClick={() => verPartida(p.partida)}>
              <span>
                {desenlace(visibles.get(p.partida)!)}
                <small>{fechaInicial(p.en)}</small>
              </span>
              <b>
                {Math.round(p.elo)}
                <small>{conSigno(Math.round(p.cambio))}</small>
              </b>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

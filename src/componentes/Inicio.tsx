import { useTienda } from "../estado";
import { partidasDeNoche } from "../logica/noches";
import { Icono } from "./Iconos";
import { tituloNoche, useGanadoresNoche } from "./Noche";
import type { AbrirPanel } from "./paneles";
import { SinPartida } from "./Pantallas";
import { TarjetaSerie } from "./Series";

const HORAS_OLVIDADA = 12;

/** Marcador sin partida: lo que quedó a medias. */
export function Inicio({ abrirPanel }: { abrirPanel: AbrirPanel }) {
  const tienda = useTienda();
  const textoGanadores = useGanadoresNoche();
  const { noche: n, guardadas, seriesAbiertas } = tienda;
  const jugadas = n ? partidasDeNoche(n, tienda.terminadas) : [];
  if (jugadas.length === 0 && guardadas.length === 0 && seriesAbiertas.length === 0) return <SinPartida />;
  const ultima = jugadas.at(-1)?.terminadaEn ?? 0;
  const olvidada = Date.now() - ultima > HORAS_OLVIDADA * 3_600_000;
  return (
    <div class="marcador">
      {n && jugadas.length > 0 && (
        <button type="button" class="panel tarjeta tarjeta-boton" onClick={() => abrirPanel({ tipo: "noche" })}>
          <span>
            <strong>{tituloNoche(n)}</strong>
            <small>
              {jugadas.length === 1 ? "1 partida" : `${jugadas.length} partidas`}. {textoGanadores(tienda.clasificacion(n))}.
            </small>
            {olvidada && <small>Sigue abierta. Ciérrala antes de empezar otra jornada.</small>}
          </span>
          <Icono nombre="avanzar" />
        </button>
      )}
      {seriesAbiertas.map((s) => (
        <TarjetaSerie key={s.id} serie={s} abrirPanel={abrirPanel} />
      ))}
      {guardadas.length > 0 && (
        <p class="panel tarjeta">
          {guardadas.length === 1 ? "Hay 1 partida guardada" : `Hay ${guardadas.length} partidas guardadas`} para otro día,
          en Menú, Partidas guardadas.
        </p>
      )}
    </div>
  );
}

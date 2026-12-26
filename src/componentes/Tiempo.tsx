import { useEffect, useState } from "preact/hooks";
import type { Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { pasarTurno } from "../logica/partida";
import { agotado, configurarTiempo, corre, iniciar, leerTiempo, pausar, reiniciar, textoTiempo } from "../logica/tiempo";
import { parar, ponerVolumen, reproducir } from "../plataforma/audio";
import { CamposTiempo } from "./CamposTiempo";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";
import type { AbrirPanel } from "./paneles";

const APURO_MS = 5000;
const deADos = (p: Partida) => p.participantes.length === 2 && p.turno.orden.length === 2;

/** Hora actual. Solo repinta a menudo a quien la usa y mientras el reloj corre. */
export function useAhora(p: Partida): number {
  const [, repintar] = useState(0);
  const activo = corre(p);
  useEffect(() => {
    if (!activo) return;
    const f = () => repintar(Date.now());
    const id = setInterval(f, 200);
    document.addEventListener("visibilitychange", f);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", f);
    };
  }, [activo]);
  return Date.now();
}

export const claseTiempo = (p: Partida, ms: number) => {
  const { modo } = p.config.tiempo;
  if (modo !== "cuenta_atras" && modo !== "doble") return "";
  return ms === 0 ? "agotado" : ms <= APURO_MS && corre(p) ? "apuro" : "";
};

const textoDe = (p: Partida, ms: number) => textoTiempo(ms, p.config.tiempo.modo !== "hacia_delante");

/** Inicia o pausa desde la barra. Agotado, abre el panel. */
export function BotonTiempo({ partida: p, abrirPanel }: { partida: Partida; abrirPanel: AbrirPanel }) {
  const tienda = useTienda();
  const ahora = useAhora(p);
  if (p.config.tiempo.modo === "ninguno") return null;
  const ms = leerTiempo(p, ahora);
  const marcha = corre(p);
  const fin = agotado(p, ahora) !== null;
  return (
    <button
      type="button"
      class={`tiempo ${claseTiempo(p, ms)}`}
      aria-label={`${fin ? "Tiempo agotado, abrir cronómetro" : marcha ? "Pausar" : "Iniciar"}. ${textoDe(p, ms)}`}
      onClick={() => (fin ? abrirPanel({ tipo: "tiempo" }) : tienda.ajustarTiempo(marcha ? pausar : iniciar))}
    >
      <Icono nombre={fin ? "tictac" : marcha ? "pausa" : "iniciar"} />
      {textoDe(p, ms)}
    </button>
  );
}

export function AvisoTiempo({ partida: p, abrirPanel }: { partida: Partida; abrirPanel: AbrirPanel }) {
  const tienda = useTienda();
  const quien = agotado(p, useAhora(p));
  if (!quien) return null;
  const nombre = quien === "todos" ? "" : tienda.nombreEn(p, quien);
  const doble = p.config.tiempo.modo === "doble";
  // Con dos jugadores, se propone que gane el otro. Hay que confirmarlo.
  const rival = p.participantes.length === 2 ? p.participantes.find((x) => !x.jugadores.includes(quien)) : undefined;
  return (
    <div class="aviso panel agotado" role="alert">
      <span>{nombre ? `Se acabó el tiempo de ${nombre}.` : "Se acabó el tiempo."}</span>
      {doble ? (
        <button type="button" onClick={() => abrirPanel({ tipo: "terminar", ...(rival && { ganador: rival.id }) })}>
          Terminar
        </button>
      ) : (
        <button type="button" onClick={() => tienda.ajustarTiempo(reiniciar)}>
          Reiniciar
        </button>
      )}
    </div>
  );
}

export function PanelTiempo({ partida: p, alCerrar, abrirPanel }: {
  partida: Partida;
  alCerrar: () => void;
  abrirPanel: AbrirPanel;
}) {
  const tienda = useTienda();
  const ahora = useAhora(p);
  const c = p.config.tiempo;
  const ms = leerTiempo(p, ahora);
  const marcha = corre(p);
  const fin = agotado(p, ahora) !== null;
  return (
    <Hoja titulo="Cronómetro" alCerrar={alCerrar}>
      {c.modo !== "ninguno" && (
        <>
          <div class="relojes">
            {(c.modo === "doble" ? p.turno.orden : [null]).map((id) => {
              const suyo = id ? leerTiempo(p, ahora, id) : ms;
              return (
                <p key={id ?? ""} class={id && id !== p.turno.actual ? "" : claseTiempo(p, suyo)}>
                  {id && <span>{tienda.nombreEn(p, id)}</span>}
                  <strong>{textoDe(p, suyo)}</strong>
                </p>
              );
            })}
          </div>
          <div class="pareja">
            <button type="button" class="secundario" onClick={() => tienda.ajustarTiempo(reiniciar)}>
              Reiniciar
            </button>
            <button
              type="button"
              class="principal"
              disabled={fin}
              onClick={() => tienda.ajustarTiempo(marcha ? pausar : iniciar)}
            >
              {marcha ? "Pausar" : "Iniciar"}
            </button>
          </div>
          {c.modo === "doble" && deADos(p) && (
            <button type="button" class="secundario" onClick={() => abrirPanel({ tipo: "reloj" })}>
              Ver a pantalla completa
            </button>
          )}
          <p class="nota">Al cambiar estas opciones, el cronómetro empieza de nuevo.</p>
        </>
      )}
      <div class="formulario">
        <CamposTiempo
          valor={c}
          conTurnos={p.config.usaTurnos}
          admiteDoble={p.config.usaTurnos && deADos(p)}
          alCambiar={(nuevo) => tienda.ajustarTiempo((q) => configurarTiempo(q, nuevo))}
        />
      </div>
    </Hoja>
  );
}

/** Avisa al acabarse el tiempo, guarda por dónde va y mantiene la pantalla encendida. */
export function Vigilante() {
  const tienda = useTienda();
  const { partida: p, ajustes } = tienda;
  const activo = p?.estado === "activa" && corre(p);

  useEffect(() => ponerVolumen(ajustes.volumen, ajustes.sonido), [ajustes.volumen, ajustes.sonido]);

  useEffect(() => {
    if (!p || !activo) return;
    const c = p.config.tiempo;
    const queda = leerTiempo(p, Date.now());
    // Si ya estaba a cero, se avisó en su momento. Una espera demasiado larga saltaría al instante.
    if ((c.modo !== "cuenta_atras" && c.modo !== "doble") || queda === 0 || queda > 2 ** 31 - 1) return;
    const id = setTimeout(() => {
      reproducir("alarma");
      if (tienda.ajustes.vibracion) navigator.vibrate?.([200, 100, 200, 100, 400]);
      if (c.modo === "cuenta_atras" && c.pasaTurno) {
        const nombre = tienda.quienTira;
        tienda.actuar(pasarTurno);
        tienda.avisar(`Se acabó el tiempo de ${nombre}`);
      }
    }, queda + 20);
    return () => clearTimeout(id);
  }, [p?.id, p?.tiempo, p?.config.tiempo, p?.turno.actual, activo]);

  useEffect(() => {
    if (!activo) return;
    const marcar = () => tienda.marcarTiempo();
    const id = setInterval(marcar, 5000);
    let bloqueo: WakeLockSentinel | undefined;
    let vivo = true;
    // El sistema suelta la pantalla al salir de la app: se pide de nuevo al volver.
    const encender = () =>
      navigator.wakeLock?.request("screen").then(
        (b) => {
          if (vivo) bloqueo = b;
          else void b.release();
        },
        () => {},
      );
    const alCambiar = () => {
      marcar();
      if (document.visibilityState === "visible") void encender();
    };
    void encender();
    document.addEventListener("visibilitychange", alCambiar);
    window.addEventListener("pagehide", marcar);
    return () => {
      vivo = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", alCambiar);
      window.removeEventListener("pagehide", marcar);
      void bloqueo?.release();
    };
  }, [activo, tienda]);

  useEffect(() => () => parar("alarma"), []);
  return null;
}

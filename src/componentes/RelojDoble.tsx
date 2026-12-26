import { useEffect, useRef } from "preact/hooks";
import type { Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { participanteDe, pasarTurno } from "../logica/partida";
import { agotado, corre, iniciar, leerTiempo, pausar, textoTiempo } from "../logica/tiempo";
import { Icono } from "./Iconos";
import type { AbrirPanel } from "./paneles";
import { claseTiempo, useAhora } from "./Tiempo";

/** Reloj de ajedrez a pantalla completa. La mitad superior mira a quien está enfrente. */
export function RelojDoble({ partida: p, alCerrar, abrirPanel }: {
  partida: Partida;
  alCerrar: () => void;
  abrirPanel: AbrirPanel;
}) {
  const tienda = useTienda();
  const ref = useRef<HTMLDialogElement>(null);
  const ahora = useAhora(p);
  useEffect(() => {
    const dialogo = ref.current!;
    dialogo.showModal();
    return () => dialogo.close();
  }, []);
  const marcha = corre(p);
  const caido = agotado(p, ahora);
  const rival = p.turno.orden.find((id) => id !== caido);

  // Sitios fijos según los participantes: cambiar el orden no gira la mesa.
  const mitades = [p.participantes[1]!, p.participantes[0]!].map((x, i) => {
    const id = x.jugadores[0]!;
    const suyo = p.turno.actual === id;
    const ms = leerTiempo(p, ahora, id);
    return (
      <button
        key={id}
        type="button"
        class={`mitad ${i === 0 ? "girada" : ""} ${suyo ? "le-toca" : ""} ${ms === 0 ? "agotado" : suyo ? claseTiempo(p, ms) : ""}`}
        disabled={!suyo || !!caido}
        onClick={() => {
          if (!marcha) tienda.ajustarTiempo(iniciar);
          else tienda.actuar(pasarTurno);
        }}
      >
        <strong>{x.nombre}</strong>
        <time>{textoTiempo(ms)}</time>
        <span>
          {caido === id
            ? "Sin tiempo"
            : caido
              ? ""
              : !suyo
                ? "Espera su turno"
                : marcha
                  ? "Toca al terminar tu jugada"
                  : "Toca para poner en marcha"}
        </span>
      </button>
    );
  });

  return (
    <dialog
      ref={ref}
      class="reloj-doble"
      aria-label="Reloj doble"
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
    >
      {mitades[0]}
      <div class="reloj-centro">
        <button type="button" class="redondo" aria-label="Cerrar" onClick={alCerrar}>
          <Icono nombre="cerrar" />
        </button>
        {caido ? (
          <button
            type="button"
            class="principal"
            onClick={() =>
              abrirPanel({ tipo: "terminar", ganador: participanteDe(p, rival ?? null)?.id ?? p.participantes[0]!.id })
            }
          >
            Terminar
          </button>
        ) : (
          <button
            type="button"
            class="principal"
            onClick={() => tienda.ajustarTiempo(marcha ? pausar : iniciar)}
          >
            <Icono nombre={marcha ? "pausa" : "iniciar"} />
            {marcha ? "Pausar" : "Iniciar"}
          </button>
        )}
        <button
          type="button"
          class="redondo"
          aria-label="Deshacer"
          disabled={tienda.estados.length === 0}
          onClick={() => tienda.deshacer()}
        >
          <Icono nombre="deshacer" />
        </button>
      </div>
      {mitades[1]}
    </dialog>
  );
}

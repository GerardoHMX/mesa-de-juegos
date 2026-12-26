import type { Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { type AvisoFin, avisoFin, cambiarSentido, participanteDe, pasarTurno, revancha, siguienteDe } from "../logica/partida";
import { AvatarDe } from "./Avatar";
import { Icono } from "./Iconos";
import type { AbrirPanel } from "./paneles";
import { AvisoTiempo, BotonTiempo } from "./Tiempo";

const TEXTO_AVISO: Record<AvisoFin["motivo"], (nombre: string) => string> = {
  meta: (n) => `${n} llegó a la meta.`,
  ultimo: (n) => `Solo queda ${n}.`,
  primero: (n) => `${n} llegó en primer lugar.`,
  todos: () => "Ya se conocen todos los puestos.",
};

export function BarraPartida({ partida: p, abrirPanel }: { partida: Partida; abrirPanel: AbrirPanel }) {
  const tienda = useTienda();

  if (p.estado === "terminada") {
    const siguiente = () => {
      const nueva = revancha(p);
      const ids = nueva.turno.orden;
      // Si se retiró alguien puede faltar gente: se vuelve a elegir.
      if (ids.length < p.config.minParticipantes) return abrirPanel({ tipo: "nueva", previos: ids });
      tienda.empezar(nueva);
    };
    return (
      <div class="acciones panel columna">
        <button type="button" class="principal" onClick={siguiente}>
          Revancha
        </button>
        <div class="pareja">
          <button type="button" class="secundario" onClick={() => abrirPanel({ tipo: "nueva", previos: p.turno.orden })}>
            Otro juego
          </button>
          <button type="button" class="secundario" onClick={() => tienda.cerrarPartida()}>
            Cerrar
          </button>
        </div>
      </div>
    );
  }

  const { usaTurnos, permiteCambiarSentido } = p.config;
  const actual = participanteDe(p, p.turno.actual);
  const idDespues = siguienteDe(p);
  const despues = idDespues === p.turno.actual ? undefined : participanteDe(p, idDespues);
  const aviso = avisoFin(p);
  const horario = p.turno.sentido === 1;
  const veces = p.turno.repeticiones;

  const deshacer = (
    <button type="button" class="cuadro" aria-label="Deshacer" disabled={tienda.estados.length === 0} onClick={() => tienda.deshacer()}>
      <Icono nombre="deshacer" />
    </button>
  );

  return (
    <>
      <AvisoTiempo partida={p} abrirPanel={abrirPanel} />
      {aviso && (
        <div class="aviso panel" role="status">
          <span>{TEXTO_AVISO[aviso.motivo](p.participantes.find((x) => x.id === aviso.participanteId)!.nombre)}</span>
          <button type="button" onClick={() => abrirPanel({ tipo: "terminar" })}>
            Terminar
          </button>
        </div>
      )}
      <div class="acciones panel columna">
        {usaTurnos ? (
          <>
            <div class="turno-y-tiempo">
              <button type="button" class="turno" onClick={() => abrirPanel({ tipo: "mesa" })}>
                {actual ? (
                  <>
                    <AvatarDe id={p.turno.actual!} nombre={actual.nombre} />
                    <span aria-live="polite">
                      <strong>Turno de {actual.nombre}</strong>
                      <small>
                        {veces > 0 && `Repite${veces > 1 ? ` (${veces} veces)` : ""}. `}
                        {despues ? `Después, ${despues.nombre}` : "No queda nadie más"}
                      </small>
                    </span>
                  </>
                ) : (
                  <span>
                    <strong>Nadie tiene el turno</strong>
                  </span>
                )}
                <Icono nombre="avanzar" />
              </button>
              <BotonTiempo partida={p} abrirPanel={abrirPanel} />
            </div>
            <div class="botones">
              {deshacer}
              {permiteCambiarSentido && (
                <button
                  type="button"
                  class="cuadro"
                  aria-label={`Cambiar sentido. Ahora es ${horario ? "horario" : "antihorario"}.`}
                  onClick={() => tienda.actuar(cambiarSentido)}
                >
                  <Icono nombre={horario ? "horario" : "antihorario"} />
                </button>
              )}
              <button type="button" class="principal" disabled={!despues} onClick={() => tienda.actuar(pasarTurno)}>
                Siguiente
                <Icono nombre="siguiente" />
              </button>
            </div>
          </>
        ) : (
          <div class="botones">
            {deshacer}
            <BotonTiempo partida={p} abrirPanel={abrirPanel} />
            <button type="button" class="principal" onClick={() => abrirPanel({ tipo: "terminar" })}>
              Terminar
            </button>
          </div>
        )}
      </div>
    </>
  );
}

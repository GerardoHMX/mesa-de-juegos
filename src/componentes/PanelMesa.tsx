import { useRef, useState } from "preact/hooks";
import type { Id, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import * as L from "../logica/partida";
import { Avatar, AvatarDe } from "./Avatar";
import { Segmento } from "./Controles";
import { FormJugador } from "./FormJugador";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";

const SITUACION = { activo: "", eliminado: "Eliminado", retirado: "Se retiró", llegado: "Ya llegó" };

/** Turno, orden y participantes de la partida. */
export function PanelMesa({ partida: p, alCerrar }: { partida: Partida; alCerrar: () => void }) {
  const tienda = useTienda();
  const [vista, setVista] = useState<"mesa" | "agregar" | "nuevo">("mesa");
  const equipos = p.participantes.filter(L.esEquipo);
  const [equipo, setEquipo] = useState(equipos[0]?.id);
  const [elegido, setElegido] = useState<Id | null>(null);
  // Durante el arrastre el orden vive aquí: se guarda una sola vez, al soltar.
  const [arrastre, setArrastre] = useState<{ id: Id; orden: Id[] } | null>(null);
  const lista = useRef<HTMLUListElement>(null);
  const { usaTurnos } = p.config;
  const orden = arrastre?.orden ?? p.turno.orden;

  const mover = (origen: Id[], id: Id, destino: number) => {
    const sin = origen.filter((x) => x !== id);
    sin.splice(Math.max(0, Math.min(sin.length, destino)), 0, id);
    return sin;
  };

  const agregar = (j: { id: Id; nombre: string } | undefined) => {
    if (j) tienda.actuar((q) => L.agregarJugador(q, j, equipo));
    setVista("mesa");
  };

  if (vista === "nuevo")
    return (
      <Hoja titulo="Nuevo jugador" alCerrar={alCerrar} alVolver={() => setVista("agregar")}>
        <FormJugador alTerminar={agregar} />
      </Hoja>
    );
  if (vista === "agregar")
    return (
      <Hoja titulo="Añadir a la partida" alCerrar={alCerrar} alVolver={() => setVista("mesa")}>
        {equipos.length > 0 && (
          <Segmento
            titulo="En qué equipo"
            apilado
            valor={equipo!}
            opciones={equipos.map((x) => ({ valor: x.id, texto: x.nombre }))}
            alCambiar={setEquipo}
          />
        )}
        <div class="rejilla-jugadores">
          {tienda.visibles
            .filter((j) => !L.participanteDe(p, j.id))
            .map((j) => (
              <button key={j.id} type="button" onClick={() => agregar(j)}>
                <Avatar jugador={j} tam={56} />
                <span>{j.nombre}</span>
              </button>
            ))}
          <button type="button" onClick={() => setVista("nuevo")}>
            <span class="avatar nuevo">
              <Icono nombre="mas" />
            </span>
            <span>Nuevo</span>
          </button>
        </div>
      </Hoja>
    );

  const lleno = p.config.maxParticipantes !== undefined && p.turno.orden.length >= p.config.maxParticipantes;

  return (
    <Hoja titulo={usaTurnos ? "Turnos y jugadores" : "Jugadores"} alCerrar={alCerrar}>
      {usaTurnos && p.turno.actual && (
        <div class="pareja">
          <button type="button" class="secundario" onClick={() => {
            tienda.actuar(L.repetirTurno);
            alCerrar();
          }}>
            Repetir turno
          </button>
          <button type="button" class="secundario" onClick={() => {
            tienda.actuar(L.saltarTurno);
            alCerrar();
          }}>
            Saltar al siguiente
          </button>
        </div>
      )}
      <p>
        Toca a alguien para ver sus opciones.
        {usaTurnos && " Arrastra las líneas para cambiar el orden."}
      </p>
      <ul ref={lista} class="mesa">
        {orden.map((id, i) => {
          const x = L.participanteDe(p, id)!;
          const abierto = elegido === id;
          const poner = (estado: typeof x.estado) => tienda.actuar((q) => L.cambiarEstado(q, x.id, estado));
          const enTurno = p.turno.actual === id;
          const nombre = tienda.nombreEn(p, id);
          const enEquipo = L.esEquipo(x);
          const seFue = x.jugadoresRetirados.includes(id);
          const juega = x.estado === "activo" && !seFue;
          const situacion = enTurno ? "Tiene el turno" : seFue ? SITUACION.retirado : SITUACION[x.estado];
          return (
            <li key={id} class={arrastre?.id === id ? "moviendo" : ""}>
              <div class="mesa-fila">
                <button type="button" class="mesa-quien" aria-expanded={abierto} onClick={() => setElegido(abierto ? null : id)}>
                  <AvatarDe id={id} nombre={nombre} tam={42} />
                  <span>
                    {nombre}
                    <small>{[enEquipo && x.nombre, situacion].filter(Boolean).join(" · ")}</small>
                  </span>
                </button>
                {usaTurnos && (
                  <button
                    type="button"
                    class="asa"
                    aria-label={`Mover a ${nombre}, posición ${i + 1} de ${orden.length}. Usa las flechas arriba y abajo.`}
                    onKeyDown={(e) => {
                      const paso = { ArrowUp: -1, ArrowDown: 1 }[e.key];
                      if (!paso) return;
                      e.preventDefault();
                      tienda.actuar((q) => L.reordenar(q, mover(q.turno.orden, id, i + paso)));
                    }}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setElegido(null);
                      setArrastre({ id, orden: p.turno.orden });
                    }}
                    onPointerMove={(e) => {
                      if (!arrastre) return;
                      const filas = [...lista.current!.children];
                      const encima = filas.filter((f) => {
                        const r = f.getBoundingClientRect();
                        return e.clientY > r.top + r.height / 2;
                      }).length;
                      const desde = arrastre.orden.indexOf(id);
                      const destino = encima > desde ? encima - 1 : encima;
                      if (destino !== desde) setArrastre({ id, orden: mover(arrastre.orden, id, destino) });
                    }}
                    onPointerUp={() => {
                      if (arrastre) tienda.actuar((q) => L.reordenar(q, arrastre.orden));
                      setArrastre(null);
                    }}
                    onPointerCancel={() => setArrastre(null)}
                  >
                    <Icono nombre="arrastrar" />
                  </button>
                )}
              </div>
              {abierto && (
                <div class="acciones-jugador">
                  {usaTurnos && juega && !enTurno && (
                    <button type="button" onClick={() => tienda.actuar((q) => L.elegirTurno(q, id))}>
                      Darle el turno
                    </button>
                  )}
                  {juega ? (
                    <>
                      <button type="button" onClick={() => poner("eliminado")}>
                        {enEquipo ? "Eliminar al equipo" : "Eliminar"}
                      </button>
                      <button type="button" onClick={() => tienda.actuar((q) => L.retirarJugador(q, id))}>
                        Se retira
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => tienda.actuar((q) => L.volverJugador(q, id))}>
                      Vuelve a jugar
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {usaTurnos && (
        <div class="pareja">
          <button type="button" class="secundario" onClick={() => tienda.actuar(L.sortearTurno)}>
            Sortear turno
          </button>
          <button type="button" class="secundario" onClick={() => tienda.actuar(L.barajarOrden)}>
            Barajar orden
          </button>
        </div>
      )}
      <button type="button" class="secundario" disabled={lleno} onClick={() => setVista("agregar")}>
        {lleno ? "La partida está completa" : "Añadir a alguien"}
      </button>
    </Hoja>
  );
}

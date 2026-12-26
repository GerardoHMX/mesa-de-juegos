import type { Competidor, Id, Jugador } from "../datos/tipos";
import { LISTA } from "../estado";
import { nuevoId } from "../logica/azar";
import { COLORES } from "../logica/jugadores";
import { Avatar } from "./Avatar";
import { Segmento } from "./Controles";
import { useTienda } from "../estado";

export interface Equipo {
  id: Id;
  nombre: string;
  color: string;
}

const MAX_EQUIPOS = 6;
const nuevo = (i: number): Equipo => ({ id: nuevoId(), nombre: "", color: COLORES[i % COLORES.length]!.valor });
export const equiposNuevos = () => [nuevo(0), nuevo(1)];

/** Reparte por turno a quien no se haya movido. Sin nombre, el equipo toma el de sus integrantes. */
export function armarEquipos(
  equipos: readonly Equipo[],
  asignados: Record<Id, number>,
  jugadores: readonly Jugador[],
): Competidor[] {
  const de = (j: Jugador, i: number) => {
    const elegido = asignados[j.id];
    return elegido !== undefined && elegido < equipos.length ? elegido : i % equipos.length;
  };
  return equipos.map((e, n) => {
    const suyos = jugadores.filter((j, i) => de(j, i) === n);
    const nombre = e.nombre.trim() || LISTA.format(suyos.map((j) => j.nombre)) || `Equipo ${n + 1}`;
    return { id: e.id, color: e.color, nombre, jugadores: suyos.map((j) => j.id) };
  });
}

export function CamposEquipos({ equipos, armados, total, alCambiar, alMover }: {
  equipos: Equipo[];
  armados: Competidor[];
  total: number;
  alCambiar: (e: Equipo[]) => void;
  alMover: (jugador: Id, equipo: number) => void;
}) {
  const tienda = useTienda();
  const cambiar = (i: number, cambios: Partial<Equipo>) =>
    alCambiar(equipos.map((e, k) => (k === i ? { ...e, ...cambios } : e)));
  const posibles = Math.min(MAX_EQUIPOS, Math.max(2, total));
  const siguienteColor = (color: string) => {
    const i = COLORES.findIndex((c) => c.valor === color);
    const usados = equipos.map((e) => e.color);
    for (let k = 1; k <= COLORES.length; k++) {
      const c = COLORES[(i + k) % COLORES.length]!.valor;
      if (!usados.includes(c)) return c;
    }
    return color;
  };
  return (
    <>
      {posibles > 2 && (
        <Segmento
          titulo="Número de equipos"
          valor={equipos.length}
          opciones={Array.from({ length: posibles - 1 }, (_, i) => ({ valor: i + 2, texto: String(i + 2) }))}
          alCambiar={(n) => alCambiar(Array.from({ length: n }, (_, i) => equipos[i] ?? nuevo(i)))}
        />
      )}
      <div class="equipos">
        <p>Toca a alguien para pasarlo al equipo siguiente.</p>
        {equipos.map((e, i) => (
          <section key={e.id} style={{ borderColor: e.color }}>
            <div class="equipo-nombre">
              <button
                type="button"
                class="color-equipo"
                style={{ background: e.color }}
                aria-label={`Cambiar el color del equipo ${i + 1}`}
                onClick={() => cambiar(i, { color: siguienteColor(e.color) })}
              />
              <label class="campo">
                <span class="oculto">Nombre del equipo {i + 1}</span>
                <input
                  type="text"
                  maxLength={24}
                  autoComplete="off"
                  placeholder={`Nombre del equipo ${i + 1}`}
                  value={e.nombre}
                  onInput={(ev) => cambiar(i, { nombre: ev.currentTarget.value })}
                />
              </label>
            </div>
            <div class="fichas">
              {armados[i]!.jugadores.map((id) => {
                const j = tienda.jugador(id)!;
                return (
                  <button key={id} type="button" onClick={() => alMover(id, (i + 1) % equipos.length)}>
                    <Avatar jugador={j} tam={30} />
                    {j.nombre}
                  </button>
                );
              })}
              {armados[i]!.jugadores.length === 0 && <p>Sin nadie todavía</p>}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

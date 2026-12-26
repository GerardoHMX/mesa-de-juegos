import { useState } from "preact/hooks";
import type { Anotacion, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { corregir } from "../logica/partida";
import { AvatarDe } from "./Avatar";
import { Hoja } from "./Hoja";
import { EntradaPuntos, numero } from "./Marcador";

export function PanelHistorial({ partida: p, alCerrar }: { partida: Partida; alCerrar: () => void }) {
  const tienda = useTienda();
  const [editada, setEditada] = useState<Anotacion>();
  const nombre = (a: Anotacion) => p.participantes.find((x) => x.id === a.participanteId)!;
  if (editada)
    return (
      <EntradaPuntos
        key={editada.id}
        nombre={`Mano ${editada.mano}, ${nombre(editada).nombre}`}
        inicial={editada.puntos}
        alCerrar={() => setEditada(undefined)}
        alGuardar={(n) => {
          tienda.actuar((q) => corregir(q, editada.id, n));
          setEditada(undefined);
        }}
      />
    );
  return (
    <Hoja key="lista" titulo="Historial" alCerrar={alCerrar}>
      {p.anotaciones.length === 0 ? (
        <p>Todavía no hay puntos anotados.</p>
      ) : (
        <>
          <p>Toca una mano para corregirla. Con 0 se quita.</p>
          <ol class="historial">
            {[...p.anotaciones].reverse().map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setEditada(a)}>
                  <small>Mano {a.mano}</small>
                  <AvatarDe id={nombre(a).jugadores[0]!} nombre={nombre(a).nombre} tam={32} />
                  <span>{nombre(a).nombre}</span>
                  <b>{a.puntos > 0 ? `+${a.puntos}` : numero(a.puntos)}</b>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </Hoja>
  );
}

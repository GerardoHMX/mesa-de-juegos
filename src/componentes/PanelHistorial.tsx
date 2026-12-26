import { useState } from "preact/hooks";
import type { Anotacion, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { corregir, type Mano, manos } from "../logica/partida";
import { AvatarParticipante } from "./Avatar";
import { Hoja } from "./Hoja";
import { EntradaPuntos, numero } from "./Marcador";
import { PanelMano } from "./PanelMano";

export function PanelHistorial({ partida: p, alCerrar }: { partida: Partida; alCerrar: () => void }) {
  const tienda = useTienda();
  const [editada, setEditada] = useState<Anotacion>();
  const [mano, setMano] = useState<Mano>();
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
  if (mano) return <PanelMano key={mano.numero} partida={p} mano={mano} alCerrar={() => setMano(undefined)} />;
  const porManos = manos(p).reverse();
  const quien = (id: string) => p.participantes.find((x) => x.id === id)!;
  return (
    <Hoja key="lista" titulo="Historial" alCerrar={alCerrar}>
      {p.anotaciones.length === 0 ? (
        <p>Todavía no hay puntos anotados.</p>
      ) : porManos.length > 0 ? (
        <>
          <p>Toca una mano para corregirla o quitarla.</p>
          <ol class="historial">
            {porManos.map((m) => (
              <li key={m.numero}>
                <button type="button" onClick={() => setMano(m)}>
                  <small>Mano {m.numero}</small>
                  <AvatarParticipante x={quien(m.ganador)} tam={32} />
                  <span>
                    {quien(m.ganador).nombre}
                    <small>
                      {Object.entries(m.restos)
                        .map(([id, n]) => `${quien(id).nombre} ${n}`)
                        .join(", ")}
                    </small>
                  </span>
                  <b>+{Object.values(m.restos).reduce((a, b) => a + b, 0)}</b>
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          <p>Toca una mano para corregirla. Con 0 se quita.</p>
          <ol class="historial">
            {[...p.anotaciones].reverse().map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setEditada(a)}>
                  <small>Mano {a.mano}</small>
                  <AvatarParticipante x={nombre(a)} tam={32} />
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

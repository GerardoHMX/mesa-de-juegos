import { useState } from "preact/hooks";
import type { Id, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { anotarMano, corregirMano, type Mano, quitarMano } from "../logica/partida";
import { AvatarParticipante } from "./Avatar";
import { BorrarConAviso, Numero } from "./Controles";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";

/** Quién ganó la mano y qué les quedó a los demás. Con `mano`, corrige una ya anotada. */
export function PanelMano({ partida: p, mano, alCerrar }: { partida: Partida; mano?: Mano; alCerrar: () => void }) {
  const tienda = useTienda();
  const [ganador, setGanador] = useState<Id | undefined>(mano?.ganador);
  const [restos, setRestos] = useState<Record<Id, number | undefined>>(mano?.restos ?? {});
  const juegan = p.participantes.filter((x) =>
    mano ? x.id === mano.ganador || x.id in mano.restos : x.estado === "activo",
  );
  const otros = juegan.filter((x) => x.id !== ganador);
  const falta = otros.find((x) => restos[x.id] === undefined);
  const suma = otros.reduce((n, x) => n + (restos[x.id] ?? 0), 0);
  const nombre = juegan.find((x) => x.id === ganador)?.nombre;
  const numero = mano?.numero ?? (p.anotaciones.at(-1)?.mano ?? 0) + 1;

  return (
    <Hoja titulo={`Mano ${numero}`} alCerrar={alCerrar}>
      <form
        class="formulario"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ganador || falta) return;
          const limpios = Object.fromEntries(otros.map((x) => [x.id, restos[x.id]!]));
          tienda.actuar((q) =>
            mano ? corregirMano(q, { numero, ganador, restos: limpios }) : anotarMano(q, ganador, limpios),
          );
          alCerrar();
        }}
      >
        <fieldset class="grupo">
          <legend>¿Quién ganó la mano?</legend>
          <div class="opciones">
            {juegan.map((x) => (
              <label key={x.id}>
                <input type="radio" name="ganador" checked={ganador === x.id} onChange={() => setGanador(x.id)} />
                <AvatarParticipante x={x} tam={36} />
                <span>{x.nombre}</span>
                <Icono nombre="marcado" grosor={3} />
              </label>
            ))}
          </div>
        </fieldset>
        {ganador && (
          <fieldset class="grupo">
            <legend>Puntos que les quedaron</legend>
            {otros.map((x) => (
              <Numero
                key={x.id}
                texto={x.nombre}
                valor={restos[x.id]}
                alCambiar={(v) => setRestos((r) => ({ ...r, [x.id]: v }))}
              />
            ))}
          </fieldset>
        )}
        {ganador && !falta && (
          <p class="nota" role="status">
            {nombre} suma {suma} a favor.
          </p>
        )}
        <button type="submit" class="principal" disabled={!ganador || !!falta}>
          {!ganador ? "Elige quién ganó" : falta ? `Faltan los puntos de ${falta.nombre}` : mano ? "Guardar la mano" : "Anotar la mano"}
        </button>
      </form>
      {mano && (
        <BorrarConAviso
          texto="Quitar la mano"
          pregunta={`¿Quitar la mano ${numero}?`}
          confirmar="Quitar"
          alBorrar={() => {
            tienda.actuar((q) => quitarMano(q, numero));
            alCerrar();
          }}
        />
      )}
    </Hoja>
  );
}

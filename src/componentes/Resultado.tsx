import { useLayoutEffect, useRef } from "preact/hooks";
import type { Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { totales } from "../logica/partida";
import { AvatarDe } from "./Avatar";
import { Icono } from "./Iconos";
import { numero } from "./Marcador";

const lista = new Intl.ListFormat("es", { type: "conjunction" });

export function TablaPuestos({ partida: p, puestos }: { partida: Partida; puestos: string[][] }) {
  const suma = totales(p);
  let puesto = 1;
  return (
    <ol class="puestos">
      {puestos.flatMap((grupo) => {
        const este = puesto;
        puesto += grupo.length;
        return grupo.map((id) => {
          const x = p.participantes.find((y) => y.id === id)!;
          return (
            <li key={id}>
              <b>{este}.º</b>
              <AvatarDe id={x.jugadores[0]!} nombre={x.nombre} tam={36} />
              <span>{x.nombre}</span>
              {p.config.tipo === "puntos" && <output>{numero(suma.get(id)!)}</output>}
            </li>
          );
        });
      })}
    </ol>
  );
}

export function Resultado({ partida: p }: { partida: Partida }) {
  const tienda = useTienda();
  const raiz = useRef<HTMLDivElement>(null);
  // La lista podía estar desplazada: el resultado se ve desde arriba.
  useLayoutEffect(() => raiz.current?.closest("section[role=tabpanel]")?.scrollTo(0, 0), []);
  const { puestos, empate } = p.resultado!;
  const primeros = (puestos[0] ?? []).map((id) => p.participantes.find((x) => x.id === id)!);
  const nombres = lista.format(primeros.map((x) => x.nombre));
  return (
    <div ref={raiz} class="marcador">
      <section class="panel resultado" aria-live="polite">
        <div class="ganadores">
          {!empate && <Icono nombre="corona" grosor={2} />}
          <div>
            {primeros.slice(0, 4).map((x) => (
              <AvatarDe key={x.id} id={x.jugadores[0]!} nombre={x.nombre} tam={!empate ? 104 : primeros.length > 2 ? 56 : 72} />
            ))}
          </div>
        </div>
        <h2>{empate ? "Empate" : `¡Ganó ${nombres}!`}</h2>
        {empate && <p>{nombres}</p>}
        {(puestos.length > 1 || p.config.tipo === "puntos") && <TablaPuestos partida={p} puestos={puestos} />}
        {tienda.estados.length > 0 && (
          <button type="button" class="enlace" onClick={() => tienda.deshacer()}>
            Volver a la partida
          </button>
        )}
      </section>
    </div>
  );
}

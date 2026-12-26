import { useLayoutEffect, useRef } from "preact/hooks";
import type { Competidor, Partida } from "../datos/tipos";
import { LISTA, useTienda } from "../estado";
import { favorYContra, totales } from "../logica/partida";
import { AvatarParticipante } from "./Avatar";
import { Icono } from "./Iconos";
import { numero } from "./Marcador";
import type { AbrirPanel } from "./paneles";
import { TarjetaSerie } from "./Series";
import { TablaJuego } from "./TablaJuego";

/** "Ganó Ana" o, si el equipo se llama como sus integrantes, "Ganaron Ana y Luis". */
export function useTextoGanador() {
  const tienda = useTienda();
  return (xs: Pick<Competidor, "nombre" | "jugadores">[]) => {
    const varios = xs.length > 1 || (xs[0]!.jugadores.length > 1 && xs[0]!.nombre === tienda.integrantes(xs[0]!));
    return `${varios ? "Ganaron" : "Ganó"} ${LISTA.format(xs.map((x) => x.nombre))}`;
  };
}

export function TablaPuestos({ partida: p, puestos }: { partida: Partida; puestos: string[][] }) {
  const suma = totales(p);
  const fyc = favorYContra(p);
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
              <AvatarParticipante x={x} tam={36} />
              <span>
                {x.nombre}
                {fyc && <small>{p.config.gana === "mas" ? `${fyc.get(id)!.contra} en contra` : `${fyc.get(id)!.favor} a favor`}</small>}
              </span>
              {p.config.tipo === "puntos" && <output>{numero(suma.get(id)!)}</output>}
              {p.patrimonios?.[id] !== undefined && <output>{p.patrimonios[id]!.toLocaleString("es")}</output>}
            </li>
          );
        });
      })}
    </ol>
  );
}

export function Resultado({ partida: p, abrirPanel }: { partida: Partida; abrirPanel: AbrirPanel }) {
  const tienda = useTienda();
  const textoGanador = useTextoGanador();
  const serie = tienda.serie(p.serieId);
  const raiz = useRef<HTMLDivElement>(null);
  // La lista podía estar desplazada: el resultado se ve desde arriba.
  useLayoutEffect(() => raiz.current?.closest("section[role=tabpanel]")?.scrollTo(0, 0), []);
  const { puestos, empate } = p.resultado!;
  const primeros = (puestos[0] ?? []).map((id) => p.participantes.find((x) => x.id === id)!);
  const nombres = LISTA.format(primeros.map((x) => x.nombre));
  const conTabla = puestos.length > 1 || p.config.tipo === "puntos";
  return (
    <div ref={raiz} class="marcador">
      <section class={`panel resultado ${conTabla ? "dos-columnas" : ""}`} aria-live="polite">
        <div class="celebracion">
          <div class="ganadores">
            {!empate && <Icono nombre="corona" grosor={2} />}
            <div>
              {primeros.slice(0, 4).map((x) => (
                <AvatarParticipante key={x.id} x={x} tam={!empate ? 104 : primeros.length > 2 ? 56 : 72} />
              ))}
            </div>
          </div>
          <h2>{empate ? "Empate" : `¡${textoGanador(primeros)}!`}</h2>
          {empate && !conTabla && <p>{nombres}</p>}
        </div>
        {conTabla && <TablaPuestos partida={p} puestos={puestos} />}
      </section>
      {serie && <TarjetaSerie serie={serie} abrirPanel={abrirPanel} conAcciones={false} />}
      {p.participantes.length > 1 && (
        <section class="panel tarjeta">
          <h2>Tabla de {p.juegoNombre}</h2>
          <TablaJuego
            partidas={tienda.terminadas.filter((x) => x.juegoId === p.juegoId)}
            solo={p.participantes.flatMap((x) => x.jugadores)}
          />
        </section>
      )}
    </div>
  );
}

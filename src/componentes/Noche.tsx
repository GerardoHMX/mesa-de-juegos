import { useState } from "preact/hooks";
import type { Id, Noche as DatosNoche, Partida } from "../datos/tipos";
import { LISTA, useTienda } from "../estado";
import type { Clasificacion } from "../logica/noches";
import { comparar, type FilaNoche, partidasDeNoche } from "../logica/noches";
import { AvatarDe } from "./Avatar";
import { CompartirImagen } from "./CompartirImagen";
import { Icono } from "./Iconos";
import { InsigniaJuego } from "./Juegos";
import type { AbrirPanel } from "./paneles";
import { METODO, TarjetaSerie } from "./Series";
import { decimal } from "./TablaJuego";

const DIA = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" });
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const DIA_CON_ANO = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric" });
export const fecha = (ms: number) =>
  (new Date(ms).getFullYear() === new Date().getFullYear() ? DIA : DIA_CON_ANO).format(ms).replace(",", "");
export const fechaInicial = (ms: number) => mayuscula(fecha(ms));

export const tituloNoche = (n: DatosNoche) => n.nombre?.trim() || `Jornada del ${fecha(n.inicio)}`;

export function useGanadoresNoche() {
  const tienda = useTienda();
  return ({ ganadores, pendiente, metodo }: Clasificacion) => {
    if (ganadores.length === 0) return "Sin victorias todavía";
    const nombres = LISTA.format(ganadores.map((id) => tienda.jugador(id)?.nombre ?? "?"));
    if (pendiente) return `Empate en cabeza: ${nombres}`;
    return `${ganadores.length > 1 ? "Ganan" : "Gana"} ${nombres}${metodo ? `, ${METODO[metodo]}` : ""}`;
  };
}

/** "2 victorias, 1 empate". */
export const textoBalance = ({ victorias: v, empates: e }: Pick<FilaNoche, "victorias" | "empates">) =>
  `${v === 1 ? "1 victoria" : `${v} victorias`}${e ? `, ${e === 1 ? "1 empate" : `${e} empates`}` : ""}`;

/** Quién ganó, en pocas palabras. */
export function desenlace(p: Partida): string {
  const primeros = p.resultado?.puestos[0] ?? [];
  const nombres = LISTA.format(primeros.map((id) => p.participantes.find((x) => x.id === id)?.nombre ?? "?"));
  return p.resultado?.empate ? `Empate: ${nombres}` : `Ganó: ${nombres}`;
}

export const FilaPartida = ({ partida: p, detalle, alAbrir }: { partida: Partida; detalle: string; alAbrir?: (() => void) | undefined }) => {
  const contenido = (
    <>
      <InsigniaJuego id={p.juegoId} />
      <span>
        {p.juegoNombre}
        <small>{detalle}</small>
      </span>
      {alAbrir && <Icono nombre="avanzar" />}
    </>
  );
  return (
    <li>
      {alAbrir ? (
        <button type="button" onClick={alAbrir}>
          {contenido}
        </button>
      ) : (
        <div class="fila-lista">{contenido}</div>
      )}
    </li>
  );
};

const PAPEL: Record<Partida["papel"], string> = { normal: "", ronda: "Ronda", final: "Final", desempate: "Desempate" };

/** Clasificación de una noche. Sin `noche` muestra la que está abierta. */
export function Noche({ noche, alCerrar, abrirPanel, verPartida }: {
  noche?: DatosNoche;
  alCerrar: () => void;
  abrirPanel: AbrirPanel;
  verPartida?: (id: Id) => void;
}) {
  const tienda = useTienda();
  const textoGanadores = useGanadoresNoche();
  const [compartiendo, setCompartiendo] = useState(false);
  const n = noche ?? tienda.noche;
  if (!n)
    return (
      <>
        <p>No hay ninguna jornada abierta. Empieza sola con la próxima partida.</p>
        <button type="button" class="principal" onClick={() => abrirPanel({ tipo: "nueva" })}>
          Nueva partida
        </button>
      </>
    );
  const c = tienda.clasificacion(n);
  const partidas = partidasDeNoche(n, tienda.terminadas).reverse();
  const abierta = n.estado === "abierta";
  const enCurso = tienda.partida?.estado === "activa";
  const series = noche ? [] : tienda.seriesAbiertas;

  return (
    <>
      <label class="campo">
        <span class="oculto">Nombre de la jornada</span>
        <input
          type="text"
          maxLength={40}
          autoComplete="off"
          placeholder={`Jornada del ${fecha(n.inicio)}`}
          value={n.nombre ?? ""}
          onInput={(e) => tienda.guardarNoche({ ...n, nombre: e.currentTarget.value })}
        />
      </label>
      <div class="ganador-noche">
        {c.ganadores.length > 0 && !c.pendiente && <Icono nombre="corona" grosor={2} />}
        <strong role="status">{textoGanadores(c)}</strong>
      </div>
      {c.filas.length > 0 && (
        <ol class="puestos">
          {c.filas.map((f) => {
            const puesto = 1 + c.filas.filter((x) => comparar(x, f) < 0).length;
            const nombre = tienda.jugador(f.jugador)?.nombre ?? "?";
            return (
              <li key={f.jugador}>
                <b>{puesto}.º</b>
                <AvatarDe id={f.jugador} nombre={nombre} tam={38} />
                <span>
                  {nombre}
                  <small>{textoBalance(f)}</small>
                </span>
                <output>
                  {decimal(f.puntos)}
                  <small> puntos</small>
                </output>
              </li>
            );
          })}
        </ol>
      )}
      {partidas.length > 0 && (
        <>
          <p>Cada partida da de 0 a 100 puntos de competición, según el puesto.</p>
          <button type="button" class="secundario" onClick={() => setCompartiendo(true)}>
            Compartir como imagen
          </button>
        </>
      )}
      {compartiendo && <CompartirImagen noche={n} alCerrar={() => setCompartiendo(false)} />}
      {abierta && c.pendiente && !enCurso && (
        <div class="grupo-botones">
          <h3>Resolver el empate</h3>
          <button
            type="button"
            class="secundario"
            onClick={() => abrirPanel({ tipo: "nueva", previos: c.ganadores, papel: "desempate" })}
          >
            Jugar un desempate
          </button>
          <div class="pareja">
            <button type="button" class="secundario" onClick={() => tienda.decidirNoche(n.id, "sorteo")}>
              Sortearlo
            </button>
            <button type="button" class="secundario" onClick={() => tienda.decidirNoche(n.id, "compartido")}>
              Compartirlo
            </button>
          </div>
        </div>
      )}
      {series.map((s) => (
        <TarjetaSerie key={s.id} serie={s} abrirPanel={abrirPanel} conAcciones={!enCurso} />
      ))}
      {partidas.length > 0 && (
        <>
          <h3>Partidas</h3>
          <ul class="lista">
            {partidas.map((p) => (
              <FilaPartida
                key={p.id}
                partida={p}
                detalle={[PAPEL[p.papel], desenlace(p)].filter(Boolean).join(" · ")}
                alAbrir={verPartida && (() => verPartida(p.id))}
              />
            ))}
          </ul>
        </>
      )}
      {abierta && enCurso && (
        <>
          <p class="nota">Para cerrar la jornada, antes termina o guarda la partida en curso.</p>
          <div class="pareja">
            <button type="button" class="secundario" onClick={() => abrirPanel({ tipo: "guardar" })}>
              Guardarla
            </button>
            <button type="button" class="secundario" onClick={() => abrirPanel({ tipo: "terminar" })}>
              Terminarla
            </button>
          </div>
        </>
      )}
      {abierta && !enCurso && (
        <button
          type="button"
          class="principal"
          disabled={c.pendiente}
          onClick={() => {
            const texto = textoGanadores(c);
            tienda.cerrarNoche();
            tienda.avisar(c.ganadores.length ? `Jornada cerrada. ${texto}` : "Jornada cerrada");
            alCerrar();
          }}
        >
          {c.pendiente ? "Resuelve el empate para cerrar" : "Cerrar la jornada"}
        </button>
      )}
      {!abierta && !tienda.noche && (
        <button type="button" class="secundario" onClick={() => tienda.reabrirNoche(n.id)}>
          Volver a abrir esta jornada
        </button>
      )}
    </>
  );
}

import { useEffect, useState } from "preact/hooks";
import type { Juego, Jugador } from "../datos/tipos";
import { useTienda } from "../estado";
import { estadoAlmacenamiento } from "../plataforma/almacenamiento";
import { AjustesMesa } from "./AjustesMesa";
import { CopiaSeguridad } from "./CopiaSeguridad";
import { Avatar } from "./Avatar";
import { BorrarConAviso, Segmento } from "./Controles";
import { EliminarApp } from "./EliminarApp";
import { Estadisticas, FILTRO_INICIAL } from "./Estadisticas";
import { FormJugador } from "./FormJugador";
import { FichaPartida, Guardadas } from "./Guardadas";
import { GuiaInstalacion } from "./GuiaInstalacion";
import { Hoja } from "./Hoja";
import { Icono, type NombreIcono } from "./Iconos";
import { Juegos } from "./Juegos";
import { fecha, Noche } from "./Noche";
import type { AbrirPanel } from "./paneles";

interface Seccion {
  id: NombreIcono;
  nombre: string;
  color: string;
}

const SECCIONES: Seccion[] = [
  { id: "noche", nombre: "Jornada y clasificación", color: "#4b57d6" },
  { id: "guardadas", nombre: "Partidas guardadas", color: "#0b7f6d" },
  { id: "jugadores", nombre: "Jugadores frecuentes", color: "#d81e5b" },
  { id: "juegos", nombre: "Juegos y configuraciones", color: "#c25400" },
  { id: "estadisticas", nombre: "Estadísticas e historial", color: "#0a66d8" },
  { id: "ajustes", nombre: "Ajustes", color: "#5a6072" },
  { id: "copia", nombre: "Copia de seguridad", color: "#0b7285" },
  { id: "instalar", nombre: "Instalar la app", color: "#16171b" },
];

const ELIMINAR: Seccion = { id: "eliminar", nombre: "Eliminar la app", color: "#c4162f" };
export const enMegas = (bytes: number) =>
  bytes < 52_429 ? "menos de 0,1 MB" : `${(bytes / 1_048_576).toLocaleString("es", { maximumFractionDigits: 1 })} MB`;
const PAGINA_WEB = "./descargar/";

function EnlaceWeb() {
  const [sinConexion, setSinConexion] = useState(false);
  return (
    <li>
      <a
        href={PAGINA_WEB}
        target="_blank"
        rel="noopener"
        onClick={(e) => {
          // Sin conexión, la app instalada acabaría en una página de error.
          setSinConexion(!navigator.onLine);
          if (!navigator.onLine) e.preventDefault();
        }}
      >
        <span class="insignia" style={{ background: "#7a3fc9" }}>
          <Icono nombre="web" />
        </span>
        <span role="status">{sinConexion ? "Necesitas conexión para abrirla" : "Página web y compartir"}</span>
        <Icono nombre="avanzar" />
      </a>
    </li>
  );
}

function Ajustes({ alEliminar }: { alEliminar: () => void }) {
  const tienda = useTienda();
  const [estado, setEstado] = useState<Awaited<ReturnType<typeof estadoAlmacenamiento>>>();
  const [fotos, setFotos] = useState<{ cuantas: number; bytes: number }>();
  const medir = () => {
    void estadoAlmacenamiento().then(setEstado);
    tienda.fotosTerminadas().then(setFotos, () => {});
  };
  useEffect(medir, []);
  return (
    <>
      <Segmento
        titulo="Tema"
        valor={tienda.ajustes.tema}
        opciones={[
          { valor: "sistema", texto: "Del sistema" },
          { valor: "claro", texto: "Claro" },
          { valor: "oscuro", texto: "Oscuro" },
        ]}
        alCambiar={(tema) => tienda.cambiarAjustes({ tema })}
      />
      <Segmento
        titulo="Vista del marcador"
        valor={tienda.ajustes.vistaMarcador}
        opciones={[
          { valor: "auto", texto: "Automática" },
          { valor: "amplia", texto: "Amplia" },
          { valor: "compacta", texto: "Compacta" },
        ]}
        alCambiar={(vistaMarcador) => tienda.cambiarAjustes({ vistaMarcador })}
      />
      <AjustesMesa />
      <dl class="datos">
        <div>
          <dt>Protección de los datos</dt>
          <dd>{estado ? (estado.protegido ? "Activada" : "No concedida por el navegador") : "…"}</dd>
        </div>
        {estado?.bytes != null && (
          <div>
            <dt>Espacio ocupado</dt>
            <dd>{enMegas(estado.bytes)}</dd>
          </div>
        )}
        <div>
          <dt>Versión</dt>
          <dd>{__VERSION__}</dd>
        </div>
      </dl>
      {fotos && fotos.cuantas > 0 && (
        <BorrarConAviso
          texto={`Borrar fotos de partidas terminadas (${enMegas(fotos.bytes)})`}
          pregunta={`¿Borrar ${fotos.cuantas === 1 ? "1 foto" : `${fotos.cuantas} fotos`}? Las partidas y sus resultados se conservan.`}
          confirmar="Borrar fotos"
          alBorrar={() =>
            tienda.borrarFotosTerminadas().then(
              () => tienda.avisar("Fotos borradas"),
              () => tienda.avisar("No se pudieron borrar las fotos"),
            ).finally(medir)
          }
        />
      )}
      <p>Los datos se guardan solo en este dispositivo.</p>
      <button type="button" class="secundario peligro" onClick={alEliminar}>
        <Icono nombre="eliminar" />
        Eliminar la app
      </button>
    </>
  );
}

function Jugadores({ editar }: { editar: (j: Jugador | "nuevo") => void }) {
  const { visibles } = useTienda();
  return (
    <>
      {visibles.length === 0 && <p>Añade a quienes suelen jugar. Después los pondrás en cada partida con un toque.</p>}
      <ul class="lista">
        {visibles.map((j) => (
          <li key={j.id}>
            <button type="button" onClick={() => editar(j)}>
              <Avatar jugador={j} tam={44} />
              <span>{j.nombre}</span>
              <Icono nombre="avanzar" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" class="principal" onClick={() => editar("nuevo")}>
        <Icono nombre="mas" />
        Nuevo jugador
      </button>
    </>
  );
}

export function Menu({ alCerrar, abrirPanel, inicial }: {
  alCerrar: () => void;
  abrirPanel: AbrirPanel;
  inicial?: NombreIcono;
}) {
  const tienda = useTienda();
  const [abierta, setAbierta] = useState(() => SECCIONES.find((s) => s.id === inicial));
  const [juego, setJuego] = useState<Juego>();
  const [jugador, setJugador] = useState<Jugador | "nuevo">();
  // Noches y partidas abiertas una sobre otra, para que Volver las recorra.
  const [ruta, setRuta] = useState<{ tipo: "noche" | "partida"; id: string }[]>([]);
  const [filtro, setFiltro] = useState(FILTRO_INICIAL);
  const visto = ruta.at(-1);
  const noche = visto?.tipo === "noche" ? tienda.noches.find((n) => n.id === visto.id) : undefined;
  const encontrada = visto?.tipo === "partida" ? tienda.buscar(visto.id) : undefined;
  // Al continuarla pasa a la mesa justo antes de cerrarse el menú.
  const partida = encontrada?.estado === "activa" ? undefined : encontrada;
  const atras = () => setRuta(ruta.slice(0, -1));
  const verPartida = (id: string) => setRuta([...ruta, { tipo: "partida", id }]);
  const nombreJugador = jugador === "nuevo" ? "Nuevo jugador" : jugador?.nombre;
  // El nombre de la noche se edita debajo: si cambiara el título, el campo perdería el foco.
  const titulo =
    (noche && `Jornada del ${fecha(noche.inicio)}`) ??
    partida?.juegoNombre ??
    (juego && (juego.nombre || "Juego nuevo")) ??
    nombreJugador ??
    abierta?.nombre ??
    "Menú";
  const volver = () => {
    if (ruta.length) atras();
    else if (juego) setJuego(undefined);
    else if (jugador) setJugador(undefined);
    else setAbierta(abierta === ELIMINAR ? SECCIONES.find((s) => s.id === "ajustes") : undefined);
  };
  return (
    <Hoja
      titulo={titulo}
      alCerrar={alCerrar}
      alVolver={abierta && volver}
    >
      {!abierta && (
        <ul class="lista">
          {SECCIONES.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => setAbierta(s)}>
                <span class="insignia" style={{ background: s.color }}>
                  <Icono nombre={s.id} />
                </span>
                <span>{s.nombre}</span>
                <Icono nombre="avanzar" />
              </button>
            </li>
          ))}
          <EnlaceWeb />
        </ul>
      )}
      {noche && <Noche noche={noche} alCerrar={alCerrar} abrirPanel={abrirPanel} verPartida={verPartida} />}
      {partida && <FichaPartida partida={partida} alCerrar={alCerrar} alVolver={atras} />}
      {!visto && abierta?.id === "noche" && (
        <Noche alCerrar={alCerrar} abrirPanel={abrirPanel} verPartida={verPartida} />
      )}
      {!visto && abierta?.id === "guardadas" && <Guardadas verPartida={verPartida} abrirPanel={abrirPanel} />}
      {!visto && abierta?.id === "estadisticas" && (
        <Estadisticas
          filtro={filtro}
          alFiltrar={setFiltro}
          verPartida={verPartida}
          verNoche={(id) => setRuta([{ tipo: "noche", id }])}
        />
      )}
      {abierta?.id === "juegos" && <Juegos editando={juego} editar={setJuego} />}
      {abierta?.id === "jugadores" &&
        (jugador ? (
          <FormJugador
            {...(jugador !== "nuevo" && { inicial: jugador })}
            alTerminar={() => setJugador(undefined)}
          />
        ) : (
          <Jugadores editar={setJugador} />
        ))}
      {abierta?.id === "copia" && <CopiaSeguridad alCerrar={alCerrar} />}
      {abierta?.id === "ajustes" && <Ajustes alEliminar={() => setAbierta(ELIMINAR)} />}
      {abierta === ELIMINAR && <EliminarApp alBorrarDatos={() => tienda.borrarDatos()} />}
      {abierta?.id === "instalar" && <GuiaInstalacion />}
    </Hoja>
  );
}

import { useEffect, useState } from "preact/hooks";
import { estadoAlmacenamiento } from "../plataforma/almacenamiento";
import { EliminarApp } from "./EliminarApp";
import { GuiaInstalacion } from "./GuiaInstalacion";
import { Hoja } from "./Hoja";
import { Icono, type NombreIcono } from "./Iconos";

interface Seccion {
  id: NombreIcono;
  nombre: string;
  color: string;
  vacio?: string;
}

const SECCIONES: Seccion[] = [
  { id: "noche", nombre: "Noche y clasificación", color: "#4b57d6", vacio: "Todavía no hay ninguna noche de juegos." },
  { id: "guardadas", nombre: "Partidas guardadas", color: "#0b7f6d", vacio: "Todavía no hay partidas guardadas." },
  { id: "jugadores", nombre: "Jugadores frecuentes", color: "#d81e5b", vacio: "Todavía no hay jugadores." },
  { id: "juegos", nombre: "Juegos y configuraciones", color: "#c25400", vacio: "Todavía no hay juegos configurados." },
  { id: "estadisticas", nombre: "Estadísticas e historial", color: "#0a66d8", vacio: "Las estadísticas aparecerán al terminar partidas." },
  { id: "ajustes", nombre: "Ajustes", color: "#5a6072" },
  { id: "copia", nombre: "Copia de seguridad", color: "#0b7285", vacio: "Todavía no hay datos que copiar." },
  { id: "instalar", nombre: "Instalar la app", color: "#16171b" },
];

const ELIMINAR: Seccion = { id: "eliminar", nombre: "Eliminar la app", color: "#c4162f" };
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
  const [estado, setEstado] = useState<Awaited<ReturnType<typeof estadoAlmacenamiento>>>();
  useEffect(() => void estadoAlmacenamiento().then(setEstado), []);
  return (
    <>
      <dl class="datos">
        <div>
          <dt>Tema</dt>
          <dd>El del sistema</dd>
        </div>
        <div>
          <dt>Protección de los datos</dt>
          <dd>{estado ? (estado.protegido ? "Activada" : "No concedida por el navegador") : "…"}</dd>
        </div>
        {estado?.bytes != null && (
          <div>
            <dt>Espacio ocupado</dt>
            <dd>{(estado.bytes / 1_048_576).toLocaleString("es", { maximumFractionDigits: 1 })} MB</dd>
          </div>
        )}
        <div>
          <dt>Versión</dt>
          <dd>{__VERSION__}</dd>
        </div>
      </dl>
      <p>Los datos se guardan solo en este dispositivo.</p>
      <button type="button" class="secundario peligro" onClick={alEliminar}>
        <Icono nombre="eliminar" />
        Eliminar la app
      </button>
    </>
  );
}

interface Props {
  alCerrar: () => void;
  alBorrarDatos: () => Promise<void>;
}

export function Menu({ alCerrar, alBorrarDatos }: Props) {
  const [abierta, setAbierta] = useState<Seccion>();
  return (
    <Hoja
      titulo={abierta?.nombre ?? "Menú"}
      alCerrar={alCerrar}
      alVolver={
        abierta &&
        (() =>
          setAbierta(abierta === ELIMINAR ? SECCIONES.find((s) => s.id === "ajustes") : undefined))
      }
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
      {abierta?.vacio && <p>{abierta.vacio}</p>}
      {abierta?.id === "ajustes" && <Ajustes alEliminar={() => setAbierta(ELIMINAR)} />}
      {abierta === ELIMINAR && <EliminarApp alBorrarDatos={alBorrarDatos} />}
      {abierta?.id === "instalar" && <GuiaInstalacion />}
    </Hoja>
  );
}

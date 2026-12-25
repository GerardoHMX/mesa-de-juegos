import { useEffect, useState } from "preact/hooks";
import { estadoAlmacenamiento } from "../plataforma/almacenamiento";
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

function Ajustes() {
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
    </>
  );
}

export function Menu({ alCerrar }: { alCerrar: () => void }) {
  const [abierta, setAbierta] = useState<Seccion>();
  return (
    <Hoja
      titulo={abierta?.nombre ?? "Menú"}
      alCerrar={alCerrar}
      alVolver={abierta && (() => setAbierta(undefined))}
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
        </ul>
      )}
      {abierta?.vacio && <p>{abierta.vacio}</p>}
      {abierta?.id === "ajustes" && <Ajustes />}
      {abierta?.id === "instalar" && <GuiaInstalacion />}
    </Hoja>
  );
}

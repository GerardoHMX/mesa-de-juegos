import { useState } from "preact/hooks";
import { detectarPlataforma, type Plataforma } from "../plataforma/instalacion";

const PASOS_APPLE = ["Mantén pulsado el icono de la app.", "Elige “Eliminar app” y confirma."];

const PASOS: Record<Plataforma, string[]> = {
  iphone: PASOS_APPLE,
  ipad: PASOS_APPLE,
  android: ["Mantén pulsado el icono de la app.", "Elige “Desinstalar” y confirma."],
  "mac-safari": [
    "En Finder, abre la carpeta Aplicaciones de tu usuario.",
    "Arrastra la app a la Papelera.",
  ],
  otro: ["Abre el menú de tres puntos en la ventana de la app.", "Elige “Desinstalar” y confirma."],
};

type Estado = "inicio" | "confirmar" | "borrando" | "borrado" | "fallo";

export function EliminarApp({ alBorrarDatos }: { alBorrarDatos: () => Promise<void> }) {
  const [estado, setEstado] = useState<Estado>("inicio");
  const borrar = () => {
    setEstado("borrando");
    alBorrarDatos().then(
      () => setEstado("borrado"),
      () => setEstado("fallo"),
    );
  };

  return (
    <>
      <h3>1. Borra tus datos</h3>
      {estado === "borrado" ? (
        <p role="status">Listo. Ya no queda ningún dato tuyo en la app.</p>
      ) : (
        <p>Se borrarán los jugadores, las partidas, las fotos y los ajustes de este dispositivo. Si quieres conservarlos, haz antes una copia de seguridad.</p>
      )}
      {estado === "fallo" && <p role="alert">No se pudieron borrar los datos. Inténtalo otra vez.</p>}
      {(estado === "inicio" || estado === "fallo") && (
        <button type="button" class="secundario peligro" onClick={() => setEstado("confirmar")}>
          Borrar mis datos
        </button>
      )}
      {(estado === "confirmar" || estado === "borrando") && (
        <>
          <p role="alert">
            <strong>¿Borrar todo? No se puede deshacer.</strong>
          </p>
          <button type="button" class="secundario peligro lleno" disabled={estado === "borrando"} onClick={borrar}>
            Sí, borrar todo
          </button>
          <button type="button" class="secundario" disabled={estado === "borrando"} onClick={() => setEstado("inicio")}>
            Cancelar
          </button>
        </>
      )}
      <h3>2. Quita la app</h3>
      <ol class="pasos">
        {PASOS[detectarPlataforma(navigator)].map((paso) => (
          <li key={paso}>{paso}</li>
        ))}
      </ol>
    </>
  );
}

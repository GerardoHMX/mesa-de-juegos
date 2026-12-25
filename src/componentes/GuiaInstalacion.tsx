import { useEffect, useState } from "preact/hooks";
import {
  alCambiarInstalable,
  detectarPlataforma,
  estaInstalada,
  instalar,
  type Plataforma,
} from "../plataforma/instalacion";

const PASOS_APPLE = [
  "Toca el botón Compartir. En algunos iPhone está dentro del botón de los tres puntos.",
  "Elige “Agregar a inicio” o “Añadir a pantalla de inicio”.",
  "Confirma y abre la app desde su icono nuevo.",
];

const PASOS: Record<Plataforma, string[]> = {
  iphone: ["Abre esta página en Safari.", ...PASOS_APPLE],
  ipad: ["Abre esta página en Safari.", ...PASOS_APPLE],
  android: [
    "Abre el menú de Chrome, el de los tres puntos.",
    "Elige “Instalar app” o “Agregar a la pantalla principal”.",
    "Confirma y abre la app desde su icono nuevo.",
  ],
  "mac-safari": [
    "En la barra de menús, abre Archivo.",
    "Elige “Agregar al Dock”.",
    "Abre la app desde el Dock.",
  ],
  otro: [
    "En Chrome o Edge, busca el icono de instalar en la barra de direcciones.",
    "Confirma y abre la app desde su icono nuevo.",
  ],
};

export function GuiaInstalacion() {
  const [instalable, setInstalable] = useState(false);
  useEffect(() => alCambiarInstalable(setInstalable), []);

  if (estaInstalada()) return <p>Ya estás usando la app instalada. No hace falta nada más.</p>;

  const plataforma = detectarPlataforma(navigator);
  const apple = plataforma === "iphone" || plataforma === "ipad";
  return (
    <>
      <p>
        Instálala antes de empezar: así se abre sin conexión y es más difícil que el navegador borre
        tus partidas.
        {apple && " En iPhone y iPad, los datos de Safari no pasan a la app instalada."}
      </p>
      {instalable ? (
        <button type="button" class="principal" onClick={instalar}>
          Instalar
        </button>
      ) : (
        <ol class="pasos">
          {PASOS[plataforma].map((paso) => (
            <li key={paso}>{paso}</li>
          ))}
        </ol>
      )}
    </>
  );
}

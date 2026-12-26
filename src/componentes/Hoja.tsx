import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { Icono } from "./Iconos";

interface Props {
  titulo: string;
  alCerrar: () => void;
  alVolver?: (() => void) | undefined;
  children: ComponentChildren;
}


/** Ventana sobre la app. `<dialog>` aporta el foco, Escape y el botón atrás de Android. */
export function Hoja({ titulo, alCerrar, alVolver, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const montada = useRef(false);
  const encabezado = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const dialogo = ref.current!;
    if (!dialogo.open) dialogo.showModal();
    montada.current = true;
    return () => {
      montada.current = false;
      dialogo.close();
    };
  }, []);

  useEffect(() => encabezado.current?.focus(), [titulo]);

  return (
    <dialog
      ref={ref}
      class="hoja"
      aria-labelledby="titulo-hoja"
      onCancel={(e) => {
        e.preventDefault();
        (alVolver ?? alCerrar)();
      }}
      // Chrome puede cerrar sin permitir cancelar: el estado no debe quedar abierto.
      // Al desmontar no se avisa: otra hoja puede haber ocupado su lugar.
      onClose={() => montada.current && alCerrar()}
      onClick={(e) => e.target === e.currentTarget && alCerrar()}
    >
      <div class="hoja-contenido">
        <header>
          {alVolver && (
            <button type="button" class="redondo" aria-label="Volver" onClick={alVolver}>
              <Icono nombre="volver" />
            </button>
          )}
          <h2 id="titulo-hoja" ref={encabezado} tabIndex={-1}>
            {titulo}
          </h2>
          <button type="button" class="redondo" aria-label="Cerrar" onClick={alCerrar}>
            <Icono nombre="cerrar" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

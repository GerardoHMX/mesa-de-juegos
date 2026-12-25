import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { registerSW } from "virtual:pwa-register";
import { Fondo } from "./componentes/Dibujos";
import { GuiaInstalacion } from "./componentes/GuiaInstalacion";
import { Hoja } from "./componentes/Hoja";
import { Icono } from "./componentes/Iconos";
import { Menu } from "./componentes/Menu";
import { Pantallas } from "./componentes/Pantallas";
import { type Almacen, ErrorAlmacen, type MotivoFallo } from "./datos/almacen";
import type { Ajustes, Pantalla } from "./datos/tipos";
import { estaInstalada } from "./plataforma/instalacion";

export const TEXTO_FALLO: Record<MotivoFallo, string> = {
  sin_espacio: "No queda espacio y no se pudo guardar. No cierres la app: libera espacio en el dispositivo.",
  version_posterior: "Hay datos de una versión más nueva. Recarga la app para actualizarla.",
  bloqueada: "La app está abierta en otra ventana. Cierra las demás y recarga.",
  no_disponible: "No se pueden guardar datos. Lo que hagas se perderá al cerrar la app.",
};

interface Props {
  almacen: Almacen | null;
  iniciales: Ajustes;
  fallo: MotivoFallo | null;
}

export function App({ almacen, iniciales, fallo: falloInicial }: Props) {
  const [ajustes, setAjustes] = useState(iniciales);
  const [fallo, setFallo] = useState(falloInicial);
  const [ventana, setVentana] = useState<"menu" | "partida" | "guia" | null>(
    iniciales.guiaInstalacionVista || estaInstalada() ? null : "guia",
  );
  const [hayVersionNueva, setHayVersionNueva] = useState(false);
  const actualizar = useRef<(recargar?: boolean) => Promise<void>>(undefined);
  const primeraVez = useRef(true);

  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    almacen?.guardarAjustes(ajustes).then(
      () => setFallo(null),
      (e) => setFallo(e instanceof ErrorAlmacen ? e.motivo : "no_disponible"),
    );
  }, [ajustes, almacen]);

  useEffect(() => {
    let alVolver: (() => void) | undefined;
    actualizar.current = registerSW({
      onNeedRefresh: () => setHayVersionNueva(true),
      onRegisteredSW: (_url, registro) => {
        // Una app instalada puede pasar días sin recargarse.
        alVolver = () => {
          if (document.visibilityState === "visible") registro?.update().catch(() => {});
        };
        document.addEventListener("visibilitychange", alVolver);
      },
    });
    return () => {
      if (alVolver) document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);

  const cambiarPantalla = useCallback(
    (ultimaPantalla: Pantalla) => setAjustes((a) => ({ ...a, ultimaPantalla })),
    [],
  );
  const cerrar = useCallback(() => setVentana(null), []);
  const cerrarGuia = useCallback(() => {
    setVentana(null);
    setAjustes((a) => ({ ...a, guiaInstalacionVista: true }));
  }, []);

  const borrarDatos = useCallback(async () => {
    if (!almacen) throw new ErrorAlmacen("no_disponible");
    await almacen.borrarTodo();
  }, [almacen]);

  return (
    <>
      <Fondo />
      <div class="app">
        <header class="cabecera">
          <h1>Mesa de Juegos</h1>
          <button type="button" class="redondo panel" aria-label="Menú" onClick={() => setVentana("menu")}>
            <Icono nombre="menu" />
          </button>
        </header>
        <Pantallas actual={ajustes.ultimaPantalla} alCambiar={cambiarPantalla} />
        <footer class="barra">
          {fallo && (
            <p class="aviso panel" role="alert">
              {TEXTO_FALLO[fallo]}
            </p>
          )}
          {hayVersionNueva && (
            <div class="aviso panel" role="status">
              <span>Hay una versión nueva.</span>
              <button type="button" onClick={() => actualizar.current?.(true)}>
                Actualizar
              </button>
            </div>
          )}
          <div class="acciones panel">
            <button type="button" class="principal" onClick={() => setVentana("partida")}>
              <Icono nombre="mas" />
              Nueva partida
            </button>
          </div>
        </footer>
      </div>
      {ventana === "menu" && <Menu alCerrar={cerrar} alBorrarDatos={borrarDatos} />}
      {ventana === "partida" && (
        <Hoja titulo="Nueva partida" alCerrar={cerrar}>
          <p>Esta versión es la base de la app. Todavía no se pueden crear partidas.</p>
        </Hoja>
      )}
      {ventana === "guia" && (
        <Hoja titulo="Instala la app" alCerrar={cerrarGuia}>
          <GuiaInstalacion />
          <button type="button" class="secundario" onClick={cerrarGuia}>
            Ahora no
          </button>
        </Hoja>
      )}
    </>
  );
}

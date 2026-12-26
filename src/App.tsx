import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { registerSW } from "virtual:pwa-register";
import { Azar } from "./componentes/Azar";
import { BarraPartida } from "./componentes/BarraPartida";
import { Fondo } from "./componentes/Dibujos";
import { PanelGuardar } from "./componentes/Guardadas";
import { GuiaInstalacion } from "./componentes/GuiaInstalacion";
import { Hoja } from "./componentes/Hoja";
import { Icono } from "./componentes/Iconos";
import { Inicio } from "./componentes/Inicio";
import { Marcador } from "./componentes/Marcador";
import { Menu } from "./componentes/Menu";
import { Noche } from "./componentes/Noche";
import { NuevaPartida } from "./componentes/NuevaPartida";
import { CompartirImagen } from "./componentes/CompartirImagen";
import { PanelHistorial } from "./componentes/PanelHistorial";
import { PanelMano } from "./componentes/PanelMano";
import { PanelMesa } from "./componentes/PanelMesa";
import { PanelTerminar } from "./componentes/PanelTerminar";
import { Pantallas } from "./componentes/Pantallas";
import { RelojDoble } from "./componentes/RelojDoble";
import { PanelSerie } from "./componentes/Series";
import { Sonidos } from "./componentes/Sonidos";
import { PanelTiempo, Vigilante } from "./componentes/Tiempo";
import type { Panel } from "./componentes/paneles";
import type { MotivoFallo } from "./datos/almacen";
import { aplazarCopia, tocaCopia } from "./datos/copia";
import type { Pantalla } from "./datos/tipos";
import { useTienda } from "./estado";
import { nombrePapel } from "./logica/series";
import { estaInstalada } from "./plataforma/instalacion";

export const TEXTO_FALLO: Record<MotivoFallo, string> = {
  sin_espacio: "No queda espacio y no se pudo guardar. No cierres la app: libera espacio en el dispositivo.",
  version_posterior: "Hay datos de una versión más nueva. Recarga la app para actualizarla.",
  bloqueada: "La app está abierta en otra ventana. Cierra las demás y recarga.",
  no_disponible: "No se pueden guardar datos. Lo que hagas se perderá al cerrar la app.",
};

export function App() {
  const tienda = useTienda();
  const { ajustes, partida, fallo, mensaje } = tienda;
  const [ventana, setVentana] = useState<"menu" | "copia" | "guia" | Panel | null>(
    ajustes.guiaInstalacionVista || estaInstalada() ? null : "guia",
  );
  const [hayVersionNueva, setHayVersionNueva] = useState(false);
  const actualizar = useRef<(recargar?: boolean) => Promise<void>>(undefined);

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
    (ultimaPantalla: Pantalla) => tienda.cambiarAjustes({ ultimaPantalla }),
    [tienda],
  );
  const cerrar = useCallback(() => setVentana(null), []);
  const cerrarGuia = useCallback(() => {
    setVentana(null);
    tienda.cambiarAjustes({ guiaInstalacionVista: true });
  }, [tienda]);
  const panel = typeof ventana === "object" ? ventana : null;
  const subtitulo =
    partida &&
    [
      nombrePapel(partida, tienda.serie(partida.serieId), tienda.terminadas),
      partida.config.tipo === "puntos" && partida.config.meta && `Meta de ${partida.config.meta}`,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <>
      <Fondo />
      <div class="app">
        <header class="cabecera">
          <h1>
            {partida?.juegoNombre ?? "Mesa de Juegos"}
            {subtitulo && <small>{subtitulo}</small>}
          </h1>
          <button type="button" class="redondo panel" aria-label="Menú" onClick={() => setVentana("menu")}>
            <Icono nombre="menu" />
          </button>
        </header>
        <Pantallas
          actual={ajustes.ultimaPantalla}
          alCambiar={cambiarPantalla}
          contenido={{
            marcador: partida ? (
              <Marcador key={partida.id} partida={partida} abrirPanel={setVentana} />
            ) : (
              <Inicio abrirPanel={setVentana} />
            ),
            azar: <Azar activo={ajustes.ultimaPantalla === "azar" && ventana === null} />,
            sonidos: <Sonidos />,
          }}
        />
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
          {!partida && tocaCopia(tienda.terminadas, ajustes.ultimaCopia, ajustes.copiaAplazada, Date.now()) && (
            <div class="aviso panel" role="status">
              <span>Llevas más de 30 días sin guardar una copia.</span>
              <span class="doble-boton">
                <button type="button" onClick={() => setVentana("copia")}>
                  Guardarla
                </button>
                <button type="button" onClick={() => tienda.cambiarAjustes({ copiaAplazada: aplazarCopia(Date.now()) })}>
                  Luego
                </button>
              </span>
            </div>
          )}
          {partida ? (
            <BarraPartida partida={partida} abrirPanel={setVentana} />
          ) : (
            <div class="acciones panel">
              <button type="button" class="principal" onClick={() => setVentana({ tipo: "nueva" })}>
                <Icono nombre="mas" />
                Nueva partida
              </button>
            </div>
          )}
        </footer>
      </div>
      {(ventana === "menu" || ventana === "copia") && (
        <Menu alCerrar={cerrar} abrirPanel={setVentana} {...(ventana === "copia" && { inicial: "copia" })} />
      )}
      {panel?.tipo === "nueva" && (
        <NuevaPartida alCerrar={cerrar} {...(panel.previos && { previos: panel.previos })} {...(panel.papel && { papel: panel.papel })} />
      )}
      {panel?.tipo === "noche" && (
        <Hoja titulo="Jornada" alCerrar={cerrar}>
          <Noche alCerrar={cerrar} abrirPanel={setVentana} />
        </Hoja>
      )}
      {panel?.tipo === "serie" && <PanelSerie id={panel.id} alCerrar={cerrar} abrirPanel={setVentana} />}
      {partida && panel?.tipo === "guardar" && <PanelGuardar partida={partida} alCerrar={cerrar} />}
      {partida && panel?.tipo === "mesa" && <PanelMesa partida={partida} alCerrar={cerrar} />}
      {partida && panel?.tipo === "compartir" && <CompartirImagen partida={partida} alCerrar={cerrar} />}
      {partida && panel?.tipo === "mano" && <PanelMano partida={partida} alCerrar={cerrar} />}
      {partida && panel?.tipo === "historial" && <PanelHistorial partida={partida} alCerrar={cerrar} />}
      {partida && panel?.tipo === "tiempo" && (
        <PanelTiempo partida={partida} alCerrar={cerrar} abrirPanel={setVentana} />
      )}
      {partida && panel?.tipo === "reloj" && (
        <RelojDoble partida={partida} alCerrar={cerrar} abrirPanel={setVentana} />
      )}
      <Vigilante />
      {partida && panel?.tipo === "terminar" && (
        <PanelTerminar partida={partida} alCerrar={cerrar} abrirPanel={setVentana} {...(panel.ganador && { ganador: panel.ganador })} />
      )}
      <div class={`mensaje ${mensaje ? "visible" : ""}`} role="status">
        {mensaje}
      </div>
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

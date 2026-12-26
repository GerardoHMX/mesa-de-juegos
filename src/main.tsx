import { render } from "preact";
import { App } from "./App";
import { type Almacen, ErrorAlmacen, type MotivoFallo } from "./datos/almacen";
import { abrirAlmacen } from "./datos/almacen-indexeddb";
import { type Ajustes, AJUSTES_INICIALES } from "./datos/tipos";
import { ContextoTienda, Tienda } from "./estado";
import "./estilos.css";
import { pedirPersistencia } from "./plataforma/almacenamiento";
import { prepararAudio } from "./plataforma/audio";
import { aplicarTema, prepararTema } from "./plataforma/tema";
import { prepararInstalacion } from "./plataforma/instalacion";

prepararInstalacion();
prepararAudio();
prepararTema();

async function arrancar() {
  let almacen: Almacen | null = null;
  let ajustes: Ajustes = AJUSTES_INICIALES;
  let fallo: MotivoFallo | null = null;
  const raiz = document.getElementById("app")!;
  try {
    almacen = await abrirAlmacen({
      // Otra ventana ha actualizado la base: esta debe recargar para usarla.
      alPerderConexion: () => location.reload(),
      alBloquearse: () => {
        raiz.textContent = "La app está abierta en otra ventana. Cierra las demás para continuar.";
      },
    });
    ajustes = { ...AJUSTES_INICIALES, ...(await almacen.leerAjustes()) };
  } catch (error) {
    // Sin almacén la app sigue abierta, con un aviso visible.
    fallo = error instanceof ErrorAlmacen ? error.motivo : "no_disponible";
  }
  aplicarTema(ajustes.tema);
  const tienda = new Tienda(almacen, ajustes, fallo);
  try {
    await tienda.cargar();
  } catch (error) {
    console.error(error);
    // No se han podido leer los datos: no se escribe encima de ellos.
    raiz.textContent = "No se pudieron leer tus datos. Cierra la app y vuelve a abrirla.";
    return;
  }
  raiz.textContent = "";
  render(
    <ContextoTienda.Provider value={tienda}>
      <App />
    </ContextoTienda.Provider>,
    raiz,
  );
  void pedirPersistencia();
}

void arrancar();

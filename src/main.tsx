import { render } from "preact";
import { App } from "./App";
import { type Almacen, ErrorAlmacen, type MotivoFallo } from "./datos/almacen";
import { abrirAlmacen } from "./datos/almacen-indexeddb";
import { type Ajustes, AJUSTES_INICIALES } from "./datos/tipos";
import "./estilos.css";
import { pedirPersistencia } from "./plataforma/almacenamiento";
import { prepararInstalacion } from "./plataforma/instalacion";

prepararInstalacion();

async function arrancar() {
  let almacen: Almacen | null = null;
  let ajustes: Ajustes = AJUSTES_INICIALES;
  let fallo: MotivoFallo | null = null;
  const raiz = document.getElementById("app")!;
  const pintar = () => render(<App almacen={almacen} iniciales={ajustes} fallo={fallo} />, raiz);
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
  raiz.textContent = "";
  pintar();
  void pedirPersistencia();
}

void arrancar();

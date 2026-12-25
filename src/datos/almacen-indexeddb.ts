import { type IDBPDatabase, openDB } from "idb";
import { type Almacen, type Colecciones, ErrorAlmacen, type NombreColeccion } from "./almacen";
import { MIGRACIONES, type Migracion } from "./migraciones";
import type { Ajustes } from "./tipos";

export const NOMBRE_BD = "mesa-de-juegos";
const CLAVE_AJUSTES = "ajustes";

interface Opciones {
  nombre?: string;
  migraciones?: readonly Migracion[];
  /** Otra pestaña o una versión nueva necesita la base; esta la ha soltado. */
  alPerderConexion?: () => void;
  /** Otra pestaña abierta impide actualizar la base. */
  alBloquearse?: () => void;
}

function traducir(error: unknown): ErrorAlmacen {
  if (error instanceof ErrorAlmacen) return error;
  const nombre = (error as { name?: string } | null)?.name;
  if (nombre === "QuotaExceededError") return new ErrorAlmacen("sin_espacio", error);
  if (nombre === "VersionError") return new ErrorAlmacen("version_posterior", error);
  return new ErrorAlmacen("no_disponible", error);
}

export async function abrirAlmacen(opciones: Opciones = {}): Promise<Almacen> {
  const migraciones = opciones.migraciones ?? MIGRACIONES;
  let bd: IDBPDatabase;
  let falloAlMigrar: unknown;
  try {
    bd = await openDB(opciones.nombre ?? NOMBRE_BD, migraciones.length, {
      async upgrade(base, desde, _hasta, tx) {
        try {
          for (const migrar of migraciones.slice(desde)) await migrar(base, tx as never);
        } catch (error) {
          // Sin esto quedaría una base a medio migrar.
          tx.done.catch(() => {});
          tx.abort();
          falloAlMigrar = error;
        }
      },
      blocked: () => opciones.alBloquearse?.(),
      blocking: (_actual, _nueva, evento) => {
        (evento.target as IDBDatabase).close();
        opciones.alPerderConexion?.();
      },
      terminated: () => opciones.alPerderConexion?.(),
    });
  } catch (error) {
    throw traducir(falloAlMigrar ?? error);
  }

  const intentar = async <T>(accion: () => Promise<T>): Promise<T> => {
    try {
      return await accion();
    } catch (error) {
      throw traducir(error);
    }
  };

  return {
    obtener: (coleccion, id) => intentar(() => bd.get(coleccion, id)),
    listar: (coleccion) => intentar(() => bd.getAll(coleccion)),
    guardar: <C extends NombreColeccion>(coleccion: C, dato: Colecciones[C]) =>
      intentar(async () => void (await bd.put(coleccion, dato))),
    borrar: (coleccion, id) => intentar(() => bd.delete(coleccion, id)),
    leerAjustes: () =>
      intentar(async () => ((await bd.get("ajustes", CLAVE_AJUSTES)) as Partial<Ajustes>) ?? {}),
    guardarAjustes: (ajustes) =>
      intentar(async () => void (await bd.put("ajustes", ajustes, CLAVE_AJUSTES))),
    borrarTodo: () =>
      intentar(async () => {
        const nombres = [...bd.objectStoreNames];
        const tx = bd.transaction(nombres, "readwrite");
        await Promise.all([...nombres.map((n) => tx.objectStore(n).clear()), tx.done]);
      }),
    cerrar: () => bd.close(),
  };
}

import { type IDBPDatabase, openDB } from "idb";
import { type Almacen, type Colecciones, ErrorAlmacen, type NombreColeccion, type Volcado } from "./almacen";
import { MIGRACIONES, type Migracion } from "./migraciones";
import type { Ajustes, EstadoAzar, Jugador } from "./tipos";

export const NOMBRE_BD = "mesa-de-juegos";
const CLAVE_AJUSTES = "ajustes";
const CLAVE_AZAR = "azar";

const COLECCIONES: NombreColeccion[] = ["jugadores", "juegos", "noches", "series", "partidas", "fotos", "deshacer"];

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
    guardarPartida: (partida, estados) =>
      intentar(async () => {
        const tx = bd.transaction(["partidas", "deshacer"], "readwrite");
        await Promise.all([
          tx.objectStore("partidas").put(partida),
          tx.objectStore("deshacer").put({ id: partida.id, estados }),
          tx.done,
        ]);
      }),
    cambiarFotos: (partida, nuevas, sobran) =>
      intentar(async () => {
        const tx = bd.transaction(["partidas", "fotos"], "readwrite");
        const fotos = tx.objectStore("fotos");
        await Promise.all([
          tx.objectStore("partidas").put(partida),
          ...nuevas.map((f) => fotos.put(f)),
          ...sobran.map((id) => fotos.delete(id)),
          tx.done,
        ]);
      }),
    borrarPartida: (partida) =>
      intentar(async () => {
        const tx = bd.transaction(["partidas", "deshacer", "fotos"], "readwrite");
        await Promise.all([
          tx.objectStore("partidas").delete(partida.id),
          tx.objectStore("deshacer").delete(partida.id),
          ...partida.fotos.map((f) => tx.objectStore("fotos").delete(f)),
          tx.done,
        ]);
      }),
    guardarJugador: (jugador, foto) =>
      intentar(async () => {
        const tx = bd.transaction(["jugadores", "fotos"], "readwrite");
        const jugadores = tx.objectStore("jugadores");
        const fotos = tx.objectStore("fotos");
        const anterior = ((await jugadores.get(jugador.id)) as Jugador | undefined)?.imagen;
        const actual = jugador.imagen?.tipo === "foto" ? jugador.imagen.fotoId : undefined;
        const sobra = anterior?.tipo === "foto" && anterior.fotoId !== actual;
        await Promise.all([
          jugadores.put(jugador),
          foto && fotos.put(foto),
          sobra && fotos.delete(anterior.fotoId),
          tx.done,
        ]);
      }),
    borrar: (coleccion, id) => intentar(() => bd.delete(coleccion, id)),
    leerAjustes: () =>
      intentar(async () => ((await bd.get("ajustes", CLAVE_AJUSTES)) as Partial<Ajustes>) ?? {}),
    guardarAjustes: (ajustes) =>
      intentar(async () => void (await bd.put("ajustes", ajustes, CLAVE_AJUSTES))),
    leerAzar: () => intentar(async () => (await bd.get("ajustes", CLAVE_AZAR)) as EstadoAzar | undefined),
    guardarAzar: (azar) => intentar(async () => void (await bd.put("ajustes", azar, CLAVE_AZAR))),
    leerTodo: () =>
      intentar(async () => {
        // Una sola lectura, para que los datos casen entre sí.
        const tx = bd.transaction([...COLECCIONES, "ajustes"]);
        const [listas, ajustes, azar] = await Promise.all([
          Promise.all(COLECCIONES.map(async (c) => [c, await tx.objectStore(c).getAll()] as const)),
          tx.objectStore("ajustes").get(CLAVE_AJUSTES) as Promise<Partial<Ajustes> | undefined>,
          tx.objectStore("ajustes").get(CLAVE_AZAR) as Promise<EstadoAzar | undefined>,
        ]);
        return { ...Object.fromEntries(listas), ajustes: ajustes ?? {}, ...(azar && { azar }) } as Volcado;
      }),
    sustituirTodo: (datos) =>
      intentar(async () => {
        const tx = bd.transaction([...COLECCIONES, "ajustes"], "readwrite");
        // Cualquier fallo anula la operación entera, y ese es el error que se comunica.
        const pedir = (r: Promise<unknown>) => void r.catch(() => {});
        try {
          for (const c of COLECCIONES) {
            const tienda = tx.objectStore(c);
            pedir(tienda.clear());
            for (const d of datos[c]) pedir(tienda.put(d));
          }
          const otros = tx.objectStore("ajustes");
          pedir(otros.clear());
          pedir(otros.put(datos.ajustes, CLAVE_AJUSTES));
          if (datos.azar) pedir(otros.put(datos.azar, CLAVE_AZAR));
          await tx.done;
        } catch (error) {
          // Un dato que no se puede guardar no debe dejar la mitad escrita.
          tx.done.catch(() => {});
          try {
            tx.abort();
          } catch {
            // Ya se había anulado sola.
          }
          throw error;
        }
      }),
    borrarTodo: () =>
      intentar(async () => {
        const nombres = [...bd.objectStoreNames];
        const tx = bd.transaction(nombres, "readwrite");
        await Promise.all([...nombres.map((n) => tx.objectStore(n).clear()), tx.done]);
      }),
    cerrar: () => bd.close(),
  };
}

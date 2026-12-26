import type { IDBPDatabase, IDBPTransaction } from "idb";

type Transaccion = IDBPTransaction<unknown, string[], "versionchange">;
export type Migracion = (bd: IDBPDatabase, tx: Transaccion) => void | Promise<void>;

/**
 * Cada elemento sube la base una versión: el primero lleva de 0 a 1.
 * Nunca se edita una migración ya publicada; se añade otra al final.
 */
export const MIGRACIONES: readonly Migracion[] = [
  (bd) => {
    for (const nombre of ["jugadores", "juegos", "noches", "series", "fotos"]) {
      bd.createObjectStore(nombre, { keyPath: "id" });
    }
    const partidas = bd.createObjectStore("partidas", { keyPath: "id" });
    partidas.createIndex("estado", "estado");
    partidas.createIndex("nocheId", "nocheId");
    bd.createObjectStore("ajustes");
  },
  (bd) => {
    bd.createObjectStore("deshacer", { keyPath: "id" });
  },
];

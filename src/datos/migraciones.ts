import type { IDBPDatabase, IDBPTransaction } from "idb";
import type { Noche, Partida } from "./tipos";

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
  async (_bd, tx) => {
    // Las partidas terminadas antes de existir las noches se agrupan por fecha.
    const partidas = tx.objectStore("partidas");
    const noches = new Map<string, Noche>();
    for (const p of (await partidas.getAll()) as Partida[]) {
      if (p.estado !== "terminada" || p.nocheId) continue;
      const cuando = p.terminadaEn ?? p.actualizadaEn;
      // Lo jugado de madrugada pertenece a la noche anterior.
      const dia = new Date(cuando - 6 * 3_600_000).toDateString();
      const noche = noches.get(dia) ?? { id: `antes-${p.id}`, estado: "cerrada", inicio: p.creadaEn, fin: cuando };
      noche.inicio = Math.min(noche.inicio, p.creadaEn);
      noche.fin = Math.max(noche.fin!, cuando);
      noches.set(dia, noche);
      await partidas.put({ ...p, nocheId: noche.id });
    }
    for (const n of noches.values()) await tx.objectStore("noches").put(n);
  },
];

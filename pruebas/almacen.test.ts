import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Almacen } from "../src/datos/almacen";
import { abrirAlmacen } from "../src/datos/almacen-indexeddb";
import { MIGRACIONES, type Migracion } from "../src/datos/migraciones";
import { AJUSTES_INICIALES, type Jugador } from "../src/datos/tipos";

const ana: Jugador = {
  id: "j1",
  nombre: "Ana",
  color: "#ff4f86",
  iniciales: 1,
  oculto: false,
  creadoEn: 1,
};

let nombre = "";
let n = 0;
const abiertos: Almacen[] = [];
const abrir = async (opciones: Parameters<typeof abrirAlmacen>[0] = {}) => {
  const almacen = await abrirAlmacen({ nombre, ...opciones });
  abiertos.push(almacen);
  return almacen;
};

beforeEach(() => {
  nombre = `prueba-${++n}`;
});
afterEach(() => {
  for (const a of abiertos.splice(0)) a.cerrar();
  vi.restoreAllMocks();
});

describe("almacén", () => {
  it("guarda, lista, cambia y borra", async () => {
    const a = await abrir();
    await a.guardar("jugadores", ana);
    await a.guardar("jugadores", { ...ana, nombre: "Anita" });
    expect(await a.listar("jugadores")).toEqual([{ ...ana, nombre: "Anita" }]);
    await a.borrar("jugadores", "j1");
    expect(await a.obtener("jugadores", "j1")).toBeUndefined();
  });

  it("conserva datos y ajustes al cerrar y volver a abrir", async () => {
    const a = await abrir();
    expect(await a.leerAjustes()).toEqual({});
    await a.guardar("jugadores", ana);
    await a.guardarAjustes({ ...AJUSTES_INICIALES, ultimaPantalla: "sonidos" });
    a.cerrar();
    const b = await abrir();
    expect(await b.obtener("jugadores", "j1")).toEqual(ana);
    expect((await b.leerAjustes()).ultimaPantalla).toBe("sonidos");
  });

  it("migra a una versión nueva sin perder datos", async () => {
    const a = await abrir();
    await a.guardar("jugadores", ana);
    a.cerrar();
    const segunda: Migracion = async (_bd, tx) => {
      const tienda = tx.objectStore("jugadores");
      for (const j of await tienda.getAll()) await tienda.put({ ...j, oculto: true });
    };
    const b = await abrir({ migraciones: [...MIGRACIONES, segunda] });
    expect(await b.obtener("jugadores", "j1")).toEqual({ ...ana, oculto: true });
  });

  it("actualiza la base publicada en la versión 0.2 y conserva los ajustes", async () => {
    const a = await abrir({ migraciones: MIGRACIONES.slice(0, 1) });
    await a.guardarAjustes({ ...AJUSTES_INICIALES, guiaInstalacionVista: true });
    a.cerrar();
    const b = await abrir();
    expect((await b.leerAjustes()).guiaInstalacionVista).toBe(true);
    expect(await b.listar("deshacer")).toEqual([]);
  });

  it("si una migración falla, deja los datos como estaban", async () => {
    const a = await abrir();
    await a.guardar("jugadores", ana);
    a.cerrar();
    const rota: Migracion = async (_bd, tx) => {
      await tx.objectStore("jugadores").clear();
      throw new Error("migración rota");
    };
    await expect(abrir({ migraciones: [...MIGRACIONES, rota] })).rejects.toMatchObject({
      name: "ErrorAlmacen",
    });
    const b = await abrir();
    expect(await b.listar("jugadores")).toEqual([ana]);
  });

  it("rechaza una base creada por una versión posterior", async () => {
    (await abrir({ migraciones: [...MIGRACIONES, () => {}] })).cerrar();
    await expect(abrir()).rejects.toMatchObject({ motivo: "version_posterior" });
  });

  it("suelta la base cuando otra pestaña necesita actualizarla", async () => {
    const alPerderConexion = vi.fn();
    await abrir({ alPerderConexion });
    await abrir({ migraciones: [...MIGRACIONES, () => {}] });
    expect(alPerderConexion).toHaveBeenCalledOnce();
  });

  it("borra todos los datos y se puede seguir usando", async () => {
    const a = await abrir();
    await a.guardar("jugadores", ana);
    await a.guardarAjustes(AJUSTES_INICIALES);
    await a.borrarTodo();
    expect(await a.listar("jugadores")).toEqual([]);
    expect(await a.leerAjustes()).toEqual({});
    await a.guardar("jugadores", ana);
    expect(await a.listar("jugadores")).toEqual([ana]);
  });

  it("distingue la falta de espacio", async () => {
    const a = await abrir();
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("lleno", "QuotaExceededError");
    });
    await expect(a.guardar("jugadores", ana)).rejects.toMatchObject({ motivo: "sin_espacio" });
  });
});

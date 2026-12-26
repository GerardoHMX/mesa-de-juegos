import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Almacen } from "../src/datos/almacen";
import { abrirAlmacen } from "../src/datos/almacen-indexeddb";
import { AJUSTES_INICIALES, type Jugador, type Partida } from "../src/datos/tipos";
import { MAX_DESHACER, Tienda } from "../src/estado";
import { JUEGOS_INCLUIDOS } from "../src/logica/juegos";
import * as L from "../src/logica/partida";

let nombre = "";
let n = 0;
let almacen: Almacen;
const abrir = async () => {
  almacen = await abrirAlmacen({ nombre });
  const t = new Tienda(almacen, AJUSTES_INICIALES);
  await t.cargar();
  return t;
};
const reabrir = async () => {
  // Una lectura posterior espera a que terminen las escrituras pendientes.
  await almacen.listar("partidas");
  almacen.cerrar();
  return abrir();
};
const [domino, , , monopoly] = JUEGOS_INCLUIDOS;
const gente = ["a", "b", "c", "d"].map((id) => ({ id, nombre: id }));

beforeEach(() => void (nombre = `estado-${++n}`));
afterEach(() => {
  almacen.cerrar();
  vi.restoreAllMocks();
});

it("deshacer 10 veces devuelve el estado exacto de 10 acciones antes", async () => {
  const t = await abrir();
  t.empezar(L.crearPartida(monopoly!, { ...monopoly!.config, tipo: "puntos" }, gente));
  t.actuar((p) => L.anotar(p, "a", 5));
  const antes = structuredClone(t.partida);
  const acciones: ((p: Partida) => Partida)[] = [
    L.pasarTurno,
    (p) => L.anotar(p, "b", -3),
    L.cambiarSentido,
    (p) => L.cambiarEstado(p, "c", "eliminado"),
    L.pasarTurno,
    L.repetirTurno,
    (p) => L.reordenar(p, ["d", "c", "b", "a"]),
    (p) => L.agregarJugador(p, { id: "z", nombre: "z" }),
    (p) => L.cambiarEstado(p, "a", "retirado"),
    (p) => L.terminar(p),
  ];
  for (const a of acciones) t.actuar(a);
  expect(t.partida!.estado).toBe("terminada");
  for (const _ of acciones) t.deshacer();
  expect(t.partida).toEqual(antes);
});

it("al reabrir sigue todo igual, también lo que se puede deshacer", async () => {
  let t = await abrir();
  t.empezar(L.crearPartida(domino!, domino!.config, gente));
  t.actuar((p) => L.anotar(p, "a", 25));
  t.actuar(L.pasarTurno);
  const { partida, estados } = structuredClone({ partida: t.partida, estados: t.estados });
  t = await reabrir();
  expect(t.partida).toEqual(partida);
  expect(t.estados).toEqual(estados);
  t.deshacer();
  t = await reabrir();
  expect([t.partida!.turno.actual, t.estados.length]).toEqual(["a", 1]);
});

it("una acción sin efecto no ocupa un paso, y la pila tiene límite", async () => {
  const t = await abrir();
  t.empezar(L.crearPartida(domino!, domino!.config, gente));
  t.actuar((p) => L.anotar(p, "a", 0));
  expect(t.estados).toHaveLength(0);
  for (let i = 0; i < MAX_DESHACER + 9; i++) t.actuar((p) => L.anotar(p, "a", 1));
  expect(t.estados).toHaveLength(MAX_DESHACER);
  expect(MAX_DESHACER).toBeGreaterThanOrEqual(50);
});

it("la terminada queda en el historial y la descartada desaparece", async () => {
  let t = await abrir();
  t.empezar(L.crearPartida(domino!, domino!.config, gente));
  t.actuar((p) => L.terminar(p));
  t.cerrarPartida();
  t.empezar(L.crearPartida(domino!, domino!.config, gente));
  t.descartarPartida();
  t = await reabrir();
  expect(t.partida).toBeNull();
  expect((await almacen.listar("partidas")).map((p) => p.estado)).toEqual(["terminada"]);
  expect(await almacen.listar("deshacer")).toEqual([]);
});

it("si no hay espacio avisa, conserva la partida y se recupera", async () => {
  const t = await abrir();
  t.empezar(L.crearPartida(domino!, domino!.config, gente));
  await vi.waitFor(async () => expect(await almacen.listar("partidas")).toHaveLength(1));
  const espia = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("lleno", "QuotaExceededError");
  });
  t.actuar((p) => L.anotar(p, "a", 5));
  await vi.waitFor(() => expect(t.fallo).toBe("sin_espacio"));
  expect(L.totales(t.partida!).get("a")).toBe(5);
  espia.mockRestore();
  t.cambiarAjustes({ ultimaPantalla: "azar" });
  await almacen.leerAjustes();
  expect(t.fallo).toBe("sin_espacio"); // Guardar otra cosa no quita el aviso.
  t.actuar((p) => L.anotar(p, "a", 5));
  await vi.waitFor(() => expect(t.fallo).toBeNull());
});

it("al cambiar la foto de un jugador se borra la anterior", async () => {
  const t = await abrir();
  const foto = (id: string) => ({ id, blob: new Blob(["x"]), ancho: 1, alto: 1, creadaEn: 1 });
  const j: Jugador = { id: "j", nombre: "Ana", color: "#000", iniciales: 1, oculto: false, creadoEn: 1 };
  t.guardarJugador({ ...j, imagen: { tipo: "foto", fotoId: "f1" } }, foto("f1"));
  t.guardarJugador({ ...j, imagen: { tipo: "foto", fotoId: "f2" } }, foto("f2"));
  await vi.waitFor(async () => expect((await almacen.listar("fotos")).map((f) => f.id)).toEqual(["f2"]));
  t.guardarJugador(j);
  await vi.waitFor(async () => expect(await almacen.listar("fotos")).toEqual([]));
});

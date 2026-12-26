import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import type { Almacen, Volcado } from "../src/datos/almacen";
import { abrirAlmacen } from "../src/datos/almacen-indexeddb";
import { combinar, leerCopia, tocaCopia } from "../src/datos/copia";
import { AJUSTES_INICIALES, type Foto, type Jugador, type Partida } from "../src/datos/tipos";
import { Tienda } from "../src/estado";
import { JUEGOS_INCLUIDOS } from "../src/logica/juegos";
import * as L from "../src/logica/partida";

const [domino] = JUEGOS_INCLUIDOS;
const jugador = (id: string, nombre: string): Jugador => ({ id, nombre, color: "#ff4f86", iniciales: 1, oculto: false, creadoEn: 1 });
const foto = (id: string, texto: string): Foto => ({ id, blob: new Blob([texto], { type: "image/jpeg" }), ancho: 4, alto: 3, creadaEn: 1 });
const abiertos: Almacen[] = [];
let n = 0;
const abrir = async () => {
  const almacen = await abrirAlmacen({ nombre: `copia-${++n}` });
  abiertos.push(almacen);
  const t = new Tienda(almacen, AJUSTES_INICIALES);
  await t.cargar();
  return { t, almacen };
};
/** Dos jugadores, una partida terminada con una foto y otra activa. */
const conDatos = async (ana = jugador("a", "Ana"), luis = jugador("b", "Luis")) => {
  const x = await abrir();
  const { t } = x;
  const gente = [ana, luis].map(({ id, nombre }) => ({ id, nombre }));
  t.guardarJugador(ana);
  t.guardarJugador(luis);
  t.empezar(L.crearPartida(domino!, domino!.config, gente));
  t.anotarPartida(t.partida!.id, { nota: "¡Qué partida!", nuevas: [foto(`f-${n}`, "foto de prueba")] });
  t.actuar((p) => L.anotar(p, ana.id, 100));
  t.actuar((p) => L.terminar(p));
  t.empezar(L.crearPartida(domino!, domino!.config, gente));
  t.actuar((p) => L.anotar(p, luis.id, 25));
  t.cambiarAjustes({ volumen: 35, tema: "oscuro" });
  return x;
};
const sinFotos = ({ fotos: _, ...v }: Volcado) => v;

afterEach(() => {
  for (const a of abiertos.splice(0)) a.cerrar();
  vi.restoreAllMocks();
});

it("reemplazar en otro dispositivo deja lo mismo: partidas, fotos y ajustes", async () => {
  const uno = await conDatos();
  const dos = await abrir();
  dos.t.guardarJugador(jugador("z", "Zoe"));
  await dos.t.restaurar(await leerCopia(await uno.t.hacerCopia()), "reemplazar");
  const [a, b] = [await uno.almacen.leerTodo(), await dos.almacen.leerTodo()];
  expect(sinFotos(b)).toEqual(sinFotos(a));
  expect(await b.fotos[0]!.blob.text()).toBe("foto de prueba");
  expect(b.fotos[0]!.blob.type).toBe("image/jpeg");
  expect(dos.t.partida!.anotaciones).toEqual(uno.t.partida!.anotaciones);
  expect(dos.t.terminadas).toEqual(uno.t.terminadas);
  expect(dos.t.ajustes).toMatchObject({ volumen: 35, tema: "oscuro" });
  dos.t.deshacer();
  expect(dos.t.partida!.anotaciones).toHaveLength(0);
});

it("un archivo dañado, cortado, ajeno o posterior se rechaza", async () => {
  const { t } = await conDatos();
  const bytes = new Uint8Array(await (await t.hacerCopia()).arrayBuffer());
  const motivo = (b: Uint8Array<ArrayBuffer>) => leerCopia(new Blob([b])).then(() => "bien", (e) => e.motivo);
  expect(await motivo(bytes)).toBe("bien");
  const con = (i: number, v: number) => Uint8Array.from(bytes, (x, k) => (k === i ? v : x));
  // Cabecera, tamaño, huella, datos y foto.
  for (const i of [0, 13, 20, 60, 400, bytes.length - 3]) expect(await motivo(con(i, bytes[i]! ^ 1)), `byte ${i}`).toBe("danada");
  expect(await motivo(bytes.slice(0, -1))).toBe("danada");
  expect(await motivo(bytes.slice(0, 30))).toBe("danada");
  expect(await motivo(new Uint8Array())).toBe("danada");
  expect(await motivo(Uint8Array.from([...bytes, 7]))).toBe("danada");
  expect(await motivo(con(11, 2))).toBe("posterior");
});

it("si falla la escritura, no cambia nada", async () => {
  const { t, almacen } = await conDatos();
  const antes = await almacen.leerTodo();
  const malo = { ...antes, jugadores: [], partidas: [{ sinId: true } as unknown as Partida] };
  await expect(almacen.sustituirTodo(malo)).rejects.toThrow();
  expect(sinFotos(await almacen.leerTodo())).toEqual(sinFotos(antes));
  expect(t.jugadores).toHaveLength(2);
});

it("combinar suma sin duplicar, y repetirlo no cambia nada", async () => {
  const uno = await conDatos();
  const dos = await conDatos(jugador("a2", " ana "), jugador("c", "Carla"));
  const copia = await leerCopia(await uno.t.hacerCopia());
  await dos.t.restaurar(copia, "combinar");
  const { t } = dos;
  expect(t.jugadores.map((j) => j.nombre).sort()).toEqual([" ana ", "Carla", "Luis"]);
  // La Ana de la copia es la de aquí, también dentro de sus partidas.
  const venida = t.terminadas.find((p) => p.participantes.some((x) => x.id === "b"))!;
  expect(venida.participantes[0]!.jugadores).toEqual(["a2"]);
  expect(venida.anotaciones[0]!.participanteId).toBe("a2");
  expect(venida.resultado!.puestos[0]).toEqual(["a2"]);
  expect(t.terminadas).toHaveLength(2);
  expect(t.guardadas).toHaveLength(1);
  expect(t.partida!.estado).toBe("activa");
  expect(t.noches.filter((x) => x.estado === "abierta")).toHaveLength(1);
  expect(t.noches).toHaveLength(2);
  const una = await dos.almacen.leerTodo();
  expect(una.fotos).toHaveLength(2);
  await t.restaurar(copia, "combinar");
  expect(sinFotos(await dos.almacen.leerTodo())).toEqual(sinFotos(una));
});

it("al combinar, una misma partida se queda en su versión más reciente", async () => {
  const { almacen } = await conDatos();
  const mio = await almacen.leerTodo();
  const cambiar = (extra: Partial<Partida>, suma: number): Volcado => ({
    ...mio,
    partidas: mio.partidas.map((p) => ({ ...p, ...extra, actualizadaEn: p.actualizadaEn + suma })),
  });
  const nota = (v: Volcado, estado: string) => v.partidas.find((p) => p.estado === estado)?.nota;
  expect(nota(combinar(mio, cambiar({ nota: "nueva" }, 5)), "terminada")).toBe("nueva");
  expect(nota(combinar(mio, cambiar({ nota: "vieja" }, -5)), "terminada")).toBe("¡Qué partida!");
  // La que está en la mesa no se toca.
  expect(nota(combinar(mio, cambiar({ nota: "nueva" }, 5)), "activa")).toBe("");
});

it("recuerda la copia a los 30 días si hubo partidas", () => {
  const DIA = 86_400_000;
  const p = (en: number) => ({ creadaEn: en * DIA, actualizadaEn: en * DIA }) as Partida;
  expect(tocaCopia([], undefined, undefined, 90 * DIA)).toBe(false);
  expect(tocaCopia([p(1)], undefined, undefined, 30 * DIA)).toBe(false);
  expect(tocaCopia([p(1)], undefined, undefined, 31 * DIA)).toBe(true);
  expect(tocaCopia([p(1)], 2 * DIA, undefined, 90 * DIA)).toBe(false);
  expect(tocaCopia([p(1), p(5)], 2 * DIA, undefined, 31 * DIA)).toBe(false);
  expect(tocaCopia([p(1), p(5)], 2 * DIA, undefined, 32 * DIA)).toBe(true);
  expect(tocaCopia([p(1), p(5)], 2 * DIA, 40 * DIA, 32 * DIA)).toBe(false);
});

it("borra solo las fotos de partidas terminadas", async () => {
  const { t, almacen } = await conDatos();
  t.anotarPartida(t.partida!.id, { nuevas: [foto("viva", "x")] });
  expect(await t.fotosTerminadas()).toEqual({ cuantas: 1, bytes: 14 });
  await t.borrarFotosTerminadas();
  expect((await almacen.listar("fotos")).map((f) => f.id)).toEqual(["viva"]);
  expect(t.terminadas[0]).toMatchObject({ fotos: [], nota: "¡Qué partida!" });
  expect((await almacen.obtener("partidas", t.terminadas[0]!.id))!.fotos).toEqual([]);
});

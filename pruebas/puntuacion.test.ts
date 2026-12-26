import { describe, expect, it } from "vitest";
import type { Competidor, ConfigJuego, Partida } from "../src/datos/tipos";
import * as E from "../src/logica/estadisticas";
import { JUEGOS_INCLUIDOS, unirJuegos } from "../src/logica/juegos";
import * as L from "../src/logica/partida";

const juego = (id: string) => JUEGOS_INCLUIDOS.find((j) => j.id === id)!;
const solo = (...ids: string[]): Competidor[] => ids.map((id) => ({ id, nombre: id, jugadores: [id] }));
let reloj = 1000;
const crear = (id: string, quienes: Competidor[], cambios: Partial<ConfigJuego> = {}) =>
  L.crearCon(juego(id), { ...juego(id).config, ...cambios }, quienes, "orden", (reloj += 10));
const fin = (p: Partida, ganador?: string) => L.terminar(p, ganador, (reloj += 10));
const redondos = (m: Map<string, number>) => Object.fromEntries([...m].map(([k, v]) => [k, Math.round(v * 100) / 100]));

describe("manos", () => {
  const mesa = crear("domino", solo("a", "b", "c", "d"));
  it("el ganador suma lo de los demás y cada uno acumula lo suyo en contra", () => {
    let p = L.anotarMano(mesa, "a", { b: 10, c: 5, d: 0 });
    p = L.anotarMano(p, "b", { a: 7, c: 1, d: 2 });
    expect(Object.fromEntries(L.favorYContra(p)!)).toEqual({
      a: { favor: 15, contra: 7 }, b: { favor: 10, contra: 10 }, c: { favor: 0, contra: 6 }, d: { favor: 0, contra: 2 },
    });
    expect([...L.totales(p).values()]).toEqual([15, 10, 0, 0]);
    expect(L.manos(p)).toEqual([
      { numero: 1, ganador: "a", restos: { b: 10, c: 5, d: 0 } },
      { numero: 2, ganador: "b", restos: { a: 7, c: 1, d: 2 } },
    ]);
  });
  it("corrige y quita una mano sin mover las demás", () => {
    let p = L.anotarMano(L.anotarMano(mesa, "a", { b: 10, c: 5, d: 0 }), "b", { a: 7, c: 1, d: 2 });
    p = L.corregirMano(p, { numero: 1, ganador: "c", restos: { a: 1, b: 2, d: 3 } });
    expect(L.manos(p).map((m) => [m.numero, m.ganador])).toEqual([[1, "c"], [2, "b"]]);
    expect(L.totales(p).get("c")).toBe(6);
    p = L.quitarMano(p, 1);
    expect(L.manos(p).map((m) => m.numero)).toEqual([2]);
    expect(L.manos(L.anotarMano(p, "a", { b: 1, c: 1, d: 1 })).at(-1)!.numero).toBe(3);
  });
  it("rechaza datos que no cuadran", () => {
    const malos: Record<string, number>[] = [{}, { a: 3 }, { z: 3 }, { b: -1 }, { b: 1.5 }];
    for (const restos of malos) expect(L.anotarMano(mesa, "a", restos)).toBe(mesa);
  });
  it("si gana quien tiene menos, el marcador lleva los puntos en contra", () => {
    const p = L.anotarMano(crear("uno", solo("a", "b"), { gana: "menos" }), "a", { b: 30 });
    expect([L.totales(p).get("b"), L.puestos(p)]).toEqual([30, [["a"], ["b"]]]);
  });
  it("avisa en la meta con la suma de varias manos", () => {
    let p = L.anotarMano(mesa, "a", { b: 30, c: 20, d: 10 });
    expect(L.avisoFin(p)).toBeNull();
    p = L.anotarMano(p, "a", { b: 30, c: 5, d: 5 });
    expect(L.avisoFin(p)?.participanteId).toBe("a");
  });
  it("un juego incluido guardado antes toma su modo, y el que se quitó a mano se respeta", () => {
    const { porManos: _, ...vieja } = juego("domino").config;
    const guardar = (config: ConfigJuego) => unirJuegos([{ ...juego("domino"), config }]).find((j) => j.id === "domino")!.config.porManos;
    expect([guardar(vieja), guardar({ ...vieja, porManos: false })]).toEqual([true, false]);
  });
});

describe("Monopoly", () => {
  it("ordena por patrimonio a quienes siguen y después a quienes quebraron", () => {
    let p = crear("monopoly", solo("a", "b", "c", "d"));
    p = L.cambiarEstado(L.cambiarEstado(p, "d", "eliminado"), "a", "eliminado");
    const f = L.terminarConPatrimonio(p, { b: 900, c: 2500 });
    expect(f.resultado).toEqual({ puestos: [["c"], ["b"], ["a"], ["d"]], empate: false });
    expect(L.reabrir(f).patrimonios).toBeUndefined();
    const [c, b] = E.clasificarJuego([f]).filas;
    expect([c!.mejorPatrimonio, b!.mejorPatrimonio, E.clasificarJuego([f]).filas.map((x) => x.quiebras)]).toEqual([2500, 900, [0, 0, 1, 1]]);
  });
});

describe("puntos de competición", () => {
  it("van de 100 a 0 según el puesto, y los empates se reparten", () => {
    expect(redondos(E.competicion([["a"], ["b"], ["c"], ["d"]]))).toEqual({ a: 100, b: 66.67, c: 33.33, d: 0 });
    expect(redondos(E.competicion([["a", "b"]]))).toEqual({ a: 50, b: 50 });
    expect(redondos(E.competicion([["a"], ["b", "c", "d"]]))).toEqual({ a: 100, b: 33.33, c: 33.33, d: 33.33 });
    expect(E.competicion([["a"]]).size).toBe(0);
  });
  it("la suma de una partida no depende de los empates", () => {
    const suma = (g: string[][]) => Math.round([...E.competicion(g).values()].reduce((a, b) => a + b, 0));
    expect([suma([["a"], ["b"], ["c"]]), suma([["a", "b"], ["c"]]), suma([["a", "b", "c"]])]).toEqual([150, 150, 150]);
  });
});

describe("clasificación de cada juego", () => {
  const abc = solo("a", "b", "c");
  const domino = (ganador: string, restos: Record<string, number>) => fin(L.anotarMano(crear("domino", abc), ganador, restos));
  it("dominó: ganadas, después diferencia y después puntos a favor", () => {
    const ps = [domino("a", { b: 10, c: 20 }), domino("b", { a: 50, c: 5 }), domino("a", { b: 1, c: 1 }), domino("c", { a: 2, b: 3 })];
    const t = E.clasificarJuego(ps);
    // c y b ganan una cada quien: decide la diferencia, 5 - 26 contra 55 - 14.
    expect(t.filas.map((f) => [f.jugador, f.jugadas, f.ganadas, f.perdidas, f.favor, f.contra, f.porcentaje])).toEqual([
      ["a", 4, 2, 2, 32, 52, 50], ["b", 4, 1, 3, 55, 14, 25], ["c", 4, 1, 3, 5, 26, 25],
    ]);
    // Los puntos a favor de todos suman lo mismo que los puntos en contra.
    const total = (k: "favor" | "contra") => t.filas.reduce((n, f) => n + f[k], 0);
    expect(total("favor")).toBe(total("contra"));
  });
  it("las partidas antiguas cuentan como jugadas, pero no falsean la diferencia", () => {
    const vieja = fin(L.anotar(crear("domino", abc), "b", 100));
    delete vieja.config.porManos;
    const t = E.clasificarJuego([vieja, domino("a", { b: 4, c: 6 })]);
    expect([t.porManos, t.sinContra]).toEqual([true, 1]);
    expect(t.filas.find((f) => f.jugador === "b")).toMatchObject({ jugadas: 2, ganadas: 1, favor: 0, contra: 4 });
  });
  it("ajedrez: 1 por victoria, 0,5 por empate y 0 por derrota", () => {
    const ab = solo("a", "b");
    const t = E.clasificarJuego([fin(crear("ajedrez", ab), "a"), fin(crear("ajedrez", ab), "empate"), fin(crear("ajedrez", ab), "empate")]);
    expect(t.filas.map((f) => [f.jugador, f.duelos, f.empates, f.perdidas])).toEqual([["a", 2, 2, 0], ["b", 1, 2, 1]]);
  });
  it("parchís: cuenta los puestos", () => {
    const llegan = (...ids: string[]) => fin(ids.reduce((p, id) => L.cambiarEstado(p, id, "llegado"), crear("parchis", abc)));
    const t = E.clasificarJuego([llegan("a", "b"), llegan("a", "c"), llegan("b", "a")]);
    expect(t.filas.map((f) => [f.jugador, f.podio, Math.round(f.puestoMedio * 100) / 100])).toEqual([
      ["a", [2, 1, 0], 1.33], ["b", [1, 1, 1], 2], ["c", [0, 1, 2], 2.67],
    ]);
  });
});

describe("Elo", () => {
  const ab = solo("a", "b");
  const final = (h: Map<string, E.PasoElo[]>, id: string) => h.get(id)!.at(-1)!.elo;
  it("entre iguales, ganar suma 16 y empatar nada; el favorito gana menos", () => {
    expect(final(E.historialElo([fin(crear("ajedrez", ab), "a")], "ajedrez"), "a")).toBe(1516);
    expect(final(E.historialElo([fin(crear("ajedrez", ab), "empate")], "ajedrez"), "a")).toBe(1500);
    const h = E.historialElo([fin(crear("ajedrez", ab), "a"), fin(crear("ajedrez", ab), "a")], "ajedrez").get("a")!;
    expect(h[1]!.cambio).toBeLessThan(h[0]!.cambio);
  });
  it("es de cada juego, no depende del orden en que llegan y la suma se conserva", () => {
    const ps = [
      fin(crear("parchis", solo("a", "b", "c")), "a"),
      fin(crear("ajedrez", ab), "b"),
      fin(crear("parchis", solo("a", "b", "c", "d")), "c"),
      fin(crear("parchis", ab), "b"),
    ];
    const h = E.historialElo(ps, "parchis");
    expect(E.historialElo([...ps].reverse(), "parchis")).toEqual(h);
    expect(h.get("a")).toHaveLength(3);
    const suma = ["a", "b", "c", "d"].reduce((n, id) => n + final(h, id), 0);
    expect(suma).toBeCloseTo(6000, 6);
  });
  it("por equipos, los integrantes varían igual, y jugar sin rivales no cuenta", () => {
    const eq = [{ id: "E", nombre: "E", jugadores: ["a", "b"] }, { id: "F", nombre: "F", jugadores: ["c", "d"] }];
    const h = E.historialElo([fin(L.anotarMano(crear("domino", eq), "E", { F: 9 }))], "domino");
    expect(["a", "b", "c", "d"].map((id) => final(h, id))).toEqual([1516, 1516, 1484, 1484]);
    expect(E.historialElo([fin(crear("otro", solo("a")))], "otro").size).toBe(0);
  });
});

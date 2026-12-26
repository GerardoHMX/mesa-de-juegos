import "fake-indexeddb/auto";
import { openDB } from "idb";
import { describe, expect, it } from "vitest";
import { abrirAlmacen } from "../src/datos/almacen-indexeddb";
import { MIGRACIONES } from "../src/datos/migraciones";
import type { Competidor, ConfigJuego, Id, Noche, Partida, Serie } from "../src/datos/tipos";
import * as E from "../src/logica/estadisticas";
import { CONFIG_NUEVA, JUEGOS_INCLUIDOS } from "../src/logica/juegos";
import { clasificar } from "../src/logica/noches";
import * as L from "../src/logica/partida";
import * as S from "../src/logica/series";

const juego = (id: string) => JUEGOS_INCLUIDOS.find((j) => j.id === id)!;
const solo = (...ids: string[]): Competidor[] => ids.map((id) => ({ id, nombre: id, jugadores: [id] }));
let reloj = 1000;
interface Extra { papel?: Partida["papel"]; serie?: string; config?: ConfigJuego; noche?: string }
/** Partida terminada: con puntos por participante, o con quien gana. */
function jugada(id: string, quienes: Competidor[], fin: Record<Id, number> | string, x: Extra = {}): Partida {
  let p = L.crearCon(juego(id), x.config ?? juego(id).config, quienes, "orden", (reloj += 10));
  if (typeof fin === "object") for (const [q, n] of Object.entries(fin)) p = L.anotar(p, q, n);
  return {
    ...L.terminar(p, typeof fin === "string" ? fin : undefined, (reloj += 10)),
    papel: x.papel ?? "normal",
    nocheId: x.noche ?? "n",
    ...(x.serie && { serieId: x.serie }),
  };
}
const serie = (id: string, quienes: Competidor[], rondas: number, conFinal = false): Serie => ({
  id: "s", juegoId: id, juegoNombre: id, config: juego(id).config, participantes: quienes, rondasPrevistas: rondas, conFinal, creadaEn: 0,
});
const noche: Noche = { id: "n", estado: "abierta", inicio: 0 };

describe("equipos", () => {
  const parejas: Competidor[] = [
    { id: "E1", nombre: "Azul", color: "#00f", jugadores: ["a", "c"] },
    { id: "E2", nombre: "Rojo", color: "#f00", jugadores: ["b", "d"] },
  ];
  it("dominó por parejas: alterna, avisa en la meta y suma una victoria a cada integrante", () => {
    let p = L.crearCon(juego("domino"), juego("domino").config, parejas, "orden");
    expect(p.turno.orden).toEqual(["a", "b", "c", "d"]);
    p = L.anotar(L.anotar(p, "E2", 40), "E1", 100);
    expect(L.avisoFin(p)).toEqual({ motivo: "meta", participanteId: "E1" });
    const fin = { ...L.terminar(p), nocheId: "n" };
    const c = clasificar(noche, [fin], []);
    expect(Object.fromEntries(c.filas.map((f) => [f.jugador, f.victorias]))).toEqual({ a: 1, b: 0, c: 1, d: 0 });
  });
  it("eliminar el equipo quita a todos del turno; retirar a uno, solo a él", () => {
    const p = L.crearCon(juego("domino"), juego("domino").config, parejas, "orden");
    expect(L.siguienteDe(L.cambiarEstado(p, "E2", "eliminado"))).toBe("c");
    const q = L.retirarJugador(p, "a");
    expect([q.turno.actual, q.participantes[0]!.estado, L.siguienteDe(q, "b")]).toEqual(["b", "activo", "c"]);
    expect(L.retirarJugador(q, "c").participantes[0]!.estado).toBe("retirado");
    expect(L.volverJugador(q, "a").participantes[0]!.jugadoresRetirados).toEqual([]);
  });
  it("barajar mantiene la alternancia y la revancha, los equipos", () => {
    const p = L.crearCon(juego("domino"), juego("domino").config, parejas, "orden");
    for (let i = 0; i < 40; i++) {
      const o = L.barajarOrden(p).turno.orden.map((id) => (["a", "c"].includes(id) ? 1 : 2));
      expect([o[0] !== o[1], o[0] === o[2], o[1] === o[3]]).toEqual([true, true, true]);
    }
    const r = L.revancha(p);
    expect([r.turno.orden, r.participantes.map((x) => [x.id, x.color])]).toEqual([["a", "b", "c", "d"], [["E1", "#00f"], ["E2", "#f00"]]]);
  });
  it("añade a alguien a un equipo", () => {
    const p = L.agregarJugador(L.crearCon(juego("domino"), CONFIG_NUEVA, parejas, "orden"), { id: "z", nombre: "z" }, "E2");
    expect([p.participantes[1]!.jugadores, p.turno.orden.at(-1), p.participantes.length]).toEqual([["b", "d", "z"], "z", 2]);
  });
});

describe("series", () => {
  const cuatro = solo("a", "b", "c", "d");
  const ronda = (fin: Record<Id, number> | string, id = "uno", quienes = cuatro) => jugada(id, quienes, fin, { papel: "ronda", serie: "s" });
  it("3 rondas con final: pasan los 2 mejores y gana quien gana la final", () => {
    const s = serie("uno", cuatro, 3, true);
    const ps = [ronda({ a: 100, b: 50 }), ronda({ c: 80, a: 10 })];
    expect(S.pasoSerie(s, ps)).toEqual({ tipo: "ronda", numero: 3 });
    ps.push(ronda({ d: 5, b: 1 }));
    expect(S.pasoSerie(s, ps)).toEqual({ tipo: "final", entre: ["a", "c"] });
    ps.push(jugada("uno", solo("a", "c"), { c: 20, a: 10 }, { papel: "final", serie: "s" }));
    expect(S.pasoSerie(s, ps)).toEqual({ tipo: "fin", resultado: { puestos: [["c"], ["a"], ["b"], ["d"]], empate: false } });
  });
  it("un empate por el segundo puesto obliga a desempatar o sortear", () => {
    const s = serie("uno", cuatro, 2, true);
    const ps = [ronda({ a: 100, b: 50 }), ronda({ c: 50, a: 1, d: 3 })];
    const paso = S.pasoSerie(s, ps);
    expect(paso).toEqual({ tipo: "finalistas", entre: ["b", "c"], seguros: ["a"], plazas: 1 });
    const sorteo = S.decidir(["b", "c"], "sorteo");
    const conSorteo = S.pasoSerie({ ...s, sorteoFinal: sorteo }, ps);
    expect(conSorteo).toEqual({ tipo: "final", entre: ["a", sorteo.elegidos[0]] });
    ps.push(jugada("uno", solo("b", "c"), { b: 5, c: 5 }, { papel: "desempate", serie: "s" }));
    expect(S.pasoSerie(s, ps).tipo).toBe("finalistas");
    ps.push(jugada("uno", solo("b", "c"), { b: 5, c: 9 }, { papel: "desempate", serie: "s" }));
    expect(S.pasoSerie(s, ps)).toEqual({ tipo: "final", entre: ["a", "c"] });
  });
  it("un triple empate en cabeza se resuelve por pasos", () => {
    const s = serie("uno", cuatro, 2, true);
    const ps = [ronda({ a: 5, b: 5, c: 5 }), ronda({ a: 5, b: 5, c: 5 })];
    expect(S.pasoSerie(s, ps)).toMatchObject({ tipo: "finalistas", plazas: 2 });
    ps.push(jugada("uno", solo("a", "b", "c"), { b: 9, a: 1, c: 1 }, { papel: "desempate", serie: "s" }));
    expect(S.pasoSerie(s, ps)).toEqual({ tipo: "finalistas", entre: ["a", "c"], seguros: ["b"], plazas: 1 });
  });
  it("si gana quien tiene menos, gana la suma menor", () => {
    const menos = { ...juego("uno").config, gana: "menos" as const };
    const s = { ...serie("uno", solo("a", "b"), 2), config: menos };
    const ps = [{ a: 10, b: 30 }, { a: 25, b: 1 }].map((f) => jugada("uno", solo("a", "b"), f, { papel: "ronda", serie: "s", config: menos }));
    expect(S.pasoSerie(s, ps)).toMatchObject({ tipo: "fin", resultado: { puestos: [["b"], ["a"]] } });
  });
  it("en los demás juegos cuentan las rondas ganadas, y el empate se decide", () => {
    const dos = solo("a", "b");
    const s = serie("ajedrez", dos, 3);
    const ps = [ronda("a", "ajedrez", dos), ronda("empate", "ajedrez", dos), ronda("b", "ajedrez", dos)];
    expect(S.pasoSerie(s, ps)).toEqual({ tipo: "empate", entre: ["a", "b"] });
    expect(S.pasoSerie({ ...s, decision: S.decidir(["a", "b"], "compartido") }, ps)).toMatchObject({ metodo: "compartido", resultado: { puestos: [["a", "b"]], empate: true } });
    const d = S.decidir(["a", "b"], "sorteo");
    expect(S.pasoSerie({ ...s, decision: d }, ps)).toMatchObject({ metodo: "sorteo", resultado: { puestos: [d.elegidos, d.entre.filter((x) => x !== d.elegidos[0])], empate: false } });
    // Una decisión vieja no vale si el empate ya es otro.
    expect(S.pasoSerie({ ...s, decision: { ...d, entre: ["a", "z"] } }, ps).tipo).toBe("empate");
    expect(S.pasoSerie(S.acabarAntes(s, ps.slice(0, 1)), ps.slice(0, 1))).toMatchObject({ tipo: "fin", resultado: { puestos: [["a"], ["b"]] } });
  });
  it("una final empatada también se desempata", () => {
    const tres = solo("a", "b", "c");
    const s = serie("uno", tres, 2, true);
    const ps = [ronda({ a: 9, b: 5 }, "uno", tres), ronda({ a: 9, b: 5 }, "uno", tres), jugada("uno", solo("a", "b"), { a: 3, b: 3 }, { papel: "final", serie: "s" })];
    expect(S.pasoSerie(s, ps)).toEqual({ tipo: "empate", entre: ["a", "b"] });
    ps.push(jugada("uno", solo("a", "b"), { b: 1 }, { papel: "desempate", serie: "s" }));
    expect(S.pasoSerie(s, ps)).toEqual({ tipo: "fin", metodo: "partida", resultado: { puestos: [["b"], ["a"], ["c"]], empate: false } });
  });
});

describe("noche", () => {
  const tres = solo("a", "b", "c");
  it("ajedrez, UNO y parchís: suman puntos de competición, y las tablas valen la mitad", () => {
    const ps = [jugada("ajedrez", solo("a", "b"), "empate"), jugada("uno", tres, { b: 500, a: 20 }), jugada("parchis", tres, "b")];
    const c = clasificar(noche, ps, []);
    expect(c.ganadores).toEqual(["b"]);
    expect(c.filas).toEqual([
      { jugador: "b", puntos: 250, victorias: 2, empates: 1, jugadas: 3 },
      { jugador: "a", puntos: 125, victorias: 0, empates: 1, jugadas: 3 },
      { jugador: "c", puntos: 25, victorias: 0, empates: 0, jugadas: 2 },
    ]);
  });
  it("una serie vale una sola victoria, en la noche en que acaba", () => {
    const s = serie("ajedrez", solo("a", "b"), 2);
    const r = (n: string) => jugada("ajedrez", solo("a", "b"), "a", { papel: "ronda", serie: "s", noche: n });
    const ps = [r("ayer"), r("n"), jugada("uno", solo("a", "b"), { b: 3 })];
    expect(clasificar(noche, ps, [s])).toMatchObject({ ganadores: ["a", "b"], pendiente: true });
    expect(clasificar({ ...noche, id: "ayer" }, ps, [s]).ganadores).toEqual([]);
  });
  it("el empate se resuelve con partida, sorteo o compartiendo", () => {
    const ps = [jugada("uno", tres, { a: 5 }), jugada("uno", tres, { b: 5 })];
    expect(clasificar(noche, ps, []).pendiente).toBe(true);
    expect(clasificar({ ...noche, decision: S.decidir(["b", "a"], "compartido") }, ps, [])).toMatchObject({ ganadores: ["b", "a"], pendiente: false, metodo: "compartido" });
    const con = [...ps, jugada("damas", solo("a", "b"), "b", { papel: "desempate" })];
    expect(clasificar(noche, con, [])).toMatchObject({ ganadores: ["b"], pendiente: false, metodo: "partida" });
    expect(clasificar(noche, con, []).filas[0]!.victorias).toBe(1);
  });
  it("sin victorias no hay ganador", () => {
    expect(clasificar(noche, [jugada("ajedrez", solo("a", "b"), "empate")], [])).toMatchObject({ ganadores: [], pendiente: false });
  });
});

describe("estadísticas", () => {
  const ab = solo("a", "b");
  const ps = [jugada("ajedrez", ab, "a"), jugada("ajedrez", ab, "a"), jugada("ajedrez", ab, "empate"), jugada("uno", solo("a", "b", "c"), { c: 9 }), jugada("uno", ab, { a: 9 })];
  it("cuenta victorias, empates, porcentaje y rachas", () => {
    const r = Object.fromEntries(E.resumir([...ps].reverse()).map((x) => [x.jugador, x]));
    expect(r.a).toEqual({ jugador: "a", jugadas: 5, victorias: 3, empates: 1, porcentaje: 60, racha: 1, mejorRacha: 2, puntos: 375, media: 75 });
    expect(r.c).toMatchObject({ jugadas: 1, victorias: 1, porcentaje: 100 });
  });
  it("cara a cara, por juego y filtros", () => {
    expect(E.caraACara(ps, "a", "b")).toEqual({ jugadas: 5, a: 3, b: 0, empates: 1, otros: 1 });
    expect(E.porJuego(ps).map((j) => [j.id, j.jugadas, j.resumen[0]!.jugador])).toEqual([["ajedrez", 3, "a"], ["uno", 2, "a"]]);
    expect(E.filtrar(ps, { jugador: "c" })).toHaveLength(1);
    expect(E.filtrar(ps, { juego: "uno", desde: ps[4]!.terminadaEn! })).toHaveLength(1);
    expect(E.filtrar(ps, { hasta: ps[1]!.terminadaEn! })).toHaveLength(1);
  });
  it("los compañeros de equipo no son rivales y las partidas sin terminar no cuentan", () => {
    const eq = [{ id: "E", nombre: "E", jugadores: ["a", "b"] }, { id: "F", nombre: "F", jugadores: ["c"] }];
    expect(E.caraACara([jugada("domino", eq, { E: 5 })], "a", "b").jugadas).toBe(0);
    expect(E.filtrar([L.crearCon(juego("uno"), CONFIG_NUEVA, ab)], {})).toEqual([]);
  });
});

it("al actualizar, las partidas antiguas se agrupan en noches por fecha", async () => {
  const bd = await openDB("vieja", 2, {
    async upgrade(b, _d, _h, tx) {
      for (const m of MIGRACIONES.slice(0, 2)) await m(b, tx as never);
    },
  });
  const en = (d: string) => new Date(d).getTime();
  const poner = (id: string, fin: string, estado = "terminada") =>
    bd.put("partidas", { id, estado, creadaEn: en(fin) - 1000, actualizadaEn: en(fin), terminadaEn: en(fin) });
  await poner("1", "2026-12-20T22:00");
  await poner("2", "2026-12-21T01:30");
  await poner("3", "2026-12-21T20:00");
  await poner("4", "2026-12-21T20:00", "activa");
  bd.close();
  const a = await abrirAlmacen({ nombre: "vieja" });
  const [p1, p2, p3, p4] = await a.listar("partidas");
  expect([p1!.nocheId === p2!.nocheId, p1!.nocheId !== p3!.nocheId, p4!.nocheId]).toEqual([true, true, undefined]);
  expect(await a.listar("noches")).toHaveLength(2);
  a.cerrar();
});

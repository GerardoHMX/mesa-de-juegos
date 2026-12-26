import { describe, expect, it } from "vitest";
import type { ConfigJuego, Partida } from "../src/datos/tipos";
import { barajar, enteroAlAzar } from "../src/logica/azar";
import { JUEGOS_INCLUIDOS, unirJuegos } from "../src/logica/juegos";
import { colorLibre, COLORES, letras, nombreRepetido } from "../src/logica/jugadores";
import * as L from "../src/logica/partida";

const jugadores = (n: number) => "abcdefghijkl".slice(0, n).split("").map((id) => ({ id, nombre: id }));
const crear = (juegoId: string, n: number, cambios: Partial<ConfigJuego> = {}): Partida => {
  const j = JUEGOS_INCLUIDOS.find((x) => x.id === juegoId)!;
  return L.crearPartida(j, { ...j.config, ...cambios }, jugadores(n), "orden", 1);
};
const recorrer = (p: Partida, pasos: number) => {
  let r = "";
  for (let i = 0; i < pasos; i++) r += (p = L.pasarTurno(p)).turno.actual;
  return r;
};

describe("turnos", () => {
  it("salta al eliminado en ambos sentidos", () => {
    const p = L.cambiarEstado(crear("monopoly", 4), "c", "eliminado");
    expect(recorrer(p, 4)).toBe("bdab");
    expect(recorrer(L.cambiarSentido(p), 4)).toBe("dbad");
  });
  it("cambiar el sentido no cambia de quién es el turno", () => {
    const p = L.cambiarSentido(crear("uno", 3));
    expect([p.turno.actual, L.siguienteDe(p)]).toEqual(["a", "c"]);
  });
  it("saltar pasa por encima del siguiente y con 2 vuelve al mismo", () => {
    expect(L.saltarTurno(crear("uno", 4)).turno.actual).toBe("c");
    const dos = L.saltarTurno(crear("uno", 2)).turno;
    expect([dos.actual, dos.repeticiones]).toEqual(["a", 1]);
  });
  it("al eliminar o retirar a quien tiene el turno, pasa al siguiente", () => {
    expect(L.cambiarEstado(crear("monopoly", 3), "a", "eliminado").turno.actual).toBe("b");
    const atras = L.cambiarSentido(crear("uno", 3));
    expect(L.cambiarEstado(atras, "a", "retirado").turno.actual).toBe("c");
  });
  it("sin jugadores activos no hace nada, y quien vuelve toma el turno", () => {
    let p = crear("monopoly", 2);
    p = L.cambiarEstado(L.cambiarEstado(p, "a", "eliminado"), "b", "eliminado");
    expect(p.turno.actual).toBeNull();
    expect(L.pasarTurno(p)).toBe(p);
    expect(L.cambiarEstado(p, "b", "activo").turno.actual).toBe("b");
  });
  it("pasar turno borra las repeticiones y con uno solo no cambia nada", () => {
    const p = L.repetirTurno(crear("uno", 2));
    expect(L.pasarTurno(p).turno.repeticiones).toBe(0);
    const solo = crear("otro", 1);
    expect(L.pasarTurno(solo)).toBe(solo);
  });
  it("no acepta un orden al que le falte alguien", () => {
    const p = crear("uno", 3);
    expect(L.reordenar(p, ["b", "a"])).toBe(p);
    expect(L.reordenar(p, ["c", "a", "b"]).turno.orden).toEqual(["c", "a", "b"]);
  });
  it("sin turnos, eliminar no crea uno", () => {
    const p = crear("otro", 3, { usaTurnos: false });
    expect(L.cambiarEstado(p, "a", "eliminado").turno.actual).toBeNull();
  });
  it("se puede añadir a alguien a mitad de partida", () => {
    const p = L.agregarJugador(crear("uno", 2), { id: "z", nombre: "Zoe" });
    expect(recorrer(p, 3)).toBe("bza");
    expect(L.agregarJugador(p, { id: "z", nombre: "Zoe" })).toBe(p);
  });
});

describe("puntos", () => {
  it("suma, resta, corrige y quita manos", () => {
    let p = L.anotar(L.anotar(crear("domino", 2), "a", 25), "a", -40);
    expect(L.totales(p).get("a")).toBe(-15);
    p = L.corregir(p, p.anotaciones[1]!.id, 5);
    expect(L.totales(p).get("a")).toBe(30);
    p = L.corregir(p, p.anotaciones[0]!.id, 0);
    expect(L.totales(p).get("a")).toBe(5);
  });
  it("ignora cero y decimales", () => {
    const p = crear("domino", 2);
    expect(L.anotar(p, "a", 0)).toBe(p);
    expect(L.anotar(p, "a", 1.5)).toBe(p);
  });
  it("avisa al llegar a la meta sin terminar", () => {
    const p = L.anotar(crear("domino", 2), "b", 100);
    expect(L.avisoFin(p)).toEqual({ motivo: "meta", participanteId: "b" });
    expect(p.estado).toBe("activa");
  });
  it("respeta quién gana y agrupa los empates", () => {
    const p = L.anotar(L.anotar(crear("uno", 3), "a", 10), "c", 10);
    expect(L.puestos(p)).toEqual([["a", "c"], ["b"]]);
    expect(L.puestos({ ...p, config: { ...p.config, gana: "menos" } })).toEqual([["b"], ["a", "c"]]);
    expect(L.calcularResultado(p).empate).toBe(true);
  });
  it("quien se retira conserva los puntos pero queda al final", () => {
    const p = L.cambiarEstado(L.anotar(crear("uno", 3), "a", 90), "a", "retirado");
    expect(L.totales(p).get("a")).toBe(90);
    expect(L.puestos(p).at(-1)).toEqual(["a"]);
  });
});

describe("formas de resultado", () => {
  it("resultado: ganador o tablas", () => {
    const p = crear("ajedrez", 2);
    expect(L.faltaGanador(p)).toBe(true);
    expect(L.terminar(p, "b").resultado).toEqual({ puestos: [["b"], ["a"]], empate: false });
    expect(L.terminar(p, "empate").resultado).toEqual({ puestos: [["a", "b"]], empate: true });
  });
  it("último en pie: propone terminar y ordena por eliminación", () => {
    let p = crear("monopoly", 3);
    expect(L.avisoFin(p)).toBeNull();
    p = L.cambiarEstado(L.cambiarEstado(p, "b", "eliminado"), "a", "eliminado");
    expect(L.avisoFin(p)?.participanteId).toBe("c");
    expect(L.terminar(p).resultado?.puestos).toEqual([["c"], ["a"], ["b"]]);
  });
  it("último en pie por tiempo: el ganador se elige a mano", () => {
    const p = L.cambiarEstado(crear("monopoly", 4), "d", "eliminado");
    expect(L.faltaGanador(p)).toBe(true);
    expect(L.calcularResultado(p, "b").puestos).toEqual([["b"], ["a", "c"], ["d"]]);
  });
  it("orden de llegada: quien llega deja de tener turno", () => {
    let p = L.cambiarEstado(crear("parchis", 3), "a", "llegado");
    expect(p.turno.actual).toBe("b");
    expect(L.avisoFin(p)?.motivo).toBe("primero");
    p = L.cambiarEstado(p, "c", "llegado");
    expect(L.avisoFin(p)?.motivo).toBe("todos");
    expect(L.terminar(p).resultado?.puestos).toEqual([["a"], ["c"], ["b"]]);
    expect(L.cambiarEstado(p, "a", "activo").ordenLlegada).toEqual(["c"]);
  });
  it("la revancha empieza de cero sin quien se retiró", () => {
    const p = L.cambiarEstado(L.anotar(crear("uno", 3), "b", 50), "c", "retirado");
    const r = L.revancha(p);
    expect(r.participantes.map((x) => x.id)).toEqual(["a", "b"]);
    expect([r.anotaciones.length, r.estado, r.id === p.id]).toEqual([0, "activa", false]);
  });
  it("cambiar un juego no altera una partida empezada", () => {
    const config = structuredClone(JUEGOS_INCLUIDOS[0]!.config);
    const p = L.crearPartida(JUEGOS_INCLUIDOS[0]!, config, jugadores(2));
    config.botonesPuntos.push(99);
    config.meta = 1;
    expect([p.config.meta, p.config.botonesPuntos]).toEqual([100, [1, 5, 10]]);
  });
});

describe("azar", () => {
  it("reparte 60.000 tiradas de forma uniforme", () => {
    const veces = Array(6).fill(0);
    for (let i = 0; i < 60_000; i++) veces[enteroAlAzar(6)]++;
    // Cinco desviaciones típicas: un fallo casual es casi imposible.
    for (const v of veces) expect(Math.abs(v - 10_000)).toBeLessThan(457);
  });
  it("baraja sin perder a nadie", () => {
    expect(barajar([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(() => enteroAlAzar(0)).toThrow(RangeError);
  });
});

describe("jugadores y juegos", () => {
  it("da un color distinto mientras queden libres", () => {
    const lista: { color: string }[] = [];
    for (const _ of COLORES) lista.push({ color: colorLibre(lista) });
    expect(new Set(lista.map((j) => j.color)).size).toBe(COLORES.length);
    expect(COLORES.map((c) => c.valor)).toContain(colorLibre(lista));
  });
  it("saca las letras del nombre", () => {
    expect([letras("  ana maría", 1), letras("ÁNGEL", 2), letras("Ñ", 2), letras("Ana", 0)]).toEqual(["A", "Án", "Ñ", ""]);
  });
  it("detecta nombres repetidos sin fijarse en mayúsculas ni espacios", () => {
    expect(nombreRepetido(" ana  M ", [{ nombre: "Ana m" }])).toBe(true);
    expect(nombreRepetido("Ana", [{ nombre: "Anabel" }])).toBe(false);
  });
  it("lo guardado sustituye al juego incluido sin duplicarlo", () => {
    const cambiado = { ...JUEGOS_INCLUIDOS[0]!, config: { ...JUEGOS_INCLUIDOS[0]!.config, meta: 200 } };
    const propio = { ...cambiado, id: "x", nombre: "Continental", incluido: false };
    const lista = unirJuegos([propio, cambiado]);
    expect(lista).toHaveLength(JUEGOS_INCLUIDOS.length + 1);
    expect(lista[0]!.config.meta).toBe(200);
    expect(lista.at(-1)!.nombre).toBe("Continental");
  });
});

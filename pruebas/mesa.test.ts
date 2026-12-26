import { expect, it, describe } from "vitest";
import { AZAR_INICIAL, type ConfigTiempo, type Partida } from "../src/datos/tipos";
import { crearDetector } from "../src/logica/agitacion";
import { CONFIG_NUEVA } from "../src/logica/juegos";
import * as M from "../src/logica/mesa";
import * as L from "../src/logica/partida";
import { type ClaveCalculada, FRECUENCIA, SONIDOS, sintetizar } from "../src/logica/sonidos";
import * as T from "../src/logica/tiempo";

const gente = ["a", "b"].map((id) => ({ id, nombre: id }));
const con = (tiempo: ConfigTiempo): Partida =>
  L.crearPartida({ id: "x", nombre: "x" }, { ...CONFIG_NUEVA, tiempo }, gente);
const cuenta: ConfigTiempo = { modo: "cuenta_atras", segundos: 30, reiniciaPorTurno: true, pasaTurno: false };
const doble: ConfigTiempo = { modo: "doble", segundos: 60, incremento: 2 };
const pasar = (p: Partida, ahora: number) => T.trasAccion(p, L.pasarTurno(p), ahora);

describe("tiempo", () => {
  it("cuenta con marcas de reloj: 30 segundos sin intervalos son 30 segundos", () => {
    const p = T.iniciar(con({ modo: "hacia_delante" }), 1000);
    expect(T.leerTiempo(p, 31_000)).toBe(30_000);
    const q = T.pausar(p, 31_000);
    expect(T.leerTiempo(q, 99_000)).toBe(30_000);
    expect(T.leerTiempo(T.iniciar(q, 100_000), 101_000)).toBe(31_000);
  });
  it("la cuenta atrás se agota, no baja de cero y vuelve entera al pasar el turno", () => {
    const p = T.iniciar(con(cuenta), 0);
    expect([T.agotado(p, 29_999), T.agotado(p, 30_000), T.leerTiempo(p, 50_000)]).toEqual([null, "a", 0]);
    const q = pasar(p, 50_000);
    expect([T.corre(q), T.leerTiempo(q, 51_000)]).toEqual([true, 29_000]);
    expect(T.corre(pasar(con(cuenta), 5))).toBe(false);
    const seguido = T.iniciar(con({ ...cuenta, reiniciaPorTurno: false }), 0);
    expect(T.leerTiempo(pasar(seguido, 10_000), 12_000)).toBe(18_000);
  });
  it("en el reloj doble solo corre quien tiene el turno, y suma el incremento", () => {
    let p = pasar(T.iniciar(con(doble), 0), 10_000);
    expect([T.leerTiempo(p, 15_000, "a"), T.leerTiempo(p, 15_000, "b")]).toEqual([52_000, 55_000]);
    p = pasar(p, 15_000);
    expect([T.leerTiempo(p, 20_000, "a"), T.leerTiempo(p, 20_000, "b")]).toEqual([47_000, 57_000]);
    expect(T.agotado(p, 90_000)).toBe("a");
    // Quien se quedó sin tiempo no recupera nada al pasar.
    expect(T.agotado(pasar(p, 90_000), 90_000)).toBe("a");
  });
  it("deshacer un turno recupera el tiempo de entonces", () => {
    const antes = T.iniciar(con(doble), 0);
    const despues = pasar(antes, 10_000);
    const p = T.trasDeshacer(despues, T.congelar(antes, 10_000), 40_000);
    expect([T.leerTiempo(p, 41_000, "a"), T.leerTiempo(p, 41_000, "b")]).toEqual([49_000, 60_000]);
  });
  it("deshacer puntos no toca el reloj, ni el cambio de cronómetro", () => {
    const antes = T.iniciar(con(cuenta), 0);
    const p = T.trasDeshacer(L.anotar(antes, "a", 5), T.congelar(antes, 4000), 9000);
    expect(T.leerTiempo(p, 10_000)).toBe(20_000);
    const q = T.trasDeshacer(T.configurarTiempo(L.pasarTurno(antes), doble), antes, 0);
    expect([q.config.tiempo, q.turno.actual]).toEqual([doble, "a"]);
  });
  it("terminar para el reloj y reabrir la app no cuenta lo cerrado", () => {
    const p = T.iniciar(con(cuenta), 0);
    const fin = T.trasAccion(p, L.terminar(p), 5000);
    expect([T.corre(fin), T.leerTiempo(fin, 90_000)]).toEqual([false, 25_000]);
    expect(T.leerTiempo(T.detener(T.congelar(p, 5000)), 90_000)).toBe(25_000);
  });
  it("escribe el tiempo", () => {
    expect([T.textoTiempo(100), T.textoTiempo(0), T.textoTiempo(65_000), T.textoTiempo(3_661_000), T.textoTiempo(1900, false)])
      .toEqual(["0:01", "0:00", "1:05", "1:01:01", "0:01"]);
  });
});

describe("azar", () => {
  it("los dados guardan las últimas 10 tiradas y quién tiró", () => {
    let e = AZAR_INICIAL;
    for (let i = 0; i < 14; i++) e = M.lanzarDados(e, `j${i}`);
    expect(e.tiradas).toHaveLength(10);
    expect(e.tiradas[0]!.quien).toBe("j13");
    expect(e.tiradas.every((t) => t.dados.length === 2 && t.dados.every((d) => d >= 1 && d <= 6))).toBe(true);
    expect([[4, 4], [1, 2, 1], [6, 6, 6], [1, 2], [3]].map(M.coincidencia)).toEqual(["Dobles", "Dobles", "Triples", null, null]);
  });
  it("en Cubilete los apartados no cambian y hay un máximo de tiradas", () => {
    for (let vez = 0; vez < 300; vez++) {
      let e = M.lanzarCubilete(AZAR_INICIAL, 3);
      const primera = e.cubilete.dados;
      e = M.lanzarCubilete(M.apartar(M.apartar(e, 1), 4), 3);
      expect([e.cubilete.dados[1], e.cubilete.dados[4]]).toEqual([primera[1], primera[4]]);
      e = M.lanzarCubilete(e, 3);
      expect(M.lanzarCubilete(e, 3)).toBe(e);
      expect([e.cubilete.tiradas, e.manos.length]).toEqual([3, 1]);
      expect(M.lanzarCubilete(M.soltarCubilete(e), 3).manos).toHaveLength(2);
    }
  });
  it("nombra las jugadas", () => {
    const casos: [number[], string][] = [
      [[0, 0, 0, 0, 0], "Quintilla de ases"],
      [[1, 1, 3, 1, 1], "Póker de K"],
      [[5, 4, 5, 4, 5], "Full de nueves y dieces"],
      [[2, 2, 2, 0, 1], "Tercia de Q"],
      [[3, 3, 0, 0, 1], "Dos pares, ases y J"],
      [[4, 4, 0, 1, 2], "Par de dieces"],
      [[0, 1, 2, 3, 4], "Nada"],
    ];
    for (const [dados, texto] of casos) expect(M.jugada(dados)).toBe(texto);
  });
  it("piedra, papel o tijera repite los empates y siempre termina con ganador", () => {
    expect([M.ganaMano("piedra", "tijera"), M.ganaMano("piedra", "papel"), M.ganaMano("papel", "piedra"), M.ganaMano("tijera", "papel"), M.ganaMano("tijera", "tijera")]).toEqual([0, 1, 0, 0, null]);
    const gana = [0, 0];
    for (let i = 0; i < 6000; i++) {
      const { intentos } = M.jugarDuelo(AZAR_INICIAL, ["a", "b"]).duelo!;
      expect(intentos.slice(0, -1).every((x) => M.ganaMano(...x) === null)).toBe(true);
      gana[M.ganaMano(...intentos.at(-1)!)!]!++;
    }
    expect(Math.abs(gana[0]! - 3000)).toBeLessThan(250);
  });
  it("la moneda es justa", () => {
    let caras = 0;
    for (let i = 0; i < 20_000; i++) caras += M.lanzarMoneda(AZAR_INICIAL).monedas[0]!.lado;
    expect(Math.abs(caras - 10_000)).toBeLessThan(450);
  });
  it("prepara los dados del juego", () => {
    expect(M.prepararAzar(M.lanzarDados(AZAR_INICIAL), { modo: "dados", cantidad: 1 })).toMatchObject({ modo: "dados", cantidad: 1, tiradas: [] });
    expect(M.prepararAzar(AZAR_INICIAL, { modo: "cubilete", maxTiradas: 3 }).modo).toBe("cubilete");
  });
});

describe("agitar", () => {
  /** Cuenta lanzamientos de un movimiento dado en m/s² a 60 lecturas por segundo. */
  const contar = (ms: number, f: (t: number) => number, sens: "baja" | "media" | "alta" = "media", cada = 1000 / 60) => {
    const d = crearDetector(sens);
    let n = 0;
    for (let t = 0; t < ms; t += cada) if (d(f(t), 0.3, 9.8, t)) n++;
    return n;
  };
  const vaiven = (fuerza: number) => (t: number) => fuerza * Math.sin((t / 1000) * 2 * Math.PI * 4);
  it("una agitación larga lanza una sola vez", () => {
    expect(contar(8000, vaiven(20))).toBe(1);
    expect(contar(8000, vaiven(20), "media", 1000 / 30)).toBe(1);
  });
  it("dos agitaciones separadas lanzan dos veces", () => {
    expect(contar(6000, (t) => (t < 1000 || t > 3500 ? vaiven(20)(t) : 0))).toBe(2);
  });
  it("no lanza al levantar el móvil, al darle un golpe ni al caminar", () => {
    expect(contar(4000, (t) => 9.8 * Math.sin(Math.min(1, t / 600) * 1.5))).toBe(0);
    expect(contar(4000, (t) => (t > 1000 && t < 1040 ? 40 : 0))).toBe(0);
    expect(contar(8000, (t) => 4 * Math.sin((t / 1000) * 2 * Math.PI * 2), "alta")).toBe(0);
  });
  it("la sensibilidad cambia la fuerza necesaria", () => {
    expect([contar(2000, vaiven(12), "alta"), contar(2000, vaiven(12), "baja")]).toEqual([1, 0]);
  });
});

describe("sonidos", () => {
  it("los calculados suenan, sin saturar ni cortarse", () => {
    expect(SONIDOS).toHaveLength(15);
    const efectos = ["toque", "dados", "cubilete", "moneda", "duelo", "gana", "empate"] as const;
    const claves: ClaveCalculada[] = [...SONIDOS.map((s) => s.clave).filter((c) => c !== "aplausos"), "alarma", ...efectos];
    for (const clave of claves) {
      const s = sintetizar(clave);
      let pico = 0;
      let suma = 0;
      for (const v of s) [pico, suma] = [Math.max(pico, Math.abs(v)), suma + v * v];
      expect(Number.isFinite(suma), clave).toBe(true);
      expect(pico, clave).toBeGreaterThan(0.2);
      expect(pico, clave).toBeLessThanOrEqual(1);
      expect(Math.abs(s.at(-1)!), clave).toBeLessThan(0.001);
      expect(s.length / FRECUENCIA, clave).toBeLessThanOrEqual(9);
    }
  });
});

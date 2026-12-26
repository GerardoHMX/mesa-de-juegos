// Dados, Cubilete, moneda y piedra, papel o tijera. El resultado se decide
// aquí, antes de cualquier animación.

import { AZAR_INICIAL, type ConfigJuego, type EstadoAzar, type ManoDuelo } from "../datos/tipos";
import { enteroAlAzar, nuevoId } from "./azar";

const MAX_HISTORIAL = 10;
export const MAX_TIRADAS_CUBILETE = 3;

const conQuien = (quien: string | undefined) => (quien ? { quien } : {});
const sumar = <T>(nuevo: T, lista: readonly T[]) => [nuevo, ...lista].slice(0, MAX_HISTORIAL);

/** Mesa limpia al empezar una partida, con lo que usa ese juego. */
export function prepararAzar(e: EstadoAzar, c: ConfigJuego["azar"]): EstadoAzar {
  const base = { ...AZAR_INICIAL, modo: e.modo, cantidad: e.cantidad };
  if (c.modo === "dados") return { ...base, modo: "dados", cantidad: c.cantidad };
  return c.modo === "cubilete" ? { ...base, modo: "cubilete" } : base;
}

// ---------- Dados ----------

export function lanzarDados(e: EstadoAzar, quien?: string): EstadoAzar {
  const dados = Array.from({ length: e.cantidad }, () => 1 + enteroAlAzar(6));
  return { ...e, tiradas: sumar({ id: nuevoId(), dados, ...conQuien(quien) }, e.tiradas) };
}

export function coincidencia(dados: readonly number[]): "Dobles" | "Triples" | null {
  const distintos = new Set(dados).size;
  if (dados.length === 3 && distintos === 1) return "Triples";
  return distintos < dados.length ? "Dobles" : null;
}

// ---------- Cubilete ----------

export const CARAS = ["A", "K", "Q", "J", "10", "9"] as const;
const PLURAL = ["ases", "K", "Q", "J", "dieces", "nueves"];

export const puedeTirarCubilete = ({ cubilete: c }: EstadoAzar, max: number) =>
  c.tiradas < max && !(c.tiradas > 0 && c.apartados.every(Boolean));

export function lanzarCubilete(e: EstadoAzar, max: number, quien?: string): EstadoAzar {
  if (!puedeTirarCubilete(e, max)) return e;
  const c = e.cubilete;
  const dados = Array.from({ length: 5 }, (_, i) => (c.apartados[i] ? c.dados[i]! : enteroAlAzar(6)));
  const tiradas = c.tiradas + 1;
  const mano = { id: nuevoId(), dados, tiradas, ...conQuien(quien) };
  return {
    ...e,
    cubilete: { dados, tiradas, apartados: c.tiradas ? c.apartados : dados.map(() => false) },
    // Cada turno ocupa una sola línea, que se actualiza con cada tirada.
    manos: sumar(mano, c.tiradas ? e.manos.slice(1) : e.manos),
  };
}

export const apartar = (e: EstadoAzar, i: number): EstadoAzar => ({
  ...e,
  cubilete: { ...e.cubilete, apartados: e.cubilete.apartados.map((x, k) => (k === i ? !x : x)) },
});

export const soltarCubilete = (e: EstadoAzar): EstadoAzar =>
  e.cubilete.tiradas ? { ...e, cubilete: AZAR_INICIAL.cubilete } : e;

export function jugada(dados: readonly number[]): string {
  const grupos = CARAS.map((_, cara) => ({ cara, n: dados.filter((d) => d === cara).length }))
    .filter((g) => g.n > 1)
    .sort((a, b) => b.n - a.n);
  const [a, b] = grupos;
  if (!a) return "Nada";
  const de = PLURAL[a.cara]!;
  if (a.n === 5) return `Quintilla de ${de}`;
  if (a.n === 4) return `Póker de ${de}`;
  if (a.n === 3) return b ? `Full de ${de} y ${PLURAL[b.cara]}` : `Tercia de ${de}`;
  return b ? `Dos pares, ${de} y ${PLURAL[b.cara]}` : `Par de ${de}`;
}

// ---------- Moneda ----------

export const lanzarMoneda = (e: EstadoAzar, quien?: string): EstadoAzar => ({
  ...e,
  monedas: sumar({ id: nuevoId(), lado: enteroAlAzar(2) as 0 | 1, ...conQuien(quien) }, e.monedas),
});

// ---------- Piedra, papel o tijera ----------

export const MANOS: readonly ManoDuelo[] = ["piedra", "papel", "tijera"];

/** 0 si gana la primera, 1 si gana la segunda o null si empatan. */
export function ganaMano(a: ManoDuelo, b: ManoDuelo): 0 | 1 | null {
  if (a === b) return null;
  return (MANOS.indexOf(a) - MANOS.indexOf(b) + 3) % 3 === 1 ? 0 : 1;
}

export function jugarDuelo(e: EstadoAzar, nombres: [string, string]): EstadoAzar {
  const intentos: [ManoDuelo, ManoDuelo][] = [];
  do intentos.push([MANOS[enteroAlAzar(3)]!, MANOS[enteroAlAzar(3)]!]);
  while (ganaMano(...intentos.at(-1)!) === null);
  return { ...e, duelo: { id: nuevoId(), nombres, intentos } };
}

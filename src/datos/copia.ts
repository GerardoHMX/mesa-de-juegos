// Archivo de copia: una cabecera fija, los datos en JSON y las fotos una tras otra.
// Así las fotos no se convierten a texto y se leen de una en una.

import { nombreRepetido } from "../logica/jugadores";
import { pausar } from "../logica/tiempo";
import type { NombreColeccion, Volcado } from "./almacen";
import { MIGRACIONES } from "./migraciones";
import type { Foto, Id, Partida } from "./tipos";

const MARCA = "MESAJUEG";
export const FORMATO = 1;
/** Marca, formato, tamaño de los datos y su huella SHA-256. */
const CABECERA = 8 + 4 + 4 + 32;
const COLECCIONES = ["jugadores", "juegos", "noches", "series", "partidas", "deshacer"] as const satisfies NombreColeccion[];

interface FotoEnCopia extends Omit<Foto, "blob"> {
  tipo: string;
  bytes: number;
  huella: string;
}

interface Contenido extends Omit<Volcado, "fotos"> {
  /** Versión de la base de datos de la que salió. */
  base: number;
  creadaEn: number;
  fotos: FotoEnCopia[];
}

export class ErrorCopia extends Error {
  constructor(readonly motivo: "danada" | "posterior") {
    super(`Copia ${motivo}`);
    this.name = "ErrorCopia";
  }
}

const huellaDe = async (datos: BufferSource) => new Uint8Array(await crypto.subtle.digest("SHA-256", datos));
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export async function crearCopia({ fotos, ...datos }: Volcado, ahora = Date.now()): Promise<Blob> {
  const fichas: FotoEnCopia[] = [];
  for (const { blob, ...f } of fotos)
    fichas.push({ ...f, tipo: blob.type, bytes: blob.size, huella: hex(await huellaDe(await blob.arrayBuffer())) });
  const contenido: Contenido = { ...datos, base: MIGRACIONES.length, creadaEn: ahora, fotos: fichas };
  const json = new TextEncoder().encode(JSON.stringify(contenido));
  const cabecera = new Uint8Array(CABECERA);
  const vista = new DataView(cabecera.buffer);
  cabecera.set(new TextEncoder().encode(MARCA));
  vista.setUint32(8, FORMATO);
  vista.setUint32(12, json.length);
  cabecera.set(await huellaDe(json), 16);
  return new Blob([cabecera, json, ...fotos.map((f) => f.blob)], { type: "application/octet-stream" });
}

export interface Copia {
  creadaEn: number;
  datos: Volcado;
}

/** Lee y comprueba el archivo entero antes de devolver nada. */
export async function leerCopia(archivo: Blob): Promise<Copia> {
  const danada = () => new ErrorCopia("danada");
  const cabecera = new Uint8Array(await archivo.slice(0, CABECERA).arrayBuffer());
  if (cabecera.length < CABECERA || new TextDecoder().decode(cabecera.slice(0, 8)) !== MARCA) throw danada();
  const vista = new DataView(cabecera.buffer);
  if (vista.getUint32(8) > FORMATO) throw new ErrorCopia("posterior");
  let desde = CABECERA + vista.getUint32(12);
  const json = await archivo.slice(CABECERA, desde).arrayBuffer();
  if (hex(await huellaDe(json)) !== hex(cabecera.slice(16))) throw danada();

  let contenido: Contenido;
  try {
    contenido = JSON.parse(new TextDecoder().decode(json));
  } catch {
    throw danada();
  }
  // Al añadir una migración hay que convertir aquí las copias de bases anteriores.
  if (contenido.base > MIGRACIONES.length) throw new ErrorCopia("posterior");
  const conId = (lista: unknown) => Array.isArray(lista) && lista.every((x) => typeof x?.id === "string");
  if (![...COLECCIONES, "fotos" as const].every((c) => conId(contenido[c]))) throw danada();
  if (contenido.partidas.some((p) => !Array.isArray(p.participantes) || !Array.isArray(p.fotos))) throw danada();

  const { base: _base, creadaEn, fotos: fichas, ...resto } = contenido;
  const fotos: Foto[] = [];
  for (const { tipo, bytes, huella, ...f } of fichas) {
    const datos = await archivo.slice(desde, desde + bytes).arrayBuffer();
    if (datos.byteLength !== bytes || hex(await huellaDe(datos)) !== huella) throw danada();
    fotos.push({ ...f, blob: new Blob([datos], { type: tipo }) });
    desde += bytes;
  }
  if (desde !== archivo.size) throw danada();
  return { creadaEn, datos: { ...resto, fotos } };
}

/** Cambia unos identificadores por otros en cualquier parte de los datos, también en las claves. */
function renombrar<T>(dato: T, ids: Map<Id, Id>): T {
  if (typeof dato === "string") return (ids.get(dato) ?? dato) as T;
  if (Array.isArray(dato)) return dato.map((x) => renombrar(x, ids)) as T;
  if (dato && typeof dato === "object")
    return Object.fromEntries(Object.entries(dato).map(([k, v]) => [ids.get(k) ?? k, renombrar(v, ids)])) as T;
  return dato;
}

/** Une por `id`: lo de este dispositivo manda y de la copia entra lo que falta. */
const unir = <T extends { id: Id }>(mios: T[], suyos: T[]) => [
  ...mios,
  ...suyos.filter((s) => !mios.some((m) => m.id === s.id)),
];

/**
 * Suma la copia a lo que ya hay. Los ajustes no cambian. Una misma partida se
 * queda en su versión más reciente, y nunca hay dos partidas activas ni dos
 * noches abiertas.
 */
export function combinar(mio: Volcado, copia: Volcado): Volcado {
  // Quien se llama igual en los dos dispositivos es la misma persona.
  const ids = new Map<Id, Id>();
  for (const j of copia.jugadores) {
    if (mio.jugadores.some((x) => x.id === j.id)) continue;
    const igual = mio.jugadores.find((x) => nombreRepetido(j.nombre, [x]));
    if (igual && !copia.jugadores.some((x) => x.id === igual.id)) ids.set(j.id, igual.id);
  }
  const { fotos: suyasFotos, ...sinFotos } = copia;
  const suyo = ids.size ? renombrar(sinFotos, ids) : sinFotos;

  const partidas = new Map<Id, Partida>(mio.partidas.map((p) => [p.id, p]));
  const pasos = new Map(mio.deshacer.map((d) => [d.id, d]));
  for (const p of suyo.partidas) {
    const mia = partidas.get(p.id);
    const vieja = mia && (mia.estado === "activa" || mia.actualizadaEn >= p.actualizadaEn);
    if (vieja || (mia?.estado === "terminada" && p.estado !== "terminada")) continue;
    partidas.set(p.id, p.estado === "activa" ? { ...pausar(p, p.actualizadaEn), estado: "guardada" } : p);
    const suyos = suyo.deshacer.find((d) => d.id === p.id);
    if (suyos) pasos.set(p.id, suyos);
    else pasos.delete(p.id);
  }

  const abierta = mio.noches.some((n) => n.estado === "abierta");
  const noches = suyo.noches.map((n) => {
    if (!abierta || n.estado === "cerrada") return n;
    const finales = suyo.partidas.filter((p) => p.nocheId === n.id).map((p) => p.terminadaEn ?? 0);
    return { ...n, estado: "cerrada" as const, fin: Math.max(n.inicio, ...finales) };
  });

  const jugadores = unir(mio.jugadores, suyo.jugadores.filter((j) => ![...ids.values()].includes(j.id)));
  const lista = [...partidas.values()];
  const usadas = new Set([
    ...lista.flatMap((p) => p.fotos),
    ...jugadores.flatMap((j) => (j.imagen?.tipo === "foto" ? [j.imagen.fotoId] : [])),
  ]);
  return {
    ...mio,
    jugadores,
    juegos: unir(mio.juegos, suyo.juegos),
    noches: unir(mio.noches, noches),
    series: unir(mio.series, suyo.series),
    partidas: lista,
    deshacer: [...pasos.values()],
    fotos: unir(mio.fotos, suyasFotos).filter((f) => usadas.has(f.id)),
  };
}

const DIAS_COPIA = 30;
const DIA = 86_400_000;

/** Toca recordarla a los 30 días de la última, o de la primera partida, si se ha jugado algo desde entonces. */
export function tocaCopia(terminadas: Partida[], ultima: number | undefined, aplazada: number | undefined, ahora: number) {
  const nuevas = terminadas.filter((p) => p.actualizadaEn > (ultima ?? 0));
  if (nuevas.length === 0 || ahora < (aplazada ?? 0)) return false;
  return ahora - (ultima ?? Math.min(...nuevas.map((p) => p.creadaEn))) >= DIAS_COPIA * DIA;
}
export const aplazarCopia = (ahora: number) => ahora + 7 * DIA;

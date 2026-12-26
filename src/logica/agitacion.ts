import type { Sensibilidad } from "../datos/tipos";

type Vector = [number, number, number];

/** Aceleración mínima de cada sacudida, sin contar la gravedad, en m/s². */
const UMBRAL: Record<Sensibilidad, number> = { baja: 17, media: 11, alta: 7 };
const SACUDIDAS = 3;
const VENTANA_MS = 900;
const PAUSA_MS = 1500;
const CALMA_MS = 350;
const FILTRO_MS = 250;

const punto = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Reconoce una agitación: varias sacudidas seguidas en sentidos opuestos. Un
 * golpe o un giro no bastan. Tras lanzar espera una pausa y a que el móvil se
 * calme, así una agitación larga solo cuenta una vez.
 */
export function crearDetector(sensibilidad: Sensibilidad) {
  const umbral = UMBRAL[sensibilidad];
  let gravedad: Vector | null = null;
  let antes = 0;
  let ultima: Vector | null = null;
  let sacudidas: number[] = [];
  let bloqueadoHasta = 0;
  let fuerteEn = 0;
  let armado = true;

  return (x: number, y: number, z: number, t: number): boolean => {
    const a: Vector = [x, y, z];
    if (!gravedad || t - antes > 1000) {
      gravedad = a;
      antes = t;
      ultima = null;
      sacudidas = [];
      return false;
    }
    const peso = 1 - Math.exp(-(t - antes) / FILTRO_MS);
    antes = t;
    gravedad = gravedad.map((g, i) => g + (a[i]! - g) * peso) as Vector;
    const d = a.map((v, i) => v - gravedad![i]!) as Vector;
    const fuerte = Math.hypot(...d) > umbral;

    if (!armado) {
      if (fuerte) fuerteEn = t;
      if (t >= bloqueadoHasta && t - fuerteEn >= CALMA_MS) armado = true;
      return false;
    }
    if (!fuerte || (ultima && punto(d, ultima) >= 0)) {
      if (sacudidas.length && t - sacudidas.at(-1)! > VENTANA_MS) ultima = null;
      return false;
    }
    ultima = d;
    sacudidas = [...sacudidas.filter((s) => t - s < VENTANA_MS), t];
    if (sacudidas.length < SACUDIDAS) return false;
    armado = false;
    bloqueadoHasta = t + PAUSA_MS;
    fuerteEn = t;
    ultima = null;
    sacudidas = [];
    return true;
  };
}

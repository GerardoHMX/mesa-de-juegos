// Dibuja el resultado de una partida o de una jornada para compartirlo. Todo ocurre en el dispositivo.

export interface DatosImagen {
  titulo: string;
  detalle: string;
  ganadores: string;
  conCorona: boolean;
  filas: { puesto: number; nombre: string; detalle: string; puntos: string; unidad: string; color: string; cara: CanvasImageSource | null; letras: string }[];
  juegos: { nombre: string; partidas: string; color: string; lineas: string[] }[];
}

const ANCHO = 1080;
const MARGEN = 64;
const DENTRO = ANCHO - 2 * MARGEN;
const FUENTE = '-apple-system, BlinkMacSystemFont, "Inter Mesa", sans-serif';
const TINTA = "#14161c";
const SUAVE = "#434859";
/** Las mismas ondas del fondo de la app: color, y de los dos extremos y curvas, de 0 a 1. */
const ONDAS: [string, number, number, number, number][] = [
  ["#8fd0ff", 0.2, 0.07, 0.3, 0.11],
  ["#4aa8ff", 0.39, 0.25, 0.5, 0.28],
  ["#35d0d6", 0.59, 0.47, 0.69, 0.5],
  ["#ff7ea6", 0.76, 0.64, 0.85, 0.67],
  ["#ffb35c", 0.91, 0.79, 0.96, 0.83],
];
const CORONA = new Path2D("M4 18h16M4.5 14.5 3 7l5 3.5L12 5l4 5.500L21 7l-1.500 7.500z");

/** Parte un texto en líneas que caben en el ancho. */
function partir(ctx: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const lineas: string[] = [];
  let linea = "";
  for (const palabra of texto.split(" ")) {
    const larga = linea ? `${linea} ${palabra}` : palabra;
    if (linea && ctx.measureText(larga).width > ancho) {
      lineas.push(linea);
      linea = palabra;
    } else linea = larga;
  }
  return [...lineas, linea];
}

function recortar(ctx: CanvasRenderingContext2D, texto: string, ancho: number) {
  if (ctx.measureText(texto).width <= ancho) return texto;
  let corto = texto;
  while (corto && ctx.measureText(`${corto}…`).width > ancho) corto = corto.slice(0, -1);
  return `${corto.trimEnd()}…`;
}

export function dibujarResultado(d: DatosImagen): HTMLCanvasElement {
  const lienzo = document.createElement("canvas");
  lienzo.width = ANCHO;
  const ctx = lienzo.getContext("2d")!;
  const letra = (peso: number, tam: number, color = TINTA) => {
    ctx.font = `${peso} ${tam}px ${FUENTE}`;
    ctx.fillStyle = color;
  };

  letra(800, 62);
  const titulo = partir(ctx, d.titulo, DENTRO);
  letra(800, 46);
  const ganadores = partir(ctx, d.ganadores, DENTRO - (d.conCorona ? 180 : 80));
  const altoTitulo = 150 + titulo.length * 72 + 50;
  const altoTabla = 60 + ganadores.length * 58 + 20 + d.filas.length * 104 + 10;
  const altoJuego = (j: DatosImagen["juegos"][number]) => 100 + j.lineas.length * 46 + 14;
  lienzo.height = altoTitulo + altoTabla + d.juegos.reduce((n, j) => n + altoJuego(j) + 24, 24) + 60;
  const alto = lienzo.height;

  ctx.fillStyle = "#cdeaff";
  ctx.fillRect(0, 0, ANCHO, alto);
  for (const [color, a, c1, c2, b] of ONDAS) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, a * alto);
    ctx.bezierCurveTo(ANCHO * 0.3, c1 * alto, ANCHO * 0.6, c2 * alto, ANCHO, b * alto);
    ctx.lineTo(ANCHO, alto);
    ctx.lineTo(0, alto);
    ctx.fill();
  }
  const panel = (y: number, h: number) => {
    ctx.fillStyle = "rgb(255 255 255 / 0.9)";
    ctx.beginPath();
    ctx.roundRect(MARGEN - 24, y, DENTRO + 48, h, 28);
    ctx.fill();
  };

  ctx.textBaseline = "alphabetic";
  letra(700, 34, SUAVE);
  ctx.fillText("Mesa de Juegos", MARGEN, 90);
  let y = 90;
  letra(800, 62);
  for (const l of titulo) ctx.fillText(l, MARGEN, (y += 72));
  letra(600, 34, SUAVE);
  ctx.fillText(recortar(ctx, d.detalle, DENTRO), MARGEN, y + 50);

  y = altoTitulo;
  panel(y, altoTabla);
  if (d.conCorona) {
    ctx.save();
    ctx.translate(MARGEN + 6, y + 26);
    ctx.scale(3.2, 3.2);
    ctx.fillStyle = "#ffc400";
    ctx.strokeStyle = "#7a4b00";
    ctx.lineWidth = 2;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.fill(CORONA);
    ctx.stroke(CORONA);
    ctx.restore();
  }
  letra(800, 46);
  let linea = y + 24;
  for (const l of ganadores) ctx.fillText(l, MARGEN + (d.conCorona ? 104 : 12), (linea += 58));
  y = linea + 40;
  for (const f of d.filas) {
    const centro = y + 52;
    ctx.fillStyle = "rgb(20 30 60 / 0.12)";
    ctx.fillRect(MARGEN, y, DENTRO, 2);
    letra(700, 36, SUAVE);
    ctx.fillText(`${f.puesto}.º`, MARGEN + 12, centro + 13);
    ctx.save();
    ctx.beginPath();
    ctx.arc(MARGEN + 126, centro, 36, 0, 7);
    ctx.fillStyle = f.color;
    ctx.fill();
    ctx.clip();
    if (f.cara) ctx.drawImage(f.cara, MARGEN + 90, centro - 36, 72, 72);
    ctx.restore();
    if (!f.cara && f.letras) {
      letra(800, 32, "#fff");
      ctx.textAlign = "center";
      ctx.fillText(f.letras, MARGEN + 126, centro + 11);
      ctx.textAlign = "start";
    }
    letra(800, 44);
    ctx.textAlign = "end";
    ctx.fillText(f.puntos, MARGEN + DENTRO - 12, centro + 6);
    const anchoPuntos = Math.max(110, ctx.measureText(f.puntos).width);
    letra(600, 26, SUAVE);
    ctx.fillText(f.unidad, MARGEN + DENTRO - 12, centro + 38);
    ctx.textAlign = "start";
    const cabe = DENTRO - 190 - anchoPuntos - 40;
    letra(700, 38);
    ctx.fillText(recortar(ctx, f.nombre, cabe), MARGEN + 184, centro + (f.detalle ? 2 : 13));
    letra(500, 28, SUAVE);
    ctx.fillText(recortar(ctx, f.detalle, cabe), MARGEN + 184, centro + 38);
    y += 104;
  }

  y = altoTitulo + altoTabla + 24;
  for (const j of d.juegos) {
    const h = altoJuego(j);
    panel(y, h);
    ctx.fillStyle = j.color;
    ctx.beginPath();
    ctx.roundRect(MARGEN + 6, y + 32, 14, 44, 7);
    ctx.fill();
    letra(600, 30, SUAVE);
    ctx.textAlign = "end";
    ctx.fillText(j.partidas, MARGEN + DENTRO - 12, y + 66);
    ctx.textAlign = "start";
    letra(800, 40);
    ctx.fillText(recortar(ctx, j.nombre, DENTRO - 300), MARGEN + 38, y + 68);
    letra(500, 32);
    j.lineas.forEach((l, i) => ctx.fillText(recortar(ctx, l, DENTRO - 50), MARGEN + 38, y + 124 + i * 46));
    y += h + 24;
  }
  return lienzo;
}

export const aPng = (lienzo: HTMLCanvasElement) =>
  new Promise<Blob>((si, no) => lienzo.toBlob((b) => (b ? si(b) : no(new Error("No se pudo crear la imagen"))), "image/png"));

export async function cargarImagen(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

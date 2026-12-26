export const LADO_JUGADOR = 256;
export const LADO_TABLERO = 1600;

/** Lee una foto respetando su orientación y la reduce para poder recortarla con fluidez. */
export async function leerFoto(archivo: File, maximo = 1024): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, maximo / Math.max(img.naturalWidth, img.naturalHeight));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.max(1, Math.round(img.naturalWidth * escala));
    lienzo.height = Math.max(1, Math.round(img.naturalHeight * escala));
    lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return lienzo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface Encuadre {
  /** Centro del recorte, de 0 a 1 en cada eje. */
  x: number;
  y: number;
  /** 1 abarca el lado corto completo. */
  zoom: number;
}

/** Zona cuadrada de la foto, siempre dentro de sus bordes. */
export function zona(ancho: number, alto: number, { x, y, zoom }: Encuadre) {
  const lado = Math.min(ancho, alto) / zoom;
  const ajustar = (centro: number, total: number) =>
    Math.min(total - lado, Math.max(0, centro * total - lado / 2));
  return { izquierda: ajustar(x, ancho), arriba: ajustar(y, alto), lado };
}

export function dibujarRecorte(destino: HTMLCanvasElement, foto: HTMLCanvasElement, e: Encuadre) {
  const z = zona(foto.width, foto.height, e);
  const ctx = destino.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, destino.width, destino.height);
  ctx.drawImage(foto, z.izquierda, z.arriba, z.lado, z.lado, 0, 0, destino.width, destino.height);
}

export function aJpeg(lienzo: HTMLCanvasElement): Promise<Blob> {
  return new Promise((si, no) =>
    lienzo.toBlob((b) => (b ? si(b) : no(new Error("No se pudo crear la imagen"))), "image/jpeg", 0.85),
  );
}

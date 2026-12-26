import type { Jugador } from "../datos/tipos";

/** Todos admiten letras blancas encima con contraste suficiente. */
export const COLORES: readonly { valor: string; nombre: string }[] = [
  { valor: "#0a66d8", nombre: "Azul" },
  { valor: "#d81e5b", nombre: "Frambuesa" },
  { valor: "#0b7f6d", nombre: "Turquesa" },
  { valor: "#c25400", nombre: "Naranja" },
  { valor: "#7a3fc9", nombre: "Violeta" },
  { valor: "#2f7d1f", nombre: "Verde" },
  { valor: "#c4162f", nombre: "Rojo" },
  { valor: "#0b7285", nombre: "Petróleo" },
  { valor: "#a8328f", nombre: "Magenta" },
  { valor: "#8a5a00", nombre: "Mostaza" },
  { valor: "#4b57d6", nombre: "Índigo" },
  { valor: "#5a6072", nombre: "Gris" },
];

/** Primer color sin usar; si no quedan, el menos repetido. */
export function colorLibre(jugadores: readonly Pick<Jugador, "color">[]): string {
  const usos = (c: string) => jugadores.filter((j) => j.color === c).length;
  return COLORES.map((c) => c.valor).reduce((a, b) => (usos(b) < usos(a) ? b : a));
}

export function letras(nombre: string, cuantas: 0 | 1 | 2): string {
  const limpio = nombre.replace(/\s+/g, "");
  return [...limpio]
    .slice(0, cuantas)
    .map((l, i) => (i === 0 ? l.toLocaleUpperCase("es") : l.toLocaleLowerCase("es")))
    .join("");
}

const normal = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");

export const nombreRepetido = (nombre: string, otros: readonly Pick<Jugador, "nombre">[]) =>
  otros.some((j) => normal(j.nombre) === normal(nombre));

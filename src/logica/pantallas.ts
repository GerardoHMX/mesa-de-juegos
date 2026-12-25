import type { Pantalla } from "../datos/tipos";

export const PANTALLAS: readonly { id: Pantalla; nombre: string }[] = [
  { id: "marcador", nombre: "Marcador" },
  { id: "azar", nombre: "Azar" },
  { id: "sonidos", nombre: "Sonidos" },
];

export const indiceDe = (id: Pantalla) =>
  Math.max(
    0,
    PANTALLAS.findIndex((p) => p.id === id),
  );

/** Pantalla que ocupa la mayor parte de la vista según el desplazamiento. */
export function pantallaVisible(desplazamiento: number, ancho: number): Pantalla {
  const i = ancho > 0 ? Math.round(desplazamiento / ancho) : 0;
  return PANTALLAS[Math.min(PANTALLAS.length - 1, Math.max(0, i))]!.id;
}

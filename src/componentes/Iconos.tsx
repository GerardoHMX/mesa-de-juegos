const trazos = {
  menu: "M5 12h.01M12 12h.01M19 12h.01",
  cerrar: "M6 6l12 12M18 6 6 18",
  volver: "M15 5l-7 7 7 7",
  avanzar: "M9 5l7 7-7 7",
  mas: "M12 5v14M5 12h14",
  noche: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.500 10.500z",
  guardadas: "M6 4h12v16l-6-4.500L6 20z",
  jugadores: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20a6.500 6.500 0 0 1 13 0M16 4.500a3.500 3.500 0 0 1 0 6M18 14.500a6.500 6.500 0 0 1 3.500 5.500",
  juegos: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM8.500 8.500h.01M15.500 15.500h.01M12 12h.01",
  estadisticas: "M5 20v-7M12 20V4M19 20v-11",
  ajustes: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  copia: "M12 4v11M7.500 11l4.500 4.500 4.500-4.500M4 20h16",
  web: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5.500 5 12.500 0 18M12 3c-5 5.500-5 12.500 0 18",
  eliminar: "M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5",
  instalar: "M8 2.500h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM12 7v7M9 11.500l3 3 3-3",
} as const;

export type NombreIcono = keyof typeof trazos;

export function Icono({ nombre, grosor = 2.2 }: { nombre: NombreIcono; grosor?: number }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={nombre === "menu" ? 4 : grosor}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={trazos[nombre]} />
    </svg>
  );
}

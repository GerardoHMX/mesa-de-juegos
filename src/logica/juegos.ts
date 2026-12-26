import type { ConfigJuego, Id, Juego } from "../datos/tipos";

const BASE: ConfigJuego = {
  tipo: "puntos",
  gana: "mas",
  permiteEmpate: true,
  permiteEquipos: false,
  minParticipantes: 2,
  usaTurnos: true,
  permiteCambiarSentido: true,
  sentidoInicial: 1,
  inicio: "orden",
  tiempo: { modo: "ninguno" },
  azar: { modo: "ninguno" },
  botonesPuntos: [1, 5, 10],
};

const DE_TABLERO: ConfigJuego = {
  ...BASE,
  tipo: "resultado",
  maxParticipantes: 2,
  permiteCambiarSentido: false,
  inicio: "sortear",
};

const juego = (id: string, nombre: string, config: ConfigJuego): Juego => ({
  id,
  nombre,
  incluido: true,
  config,
});

/** Valores de partida del apartado 7. Lo que cambie el usuario se guarda aparte. */
export const JUEGOS_INCLUIDOS: readonly Juego[] = [
  juego("domino", "Dominó", { ...BASE, permiteEquipos: true, maxParticipantes: 4, meta: 100, porManos: true }),
  juego("uno", "UNO", { ...BASE, meta: 500, porManos: true, botonesPuntos: [10, 20, 50] }),
  juego("parchis", "Parchís", {
    ...BASE,
    tipo: "orden_llegada",
    maxParticipantes: 4,
    azar: { modo: "dados", cantidad: 1 },
  }),
  juego("monopoly", "Monopoly", {
    ...BASE,
    tipo: "ultimo_en_pie",
    patrimonio: true,
    permiteEmpate: false,
    azar: { modo: "dados", cantidad: 2 },
  }),
  juego("ajedrez", "Ajedrez", DE_TABLERO),
  juego("damas", "Damas", DE_TABLERO),
  juego("cubilete", "Cubilete", {
    ...BASE,
    tipo: "resultado",
    permiteEmpate: false,
    azar: { modo: "cubilete", maxTiradas: 3 },
  }),
  juego("otro", "Otro", { ...BASE, minParticipantes: 1 }),
];

export const CONFIG_NUEVA = BASE;

/**
 * Lo guardado antes de la versión 0.7.0 no dice si se juega por manos ni si se
 * anota el patrimonio: toma lo propio de cada juego. Lo que se quitó a mano se respeta.
 */
export function conModo(id: Id, c: ConfigJuego): ConfigJuego {
  if ((id === "domino" || id === "uno") && c.porManos === undefined) return { ...c, porManos: true };
  if (id === "monopoly" && c.patrimonio === undefined) return { ...c, patrimonio: true };
  return c;
}

export const esPorManos = (c: ConfigJuego) => c.tipo === "puntos" && c.porManos === true;

/** Une los juegos incluidos con lo guardado, que manda sobre el original. */
export function unirJuegos(guardados: readonly Juego[]): Juego[] {
  const cambios = new Map(guardados.map((j) => [j.id, { ...j, config: conModo(j.id, j.config) }]));
  const propios = guardados
    .filter((j) => !j.incluido)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return [...JUEGOS_INCLUIDOS.map((j) => cambios.get(j.id) ?? j), ...propios];
}

export function describirConfig(c: ConfigJuego): string {
  switch (c.tipo) {
    case "puntos":
      return `${c.porManos ? "Por manos. " : ""}Gana quien tiene ${c.gana === "mas" ? "más" : "menos"} puntos${c.meta ? `, meta de ${c.meta}` : ""}`;
    case "resultado":
      return c.permiteEmpate ? "Se marca quién gana o si hay empate" : "Se marca quién gana";
    case "ultimo_en_pie":
      return c.patrimonio ? "Gana el último en pie o el mayor patrimonio" : "Gana el último en pie";
    case "orden_llegada":
      return "Cuenta el orden de llegada";
  }
}

export function describirParticipantes({ minParticipantes: min, maxParticipantes: max }: ConfigJuego) {
  if (max === undefined) return `${min} o más jugadores`;
  if (max === min) return `${min} ${min === 1 ? "jugador" : "jugadores"}`;
  return `De ${min} a ${max} jugadores`;
}

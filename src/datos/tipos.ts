// Modelo de datos. Parte del apartado 9 de la especificación, con los huecos
// corregidos que se anotan en DECISIONES.md.

export type Id = string;

export interface Jugador {
  id: Id;
  nombre: string;
  color: string;
  /** Sin imagen se muestran las iniciales sobre el color. */
  imagen?: { tipo: "foto"; fotoId: Id } | { tipo: "avatar"; clave: string };
  /** Letras del nombre que se muestran sin imagen. Con 0 queda solo el color. */
  iniciales: 0 | 1 | 2;
  oculto: boolean;
  creadoEn: number;
}

export type TipoResultado = "puntos" | "resultado" | "ultimo_en_pie" | "orden_llegada";

export type ConfigTiempo =
  | { modo: "ninguno" }
  | { modo: "cuenta_atras"; segundos: number; reiniciaPorTurno: boolean; pasaTurno: boolean }
  | { modo: "hacia_delante" }
  | { modo: "doble"; segundos: number; incremento: number };

export interface ConfigJuego {
  tipo: TipoResultado;
  gana: "mas" | "menos";
  meta?: number;
  /** Solo en "puntos": quien gana la mano suma lo que les queda a los demás. */
  porManos?: boolean;
  /** Solo en "ultimo_en_pie": si se corta antes, ordena el patrimonio de quienes siguen. */
  patrimonio?: boolean;
  permiteEmpate: boolean;
  permiteEquipos: boolean;
  /** Cuenta jugadores, no equipos. */
  minParticipantes: number;
  /** Cuenta jugadores, no equipos. Sin valor, no hay límite. */
  maxParticipantes?: number;
  usaTurnos: boolean;
  permiteCambiarSentido: boolean;
  sentidoInicial: 1 | -1;
  /** Quién empieza si no se elige otra cosa al crear la partida. */
  inicio: "orden" | "sortear";
  tiempo: ConfigTiempo;
  azar:
    | { modo: "dados"; cantidad: 1 | 2 | 3 }
    | { modo: "cubilete"; maxTiradas: number }
    | { modo: "ninguno" };
  botonesPuntos: number[];
}

export interface Juego {
  id: Id;
  nombre: string;
  incluido: boolean;
  config: ConfigJuego;
}

export interface Participante {
  id: Id;
  nombre: string;
  /** Solo en equipos. Un participante individual usa el color del jugador. */
  color?: string;
  jugadores: Id[];
  /** Integrantes que dejaron la partida sin que se retire el equipo. */
  jugadoresRetirados: Id[];
  estado: "activo" | "eliminado" | "retirado" | "llegado";
}

export interface Anotacion {
  id: Id;
  mano: number;
  participanteId: Id;
  puntos: number;
  /** Lo que le quedaba al acabar la mano. Solo si se juega por manos; quien gana tiene 0. */
  enContra?: number;
  en: number;
}

export interface EstadoTurno {
  orden: Id[];
  actual: Id | null;
  sentido: 1 | -1;
  /** Veces seguidas que repite quien tiene el turno. */
  repeticiones: number;
}

export interface EstadoTiempo {
  corriendoDesde?: number;
  acumuladoMs: number;
  dobleRestanteMs?: Record<Id, number>;
}

export interface Resultado {
  puestos: Id[][];
  empate: boolean;
}

export interface Partida {
  id: Id;
  juegoId: Id;
  juegoNombre: string;
  config: ConfigJuego;
  nocheId?: Id;
  serieId?: Id;
  papel: "normal" | "ronda" | "final" | "desempate";
  estado: "activa" | "guardada" | "terminada";
  participantes: Participante[];
  anotaciones: Anotacion[];
  turno: EstadoTurno;
  tiempo: EstadoTiempo;
  ordenEliminacion: Id[];
  ordenLlegada: Id[];
  /** Dinero, propiedades y edificios al cortar la partida. */
  patrimonios?: Record<Id, number>;
  resultado?: Resultado;
  fotos: Id[];
  nota: string;
  creadaEn: number;
  actualizadaEn: number;
  terminadaEn?: number;
}

/** Estados anteriores de una partida, del más antiguo al más reciente. */
export interface PilaDeshacer {
  id: Id;
  estados: Partida[];
}

/** Lo que compite en una serie y se copia a cada ronda. */
export type Competidor = Pick<Participante, "id" | "nombre" | "color" | "jugadores">;

/** Cómo se resolvió un empate sin jugar. Solo vale mientras el empate sea entre los mismos. */
export interface Decision {
  entre: Id[];
  metodo: "compartido" | "sorteo";
  elegidos: Id[];
}

/** El avance y el resultado no se guardan: se calculan con sus partidas. */
export interface Serie {
  id: Id;
  juegoId: Id;
  juegoNombre: string;
  config: ConfigJuego;
  participantes: Competidor[];
  rondasPrevistas: number;
  conFinal: boolean;
  /** Sorteo de quién pasa a la final. */
  sorteoFinal?: Decision;
  decision?: Decision;
  creadaEn: number;
}

/** El ganador se calcula con las partidas de la noche. */
export interface Noche {
  id: Id;
  nombre?: string;
  estado: "abierta" | "cerrada";
  inicio: number;
  fin?: number;
  decision?: Decision;
}

export interface Foto {
  id: Id;
  blob: Blob;
  ancho: number;
  alto: number;
  creadaEn: number;
}

export interface Tirada {
  id: Id;
  dados: number[];
  /** Nombre de quien tenía el turno. */
  quien?: string;
}

export type ManoDuelo = "piedra" | "papel" | "tijera";
export type ModoAzar = "dados" | "cubilete" | "moneda" | "duelo";

/** Lo que hay sobre la mesa en la pantalla de Azar. Las listas van de lo más reciente a lo más antiguo. */
export interface EstadoAzar {
  modo: ModoAzar;
  cantidad: 1 | 2 | 3;
  tiradas: Tirada[];
  /** Caras del 0 (as) al 5 (nueve). Vacío, si aún no se ha tirado. */
  cubilete: { dados: number[]; apartados: boolean[]; tiradas: number };
  manos: (Tirada & { tiradas: number })[];
  monedas: { id: Id; lado: 0 | 1; quien?: string }[];
  duelo?: { id: Id; nombres: [string, string]; intentos: [ManoDuelo, ManoDuelo][] };
}

export const AZAR_INICIAL: EstadoAzar = {
  modo: "dados",
  cantidad: 2,
  tiradas: [],
  cubilete: { dados: [], apartados: [], tiradas: 0 },
  manos: [],
  monedas: [],
};

export type Sensibilidad = "baja" | "media" | "alta";
export type Tema = "sistema" | "claro" | "oscuro";
export type Pantalla = "marcador" | "azar" | "sonidos";

export interface Ajustes {
  ultimaPantalla: Pantalla;
  guiaInstalacionVista: boolean;
  vistaMarcador: "auto" | "amplia" | "compacta";
  agitar: boolean;
  sensibilidad: Sensibilidad;
  sonido: boolean;
  /** Sonido corto al pulsar cualquier botón. */
  sonidoBotones: boolean;
  /** De 0 a 100. */
  volumen: number;
  vibracion: boolean;
  moneda: [string, string];
  tema: Tema;
  /** Durante toda la partida, y no solo con el cronómetro en marcha. */
  pantallaEncendida: boolean;
  /** Cuándo se guardó la última copia de seguridad de este dispositivo. */
  ultimaCopia?: number;
  /** No recordar la copia hasta entonces. */
  copiaAplazada?: number;
}

export const AJUSTES_INICIALES: Ajustes = {
  ultimaPantalla: "marcador",
  guiaInstalacionVista: false,
  vistaMarcador: "auto",
  agitar: false,
  sensibilidad: "media",
  sonido: true,
  sonidoBotones: true,
  volumen: 80,
  vibracion: true,
  moneda: ["Cara", "Cruz"],
  tema: "sistema",
  pantallaEncendida: false,
};

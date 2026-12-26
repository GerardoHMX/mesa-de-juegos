// Contrato de la capa de datos. La interfaz solo conoce este archivo, así que
// más adelante se puede añadir otra implementación sin tocar las pantallas.

import type { Ajustes, EstadoAzar, Foto, Juego, Jugador, Noche, Partida, PilaDeshacer, Serie } from "./tipos";

export interface Colecciones {
  jugadores: Jugador;
  juegos: Juego;
  noches: Noche;
  series: Serie;
  partidas: Partida;
  fotos: Foto;
  deshacer: PilaDeshacer;
}

export type NombreColeccion = keyof Colecciones;

/** Todo lo guardado, tal como entra y sale de una copia de seguridad. */
export type Volcado = { [C in NombreColeccion]: Colecciones[C][] } & {
  ajustes: Partial<Ajustes>;
  azar?: EstadoAzar;
};

export interface Almacen {
  obtener<C extends NombreColeccion>(coleccion: C, id: string): Promise<Colecciones[C] | undefined>;
  listar<C extends NombreColeccion>(coleccion: C): Promise<Colecciones[C][]>;
  guardar<C extends NombreColeccion>(coleccion: C, dato: Colecciones[C]): Promise<void>;
  /** Guarda la partida y sus pasos de deshacer a la vez, o nada. */
  guardarPartida(partida: Partida, estados: Partida[]): Promise<void>;
  /** Guarda la partida a la vez que añade o quita sus fotos. */
  cambiarFotos(partida: Partida, nuevas: Foto[], sobran: string[]): Promise<void>;
  /** Quita la partida con sus pasos y sus fotos. */
  borrarPartida(partida: Partida): Promise<void>;
  /** Guarda el jugador y sustituye su foto en la misma operación. */
  guardarJugador(jugador: Jugador, foto?: Foto): Promise<void>;
  borrar(coleccion: NombreColeccion, id: string): Promise<void>;
  leerAjustes(): Promise<Partial<Ajustes>>;
  guardarAjustes(ajustes: Ajustes): Promise<void>;
  leerAzar(): Promise<EstadoAzar | undefined>;
  guardarAzar(azar: EstadoAzar): Promise<void>;
  leerTodo(): Promise<Volcado>;
  /** Sustituye todo lo guardado, o no cambia nada si algo falla. */
  sustituirTodo(datos: Volcado): Promise<void>;
  /** Vacía todas las colecciones y los ajustes, o ninguna si algo falla. */
  borrarTodo(): Promise<void>;
  cerrar(): void;
}

export type MotivoFallo = "sin_espacio" | "version_posterior" | "bloqueada" | "no_disponible";

export class ErrorAlmacen extends Error {
  constructor(
    readonly motivo: MotivoFallo,
    causa?: unknown,
  ) {
    super(`Fallo del almacén: ${motivo}`, { cause: causa });
    this.name = "ErrorAlmacen";
  }
}

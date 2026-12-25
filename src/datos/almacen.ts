// Contrato de la capa de datos. La interfaz solo conoce este archivo, así que
// más adelante se puede añadir otra implementación sin tocar las pantallas.

import type { Ajustes, Foto, Juego, Jugador, Noche, Partida, Serie } from "./tipos";

export interface Colecciones {
  jugadores: Jugador;
  juegos: Juego;
  noches: Noche;
  series: Serie;
  partidas: Partida;
  fotos: Foto;
}

export type NombreColeccion = keyof Colecciones;

export interface Almacen {
  obtener<C extends NombreColeccion>(coleccion: C, id: string): Promise<Colecciones[C] | undefined>;
  listar<C extends NombreColeccion>(coleccion: C): Promise<Colecciones[C][]>;
  guardar<C extends NombreColeccion>(coleccion: C, dato: Colecciones[C]): Promise<void>;
  borrar(coleccion: NombreColeccion, id: string): Promise<void>;
  leerAjustes(): Promise<Partial<Ajustes>>;
  guardarAjustes(ajustes: Ajustes): Promise<void>;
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

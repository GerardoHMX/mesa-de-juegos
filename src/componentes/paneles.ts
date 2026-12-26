import type { Id, Partida } from "../datos/tipos";

export type Panel =
  | { tipo: "mesa" }
  | { tipo: "historial" }
  | { tipo: "mano" }
  | { tipo: "tiempo" }
  | { tipo: "reloj" }
  | { tipo: "terminar"; ganador?: Id }
  | { tipo: "nueva"; previos?: Id[]; papel?: Partida["papel"] }
  | { tipo: "noche" }
  | { tipo: "guardar" }
  | { tipo: "compartir" }
  | { tipo: "serie"; id: Id };

export type AbrirPanel = (panel: Panel) => void;

import type { Id } from "../datos/tipos";

export type Panel =
  | { tipo: "mesa" }
  | { tipo: "historial" }
  | { tipo: "tiempo" }
  | { tipo: "reloj" }
  | { tipo: "terminar"; ganador?: Id }
  | { tipo: "nueva"; previos?: Id[] };

export type AbrirPanel = (panel: Panel) => void;

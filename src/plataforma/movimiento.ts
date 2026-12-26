import { useEffect, useReducer, useRef } from "preact/hooks";
import type { Sensibilidad } from "../datos/tipos";
import { crearDetector } from "../logica/agitacion";

type ConPermiso = { requestPermission?: () => Promise<"granted" | "denied"> };
export type Permiso = "concedido" | "pendiente" | "denegado";

/** Un ordenador puede tener el evento, pero no el sensor. */
export const hayMovimiento = () => "DeviceMotionEvent" in window && matchMedia("(pointer: coarse)").matches;

const pedir = () => (window.DeviceMotionEvent as unknown as ConPermiso | undefined)?.requestPermission;
let permiso: Permiso | undefined;
const oyentes = new Set<() => void>();

/** El iPhone olvida el permiso al cerrar la app y solo lo deja pedir desde un toque. */
export const permisoMovimiento = (): Permiso => (permiso ??= pedir() ? "pendiente" : "concedido");

export async function pedirMovimiento(): Promise<Permiso> {
  if (permisoMovimiento() !== "concedido") {
    try {
      const Evento = window.DeviceMotionEvent as unknown as Required<ConPermiso>;
      permiso = (await Evento.requestPermission()) === "granted" ? "concedido" : "denegado";
    } catch {
      permiso = "denegado";
    }
    oyentes.forEach((f) => f());
  }
  return permisoMovimiento();
}

export function usePermisoMovimiento(): Permiso {
  const [, repintar] = useReducer((n: number, _: void) => n + 1, 0);
  useEffect(() => {
    const f = () => repintar();
    oyentes.add(f);
    return () => void oyentes.delete(f);
  }, []);
  return permisoMovimiento();
}

export function useAgitar(activo: boolean, sensibilidad: Sensibilidad, alAgitar: () => void) {
  const accion = useRef(alAgitar);
  accion.current = alAgitar;
  const permitido = usePermisoMovimiento() === "concedido";
  const escuchar = activo && permitido;
  useEffect(() => {
    if (!escuchar) return;
    const detectar = crearDetector(sensibilidad);
    const alMover = ({ accelerationIncludingGravity: a, timeStamp }: DeviceMotionEvent) => {
      if (a?.x == null || a.y == null || a.z == null) return;
      const lanzar = detectar(a.x, a.y, a.z, timeStamp);
      if (lanzar && document.visibilityState === "visible" && !document.querySelector("dialog[open]")) accion.current();
    };
    window.addEventListener("devicemotion", alMover);
    return () => window.removeEventListener("devicemotion", alMover);
  }, [escuchar, sensibilidad]);
}

// Cronómetro de la partida. El tiempo sale de marcas de reloj, no de contar
// intervalos: el navegador los frena en segundo plano.

import type { ConfigTiempo, EstadoTiempo, Id, Partida } from "../datos/tipos";

const conMarca = ({ corriendoDesde: _, ...t }: EstadoTiempo, desde?: number): EstadoTiempo =>
  desde === undefined ? t : { ...t, corriendoDesde: desde };

export const corre = (p: Partida) => p.tiempo.corriendoDesde !== undefined;

const corrido = ({ corriendoDesde: desde }: EstadoTiempo, ahora: number) =>
  desde === undefined ? 0 : Math.max(0, ahora - desde);

export function tiempoInicial(c: ConfigTiempo, jugadores: readonly Id[]): EstadoTiempo {
  if (c.modo !== "doble") return { acumuladoMs: 0 };
  return {
    acumuladoMs: 0,
    dobleRestanteMs: Object.fromEntries(jugadores.map((id) => [id, c.segundos * 1000])),
  };
}

/** Milisegundos que se muestran: lo que queda o, si cuenta hacia delante, lo que ha pasado. */
export function leerTiempo(p: Partida, ahora: number, jugador: Id | null = p.turno.actual): number {
  const c = p.config.tiempo;
  const t = p.tiempo;
  switch (c.modo) {
    case "ninguno":
      return 0;
    case "hacia_delante":
      return t.acumuladoMs + corrido(t, ahora);
    case "cuenta_atras":
      return Math.max(0, c.segundos * 1000 - t.acumuladoMs - corrido(t, ahora));
    case "doble": {
      const queda = (jugador === null ? undefined : t.dobleRestanteMs?.[jugador]) ?? c.segundos * 1000;
      return Math.max(0, queda - (jugador === p.turno.actual ? corrido(t, ahora) : 0));
    }
  }
}

/** Suma lo corrido hasta ahora sin parar el reloj. */
export function congelar(p: Partida, ahora: number): Partida {
  if (!corre(p)) return p;
  const { actual } = p.turno;
  const t = p.tiempo;
  const tiempo =
    p.config.tiempo.modo === "doble"
      ? {
          ...t,
          corriendoDesde: ahora,
          dobleRestanteMs: { ...t.dobleRestanteMs, ...(actual && { [actual]: leerTiempo(p, ahora) }) },
        }
      : { ...t, corriendoDesde: ahora, acumuladoMs: t.acumuladoMs + corrido(t, ahora) };
  return { ...p, tiempo };
}

/** Jugador al que se le acabó el tiempo, o null. Sin turnos devuelve "todos". */
export function agotado(p: Partida, ahora: number): Id | "todos" | null {
  const { modo } = p.config.tiempo;
  if (p.estado !== "activa") return null;
  if (modo === "cuenta_atras") return leerTiempo(p, ahora) === 0 ? (p.turno.actual ?? "todos") : null;
  if (modo === "doble") return p.turno.orden.find((id) => leerTiempo(p, ahora, id) === 0) ?? null;
  return null;
}

export function iniciar(p: Partida, ahora: number): Partida {
  if (corre(p) || p.config.tiempo.modo === "ninguno") return p;
  return { ...p, tiempo: conMarca(p.tiempo, ahora) };
}

export function pausar(p: Partida, ahora: number): Partida {
  if (!corre(p)) return p;
  return detener(congelar(p, ahora));
}

/** Para el reloj sin contar lo que pasó desde la última marca: la app estaba cerrada. */
export const detener = (p: Partida): Partida => (corre(p) ? { ...p, tiempo: conMarca(p.tiempo) } : p);

export const reiniciar = (p: Partida, ahora: number): Partida => ({
  ...p,
  tiempo: conMarca(tiempoInicial(p.config.tiempo, p.turno.orden), corre(p) ? ahora : undefined),
});

export const configurarTiempo = (p: Partida, tiempo: ConfigTiempo): Partida => ({
  ...p,
  config: { ...p.config, tiempo },
  tiempo: tiempoInicial(tiempo, p.turno.orden),
});

const mismoTurno = (a: Partida, b: Partida) =>
  a.turno.actual === b.turno.actual && a.turno.repeticiones === b.turno.repeticiones;

/** Ajusta el reloj cuando una acción cambia el turno o termina la partida. */
export function trasAccion(antes: Partida, despues: Partida, ahora: number): Partida {
  if (despues.estado !== "activa") return pausar(despues, ahora);
  if (mismoTurno(antes, despues)) return despues;
  const c = despues.config.tiempo;
  if (c.modo === "cuenta_atras" && c.reiniciaPorTurno) return reiniciar(despues, ahora);
  if (c.modo !== "doble" || antes.turno.actual === despues.turno.actual || !corre(antes)) return despues;
  const { tiempo } = congelar(antes, ahora);
  const quien = antes.turno.actual;
  const queda = quien === null ? 0 : (tiempo.dobleRestanteMs?.[quien] ?? 0);
  if (quien === null || queda === 0) return { ...despues, tiempo };
  const dobleRestanteMs = { ...tiempo.dobleRestanteMs, [quien]: queda + c.incremento * 1000 };
  return { ...despues, tiempo: { ...tiempo, dobleRestanteMs } };
}

/**
 * Reloj al deshacer. Si cambia el turno, vuelve el tiempo que había entonces;
 * si no, sigue el actual. Corre o está en pausa como ahora mismo.
 */
export function trasDeshacer(actual: Partida, anterior: Partida, ahora: number): Partida {
  if (JSON.stringify(actual.config.tiempo) !== JSON.stringify(anterior.config.tiempo))
    return {
      ...anterior,
      config: { ...anterior.config, tiempo: actual.config.tiempo },
      tiempo: actual.tiempo,
    };
  if (mismoTurno(actual, anterior)) return { ...anterior, tiempo: actual.tiempo };
  return { ...anterior, tiempo: conMarca(anterior.tiempo, corre(actual) ? ahora : undefined) };
}

/** "1:05". Lo que queda se redondea hacia arriba: solo marca 0:00 al acabarse. */
export function textoTiempo(ms: number, haciaArriba = true): string {
  const total = haciaArriba ? Math.ceil(ms / 1000) : Math.floor(ms / 1000);
  const [h, m, s] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  const dos = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${dos(m)}:${dos(s)}` : `${m}:${dos(s)}`;
}

export function describirTiempo(c: ConfigTiempo): string {
  switch (c.modo) {
    case "ninguno":
      return "Sin cronómetro";
    case "hacia_delante":
      return "Cronómetro";
    case "cuenta_atras":
      return `Cuenta atrás de ${textoTiempo(c.segundos * 1000)}`;
    case "doble":
      return `Reloj doble de ${textoTiempo(c.segundos * 1000)}`;
  }
}

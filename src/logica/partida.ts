// Reglas de una partida. Todas las funciones devuelven un estado nuevo y
// nunca cambian el que reciben: así deshacer consiste en recuperar el anterior.

import type { ConfigJuego, Id, Juego, Jugador, Participante, Partida, Resultado } from "../datos/tipos";
import { barajar, enteroAlAzar, nuevoId } from "./azar";
import { tiempoInicial } from "./tiempo";

export type Inicio = "orden" | "sortear" | "barajar";

export function crearPartida(
  juego: Pick<Juego, "id" | "nombre">,
  config: ConfigJuego,
  jugadores: readonly Pick<Jugador, "id" | "nombre">[],
  inicio: Inicio = config.inicio,
  ahora = Date.now(),
): Partida {
  const ids = jugadores.map((j) => j.id);
  const orden = inicio === "barajar" ? barajar(ids) : ids;
  const primero = inicio === "sortear" ? orden[enteroAlAzar(orden.length)]! : orden[0]!;
  return {
    id: nuevoId(),
    juegoId: juego.id,
    juegoNombre: juego.nombre,
    config: structuredClone(config),
    papel: "normal",
    estado: "activa",
    participantes: jugadores.map(crearParticipante),
    anotaciones: [],
    turno: {
      orden,
      actual: config.usaTurnos ? primero : null,
      sentido: config.sentidoInicial,
      repeticiones: 0,
    },
    tiempo: tiempoInicial(config.tiempo, ids),
    ordenEliminacion: [],
    ordenLlegada: [],
    fotos: [],
    nota: "",
    creadaEn: ahora,
    actualizadaEn: ahora,
  };
}

/** Un participante individual usa el id de su jugador. */
const crearParticipante = ({ id, nombre }: Pick<Jugador, "id" | "nombre">): Participante => ({
  id,
  nombre,
  jugadores: [id],
  jugadoresRetirados: [],
  estado: "activo",
});

// ---------- Consultas ----------

export const participanteDe = (p: Partida, jugadorId: Id | null) =>
  p.participantes.find((x) => jugadorId !== null && x.jugadores.includes(jugadorId));

const conEstado = (p: Partida, estado: Participante["estado"]) =>
  p.participantes.filter((x) => x.estado === estado).map((x) => x.id);

function puedeJugar(p: Partida, jugadorId: Id) {
  const x = participanteDe(p, jugadorId);
  return x?.estado === "activo" && !x.jugadoresRetirados.includes(jugadorId);
}

/** Próximo jugador activo en el sentido actual, o null si no queda ninguno. */
export function siguienteDe(p: Partida, desde: Id | null = p.turno.actual): Id | null {
  const { orden, sentido } = p.turno;
  const n = orden.length;
  const encontrado = desde === null ? -1 : orden.indexOf(desde);
  const i = encontrado < 0 && sentido === -1 ? 0 : encontrado;
  for (let paso = 1; paso <= n; paso++) {
    const candidato = orden[(((i + sentido * paso) % n) + n) % n]!;
    if (puedeJugar(p, candidato)) return candidato;
  }
  return null;
}

export function totales(p: Partida): Map<Id, number> {
  const suma = new Map(p.participantes.map((x) => [x.id, 0]));
  for (const a of p.anotaciones) suma.set(a.participanteId, (suma.get(a.participanteId) ?? 0) + a.puntos);
  return suma;
}

/** Puestos en este momento. Cada posición reúne a quienes van empatados. */
export function puestos(p: Partida): Id[][] {
  const activos = conEstado(p, "activo");
  const retirados = conEstado(p, "retirado");
  const eliminados = [...p.ordenEliminacion].reverse().map((id) => [id]);
  let lista: Id[][];
  if (p.config.tipo === "puntos") {
    const suma = totales(p);
    const agrupar = (ids: Id[]) => {
      const valores = [...new Set(ids.map((id) => suma.get(id)!))];
      valores.sort((a, b) => (p.config.gana === "mas" ? b - a : a - b));
      return valores.map((v) => ids.filter((id) => suma.get(id) === v));
    };
    lista = [...agrupar(activos), ...agrupar(conEstado(p, "eliminado")), ...agrupar(retirados)];
  } else {
    lista = [...p.ordenLlegada.map((id) => [id]), activos, ...eliminados, retirados];
  }
  return lista.filter((grupo) => grupo.length > 0);
}

/** Si el ganador no se deduce de lo anotado y hay que elegirlo a mano. */
export function faltaGanador(p: Partida): boolean {
  switch (p.config.tipo) {
    case "puntos":
      return false;
    case "resultado":
      return true;
    case "ultimo_en_pie":
      return conEstado(p, "activo").length !== 1;
    case "orden_llegada":
      return p.ordenLlegada.length === 0;
  }
}

export type AvisoFin = { motivo: "meta" | "ultimo" | "primero" | "todos"; participanteId: Id };

/** Motivo para proponer el final. La partida nunca termina sola. */
export function avisoFin(p: Partida): AvisoFin | null {
  if (p.estado !== "activa") return null;
  const activos = conEstado(p, "activo");
  switch (p.config.tipo) {
    case "puntos": {
      const { meta } = p.config;
      if (!meta) return null;
      const suma = totales(p);
      const llegan = activos.filter((id) => suma.get(id)! >= meta);
      llegan.sort((a, b) => suma.get(b)! - suma.get(a)!);
      return llegan[0] ? { motivo: "meta", participanteId: llegan[0] } : null;
    }
    case "ultimo_en_pie":
      return activos.length === 1 && p.participantes.length > 1
        ? { motivo: "ultimo", participanteId: activos[0]! }
        : null;
    case "orden_llegada": {
      const primero = p.ordenLlegada[0];
      if (!primero) return null;
      return { motivo: activos.length <= 1 ? "todos" : "primero", participanteId: primero };
    }
    case "resultado":
      return null;
  }
}

export function calcularResultado(p: Partida, ganador?: Id | "empate"): Resultado {
  let lista = puestos(p);
  if (ganador === "empate") {
    const activos = conEstado(p, "activo");
    lista = [activos, ...sinIds(lista, activos)];
  } else if (ganador) {
    lista = [[ganador], ...sinIds(lista, [ganador])];
  }
  return { puestos: lista, empate: (lista[0]?.length ?? 0) > 1 };
}

const sinIds = (lista: Id[][], fuera: Id[]) =>
  lista.map((g) => g.filter((id) => !fuera.includes(id))).filter((g) => g.length > 0);

// ---------- Puntos ----------

export function anotar(p: Partida, participanteId: Id, puntos: number, ahora = Date.now()): Partida {
  if (!Number.isInteger(puntos) || puntos === 0) return p;
  const mano = (p.anotaciones.at(-1)?.mano ?? 0) + 1;
  return {
    ...p,
    anotaciones: [...p.anotaciones, { id: nuevoId(), mano, participanteId, puntos, en: ahora }],
  };
}

/** Corrige una mano. Con 0 puntos, la quita. */
export function corregir(p: Partida, anotacionId: Id, puntos: number): Partida {
  const actual = p.anotaciones.find((a) => a.id === anotacionId);
  if (!actual || !Number.isInteger(puntos) || actual.puntos === puntos) return p;
  return {
    ...p,
    anotaciones:
      puntos === 0
        ? p.anotaciones.filter((a) => a !== actual)
        : p.anotaciones.map((a) => (a === actual ? { ...a, puntos } : a)),
  };
}

// ---------- Turnos ----------

const conTurno = (p: Partida, actual: Id | null, repeticiones = 0): Partida => ({
  ...p,
  turno: { ...p.turno, actual, repeticiones },
});

export function pasarTurno(p: Partida): Partida {
  const siguiente = siguienteDe(p);
  return siguiente === null || siguiente === p.turno.actual ? p : conTurno(p, siguiente);
}

/** Pasa por encima del siguiente. Con 2 jugadores, el turno vuelve al mismo. */
export function saltarTurno(p: Partida): Partida {
  const siguiente = siguienteDe(p);
  if (siguiente === null) return p;
  const destino = siguienteDe(p, siguiente);
  return destino === p.turno.actual ? repetirTurno(p) : conTurno(p, destino);
}

export const repetirTurno = (p: Partida): Partida =>
  p.turno.actual === null ? p : conTurno(p, p.turno.actual, p.turno.repeticiones + 1);

export const elegirTurno = (p: Partida, jugadorId: Id): Partida =>
  puedeJugar(p, jugadorId) && p.turno.actual !== jugadorId ? conTurno(p, jugadorId) : p;

export const cambiarSentido = (p: Partida): Partida => ({
  ...p,
  turno: { ...p.turno, sentido: p.turno.sentido === 1 ? -1 : 1 },
});

export function reordenar(p: Partida, orden: Id[]): Partida {
  const actual = p.turno.orden;
  const valido = orden.length === actual.length && actual.every((id) => orden.includes(id));
  if (!valido || orden.every((id, i) => id === actual[i])) return p;
  return { ...p, turno: { ...p.turno, orden } };
}

export const barajarOrden = (p: Partida): Partida => reordenar(p, barajar(p.turno.orden));

export function sortearTurno(p: Partida): Partida {
  const posibles = p.turno.orden.filter((id) => puedeJugar(p, id));
  return posibles.length ? conTurno(p, posibles[enteroAlAzar(posibles.length)]!) : p;
}

// ---------- Participantes ----------

export function cambiarEstado(p: Partida, id: Id, estado: Participante["estado"]): Partida {
  const x = p.participantes.find((y) => y.id === id);
  if (!x || x.estado === estado) return p;
  const sin = (ids: Id[]) => ids.filter((y) => y !== id);
  const nueva: Partida = {
    ...p,
    participantes: p.participantes.map((y) => (y === x ? { ...y, estado } : y)),
    ordenEliminacion: estado === "eliminado" ? [...sin(p.ordenEliminacion), id] : sin(p.ordenEliminacion),
    ordenLlegada: estado === "llegado" ? [...sin(p.ordenLlegada), id] : sin(p.ordenLlegada),
  };
  if (!p.config.usaTurnos) return nueva;
  const { actual } = nueva.turno;
  // Quien deja de jugar pasa el turno; si no jugaba nadie, lo toma quien vuelve.
  return actual !== null && puedeJugar(nueva, actual) ? nueva : conTurno(nueva, siguienteDe(nueva));
}

export function agregarJugador(p: Partida, jugador: Pick<Jugador, "id" | "nombre">): Partida {
  if (participanteDe(p, jugador.id)) return p;
  const nueva: Partida = {
    ...p,
    participantes: [...p.participantes, crearParticipante(jugador)],
    turno: { ...p.turno, orden: [...p.turno.orden, jugador.id] },
  };
  return p.config.usaTurnos && p.turno.actual === null ? conTurno(nueva, jugador.id) : nueva;
}

// ---------- Final ----------

export const terminar = (p: Partida, ganador?: Id | "empate", ahora = Date.now()): Partida => ({
  ...p,
  estado: "terminada",
  resultado: calcularResultado(p, ganador),
  terminadaEn: ahora,
});

export function revancha(p: Partida, ahora = Date.now()): Partida {
  const quedan = p.turno.orden
    .map((id) => participanteDe(p, id)!)
    .filter((x) => x.estado !== "retirado")
    .map(({ id, nombre }) => ({ id, nombre }));
  const juego = { id: p.juegoId, nombre: p.juegoNombre };
  return crearPartida(juego, p.config, quedan, p.config.inicio, ahora);
}

import { createContext } from "preact";
import { useContext, useLayoutEffect, useReducer } from "preact/hooks";
import { type Almacen, ErrorAlmacen, type MotivoFallo } from "./datos/almacen";
import type { Ajustes, Foto, Id, Juego, Jugador, Partida } from "./datos/tipos";
import { unirJuegos } from "./logica/juegos";

export const MAX_DESHACER = 60;

/**
 * Datos de la app en memoria. Cada cambio se ve al momento y se guarda después;
 * si no se puede guardar, sigue en memoria y se avisa.
 */
export class Tienda {
  jugadores: Jugador[] = [];
  juegos: Juego[] = unirJuegos([]);
  partida: Partida | null = null;
  estados: Partida[] = [];
  mensaje = "";

  private guardados: Juego[] = [];
  private fallos = new Map<string, MotivoFallo>();
  private oyentes = new Set<() => void>();
  private urls = new Map<Id, Promise<string | null>>();
  private reloj?: ReturnType<typeof setTimeout>;

  constructor(
    private almacen: Almacen | null,
    public ajustes: Ajustes,
    fallo: MotivoFallo | null = null,
  ) {
    if (fallo) this.fallos.set("almacen", fallo);
  }

  async cargar() {
    const a = this.almacen;
    if (!a) return;
    const [jugadores, juegos, partidas] = await Promise.all([
      a.listar("jugadores"),
      a.listar("juegos"),
      a.listar("partidas"),
    ]);
    this.jugadores = jugadores.sort((x, y) => x.creadoEn - y.creadoEn);
    this.guardados = juegos;
    this.juegos = unirJuegos(juegos);
    const activas = partidas.filter((p) => p.estado === "activa");
    this.partida = activas.sort((x, y) => y.actualizadaEn - x.actualizadaEn)[0] ?? null;
    if (this.partida) this.estados = (await a.obtener("deshacer", this.partida.id))?.estados ?? [];
  }

  suscribir(oyente: () => void) {
    this.oyentes.add(oyente);
    return () => void this.oyentes.delete(oyente);
  }

  get fallo(): MotivoFallo | null {
    return [...this.fallos.values()][0] ?? null;
  }

  get visibles() {
    return this.jugadores.filter((j) => !j.oculto);
  }

  jugador(id: Id | null) {
    return this.jugadores.find((j) => j.id === id);
  }

  private emitir() {
    for (const f of this.oyentes) f();
  }

  /** `clave` identifica qué se guarda: el aviso solo se quita cuando eso mismo se guarda bien. */
  private guardar(clave: string, accion: (a: Almacen) => Promise<void>) {
    this.emitir();
    if (!this.almacen) return;
    accion(this.almacen).then(
      () => this.fallos.delete(clave) && this.emitir(),
      (e) => {
        this.fallos.set(clave, e instanceof ErrorAlmacen ? e.motivo : "no_disponible");
        this.emitir();
      },
    );
  }

  avisar(mensaje: string) {
    this.mensaje = mensaje;
    clearTimeout(this.reloj);
    this.reloj = setTimeout(() => {
      this.mensaje = "";
      this.emitir();
    }, 2800);
    this.emitir();
  }

  cambiarAjustes(cambios: Partial<Ajustes>) {
    this.ajustes = { ...this.ajustes, ...cambios };
    const ajustes = this.ajustes;
    this.guardar("ajustes", (a) => a.guardarAjustes(ajustes));
  }

  // ---------- Partida ----------

  empezar(partida: Partida) {
    this.soltarPasos();
    this.partida = partida;
    this.estados = [];
    this.guardarPartida();
  }

  actuar(cambio: (p: Partida) => Partida) {
    const anterior = this.partida;
    if (!anterior) return;
    const nueva = cambio(anterior);
    if (nueva === anterior) return;
    this.estados = [...this.estados, anterior].slice(-MAX_DESHACER);
    this.partida = { ...nueva, actualizadaEn: Date.now() };
    this.guardarPartida();
  }

  deshacer() {
    const anterior = this.estados.at(-1);
    if (!anterior) return;
    this.estados = this.estados.slice(0, -1);
    this.partida = anterior;
    this.guardarPartida();
  }

  /** Deja la mesa libre. La partida terminada ya está guardada. */
  cerrarPartida() {
    this.soltarPasos();
    this.partida = null;
    this.estados = [];
    this.emitir();
  }

  descartarPartida() {
    const partida = this.partida;
    this.partida = null;
    this.estados = [];
    if (partida) this.guardar("partida", (a) => a.borrarPartida(partida));
  }

  private guardarPartida() {
    const { partida, estados } = this;
    if (partida) this.guardar("partida", (a) => a.guardarPartida(partida, estados));
  }

  private soltarPasos() {
    const id = this.partida?.id;
    if (id) this.guardar("pasos", (a) => a.borrar("deshacer", id));
  }

  // ---------- Jugadores y juegos ----------

  guardarJugador(jugador: Jugador, foto?: Foto) {
    const existe = this.jugadores.some((j) => j.id === jugador.id);
    this.jugadores = existe
      ? this.jugadores.map((j) => (j.id === jugador.id ? jugador : j))
      : [...this.jugadores, jugador];
    if (foto) this.urls.set(foto.id, Promise.resolve(URL.createObjectURL(foto.blob)));
    this.guardar(`jugador-${jugador.id}`, (a) => a.guardarJugador(jugador, foto));
  }

  guardarJuego(juego: Juego) {
    this.guardados = [...this.guardados.filter((j) => j.id !== juego.id), juego];
    this.juegos = unirJuegos(this.guardados);
    this.guardar(`juego-${juego.id}`, (a) => a.guardar("juegos", juego));
  }

  /** Borra un juego propio o devuelve uno incluido a sus valores originales. */
  quitarJuego(id: Id) {
    this.guardados = this.guardados.filter((j) => j.id !== id);
    this.juegos = unirJuegos(this.guardados);
    this.guardar(`juego-${id}`, (a) => a.borrar("juegos", id));
  }

  juegoModificado = (id: Id) => this.guardados.some((j) => j.id === id && j.incluido);

  urlFoto(id: Id): Promise<string | null> {
    let url = this.urls.get(id);
    if (!url) {
      url = (this.almacen?.obtener("fotos", id) ?? Promise.resolve(undefined)).then(
        (f) => (f ? URL.createObjectURL(f.blob) : null),
        () => null,
      );
      this.urls.set(id, url);
    }
    return url;
  }

  async borrarDatos() {
    if (!this.almacen) throw new ErrorAlmacen("no_disponible");
    await this.almacen.borrarTodo();
    this.jugadores = [];
    this.guardados = [];
    this.juegos = unirJuegos([]);
    this.partida = null;
    this.estados = [];
    this.urls.clear();
    this.fallos.clear();
    this.emitir();
  }
}

export const ContextoTienda = createContext<Tienda | null>(null);

export function useTienda(): Tienda {
  const tienda = useContext(ContextoTienda)!;
  const [, repintar] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => tienda.suscribir(() => repintar(undefined as never)), [tienda]);
  return tienda;
}

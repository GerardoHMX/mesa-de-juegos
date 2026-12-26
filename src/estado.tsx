import { createContext } from "preact";
import { useContext, useLayoutEffect, useReducer } from "preact/hooks";
import { type Almacen, ErrorAlmacen, type MotivoFallo } from "./datos/almacen";
import { combinar, type Copia, crearCopia } from "./datos/copia";
import { type Ajustes, AJUSTES_INICIALES, AZAR_INICIAL, type EstadoAzar, type Foto, type Id, type Juego, type Jugador, type Noche, type Participante, type Partida, type Serie } from "./datos/tipos";
import { nuevoId } from "./logica/azar";
import { unirJuegos } from "./logica/juegos";
import { prepararAzar, soltarCubilete } from "./logica/mesa";
import { clasificar } from "./logica/noches";
import { crearCon, esEquipo, participanteDe, reabrir } from "./logica/partida";
import { decidir, partidasDe, pasoSerie } from "./logica/series";
import { congelar, corre, detener, pausar, trasAccion, trasDeshacer } from "./logica/tiempo";

export const MAX_DESHACER = 60;
export const LISTA = new Intl.ListFormat("es", { type: "conjunction" });

/**
 * Datos de la app en memoria. Cada cambio se ve al momento y se guarda después;
 * si no se puede guardar, sigue en memoria y se avisa.
 */
export class Tienda {
  jugadores: Jugador[] = [];
  juegos: Juego[] = unirJuegos([]);
  partida: Partida | null = null;
  estados: Partida[] = [];
  /** Partidas guardadas y terminadas, sin la que está en la mesa. */
  archivo: Partida[] = [];
  noches: Noche[] = [];
  series: Serie[] = [];
  azar: EstadoAzar = AZAR_INICIAL;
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
    const [jugadores, juegos, partidas, azar, noches, series] = await Promise.all([
      a.listar("jugadores"),
      a.listar("juegos"),
      a.listar("partidas"),
      a.leerAzar(),
      a.listar("noches"),
      a.listar("series"),
    ]);
    this.noches = noches;
    this.series = series;
    this.azar = azar ?? AZAR_INICIAL;
    this.jugadores = jugadores.sort((x, y) => x.creadoEn - y.creadoEn);
    this.guardados = juegos;
    this.juegos = unirJuegos(juegos);
    const activas = partidas.filter((p) => p.estado === "activa");
    const ultima = activas.sort((x, y) => y.actualizadaEn - x.actualizadaEn)[0];
    // El tiempo con la app cerrada no cuenta: el cronómetro vuelve en pausa.
    this.partida = ultima ? detener(ultima) : null;
    this.archivo = partidas.filter((p) => p !== ultima);
    this.estados = this.partida ? ((await a.obtener("deshacer", this.partida.id))?.estados ?? []) : [];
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
    this.despejar();
    this.asegurarNoche();
    this.partida = partida;
    this.estados = [];
    this.cambiarAzar((e) => prepararAzar(e, partida.config.azar));
    this.guardarPartida();
  }

  actuar(cambio: (p: Partida) => Partida) {
    const anterior = this.partida;
    if (!anterior) return;
    const nueva = cambio(anterior);
    if (nueva === anterior) return;
    const ahora = Date.now();
    this.estados = [...this.estados, congelar(anterior, ahora)].slice(-MAX_DESHACER);
    this.partida = { ...trasAccion(anterior, nueva, ahora), actualizadaEn: ahora };
    // Cuenta para la noche en que termina, salvo que se esté corrigiendo una antigua.
    if (nueva.estado === "terminada") this.partida.nocheId ??= this.asegurarNoche().id;
    this.soltarDados(anterior);
    this.guardarPartida();
  }

  deshacer() {
    const anterior = this.estados.at(-1);
    const actual = this.partida;
    if (!anterior || !actual) return;
    this.estados = this.estados.slice(0, -1);
    // Las fotos y la nota no son jugadas: deshacer no las toca.
    const { fotos, nota } = actual;
    this.partida = { ...trasDeshacer(actual, anterior, Date.now()), fotos, nota };
    this.soltarDados(actual);
    this.guardarPartida();
  }

  /** Cambios del cronómetro: no ocupan un paso de deshacer. */
  ajustarTiempo(cambio: (p: Partida, ahora: number) => Partida) {
    if (!this.partida) return;
    this.partida = cambio(this.partida, Date.now());
    this.guardarPartida();
  }

  /** Guarda por dónde va el reloj, por si el sistema cierra la app. */
  marcarTiempo() {
    const p = this.partida;
    if (p && corre(p)) this.guardar("partida", (a) => a.guardar("partidas", congelar(p, Date.now())));
  }

  /** Quien tira ahora, para anotarlo en las tiradas. */
  get quienTira() {
    const p = this.partida;
    return p?.estado === "activa" && p.turno.actual ? this.nombreEn(p, p.turno.actual) : undefined;
  }

  cambiarAzar(cambio: (e: EstadoAzar) => EstadoAzar) {
    const azar = cambio(this.azar);
    if (azar === this.azar) return;
    this.azar = azar;
    this.guardar("azar", (a) => a.guardarAzar(azar));
  }

  /** Al cambiar el turno, los dados del Cubilete vuelven al vaso. */
  private soltarDados({ turno }: Partida) {
    const nuevo = this.partida!.turno;
    if (nuevo.actual !== turno.actual || nuevo.repeticiones !== turno.repeticiones) this.cambiarAzar(soltarCubilete);
  }

  /** Deja la mesa libre. La partida terminada ya está guardada. */
  cerrarPartida() {
    this.despejar();
    this.emitir();
  }

  /** Quita la partida de la mesa: la terminada pasa al historial y la activa se guarda. */
  private despejar() {
    const p = this.partida;
    if (!p) return;
    if (p.estado === "activa") return this.guardarParaLuego();
    this.soltarPasos();
    this.archivo = [...this.archivo, p];
    this.partida = null;
    this.estados = [];
  }

  guardarParaLuego() {
    const { partida: p, estados } = this;
    if (p?.estado !== "activa") return;
    const guardada: Partida = { ...pausar(p, Date.now()), estado: "guardada", actualizadaEn: Date.now() };
    this.archivo = [...this.archivo, guardada];
    this.partida = null;
    this.estados = [];
    this.guardar("partida", (a) => a.guardarPartida(guardada, estados));
  }

  /** Vuelve a poner en la mesa una partida guardada, con lo que se podía deshacer. */
  async recuperar(id: Id) {
    const p = this.archivo.find((x) => x.id === id && x.estado === "guardada");
    if (!p) return;
    const pasos = await this.almacen?.obtener("deshacer", id).catch(() => undefined);
    this.poner(p, { ...p, estado: "activa" }, pasos?.estados ?? []);
    this.asegurarNoche();
    this.cambiarAzar((e) => prepararAzar(e, p.config.azar));
  }

  /** Abre una partida terminada para corregirla. Deshacer la deja como estaba. */
  corregir(id: Id) {
    const p = this.archivo.find((x) => x.id === id && x.estado === "terminada");
    if (p) this.poner(p, reabrir(p), [p]);
  }

  private poner(vieja: Partida, nueva: Partida, estados: Partida[]) {
    this.despejar();
    this.archivo = this.archivo.filter((x) => x !== vieja);
    this.partida = nueva;
    this.estados = estados;
    this.guardarPartida();
  }

  borrarPartida(id: Id) {
    const p = this.archivo.find((x) => x.id === id);
    if (!p) return;
    this.archivo = this.archivo.filter((x) => x !== p);
    this.guardar(`partida-${id}`, (a) => a.borrarPartida(p));
    this.quitarSerieVacia(p.serieId);
  }

  buscar = (id: Id) => (this.partida?.id === id ? this.partida : this.archivo.find((p) => p.id === id));

  /** Cambia la nota o las fotos, esté o no la partida en la mesa. */
  anotarPartida(id: Id, cambios: { nota?: string; nuevas?: Foto[]; sobra?: Id }) {
    const p = this.buscar(id);
    if (!p) return;
    const nuevas = cambios.nuevas ?? [];
    for (const f of nuevas) this.urls.set(f.id, Promise.resolve(URL.createObjectURL(f.blob)));
    const nueva: Partida = {
      ...p,
      nota: cambios.nota ?? p.nota,
      fotos: [...p.fotos.filter((f) => f !== cambios.sobra), ...nuevas.map((f) => f.id)],
    };
    if (p === this.partida) this.partida = nueva;
    else this.archivo = this.archivo.map((x) => (x === p ? nueva : x));
    const copia = congelar(nueva, Date.now());
    this.guardar(`partida-${id}`, (a) => a.cambiarFotos(copia, nuevas, cambios.sobra ? [cambios.sobra] : []));
  }

  get terminadas(): Partida[] {
    const todas = this.partida ? [...this.archivo, this.partida] : this.archivo;
    return todas.filter((p) => p.estado === "terminada");
  }

  get guardadas(): Partida[] {
    return this.archivo.filter((p) => p.estado === "guardada").sort((a, b) => b.actualizadaEn - a.actualizadaEn);
  }

  /** Nombre de una persona dentro de una partida, aunque juegue en equipo. */
  nombreEn(p: Partida, jugador: Id | null): string {
    const x = participanteDe(p, jugador);
    return (x && !esEquipo(x) ? x.nombre : this.jugador(jugador)?.nombre) ?? x?.nombre ?? "";
  }

  integrantes = (x: Pick<Participante, "jugadores">) => LISTA.format(x.jugadores.map((id) => this.jugador(id)?.nombre ?? "?"));

  // ---------- Series ----------

  serie = (id: Id | undefined) => this.series.find((s) => s.id === id);

  paso = (s: Serie) => pasoSerie(s, this.terminadas);

  get seriesAbiertas() {
    return this.series.filter((s) => this.paso(s).tipo !== "fin").sort((a, b) => b.creadaEn - a.creadaEn);
  }

  guardarSerie(s: Serie) {
    this.series = [...this.series.filter((x) => x.id !== s.id), s];
    this.guardar(`serie-${s.id}`, (a) => a.guardar("series", s));
  }

  /** Continúa la serie: la partida que se dejó guardada o la que toca ahora. */
  async seguirSerie(id: Id, desempate = false) {
    const s = this.serie(id);
    if (!s || (this.partida?.serieId === id && this.partida.estado === "activa")) return;
    const pendiente = this.guardadas.find((p) => p.serieId === id);
    if (pendiente) return this.recuperar(pendiente.id);
    const paso = this.paso(s);
    if (paso.tipo === "fin" || ((paso.tipo === "empate" || paso.tipo === "finalistas") && !desempate)) return;
    const juegan = paso.tipo === "ronda" ? s.participantes : s.participantes.filter((x) => paso.entre.includes(x.id));
    this.empezar({
      ...crearCon({ id: s.juegoId, nombre: s.juegoNombre }, s.config, juegan),
      serieId: id,
      papel: paso.tipo === "ronda" ? "ronda" : paso.tipo === "final" ? "final" : "desempate",
    });
  }

  decidirSerie(id: Id, metodo: "compartido" | "sorteo") {
    const s = this.serie(id);
    const paso = s && this.paso(s);
    if (!s || !paso) return;
    if (paso.tipo === "finalistas") this.guardarSerie({ ...s, sorteoFinal: decidir(paso.entre, "sorteo", paso.plazas) });
    if (paso.tipo === "empate") this.guardarSerie({ ...s, decision: decidir(paso.entre, metodo) });
  }

  /** Borra la serie con todas sus partidas. */
  borrarSerie(id: Id) {
    const s = this.serie(id);
    if (!s) return;
    if (this.partida?.serieId === id) this.partida.estado === "activa" ? this.descartarPartida() : this.despejar();
    for (const p of this.archivo.filter((x) => x.serieId === id)) this.borrarPartida(p.id);
    this.series = this.series.filter((x) => x !== s);
    this.guardar(`serie-${id}`, (a) => a.borrar("series", id));
  }

  /** Al descartar su única partida, la serie no llegó a existir. */
  private quitarSerieVacia(id: Id | undefined) {
    if (!id || this.partida?.serieId === id || this.archivo.some((p) => p.serieId === id)) return;
    this.series = this.series.filter((s) => s.id !== id);
    this.guardar(`serie-${id}`, (a) => a.borrar("series", id));
  }

  /** Sin rondas jugadas no hay nada que decidir. */
  sinEmpezar = (s: Serie) => partidasDe(s, this.terminadas).length === 0;

  // ---------- Noches ----------

  get noche() {
    return this.noches.find((n) => n.estado === "abierta");
  }

  clasificacion = (n: Noche) => clasificar(n, this.terminadas, this.series);

  guardarNoche(n: Noche) {
    this.noches = [...this.noches.filter((x) => x.id !== n.id), n];
    this.guardar(`noche-${n.id}`, (a) => a.guardar("noches", n));
  }

  private asegurarNoche(): Noche {
    if (!this.noche) this.guardarNoche({ id: nuevoId(), estado: "abierta", inicio: Date.now() });
    return this.noche!;
  }

  decidirNoche(id: Id, metodo: "compartido" | "sorteo") {
    const n = this.noches.find((x) => x.id === id);
    if (n) this.guardarNoche({ ...n, decision: decidir(this.clasificacion(n).ganadores, metodo) });
  }

  /** No se puede con una partida activa: antes hay que guardarla o terminarla. */
  cerrarNoche() {
    const n = this.noche;
    if (!n || this.partida?.estado === "activa") return;
    this.despejar();
    this.guardarNoche({ ...n, estado: "cerrada", fin: Date.now() });
  }

  reabrirNoche(id: Id) {
    const n = this.noches.find((x) => x.id === id);
    if (!n || this.noche) return;
    const { fin: _, ...resto } = n;
    this.guardarNoche({ ...resto, estado: "abierta" });
  }

  descartarPartida() {
    const partida = this.partida;
    this.partida = null;
    this.estados = [];
    if (!partida) return;
    this.guardar("partida", (a) => a.borrarPartida(partida));
    this.quitarSerieVacia(partida.serieId);
  }

  private guardarPartida() {
    const { partida, estados } = this;
    if (!partida) return;
    // Lo corrido queda sumado: si la app se cierra, solo se pierde lo posterior.
    const copia = congelar(partida, Date.now());
    this.guardar("partida", (a) => a.guardarPartida(copia, estados));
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

  // ---------- Copia de seguridad ----------

  private get abierto(): Almacen {
    if (!this.almacen) throw new ErrorAlmacen("no_disponible");
    return this.almacen;
  }

  async hacerCopia(): Promise<Blob> {
    this.marcarTiempo();
    return crearCopia(await this.abierto.leerTodo());
  }

  /** Si algo falla, lo que había sigue igual. */
  async restaurar({ datos }: Copia, modo: "combinar" | "reemplazar") {
    const a = this.abierto;
    this.marcarTiempo();
    // La fecha de la copia y la guía son cosa de cada dispositivo.
    const { ultimaCopia: _u, copiaAplazada: _c, ...ajustes } = datos.ajustes;
    const { ultimaCopia, copiaAplazada, guiaInstalacionVista, ultimaPantalla } = this.ajustes;
    const propios = {
      guiaInstalacionVista,
      ultimaPantalla,
      ...(ultimaCopia !== undefined && { ultimaCopia }),
      ...(copiaAplazada !== undefined && { copiaAplazada }),
    };
    await a.sustituirTodo(
      modo === "combinar" ? combinar(await a.leerTodo(), datos) : { ...datos, ajustes: { ...ajustes, ...propios } },
    );
    this.ajustes = { ...AJUSTES_INICIALES, ...(await a.leerAjustes()) };
    this.urls.clear();
    this.fallos.clear();
    await this.cargar();
    this.emitir();
  }

  // ---------- Fotos de partidas terminadas ----------

  async fotosTerminadas() {
    const ids = new Set(this.terminadas.flatMap((p) => p.fotos));
    if (ids.size === 0 || !this.almacen) return { cuantas: 0, bytes: 0 };
    const fotos = (await this.almacen.listar("fotos")).filter((f) => ids.has(f.id));
    return { cuantas: fotos.length, bytes: fotos.reduce((n, f) => n + f.blob.size, 0) };
  }

  async borrarFotosTerminadas() {
    const a = this.abierto;
    for (const p of this.terminadas.filter((x) => x.fotos.length > 0)) {
      const nueva: Partida = { ...p, fotos: [] };
      await a.cambiarFotos(nueva, [], p.fotos);
      if (this.partida?.id === p.id) this.partida = { ...this.partida, fotos: [] };
      else this.archivo = this.archivo.map((x) => (x.id === p.id ? { ...x, fotos: [] } : x));
      for (const f of p.fotos) this.urls.delete(f);
    }
    this.emitir();
  }

  async borrarDatos() {
    if (!this.almacen) throw new ErrorAlmacen("no_disponible");
    await this.almacen.borrarTodo();
    this.jugadores = [];
    this.guardados = [];
    this.juegos = unirJuegos([]);
    this.partida = null;
    this.estados = [];
    this.azar = AZAR_INICIAL;
    this.archivo = [];
    this.noches = [];
    this.series = [];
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

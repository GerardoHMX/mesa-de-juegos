import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { EstadoAzar, ManoDuelo, ModoAzar } from "../datos/tipos";
import { type Tienda, useTienda } from "../estado";
import * as M from "../logica/mesa";
import { pasarTurno, siguienteDe } from "../logica/partida";
import type { ClaveEfecto } from "../logica/sonidos";
import { efecto } from "../plataforma/audio";
import { pedirMovimiento, permisoMovimiento, useAgitar } from "../plataforma/movimiento";
import { CamposMoneda, InterruptorAgitar } from "./AjustesMesa";
import { Segmento } from "./Controles";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";

const MODOS: { valor: ModoAzar; texto: string }[] = [
  { valor: "dados", texto: "Dados" },
  { valor: "cubilete", texto: "Cubilete" },
  { valor: "moneda", texto: "Moneda" },
  { valor: "duelo", texto: "Duelo" },
];

const DURACION = 650;
const sinAnimar = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Lanza y tapa el resultado mientras dura la animación. El resultado ya está
 * decidido y guardado cuando empieza.
 */
function useLanzar(
  tienda: Tienda,
  activo: boolean,
  sonido: ClaveEfecto,
  lanzar: (e: EstadoAzar, quien?: string) => EstadoAzar,
) {
  const [girando, setGirando] = useState(false);
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(reloj.current), []);
  const tirar = () => {
    if (girando) return;
    const antes = tienda.azar;
    tienda.cambiarAzar((e) => lanzar(e, tienda.quienTira));
    if (tienda.azar === antes) return;
    efecto(sonido);
    if (tienda.ajustes.vibracion) navigator.vibrate?.(30);
    if (sinAnimar()) return;
    setGirando(true);
    reloj.current = setTimeout(() => setGirando(false), DURACION);
  };
  useAgitar(activo && tienda.ajustes.agitar, tienda.ajustes.sensibilidad, tirar);
  const conBoton = () => {
    // El iPhone pide el permiso de nuevo cada vez que se abre la app.
    if (tienda.ajustes.agitar && permisoMovimiento() === "pendiente") void pedirMovimiento();
    tirar();
  };
  return [girando, conBoton] as const;
}

const PUNTOS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

const Dado = ({ valor, i }: { valor: number | null; i: number }) => (
  <svg class={`dado ${i === 1 ? "rojo" : ""}`} viewBox="0 0 90 90" aria-hidden="true" style={{ "--i": i }}>
    <rect width="90" height="90" rx="11" />
    {valor && PUNTOS[valor]!.map(([x, y]) => <circle key={`${x}${y}`} cx={22 + 23 * x} cy={22 + 23 * y} r="8.500" />)}
  </svg>
);

function Ultimas({ filas }: { filas: { id: string; quien?: string | undefined; texto: string }[] }) {
  if (filas.length === 0) return null;
  return (
    <section class="panel ultimas">
      <h2>Últimas tiradas</h2>
      <ol>
        {filas.map((f) => (
          <li key={f.id}>
            <span>{f.quien}</span>
            <b>{f.texto}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Oculta la tirada que aún se está animando. */
const visibles = <T,>(lista: T[], girando: boolean) => (girando ? lista.slice(1) : lista);

function Tablero({ girando, texto, detalle, children }: {
  girando: boolean;
  texto: string;
  detalle?: string | null | undefined;
  children: ComponentChildren;
}) {
  return (
    <>
      <div class={`tapete ${girando ? "girando" : ""}`}>{children}</div>
      <p class="resultado-azar" role="status">
        <strong>{girando ? "…" : texto}</strong>
        {!girando && detalle && <span>{detalle}</span>}
      </p>
    </>
  );
}

function Dados({ activo }: { activo: boolean }) {
  const tienda = useTienda();
  const { azar } = tienda;
  const [girando, lanzar] = useLanzar(tienda, activo, "dados", M.lanzarDados);
  const dados = azar.tiradas[0]?.dados;
  const mostrados = dados?.length === azar.cantidad ? dados : null;
  const suma = (d: number[]) => d.reduce((a, b) => a + b, 0);
  const describir = (d: number[]) =>
    d.length === 1 ? String(d[0]) : `${d.join(" + ")} = ${suma(d)}${M.coincidencia(d) ? `, ${M.coincidencia(d)!.toLowerCase()}` : ""}`;
  return (
    <>
      <div class="panel azar">
        <Segmento
          titulo="Número de dados"
          ocultarTitulo
          valor={azar.cantidad}
          opciones={[
            { valor: 1, texto: "1 dado" },
            { valor: 2, texto: "2 dados" },
            { valor: 3, texto: "3 dados" },
          ]}
          alCambiar={(n) => tienda.cambiarAzar((e) => ({ ...e, cantidad: n as 1 | 2 | 3 }))}
        />
        <Tablero
          girando={girando}
          texto={mostrados ? String(suma(mostrados)) : "Listos"}
          detalle={mostrados && (M.coincidencia(mostrados) ? `¡${M.coincidencia(mostrados)}!` : mostrados.length > 1 ? mostrados.join(" + ") : null)}
        >
          {Array.from({ length: azar.cantidad }, (_, i) => (
            <Dado key={i} i={i} valor={girando ? null : (mostrados?.[i] ?? null)} />
          ))}
        </Tablero>
        <BotonLanzar girando={girando} alLanzar={lanzar} texto="Lanzar" />
      </div>
      <Ultimas
        filas={visibles(azar.tiradas, girando).map((t) => ({ id: t.id, quien: t.quien, texto: describir(t.dados) }))}
      />
    </>
  );
}

function BotonLanzar(p: { girando: boolean; alLanzar: () => void; texto: string; desactivado?: boolean }) {
  const { quienTira } = useTienda();
  return (
    <>
      {/* No se desactiva al girar, para no perder el foco; `tirar` ya lo ignora. */}
      <button type="button" class="principal" data-sonido-propio aria-disabled={p.girando} disabled={p.desactivado} onClick={p.alLanzar}>
        {p.texto}
        {quienTira && <span class="oculto">. Turno de {quienTira}</span>}
      </button>
      <InterruptorAgitar />
    </>
  );
}

function Cubilete({ activo }: { activo: boolean }) {
  const tienda = useTienda();
  const { azar, partida } = tienda;
  const { cubilete: c } = azar;
  const config = partida?.config.azar;
  const max = config?.modo === "cubilete" ? config.maxTiradas : M.MAX_TIRADAS_CUBILETE;
  const [girando, lanzar] = useLanzar(tienda, activo, "cubilete", (e, quien) => M.lanzarCubilete(e, max, quien));
  const puede = M.puedeTirarCubilete(azar, max);
  const quedan = max - c.tiradas;
  const conTurnos = partida?.estado === "activa" && partida.config.usaTurnos && siguienteDe(partida) !== null;
  const siguiente = () => {
    if (conTurnos) tienda.actuar(pasarTurno);
    tienda.cambiarAzar(M.soltarCubilete);
  };
  return (
    <>
      <div class="panel azar">
        <div class={`tapete cubilete ${girando ? "girando" : ""}`}>
          {Array.from({ length: 5 }, (_, i) => {
            const cara = c.dados[i];
            const apartado = !!c.apartados[i];
            return (
              <button
                key={i}
                type="button"
                class={`poker ${cara !== undefined && cara < 2 ? "alta" : ""} ${apartado ? "apartado" : ""}`}
                style={{ "--i": i }}
                aria-pressed={apartado}
                aria-label={cara === undefined ? `Dado ${i + 1}, sin tirar` : `Dado ${i + 1}: ${M.CARAS[cara]}. Apartar`}
                disabled={cara === undefined || quedan <= 0}
                onClick={() => !girando && tienda.cambiarAzar((e) => M.apartar(e, i))}
              >
                <b>{girando && !apartado ? "" : cara === undefined ? "?" : M.CARAS[cara]}</b>
                <small>{apartado ? "Apartado" : ""}</small>
              </button>
            );
          })}
        </div>
        <p class="resultado-azar" role="status">
          <strong class="menor">{girando ? "…" : c.dados.length ? M.jugada(c.dados) : "Listos"}</strong>
          <span>
            {quedan <= 0
              ? "No quedan tiradas"
              : c.tiradas
                ? `${quedan === 1 ? "Queda 1 tirada" : `Quedan ${quedan} tiradas`}. Toca los dados que quieras apartar.`
                : `${max} ${max === 1 ? "tirada" : "tiradas"} por turno`}
          </span>
        </p>
        {quedan > 0 && (
          <BotonLanzar
            girando={girando}
            alLanzar={lanzar}
            desactivado={!puede}
            texto={!puede ? "Todos apartados" : c.apartados.some(Boolean) ? "Tirar el resto" : "Tirar"}
          />
        )}
        {c.tiradas > 0 && (
          <button type="button" class={quedan > 0 ? "secundario" : "principal"} disabled={girando} onClick={siguiente}>
            {conTurnos ? "Siguiente turno" : "Empezar de nuevo"}
          </button>
        )}
      </div>
      <Ultimas
        filas={visibles(azar.manos, girando).map((m) => ({ id: m.id, quien: m.quien, texto: M.jugada(m.dados) }))}
      />
    </>
  );
}

function Moneda({ activo }: { activo: boolean }) {
  const tienda = useTienda();
  const [editando, setEditando] = useState(false);
  const { monedas } = tienda.azar;
  const [girando, lanzar] = useLanzar(tienda, activo, "moneda", M.lanzarMoneda);
  const texto = (lado: 0 | 1) => tienda.ajustes.moneda[lado].trim() || (lado ? "Cruz" : "Cara");
  const lado = monedas[0]?.lado;
  return (
    <>
      <div class="panel azar">
        <Tablero girando={girando} texto={lado === undefined ? `${texto(0)} o ${texto(1).toLowerCase()}` : texto(lado)}>
          <div class={`moneda ${lado && !girando ? "reverso" : ""}`} aria-hidden="true">
            {girando || lado === undefined ? "" : texto(lado).slice(0, 1)}
          </div>
        </Tablero>
        <BotonLanzar girando={girando} alLanzar={lanzar} texto="Lanzar moneda" />
        <button type="button" class="enlace" onClick={() => setEditando(true)}>
          Cambiar textos
        </button>
      </div>
      <Ultimas
        filas={visibles(monedas, girando).map((m) => ({ id: m.id, quien: m.quien, texto: texto(m.lado) }))}
      />
      {editando && (
        <Hoja titulo="Textos de la moneda" alCerrar={() => setEditando(false)}>
          <CamposMoneda />
          <button type="button" class="principal" onClick={() => setEditando(false)}>
            Listo
          </button>
        </Hoja>
      )}
    </>
  );
}

const NOMBRE_MANO: Record<ManoDuelo, string> = { piedra: "Piedra", papel: "Papel", tijera: "Tijera" };

function Duelo() {
  const tienda = useTienda();
  const { partida, visibles: frecuentes } = tienda;
  const { duelo } = tienda.azar;
  const enPartida = partida?.participantes.filter((x) => x.estado !== "retirado") ?? [];
  const reales = (enPartida.length > 1 ? enPartida : frecuentes).map(({ id, nombre }) => ({ id, nombre }));
  const gente = reales.length > 1 ? reales : [{ id: "1", nombre: "Jugador 1" }, { id: "2", nombre: "Jugador 2" }];
  const [elegidos, setElegidos] = useState<[string, string]>(["", ""]);
  const a = gente.find((g) => g.id === elegidos[0]) ?? gente.find((g) => g.id !== elegidos[1])!;
  const b = gente.find((g) => g.id === elegidos[1] && g !== a) ?? gente.find((g) => g !== a)!;

  // Los empates se enseñan de uno en uno.
  const [vistos, setVistos] = useState(Infinity);
  const total = duelo?.intentos.length ?? 0;
  const acabado = vistos >= total;
  useEffect(() => {
    if (acabado) return;
    efecto("duelo");
    const id = setTimeout(() => {
      efecto(vistos + 1 >= total ? "gana" : "empate");
      setVistos(vistos + 1);
    }, 900);
    return () => clearTimeout(id);
  }, [vistos, acabado]);

  const jugar = () => {
    tienda.cambiarAzar((e) => M.jugarDuelo(e, [a.nombre, b.nombre]));
    if (sinAnimar()) efecto("gana");
    setVistos(sinAnimar() ? Infinity : 0);
  };
  const intento = duelo?.intentos[Math.min(vistos, total) - 1];
  const gana = intento && M.ganaMano(...intento);
  const elegir = (i: 0 | 1, id: string) => {
    const otro = i ? a.id : b.id;
    // Elegir a la misma persona en los dos lados los intercambia.
    if (id === otro) setElegidos([b.id, a.id]);
    else setElegidos(i ? [a.id, id] : [id, b.id]);
  };

  return (
    <div class="panel azar">
      <h2>Piedra, papel o tijera</h2>
      <div class="pareja">
        {([a, b] as const).map((x, i) => (
          <label key={i} class="campo">
            <span class="oculto">{i ? "Segunda persona" : "Primera persona"}</span>
            <select value={x.id} onChange={(e) => elegir(i as 0 | 1, e.currentTarget.value)}>
              {gente.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div class={`duelo ${duelo && !acabado ? "girando" : ""}`}>
        {[0, 1].map((i) => (
          <div key={i} class={gana === i ? "gana" : ""}>
            {intento ? <Icono nombre={intento[i]!} grosor={1.6} /> : <b>?</b>}
            <span>{intento ? NOMBRE_MANO[intento[i]!] : duelo && !acabado ? "…" : "Lista"}</span>
          </div>
        ))}
      </div>
      <p class="resultado-azar" role="status">
        <strong class="menor">
          {!intento ? (duelo && !acabado ? "Piedra, papel…" : "¿Quién gana?") : gana === null ? "Empate, otra vez" : `Gana ${duelo!.nombres[gana as 0 | 1]}`}
        </strong>
        {duelo && acabado && (
          <span>
            {duelo.nombres.join(" contra ")}
            {total > 1 && `. Antes ${total === 2 ? "hubo 1 empate" : `hubo ${total - 1} empates`}`}
          </span>
        )}
      </p>
      <button type="button" class="principal" data-sonido-propio disabled={!acabado} onClick={jugar}>
        Jugar
      </button>
    </div>
  );
}

export function Azar({ activo }: { activo: boolean }) {
  const tienda = useTienda();
  const { modo } = tienda.azar;
  return (
    <div class="marcador">
      <div class="panel selector">
        <Segmento
          titulo="Qué usar"
          ocultarTitulo
          valor={modo}
          opciones={MODOS}
          alCambiar={(m) => tienda.cambiarAzar((e) => ({ ...e, modo: m }))}
        />
      </div>
      {modo === "dados" && <Dados activo={activo} />}
      {modo === "cubilete" && <Cubilete activo={activo} />}
      {modo === "moneda" && <Moneda activo={activo} />}
      {modo === "duelo" && <Duelo />}
    </div>
  );
}

import { useEffect, useRef, useState } from "preact/hooks";
import type { Id, Participante, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { esPorManos } from "../logica/juegos";
import { anotar, cambiarEstado, esEquipo, faltaGanador, favorYContra, participanteDe, puestos, totales } from "../logica/partida";
import { AvatarParticipante } from "./Avatar";
import { Segmento } from "./Controles";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";
import { Resultado } from "./Resultado";
import type { AbrirPanel } from "./paneles";

const DESDE_COMPACTA = 9;
const conSigno = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);
export const numero = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));

const ESTADOS: Partial<Record<Participante["estado"], string>> = {
  eliminado: "Eliminado",
  retirado: "Se retiró",
};

export function EntradaPuntos(p: { nombre: string; inicial?: number; alGuardar: (n: number) => void; alCerrar: () => void }) {
  const [signo, setSigno] = useState(p.inicial !== undefined && p.inicial < 0 ? -1 : 1);
  const [texto, setTexto] = useState(p.inicial === undefined ? "" : String(Math.abs(p.inicial)));
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    campo.current?.focus();
    campo.current?.select();
  }, []);
  const valor = Number(texto) * signo;
  return (
    <Hoja titulo={p.nombre} alCerrar={p.alCerrar}>
      <form
        class="formulario"
        onSubmit={(e) => {
          e.preventDefault();
          if (texto !== "") p.alGuardar(valor);
        }}
      >
        <Segmento
          titulo="Operación"
          ocultarTitulo
          valor={signo}
          opciones={[
            { valor: 1, texto: "Sumar" },
            { valor: -1, texto: "Restar" },
          ]}
          alCambiar={setSigno}
        />
        <label class="campo">
          <span>Puntos</span>
          <input
            ref={campo}
            class="grande"
            type="text"
            inputMode="numeric"
            maxLength={6}
            autoComplete="off"
            enterKeyHint="done"
            autoFocus
            value={texto}
            onInput={(e) => {
              const limpio = e.currentTarget.value.replace(/\D/g, "");
              e.currentTarget.value = limpio;
              setTexto(limpio);
            }}
          />
        </label>
        <button type="submit" class="principal" disabled={texto === ""}>
          {texto === "" ? "Escribe los puntos" : `Anotar ${valor ? conSigno(valor) : 0}`}
        </button>
      </form>
    </Hoja>
  );
}

function Fila({ p, x, puesto, detalle, abierta, alAbrir, abrirPanel }: {
  p: Partida;
  x: Participante;
  puesto: number;
  detalle: string;
  abierta: boolean;
  alAbrir: (id: Id | null) => void;
  abrirPanel: AbrirPanel;
}) {
  const tienda = useTienda();
  const [signo, setSigno] = useState(1);
  const [entrada, setEntrada] = useState(false);
  const { tipo } = p.config;
  const total = totales(p).get(x.id)!;
  const enTurno = p.turno.actual !== null && x.jugadores.includes(p.turno.actual);
  const juega = x.estado === "activo";
  const lider = puesto === 1 && detalle.startsWith("Va ganando");
  const sumar = (n: number) => tienda.actuar((q) => anotar(q, x.id, n));
  const estado = (e: Participante["estado"]) => tienda.actuar((q) => cambiarEstado(q, x.id, e));

  return (
    <li class={`fila ${enTurno ? "en-turno" : ""} ${juega || x.estado === "llegado" ? "" : "fuera"}`}>
      <div class="fila-datos">
        <span class="con-corona">
          <AvatarParticipante x={x} />
          {lider && <Icono nombre="corona" />}
        </span>
        <div class="quien">
          <strong>{x.nombre}</strong>
          <small>
            {[
              enTurno && (esEquipo(x) ? `Turno de ${tienda.nombreEn(p, p.turno.actual)}` : "Su turno"),
              detalle,
              // Sin nombre propio, el equipo ya se llama como sus integrantes.
              esEquipo(x) && !enTurno && tienda.integrantes(x) !== x.nombre && tienda.integrantes(x),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </div>
        {tipo === "puntos" && <output class="total">{numero(total)}</output>}
        {tipo === "puntos" && !esPorManos(p.config) && x.estado !== "retirado" && (
          <button
            type="button"
            class="redondo suave"
            aria-expanded={abierta}
            aria-label={`${abierta ? "Cerrar puntos de" : "Anotar puntos a"} ${x.nombre}`}
            onClick={() => alAbrir(abierta ? null : x.id)}
          >
            <Icono nombre={abierta ? "cerrar" : "mas"} />
          </button>
        )}
        {tipo === "resultado" && juega && (
          <button type="button" class="pastilla" onClick={() => abrirPanel({ tipo: "terminar", ganador: x.id })}>
            Ganó<span class="oculto"> {x.nombre}</span>
          </button>
        )}
        {tipo === "ultimo_en_pie" && x.estado !== "retirado" && (
          <button type="button" class="pastilla" onClick={() => estado(juega ? "eliminado" : "activo")}>
            {juega ? "Eliminar" : "Vuelve"}
            <span class="oculto"> {x.nombre}</span>
          </button>
        )}
        {tipo === "orden_llegada" && x.estado !== "retirado" && (
          <button type="button" class="pastilla" onClick={() => estado(juega ? "llegado" : "activo")}>
            {juega ? "Llegó" : "Quitar"}
            <span class="oculto"> {x.nombre}</span>
          </button>
        )}
      </div>
      {abierta && (
        <div class="rapidos">
          <button
            type="button"
            aria-label={signo === 1 ? "Cambiar a restar" : "Cambiar a sumar"}
            aria-pressed={signo === -1}
            onClick={() => setSigno(-signo)}
          >
            ±
          </button>
          {p.config.botonesPuntos.map((n) => (
            <button key={n} type="button" onClick={() => sumar(n * signo)}>
              {conSigno(n * signo)}
            </button>
          ))}
          <button type="button" onClick={() => setEntrada(true)}>
            Otro
          </button>
        </div>
      )}
      {entrada && (
        <EntradaPuntos
          nombre={x.nombre}
          alCerrar={() => setEntrada(false)}
          alGuardar={(n) => {
            sumar(n);
            setEntrada(false);
          }}
        />
      )}
    </li>
  );
}

function detalleDe(p: Partida, x: Participante, lista: Id[][], puesto: number): string {
  const contra = favorYContra(p)?.get(x.id)?.contra;
  return [posicion(p, x, lista, puesto), contra && p.config.gana === "mas" && `${contra} en contra`].filter(Boolean).join(" · ");
}

function posicion(p: Partida, x: Participante, lista: Id[][], puesto: number): string {
  if (ESTADOS[x.estado]) return ESTADOS[x.estado]!;
  if (x.estado === "llegado") return `Llegó en el puesto ${p.ordenLlegada.indexOf(x.id) + 1}`;
  if (p.config.tipo !== "puntos" || p.anotaciones.length === 0) return "";
  if (puesto === 1) return lista[0]!.length > 1 ? "Empate en cabeza" : "Va ganando";
  const suma = totales(p);
  return `A ${Math.abs(suma.get(lista[0]![0]!)! - suma.get(x.id)!)} del líder`;
}

export function Marcador({ partida: p, abrirPanel }: { partida: Partida; abrirPanel: AbrirPanel }) {
  const tienda = useTienda();
  const [abierta, setAbierta] = useState<Id | null>(null);
  const lista = puestos(p);
  const enOrden = p.config.tipo === "puntos" ? lista.flat() : [...new Set(p.turno.orden.map((id) => participanteDe(p, id)!.id))];
  // Con los puntos de alguien abiertos, las filas no se mueven: evita anotar a otra persona.
  const congelado = useRef(enOrden);
  if (abierta === null || congelado.current.length !== enOrden.length) congelado.current = enOrden;

  if (p.estado === "terminada") return <Resultado partida={p} abrirPanel={abrirPanel} />;

  const { vistaMarcador } = tienda.ajustes;
  const compacta =
    vistaMarcador === "compacta" || (vistaMarcador === "auto" && p.participantes.length >= DESDE_COMPACTA);

  return (
    <div class="marcador">
      <ul class={`panel filas ${compacta ? "compacta" : ""}`} aria-label="Marcador">
        {congelado.current.map((id) => {
          const x = p.participantes.find((y) => y.id === id)!;
          const puesto = 1 + lista.slice(0, lista.findIndex((g) => g.includes(id))).flat().length;
          return (
            <Fila
              key={id}
              p={p}
              x={x}
              puesto={puesto}
              detalle={detalleDe(p, x, lista, puesto)}
              abierta={abierta === id}
              alAbrir={setAbierta}
              abrirPanel={abrirPanel}
            />
          );
        })}
      </ul>
      {esPorManos(p.config) && (
        <button type="button" class="secundario panel" onClick={() => abrirPanel({ tipo: "mano" })}>
          <Icono nombre="mas" />
          Anotar mano
        </button>
      )}
      <div class="herramientas panel">
        {p.config.tipo === "puntos" && (
          <button type="button" onClick={() => abrirPanel({ tipo: "historial" })}>
            Historial
          </button>
        )}
        <button type="button" onClick={() => abrirPanel({ tipo: "mesa" })}>
          Jugadores
        </button>
        <button type="button" onClick={() => abrirPanel({ tipo: "tiempo" })}>
          Tiempo
        </button>
        <button type="button" onClick={() => abrirPanel({ tipo: "terminar" })}>
          {faltaGanador(p) && p.config.tipo === "resultado" && p.config.permiteEmpate ? "Empate o fin" : "Terminar"}
        </button>
      </div>
    </div>
  );
}

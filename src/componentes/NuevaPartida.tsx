import { useState } from "preact/hooks";
import type { ConfigJuego, Id, Juego, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { describirConfig, describirParticipantes } from "../logica/juegos";
import { nuevoId } from "../logica/azar";
import { crearCon, individual, type Inicio } from "../logica/partida";
import { MIN_PARA_FINAL, MIN_RONDAS } from "../logica/series";
import { describirTiempo } from "../logica/tiempo";
import { Avatar } from "./Avatar";
import { Interruptor, Numero, Segmento } from "./Controles";
import { armarEquipos, CamposEquipos, type Equipo, equiposNuevos } from "./Equipos";
import { FormJugador } from "./FormJugador";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";
import { CamposConfig, errorDeConfig, FilaJuego } from "./Juegos";

interface Props {
  alCerrar: () => void;
  /** Jugadores ya elegidos, en orden de turno. */
  previos?: Id[];
  /** "desempate", si resuelve el empate de la noche. */
  papel?: Partida["papel"];
}

export function NuevaPartida({ alCerrar, previos = [], papel }: Props) {
  const tienda = useTienda();
  const [juego, setJuego] = useState<Juego>();
  const [config, setConfig] = useState<ConfigJuego>();
  const [inicio, setInicio] = useState<Inicio>("orden");
  const [elegidos, setElegidos] = useState<Id[]>(() =>
    previos.filter((id) => tienda.visibles.some((j) => j.id === id)),
  );
  const [porEquipos, setPorEquipos] = useState(false);
  const [equipos, setEquipos] = useState<Equipo[]>(equiposNuevos);
  /** Equipo de cada jugador al que se movió a mano. */
  const [asignados, setAsignados] = useState<Record<Id, number>>({});
  const [enSerie, setEnSerie] = useState(false);
  const [rondas, setRondas] = useState<number | undefined>(3);
  const [conFinal, setConFinal] = useState(false);
  const [vista, setVista] = useState<"base" | "jugador" | "reglas">("base");

  if (!juego || !config)
    return (
      <Hoja titulo={papel === "desempate" ? "Partida de desempate" : "Nueva partida"} alCerrar={alCerrar}>
        <p>¿A qué van a jugar?</p>
        <ul class="lista">
          {tienda.juegos.map((j) => (
            <FilaJuego
              key={j.id}
              juego={j}
              alElegir={() => {
                setJuego(j);
                setConfig(j.config);
                setInicio(j.config.inicio);
              }}
            />
          ))}
        </ul>
      </Hoja>
    );

  const base = () => setVista("base");
  if (vista === "jugador")
    return (
      <Hoja titulo="Nuevo jugador" alCerrar={alCerrar} alVolver={base}>
        <FormJugador
          alTerminar={(j) => {
            if (j) setElegidos((e) => [...e, j.id]);
            base();
          }}
        />
      </Hoja>
    );

  const errorReglas = errorDeConfig(config);
  if (vista === "reglas")
    return (
      <Hoja titulo="Reglas de esta partida" alCerrar={alCerrar} alVolver={base}>
        <p>Solo cambian esta partida. Para cambiarlas siempre, usa Menú, Juegos.</p>
        <div class="formulario">
          <CamposConfig config={config} alCambiar={setConfig} />
          {errorReglas && <p role="alert" class="error">{errorReglas}</p>}
          <button type="button" class="principal" disabled={!!errorReglas} onClick={base}>
            Listo
          </button>
        </div>
      </Hoja>
    );

  const { minParticipantes: min, maxParticipantes: max = Infinity } = config;
  const faltan = min - elegidos.length;
  const sobran = elegidos.length - max;
  const conEquipos = config.permiteEquipos && porEquipos;
  const jugadores = elegidos.map((id) => tienda.jugador(id)!);
  const armados = conEquipos ? armarEquipos(equipos, asignados, jugadores) : [];
  const competidores = conEquipos ? armados : jugadores.map(individual);
  const admiteFinal = competidores.length >= MIN_PARA_FINAL;
  const problema =
    errorReglas ??
    (faltan > 0
      ? `${faltan === 1 ? "Falta" : "Faltan"} ${faltan} ${faltan === 1 ? "jugador" : "jugadores"}`
      : sobran > 0
        ? `${sobran === 1 ? "Sobra" : "Sobran"} ${sobran} ${sobran === 1 ? "jugador" : "jugadores"}`
        : conEquipos && armados.some((e) => e.jugadores.length === 0)
          ? "Hay un equipo sin nadie"
          : enSerie && (rondas ?? 0) < MIN_RONDAS
            ? `Una serie necesita ${MIN_RONDAS} rondas o más`
            : null);

  const empezar = () => {
    const partida = { ...crearCon(juego, config, competidores, inicio), papel: papel ?? ("normal" as const) };
    if (enSerie && !papel) {
      partida.serieId = nuevoId();
      partida.papel = "ronda";
      tienda.guardarSerie({
        id: partida.serieId,
        juegoId: juego.id,
        juegoNombre: juego.nombre,
        config: { ...config, inicio: inicio === "barajar" ? "sortear" : inicio },
        participantes: competidores,
        rondasPrevistas: rondas!,
        conFinal: conFinal && admiteFinal,
        creadaEn: Date.now(),
      });
    }
    tienda.empezar(partida);
    tienda.cambiarAjustes({ ultimaPantalla: "marcador" });
    if (config.usaTurnos && inicio !== "orden") {
      const nombre = tienda.jugador(partida.turno.actual)?.nombre;
      tienda.avisar(`Empieza ${nombre}${juego.id === "ajedrez" ? " con blancas" : ""}`);
    }
    alCerrar();
  };

  return (
    <Hoja titulo={juego.nombre} alCerrar={alCerrar} alVolver={() => setJuego(undefined)}>
      <button type="button" class="resumen" onClick={() => setVista("reglas")}>
        <span>
          {describirConfig(config)}
          <small>
            {describirParticipantes(config)}. {describirTiempo(config.tiempo)}.
          </small>
        </span>
        <span class="enlace">Cambiar</span>
      </button>
      {config.tipo === "puntos" && (
        <Numero
          texto="Meta"
          valor={config.meta}
          vacio="Sin meta"
          alCambiar={(meta) => {
            const { meta: _anterior, ...resto } = config;
            setConfig(meta ? { ...resto, meta } : resto);
          }}
        />
      )}
      <div class="titulo-grupo">
        <h3>¿Quiénes juegan?</h3>
        {config.usaTurnos && elegidos.length > 1 && <p>El número es el orden de turno.</p>}
      </div>
      <div class="rejilla-jugadores">
        {tienda.visibles.map((j) => {
          const i = elegidos.indexOf(j.id);
          return (
            <button
              key={j.id}
              type="button"
              aria-pressed={i >= 0}
              onClick={() => setElegidos((e) => (i >= 0 ? e.filter((id) => id !== j.id) : [...e, j.id]))}
            >
              <Avatar jugador={j} tam={56} />
              <span>{j.nombre}</span>
              {i >= 0 && <b class="orden">{config.usaTurnos ? i + 1 : <Icono nombre="marcado" grosor={3} />}</b>}
            </button>
          );
        })}
        <button type="button" onClick={() => setVista("jugador")}>
          <span class="avatar nuevo">
            <Icono nombre="mas" />
          </span>
          <span>Nuevo</span>
        </button>
      </div>
      {config.permiteEquipos && (
        <Segmento
          titulo="Cómo juegan"
          valor={porEquipos ? 1 : 0}
          opciones={[
            { valor: 0, texto: "Cada quien" },
            { valor: 1, texto: "Por equipos" },
          ]}
          alCambiar={(v) => setPorEquipos(v === 1)}
        />
      )}
      {conEquipos && (
        <CamposEquipos
          equipos={equipos}
          armados={armados}
          total={elegidos.length}
          alCambiar={setEquipos}
          alMover={(id, e) => setAsignados({ ...asignados, [id]: e })}
        />
      )}
      {!papel && (
        <Segmento
          titulo="Cuántas partidas"
          valor={enSerie ? 1 : 0}
          opciones={[
            { valor: 0, texto: "Una" },
            { valor: 1, texto: "Serie de rondas" },
          ]}
          alCambiar={(v) => setEnSerie(v === 1)}
        />
      )}
      {enSerie && !papel && (
        <div>
          <Numero texto="Rondas" valor={rondas} alCambiar={setRondas} />
          {admiteFinal && <Interruptor texto="Final entre los 2 mejores" valor={conFinal} alCambiar={setConFinal} />}
        </div>
      )}
      {config.usaTurnos && (
        <Segmento
          titulo="Quién empieza"
          valor={inicio}
          opciones={[
            { valor: "orden", texto: "El número 1" },
            { valor: "sortear", texto: "Sortearlo" },
            { valor: "barajar", texto: "Barajar todo" },
          ]}
          alCambiar={setInicio}
        />
      )}
      <div class="pie-fijo">
        <button type="button" class="principal" disabled={!!problema} onClick={empezar}>
          {problema ?? "Empezar"}
        </button>
      </div>
    </Hoja>
  );
}

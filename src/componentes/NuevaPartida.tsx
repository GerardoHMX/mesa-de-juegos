import { useState } from "preact/hooks";
import type { ConfigJuego, Id, Juego } from "../datos/tipos";
import { useTienda } from "../estado";
import { describirConfig, describirParticipantes } from "../logica/juegos";
import { crearPartida, type Inicio } from "../logica/partida";
import { describirTiempo } from "../logica/tiempo";
import { Avatar } from "./Avatar";
import { Numero, Segmento } from "./Controles";
import { FormJugador } from "./FormJugador";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";
import { CamposConfig, errorDeConfig, FilaJuego } from "./Juegos";

interface Props {
  alCerrar: () => void;
  /** Jugadores ya elegidos, en orden de turno. */
  previos?: Id[];
}

export function NuevaPartida({ alCerrar, previos = [] }: Props) {
  const tienda = useTienda();
  const [juego, setJuego] = useState<Juego>();
  const [config, setConfig] = useState<ConfigJuego>();
  const [inicio, setInicio] = useState<Inicio>("orden");
  const [elegidos, setElegidos] = useState<Id[]>(() =>
    previos.filter((id) => tienda.visibles.some((j) => j.id === id)),
  );
  const [vista, setVista] = useState<"base" | "jugador" | "reglas">("base");

  if (!juego || !config)
    return (
      <Hoja titulo="Nueva partida" alCerrar={alCerrar}>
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
  const problema =
    errorReglas ??
    (faltan > 0
      ? `${faltan === 1 ? "Falta" : "Faltan"} ${faltan} ${faltan === 1 ? "jugador" : "jugadores"}`
      : sobran > 0
        ? `${sobran === 1 ? "Sobra" : "Sobran"} ${sobran} ${sobran === 1 ? "jugador" : "jugadores"}`
        : null);

  const empezar = () => {
    const jugadores = elegidos.map((id) => tienda.jugador(id)!);
    const partida = crearPartida(juego, config, jugadores, inicio);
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

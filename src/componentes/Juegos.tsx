import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import type { ConfigJuego, Juego, TipoResultado } from "../datos/tipos";
import { useTienda } from "../estado";
import { nuevoId } from "../logica/azar";
import { CONFIG_NUEVA, describirConfig, esPorManos } from "../logica/juegos";
import { MAX_TIRADAS_CUBILETE } from "../logica/mesa";
import { BorrarConAviso, Interruptor, Numero, Segmento } from "./Controles";
import { CamposTiempo } from "./CamposTiempo";
import { Icono, type NombreIcono } from "./Iconos";

export const COLOR_OTRO = "#5a6072";
export const COLOR_JUEGO: Record<string, string> = {
  domino: "#0a66d8",
  uno: "#c4162f",
  parchis: "#c25400",
  monopoly: "#0b7f6d",
  ajedrez: "#16171b",
  damas: "#a8328f",
  cubilete: "#7a3fc9",
};

export const InsigniaJuego = ({ id }: { id: string }) => (
  <span class="insignia" style={{ background: COLOR_JUEGO[id] ?? COLOR_OTRO }}>
    <Icono nombre={(id in COLOR_JUEGO ? id : "otro") as NombreIcono} grosor={2} />
  </span>
);

const TIPOS: { valor: TipoResultado; texto: string }[] = [
  { valor: "puntos", texto: "Por puntos" },
  { valor: "resultado", texto: "Se marca quién gana" },
  { valor: "ultimo_en_pie", texto: "Último en pie" },
  { valor: "orden_llegada", texto: "Orden de llegada" },
];

/** Devuelve el motivo por el que la configuración no sirve, o null. */
export function errorDeConfig(c: ConfigJuego): string | null {
  if (!c.minParticipantes) return "Debe haber al menos 1 jugador.";
  if (c.maxParticipantes !== undefined && c.maxParticipantes < c.minParticipantes)
    return "El máximo de jugadores no puede ser menor que el mínimo.";
  if ((c.tiempo.modo === "cuenta_atras" || c.tiempo.modo === "doble") && !c.tiempo.segundos)
    return "El cronómetro necesita un tiempo.";
  if (c.tipo === "puntos" && !esPorManos(c) && c.botonesPuntos.some((n) => !n)) return "Los botones rápidos necesitan un número.";
  return null;
}

/** Quita las claves vacías, para no guardar metas ni máximos sin valor. */
function cambiar(c: ConfigJuego, cambios: { [K in keyof ConfigJuego]?: ConfigJuego[K] | undefined }): ConfigJuego {
  const nueva = { ...c, ...cambios };
  if (!nueva.meta) delete nueva.meta;
  if (!nueva.maxParticipantes) delete nueva.maxParticipantes;
  // El reloj doble solo tiene sentido con dos jugadores que se turnan.
  if (nueva.tiempo?.modo === "doble" && !(nueva.usaTurnos && nueva.maxParticipantes === 2))
    nueva.tiempo = { modo: "ninguno" };
  return nueva as ConfigJuego;
}

export function CamposConfig({ config: c, alCambiar }: { config: ConfigJuego; alCambiar: (c: ConfigJuego) => void }) {
  const poner = (cambios: Parameters<typeof cambiar>[1]) => alCambiar(cambiar(c, cambios));
  return (
    <>
      <Segmento titulo="Cómo se gana" apilado valor={c.tipo} opciones={TIPOS} alCambiar={(tipo) => poner({ tipo })} />
      {c.tipo === "puntos" && (
        <>
          <Segmento
            titulo="Gana quien tiene"
            valor={c.gana}
            opciones={[
              { valor: "mas", texto: "Más puntos" },
              { valor: "menos", texto: "Menos puntos" },
            ]}
            alCambiar={(gana) => poner({ gana })}
          />
          <Numero texto="Meta" valor={c.meta} vacio="Sin meta" alCambiar={(meta) => poner({ meta })} />
          <Interruptor
            texto="Quien gana la mano suma lo que les queda a los demás"
            valor={c.porManos === true}
            alCambiar={(porManos) => poner({ porManos })}
          />
          {!c.porManos && <fieldset class="grupo">
            <legend>Botones rápidos</legend>
            <div class="tres">
              {c.botonesPuntos.map((n, i) => (
                <Numero
                  key={i}
                  texto={`Botón ${i + 1}`}
                  valor={n || undefined}
                  alCambiar={(v) => poner({ botonesPuntos: c.botonesPuntos.map((x, k) => (k === i ? (v ?? 0) : x)) })}
                />
              ))}
            </div>
          </fieldset>}
        </>
      )}
      {c.tipo === "ultimo_en_pie" && (
        <Interruptor
          texto="Anotar el patrimonio si se corta antes"
          valor={c.patrimonio === true}
          alCambiar={(patrimonio) => poner({ patrimonio })}
        />
      )}
      {(c.tipo === "resultado" || c.tipo === "ultimo_en_pie") && (
        <Interruptor texto="Puede haber empate" valor={c.permiteEmpate} alCambiar={(permiteEmpate) => poner({ permiteEmpate })} />
      )}
      <fieldset class="grupo">
        <legend>Jugadores</legend>
        <Numero texto="Mínimo" valor={c.minParticipantes || undefined} alCambiar={(v) => poner({ minParticipantes: v ?? 0 })} />
        <Numero texto="Máximo" valor={c.maxParticipantes} vacio="Sin límite" alCambiar={(maxParticipantes) => poner({ maxParticipantes })} />
      </fieldset>
      <Interruptor
        texto="Se puede jugar por equipos"
        valor={c.permiteEquipos}
        alCambiar={(permiteEquipos) => poner({ permiteEquipos })}
      />
      <fieldset class="grupo">
        <legend>Turnos</legend>
        <Interruptor texto="Llevar los turnos" valor={c.usaTurnos} alCambiar={(usaTurnos) => poner({ usaTurnos })} />
        {c.usaTurnos && (
          <>
            <Interruptor
              texto="Se puede cambiar el sentido"
              valor={c.permiteCambiarSentido}
              alCambiar={(permiteCambiarSentido) => poner({ permiteCambiarSentido })}
            />
            <Segmento
              titulo="Sentido inicial"
              valor={c.sentidoInicial}
              opciones={[
                { valor: 1, texto: "Horario" },
                { valor: -1, texto: "Antihorario" },
              ]}
              alCambiar={(sentidoInicial) => poner({ sentidoInicial })}
            />
          </>
        )}
      </fieldset>
      <CamposTiempo
        valor={c.tiempo}
        conTurnos={c.usaTurnos}
        admiteDoble={c.usaTurnos && c.maxParticipantes === 2}
        alCambiar={(tiempo) => poner({ tiempo })}
      />
      <Segmento
        titulo="Dados que se preparan en Azar"
        valor={c.azar.modo === "dados" ? c.azar.cantidad : c.azar.modo}
        opciones={[
          { valor: "ninguno", texto: "No" },
          { valor: 1, texto: "1" },
          { valor: 2, texto: "2" },
          { valor: 3, texto: "3" },
          { valor: "cubilete", texto: "Cubilete" },
        ]}
        alCambiar={(v) =>
          poner({
            azar:
              typeof v === "number"
                ? { modo: "dados", cantidad: v as 1 | 2 | 3 }
                : v === "cubilete"
                  ? { modo: v, maxTiradas: MAX_TIRADAS_CUBILETE }
                  : { modo: "ninguno" },
          })
        }
      />
      {c.azar.modo === "cubilete" && (
        <Segmento
          titulo="Tiradas por turno"
          valor={c.azar.maxTiradas}
          opciones={[1, 2, 3, 4, 5].map((valor) => ({ valor, texto: String(valor) }))}
          alCambiar={(maxTiradas) => poner({ azar: { modo: "cubilete", maxTiradas } })}
        />
      )}
    </>
  );
}

function FormJuego({ juego, alTerminar }: { juego: Juego; alTerminar: () => void }) {
  const tienda = useTienda();
  const [nombre, setNombre] = useState(juego.nombre);
  const [config, setConfig] = useState(juego.config);
  const [error, setError] = useState("");
  const existe = tienda.juegos.some((j) => j.id === juego.id);

  const guardar = (e: Event) => {
    e.preventDefault();
    const limpio = nombre.trim().replace(/\s+/g, " ");
    const fallo = limpio ? errorDeConfig(config) : "Escribe el nombre del juego.";
    if (fallo) return setError(fallo);
    tienda.guardarJuego({ ...juego, nombre: limpio, config });
    alTerminar();
  };

  return (
    <form class="formulario" onSubmit={guardar} noValidate>
      {!juego.incluido && (
        <label class="campo">
          <span>Nombre</span>
          <input type="text" maxLength={30} autoComplete="off" value={nombre} onInput={(e) => setNombre(e.currentTarget.value)} />
        </label>
      )}
      <CamposConfig config={config} alCambiar={setConfig} />
      {error && <p role="alert" class="error">{error}</p>}
      <button type="submit" class="principal">
        Guardar
      </button>
      {existe && (
        <button
          type="button"
          class="secundario"
          onClick={() => {
            tienda.guardarJuego({ id: nuevoId(), nombre: `${juego.nombre} (copia)`.slice(0, 30), incluido: false, config });
            alTerminar();
          }}
        >
          Duplicar
        </button>
      )}
      {juego.incluido && tienda.juegoModificado(juego.id) && (
        <BorrarConAviso
          texto="Volver a los valores originales"
          pregunta={`¿Descartar tus cambios en ${juego.nombre}?`}
          confirmar="Restaurar"
          alBorrar={() => {
            tienda.quitarJuego(juego.id);
            alTerminar();
          }}
        />
      )}
      {!juego.incluido && existe && (
        <BorrarConAviso
          texto="Borrar juego"
          pregunta={`¿Borrar ${juego.nombre}? Sus partidas se conservan.`}
          confirmar="Borrar"
          alBorrar={() => {
            tienda.quitarJuego(juego.id);
            alTerminar();
          }}
        />
      )}
    </form>
  );
}

export const FilaJuego = ({ juego, alElegir, extra }: { juego: Juego; alElegir: () => void; extra?: ComponentChildren }) => (
  <li>
    <button type="button" onClick={alElegir}>
      <InsigniaJuego id={juego.id} />
      <span>
        {juego.nombre}
        <small>{describirConfig(juego.config)}</small>
      </span>
      {extra ?? <Icono nombre="avanzar" />}
    </button>
  </li>
);

const juegoVacio = (): Juego => ({ id: nuevoId(), nombre: "", incluido: false, config: structuredClone(CONFIG_NUEVA) });

/** Contenido de la sección del menú. `editar` lo lleva el menú, para que Volver funcione. */
export function Juegos({ editando, editar }: { editando: Juego | undefined; editar: (j: Juego | undefined) => void }) {
  const tienda = useTienda();
  if (editando) return <FormJuego key={editando.id} juego={editando} alTerminar={() => editar(undefined)} />;
  return (
    <>
      <ul class="lista">
        {tienda.juegos.map((j) => (
          <FilaJuego key={j.id} juego={j} alElegir={() => editar(j)} />
        ))}
      </ul>
      <button type="button" class="secundario" onClick={() => editar(juegoVacio())}>
        <Icono nombre="mas" />
        Crear un juego
      </button>
    </>
  );
}


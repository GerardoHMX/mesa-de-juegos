import type { Sensibilidad } from "../datos/tipos";
import { useTienda } from "../estado";
import { hayMovimiento, pedirMovimiento, usePermisoMovimiento } from "../plataforma/movimiento";
import { puedeEncenderse } from "../plataforma/pantalla";
import { Interruptor, Segmento } from "./Controles";

export function InterruptorAgitar() {
  const tienda = useTienda();
  const permiso = usePermisoMovimiento();
  const { agitar } = tienda.ajustes;
  if (!hayMovimiento()) return null;
  const cambiar = async (activar: boolean) => {
    // El permiso debe pedirse dentro del toque, antes de cualquier espera.
    if (activar && (await pedirMovimiento()) !== "concedido") return;
    tienda.cambiarAjustes({ agitar: activar });
  };
  return (
    <>
      <Interruptor texto="Agitar para lanzar" valor={agitar && permiso !== "denegado"} alCambiar={cambiar} />
      {permiso === "denegado" && (
        <p class="nota" role="alert">
          El iPhone no dio permiso de movimiento. El botón de lanzar funciona igual. Para activarlo, cierra la app del
          todo, vuelve a abrirla y elige “Permitir”.
        </p>
      )}
      {agitar && permiso === "pendiente" && <p class="nota">Lanza una vez con el botón para volver a activar la agitación.</p>}
    </>
  );
}

export function CamposMoneda() {
  const tienda = useTienda();
  const { moneda } = tienda.ajustes;
  const cambiar = (i: number, texto: string) =>
    tienda.cambiarAjustes({ moneda: moneda.map((m, k) => (k === i ? texto : m)) as [string, string] });
  return (
    <fieldset class="grupo">
      <legend>Lados de la moneda</legend>
      <Segmento
        titulo="Textos habituales"
        ocultarTitulo
        valor={moneda.join()}
        opciones={[
          { valor: "Cara,Cruz", texto: "Cara o cruz" },
          { valor: "Águila,Sol", texto: "Águila o sol" },
        ]}
        alCambiar={(v) => tienda.cambiarAjustes({ moneda: v.split(",") as [string, string] })}
      />
      <div class="pareja lados">
        {moneda.map((texto, i) => (
          <label key={i} class="campo">
            <span class="oculto">{i ? "Segundo lado" : "Primer lado"}</span>
            <input
              type="text"
              maxLength={12}
              autoComplete="off"
              value={texto}
              onInput={(e) => cambiar(i, e.currentTarget.value)}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function AjustesMesa() {
  const tienda = useTienda();
  const { ajustes } = tienda;
  const puedeVibrar = "vibrate" in navigator && matchMedia("(pointer: coarse)").matches;
  return (
    <>
      {puedeEncenderse() && (
        <Interruptor
          texto="Pantalla encendida en la partida"
          valor={ajustes.pantallaEncendida}
          alCambiar={(pantallaEncendida) => tienda.cambiarAjustes({ pantallaEncendida })}
        />
      )}
      <InterruptorAgitar />
      {hayMovimiento() && ajustes.agitar && (
        <Segmento<Sensibilidad>
          titulo="Sensibilidad al agitar"
          valor={ajustes.sensibilidad}
          opciones={[
            { valor: "baja", texto: "Baja" },
            { valor: "media", texto: "Media" },
            { valor: "alta", texto: "Alta" },
          ]}
          alCambiar={(sensibilidad) => tienda.cambiarAjustes({ sensibilidad })}
        />
      )}
      <Interruptor texto="Sonido" valor={ajustes.sonido} alCambiar={(sonido) => tienda.cambiarAjustes({ sonido })} />
      {ajustes.sonido && (
        <Interruptor
          texto="Sonido al tocar botones"
          valor={ajustes.sonidoBotones}
          alCambiar={(sonidoBotones) => tienda.cambiarAjustes({ sonidoBotones })}
        />
      )}
      {puedeVibrar && (
        <Interruptor
          texto="Vibración"
          valor={ajustes.vibracion}
          alCambiar={(vibracion) => tienda.cambiarAjustes({ vibracion })}
        />
      )}
      <p class="nota">Si no oyes nada en un iPhone, revisa que no esté en modo silencio.</p>
      <CamposMoneda />
    </>
  );
}

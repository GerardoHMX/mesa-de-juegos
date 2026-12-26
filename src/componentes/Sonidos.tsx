import { useEffect, useReducer } from "preact/hooks";
import { useTienda } from "../estado";
import { SONIDOS } from "../logica/sonidos";
import { alCambiarSonido, algoSuena, parar, reproducir, suena } from "../plataforma/audio";
import { Icono } from "./Iconos";

export function Sonidos() {
  const tienda = useTienda();
  const { volumen, sonido } = tienda.ajustes;
  const [, repintar] = useReducer((n: number, _: void) => n + 1, 0);
  useEffect(() => alCambiarSonido(() => repintar()), []);

  const tocar = (clave: (typeof SONIDOS)[number]["clave"]) => {
    if (!sonido) return tienda.avisar("El sonido está silenciado");
    reproducir(clave);
  };

  return (
    <div class="marcador">
      <div class="panel volumen">
        <button
          type="button"
          class="cuadro"
          aria-label="Silenciar"
          aria-pressed={!sonido}
          onClick={() => tienda.cambiarAjustes({ sonido: !sonido })}
        >
          <Icono nombre={sonido ? "sonido" : "silencio"} />
        </button>
        <label>
          <span class="oculto">Volumen</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={volumen}
            onInput={(e) => tienda.cambiarAjustes({ volumen: Number(e.currentTarget.value), sonido: true })}
          />
        </label>
        <button type="button" class="pastilla" disabled={!algoSuena()} onClick={() => parar()}>
          Parar todo
        </button>
      </div>
      <div class="botonera" data-sonido-propio>
        {SONIDOS.map((s) => (
          <button
            key={s.clave}
            type="button"
            class={suena(s.clave) ? "sonando" : ""}
            style={{ background: s.color }}
            onClick={() => tocar(s.clave)}
          >
            <Icono nombre={s.clave} grosor={2} />
            {s.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

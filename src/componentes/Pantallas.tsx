import type { ComponentType } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import type { Pantalla } from "../datos/tipos";
import { indiceDe, PANTALLAS, pantallaVisible } from "../logica/pantallas";
import { DibujoAzar, DibujoMarcador, DibujoSonidos } from "./Dibujos";

const VACIOS: Record<Pantalla, { Dibujo: ComponentType; titulo: string; texto: string }> = {
  marcador: {
    Dibujo: DibujoMarcador,
    titulo: "Aún no hay partida",
    texto: "Aquí verás los puntos y quién va ganando.",
  },
  azar: {
    Dibujo: DibujoAzar,
    titulo: "Todo listo para el azar",
    texto: "Aquí estarán los dados, el Cubilete, la moneda y piedra, papel o tijera.",
  },
  sonidos: {
    Dibujo: DibujoSonidos,
    titulo: "Ponle sonido a la mesa",
    texto: "Aquí estará la botonera con aplausos, redobles y más.",
  },
};

interface Props {
  actual: Pantalla;
  alCambiar: (pantalla: Pantalla) => void;
}

export function Pantallas({ actual, alCambiar }: Props) {
  const carril = useRef<HTMLDivElement>(null);
  const pestanas = useRef<HTMLDivElement>(null);
  const vigente = useRef(actual);
  vigente.current = actual;

  // Coloca la última pantalla antes de pintar y la mantiene al girar el móvil.
  useLayoutEffect(() => {
    const el = carril.current!;
    const colocar = () => {
      el.scrollTo({ left: indiceDe(vigente.current) * el.clientWidth, behavior: "instant" });
    };
    colocar();
    const observador = new ResizeObserver(colocar);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    const el = carril.current!;
    let espera: ReturnType<typeof setTimeout>;
    // Se espera a que el gesto termine para no pasar por las pantallas intermedias.
    const alDesplazar = () => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        const nueva = pantallaVisible(el.scrollLeft, el.clientWidth);
        if (nueva !== vigente.current) alCambiar(nueva);
      }, 90);
    };
    el.addEventListener("scroll", alDesplazar, { passive: true });
    return () => {
      clearTimeout(espera);
      el.removeEventListener("scroll", alDesplazar);
    };
  }, [alCambiar]);

  const ir = (i: number) => {
    const el = carril.current!;
    const suave = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: suave ? "smooth" : "instant" });
    alCambiar(PANTALLAS[i]!.id);
  };

  const conTeclado = (e: KeyboardEvent) => {
    const i = indiceDe(actual);
    const destino = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: PANTALLAS.length - 1 }[e.key];
    if (destino === undefined || !PANTALLAS[destino]) return;
    e.preventDefault();
    ir(destino);
    pestanas.current!.querySelectorAll("button")[destino]!.focus();
  };

  return (
    <>
      <div ref={pestanas} class="pestanas panel" role="tablist" aria-label="Pantallas" onKeyDown={conTeclado}>
        <span class="marca" style={{ transform: `translateX(${indiceDe(actual) * 100}%)` }} />
        {PANTALLAS.map((p, i) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`pestana-${p.id}`}
            aria-controls={`pantalla-${p.id}`}
            aria-selected={p.id === actual}
            tabIndex={p.id === actual ? 0 : -1}
            onClick={() => ir(i)}
          >
            {p.nombre}
          </button>
        ))}
      </div>
      <div ref={carril} class="carril">
        {PANTALLAS.map(({ id }) => {
          const { Dibujo, titulo, texto } = VACIOS[id];
          return (
            <section
              key={id}
              id={`pantalla-${id}`}
              role="tabpanel"
              aria-labelledby={`pestana-${id}`}
              inert={id !== actual}
            >
              <div class="vacio panel">
                <Dibujo />
                <h2>{titulo}</h2>
                <p>{texto}</p>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

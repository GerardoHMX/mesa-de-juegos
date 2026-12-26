import { useEffect, useRef, useState } from "preact/hooks";
import type { Foto, Jugador } from "../datos/tipos";
import { useTienda } from "../estado";
import { nuevoId } from "../logica/azar";
import { colorLibre, COLORES, nombreRepetido } from "../logica/jugadores";
import { aJpeg, dibujarRecorte, type Encuadre, LADO_JUGADOR, leerFoto, zona } from "../plataforma/imagenes";
import { Avatar } from "./Avatar";
import { Cara, CLAVES_AVATAR } from "./Caras";
import { BorrarConAviso, Segmento } from "./Controles";

function Recorte({ foto, alUsar, alCancelar }: {
  foto: HTMLCanvasElement;
  alUsar: (b: Blob) => void;
  alCancelar: () => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [e, setE] = useState<Encuadre>({ x: 0.5, y: 0.5, zoom: 1 });
  const [fallo, setFallo] = useState(false);
  useEffect(() => dibujarRecorte(lienzo.current!, foto, e), [foto, e]);

  /** Desplaza el recorte en fracciones de su propio lado, sin salirse de la foto. */
  const mover = (dx: number, dy: number) =>
    setE((a) => {
      const z = zona(foto.width, foto.height, a);
      return {
        zoom: a.zoom,
        x: (z.izquierda + z.lado / 2 - dx * z.lado) / foto.width,
        y: (z.arriba + z.lado / 2 - dy * z.lado) / foto.height,
      };
    });

  return (
    <>
      <canvas
        ref={lienzo}
        class="recorte"
        width={LADO_JUGADOR}
        height={LADO_JUGADOR}
        tabIndex={0}
        role="img"
        aria-label="Recorte de la foto. Arrastra o usa las flechas para moverlo."
        onPointerDown={(ev) => ev.currentTarget.setPointerCapture(ev.pointerId)}
        onPointerMove={(ev) => {
          if (!ev.currentTarget.hasPointerCapture(ev.pointerId)) return;
          const lado = ev.currentTarget.clientWidth;
          mover(ev.movementX / lado, ev.movementY / lado);
        }}
        onKeyDown={(ev) => {
          const paso = { ArrowLeft: [0.05, 0], ArrowRight: [-0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[ev.key];
          if (!paso) return;
          ev.preventDefault();
          mover(paso[0]!, paso[1]!);
        }}
      />
      <label class="campo">
        <span>Acercar</span>
        <input type="range" min="1" max="4" step="0.05" value={e.zoom} onInput={(ev) => {
          const zoom = Number(ev.currentTarget.value);
          setE((a) => ({ ...a, zoom }));
        }} />
      </label>
      {fallo && <p role="alert">No se pudo preparar la foto. Prueba con otra.</p>}
      <div class="pareja">
        <button type="button" class="secundario" onClick={alCancelar}>
          Cancelar
        </button>
        <button type="button" class="principal" onClick={() => aJpeg(lienzo.current!).then(alUsar, () => setFallo(true))}>
          Usar foto
        </button>
      </div>
    </>
  );
}

type Modo = "avatar" | "letras" | "foto";

interface Props {
  inicial?: Jugador | undefined;
  alTerminar: (jugador?: Jugador) => void;
}

export function FormJugador({ inicial, alTerminar }: Props) {
  const tienda = useTienda();
  const otros = tienda.visibles.filter((j) => j.id !== inicial?.id);
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [color, setColor] = useState(() => inicial?.color ?? colorLibre(tienda.visibles));
  const [iniciales, setIniciales] = useState<0 | 1 | 2>(inicial?.iniciales ?? 1);
  const [modo, setModo] = useState<Modo>(inicial?.imagen?.tipo ?? "letras");
  const [clave, setClave] = useState(inicial?.imagen?.tipo === "avatar" ? inicial.imagen.clave : "p1");
  const [nueva, setNueva] = useState<{ blob: Blob; url: string }>();
  const [porRecortar, setPorRecortar] = useState<HTMLCanvasElement>();
  const [error, setError] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const archivo = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (nueva && URL.revokeObjectURL(nueva.url)), [nueva]);

  const fotoPrevia = inicial?.imagen?.tipo === "foto" ? inicial.imagen : undefined;
  const imagen: Jugador["imagen"] =
    modo === "avatar" ? { tipo: "avatar", clave } : modo === "foto" ? fotoPrevia : undefined;

  const elegirFoto = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    try {
      setPorRecortar(await leerFoto(f));
    } catch {
      setError("No se pudo abrir esa imagen. Prueba con una foto JPG o PNG.");
    }
  };

  const guardar = (ev: Event) => {
    ev.preventDefault();
    const limpio = nombre.trim().replace(/\s+/g, " ");
    if (!limpio) {
      setError("Escribe un nombre o apodo.");
      campo.current?.focus();
      return;
    }
    const { imagen: _anterior, ...resto } = inicial ?? { id: nuevoId(), oculto: false, creadoEn: Date.now() };
    const foto: Foto | undefined =
      modo === "foto" && nueva
        ? { id: nuevoId(), blob: nueva.blob, ancho: LADO_JUGADOR, alto: LADO_JUGADOR, creadaEn: Date.now() }
        : undefined;
    const final = foto ? { tipo: "foto" as const, fotoId: foto.id } : imagen;
    const jugador: Jugador = { ...resto, nombre: limpio, color, iniciales, ...(final && { imagen: final }) };
    tienda.guardarJugador(jugador, foto);
    alTerminar(jugador);
  };

  if (porRecortar)
    return (
      <Recorte
        foto={porRecortar}
        alCancelar={() => setPorRecortar(undefined)}
        alUsar={(blob) => {
          setNueva({ blob, url: URL.createObjectURL(blob) });
          setPorRecortar(undefined);
        }}
      />
    );

  return (
    <form class="formulario" onSubmit={guardar} noValidate>
      <div class="previa">
        <Avatar
          tam={92}
          jugador={{ nombre: nombre || "?", color, iniciales, ...(imagen && { imagen }) }}
          {...(modo === "foto" && nueva ? { foto: nueva.url } : {})}
        />
      </div>
      <label class="campo">
        <span>Nombre o apodo</span>
        <input
          ref={campo}
          type="text"
          maxLength={24}
          autoComplete="off"
          enterKeyHint="done"
          value={nombre}
          onInput={(e) => setNombre(e.currentTarget.value)}
        />
      </label>
      {nombre.trim() && nombreRepetido(nombre, otros) && (
        <p class="nota" role="status">
          Ya hay alguien con ese nombre. Puedes usarlo, pero será fácil confundirlos.
        </p>
      )}
      <Segmento
        titulo="Imagen"
        valor={modo}
        opciones={[
          { valor: "avatar", texto: "Avatar" },
          { valor: "letras", texto: "Color" },
          { valor: "foto", texto: "Foto" },
        ]}
        alCambiar={setModo}
      />
      {modo === "avatar" && (
        <div class="rejilla-avatares" role="group" aria-label="Avatar">
          {CLAVES_AVATAR.map((a) => (
            <button
              key={a.clave}
              type="button"
              class="avatar"
              style={{ background: color }}
              aria-label={a.nombre}
              aria-pressed={a.clave === clave}
              onClick={() => setClave(a.clave)}
            >
              <Cara clave={a.clave} />
            </button>
          ))}
        </div>
      )}
      {modo === "letras" && (
        <Segmento
          titulo="Mostrar"
          valor={iniciales}
          opciones={[
            { valor: 0, texto: "Solo color" },
            { valor: 1, texto: "1 letra" },
            { valor: 2, texto: "2 letras" },
          ]}
          alCambiar={setIniciales}
        />
      )}
      {modo === "foto" && (
        <>
          <input ref={archivo} type="file" accept="image/*" hidden onChange={(e) => {
            void elegirFoto(e.currentTarget.files?.[0]);
            e.currentTarget.value = "";
          }} />
          <button type="button" class="secundario" onClick={() => archivo.current!.click()}>
            {nueva || fotoPrevia ? "Cambiar foto" : "Hacer o elegir foto"}
          </button>
        </>
      )}
      <fieldset class="grupo">
        <legend>Color</legend>
        <div class="colores">
          {COLORES.map((c) => (
            <button
              key={c.valor}
              type="button"
              style={{ background: c.valor }}
              aria-label={c.nombre}
              aria-pressed={c.valor === color}
              onClick={() => setColor(c.valor)}
            />
          ))}
        </div>
      </fieldset>
      {error && <p role="alert" class="error">{error}</p>}
      <button type="submit" class="principal">
        Guardar
      </button>
      {inicial && (
        <BorrarConAviso
          texto="Borrar jugador"
          pregunta={`¿Borrar a ${inicial.nombre}? Sus partidas se conservan.`}
          confirmar="Borrar"
          alBorrar={() => {
            tienda.guardarJugador({ ...inicial, oculto: true });
            alTerminar();
          }}
        />
      )}
    </form>
  );
}

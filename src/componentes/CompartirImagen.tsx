import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Id, Jugador, Noche, Partida } from "../datos/tipos";
import { LISTA, type Tienda, useTienda } from "../estado";
import { clasificarJuego, type FilaJuego, porJuego } from "../logica/estadisticas";
import { letras } from "../logica/jugadores";
import { clasificar, comparar, partidasDeNoche } from "../logica/noches";
import { esEquipo, favorYContra, totales } from "../logica/partida";
import { descargar } from "../plataforma/archivos";
import { aPng, cargarImagen, type DatosImagen, dibujarResultado } from "../plataforma/imagen-resultado";
import { Cara } from "./Caras";
import { Segmento } from "./Controles";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";
import { COLOR_JUEGO, COLOR_OTRO, InsigniaJuego } from "./Juegos";
import { numero } from "./Marcador";
import { textoBalance, useGanadoresNoche } from "./Noche";
import { useTextoGanador } from "./Resultado";
import { conSigno, decimal } from "./TablaJuego";

async function caraDe(tienda: Tienda, j: Jugador | undefined): Promise<HTMLImageElement | null> {
  if (!j?.imagen) return null;
  try {
    if (j.imagen.tipo === "foto") {
      const url = await tienda.urlFoto(j.imagen.fotoId);
      return url ? await cargarImagen(url) : null;
    }
    const caja = document.createElement("div");
    render(<Cara clave={j.imagen.clave} />, caja);
    const svg = caja.querySelector("svg")!;
    svg.setAttribute("width", "144");
    svg.setAttribute("height", "144");
    return await cargarImagen(`data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`);
  } catch {
    // Sin la cara, quedan el color y las letras.
    return null;
  }
}

/** Lo más propio de cada juego, en pocas palabras. */
function lineaDe(f: FilaJuego, nombre: string, i: number, t: ReturnType<typeof clasificarJuego>) {
  const ganadas = `${f.ganadas} de ${f.jugadas} ganadas`;
  const extra = t.porManos
    ? t.sinContra ? ganadas : `${ganadas}, diferencia ${conSigno(f.favor - f.contra)}`
    : t.tipo === "resultado"
      ? `${decimal(f.duelos)} ${f.duelos === 1 ? "punto" : "puntos"} de ${f.jugadas}`
      : t.tipo === "puntos" ? `${ganadas}, ${f.total} puntos` : ganadas;
  return `${i + 1}. ${nombre}: ${extra}`;
}

const MAX_LINEAS = 4;

const DIA = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const dia = (ms: number) => {
  const t = DIA.format(ms);
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Imagen de una partida terminada. */
async function datosDePartida(tienda: Tienda, p: Partida, ganadores: string): Promise<DatosImagen> {
  const { puestos, empate } = p.resultado!;
  const suma = totales(p);
  const fyc = favorYContra(p);
  const filas = puestos.flatMap((g, i) => {
    const puesto = 1 + puestos.slice(0, i).flat().length;
    return g.map(async (id) => {
      const x = p.participantes.find((y) => y.id === id)!;
      const equipo = esEquipo(x);
      const j = equipo ? undefined : tienda.jugador(id);
      const dinero = p.patrimonios?.[id];
      const gente = equipo ? tienda.integrantes(x) : "";
      const mano = fyc && (p.config.gana === "mas" ? `${fyc.get(id)!.contra} en contra` : `${fyc.get(id)!.favor} a favor`);
      return {
        puesto,
        nombre: x.nombre,
        detalle: [gente !== x.nombre && gente, mano, x.estado === "eliminado" && "Eliminado", x.estado === "retirado" && "Se retiró"]
          .filter(Boolean)
          .join(" · "),
        puntos: p.config.tipo === "puntos" ? numero(suma.get(id)!) : (dinero?.toLocaleString("es") ?? ""),
        unidad: p.config.tipo === "puntos" ? "puntos" : dinero === undefined ? "" : "patrimonio",
        color: x.color ?? j?.color ?? COLOR_OTRO,
        cara: await caraDe(tienda, j),
        letras: j ? letras(j.nombre, j.iniciales) : letras(x.nombre, 1),
      };
    });
  });
  return { titulo: p.juegoNombre, detalle: dia(p.terminadaEn!), ganadores, conCorona: !empate, filas: await Promise.all(filas), juegos: [] };
}

/** Comparte una partida, su jornada o, sin `partida`, solo la jornada. */
export function CompartirImagen({ partida: p, noche, alCerrar }: { partida?: Partida; noche?: Noche; alCerrar: () => void }) {
  const tienda = useTienda();
  const textoGanadores = useGanadoresNoche();
  const textoGanador = useTextoGanador();
  const n = noche ?? tienda.noches.find((x) => x.id === p?.nocheId);
  const [que, setQue] = useState<"partida" | "jornada">(p ? "partida" : "jornada");
  const suyas = n ? partidasDeNoche(n, tienda.terminadas) : [];
  const juegos = porJuego(suyas);
  const [fuera, setFuera] = useState<Id[]>([]);
  const [imagen, setImagen] = useState<{ archivo: File; url: string; clave: string }>();
  const [fallo, setFallo] = useState(false);
  const elegidos = juegos.filter((j) => !fuera.includes(j.id));
  const deJornada = que === "jornada";
  const clave = deJornada ? elegidos.map((j) => j.id).join() : "partida";

  const datosDeJornada = async (n: Noche): Promise<DatosImagen> => {
    const todos = fuera.length === 0;
    const entra = (x: Partida) => todos || (elegidos.some((j) => j.id === x.juegoId) && (x.papel !== "desempate" || !!x.serieId));
    // Lo que se decidió para toda la jornada no vale para una parte de sus juegos.
    const { decision, ...sinDecidir } = n;
    const c = clasificar(todos && decision ? n : sinDecidir, tienda.terminadas.filter(entra), tienda.series);
    if (!todos && c.metodo) {
      c.pendiente = true;
      delete c.metodo;
    }
    const nombre = (id: Id) => tienda.jugador(id)?.nombre ?? "?";
    const filas = await Promise.all(
      c.filas.map(async (f) => {
        const j = tienda.jugador(f.jugador);
        return {
          puesto: 1 + c.filas.filter((x) => comparar(x, f) < 0).length,
          nombre: nombre(f.jugador),
          detalle: textoBalance(f),
          puntos: decimal(f.puntos),
          unidad: "puntos",
          color: j?.color ?? COLOR_OTRO,
          cara: await caraDe(tienda, j),
          letras: j ? letras(j.nombre, j.iniciales) : "",
        };
      }),
    );
    return {
      titulo: n.nombre?.trim() || "Resultado de la jornada",
      detalle: dia(n.inicio),
      ganadores: textoGanadores(c),
      conCorona: c.ganadores.length > 0 && !c.pendiente,
      filas,
      juegos: elegidos.map((j) => {
        const t = clasificarJuego(suyas.filter((x) => x.juegoId === j.id));
        const lineas = t.filas.slice(0, MAX_LINEAS).map((f, i) => lineaDe(f, nombre(f.jugador), i, t));
        if (t.filas.length > MAX_LINEAS) lineas.push(`y ${t.filas.length - MAX_LINEAS} más`);
        return {
          nombre: j.nombre,
          partidas: j.jugadas === 1 ? "1 partida" : `${j.jugadas} partidas`,
          color: COLOR_JUEGO[j.id] ?? COLOR_OTRO,
          lineas,
        };
      }),
    };
  };

  useEffect(() => {
    if (!clave) return setImagen(undefined);
    let vigente = true;
    let url = "";
    const crear = async () => {
      let datos: DatosImagen;
      if (deJornada) datos = await datosDeJornada(n!);
      else {
        const { puestos, empate } = p!.resultado!;
        const primeros = (puestos[0] ?? []).map((id) => p!.participantes.find((x) => x.id === id)!);
        const texto = empate ? `Empate: ${LISTA.format(primeros.map((x) => x.nombre))}` : `¡${textoGanador(primeros)}!`;
        datos = await datosDePartida(tienda, p!, texto);
      }
      // La letra de la app tiene que estar lista antes de dibujar.
      await document.fonts.ready;
      const blob = await aPng(dibujarResultado(datos));
      if (!vigente) return;
      url = URL.createObjectURL(blob);
      const fecha = new Date(deJornada ? n!.inicio : p!.terminadaEn!).toLocaleDateString("sv");
      setImagen({ archivo: new File([blob], `${que}-${fecha}.png`, { type: "image/png" }), url, clave });
      setFallo(false);
    };
    crear().catch(() => vigente && setFallo(true));
    return () => {
      vigente = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [clave]);

  const sePuedeEnviar = imagen && navigator.canShare?.({ files: [imagen.archivo] });
  // Al cambiar los juegos, la imagen anterior no se puede enviar por error.
  const lista = imagen?.clave === clave;
  const guardar = () => {
    descargar(imagen!.archivo);
    tienda.avisar("Imagen descargada");
  };
  return (
    <Hoja titulo="Compartir como imagen" alCerrar={alCerrar}>
      {p && n && (
        <Segmento
          titulo="Qué compartir"
          ocultarTitulo
          valor={que}
          opciones={[
            { valor: "partida", texto: "Esta partida" },
            { valor: "jornada", texto: "La jornada" },
          ]}
          alCambiar={setQue}
        />
      )}
      {deJornada && juegos.length > 1 && (
        <fieldset class="grupo">
          <legend>Juegos que entran</legend>
          <div class="opciones">
            {juegos.map((j) => (
              <label key={j.id}>
                <input
                  type="checkbox"
                  checked={!fuera.includes(j.id)}
                  onChange={() => setFuera((f) => (f.includes(j.id) ? f.filter((id) => id !== j.id) : [...f, j.id]))}
                />
                <InsigniaJuego id={j.id} />
                <span>{j.nombre}</span>
                <Icono nombre="marcado" grosor={3} />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {deJornada && fuera.length > 0 && clave && <p>La clasificación se calcula solo con los juegos elegidos.</p>}
      {!clave && <p class="nota">Elige al menos un juego.</p>}
      {fallo && <p role="alert" class="error">No se pudo crear la imagen.</p>}
      {imagen && clave && (
        <>
          <img class={`foto-grande ${lista ? "" : "preparando"}`} src={imagen.url} alt={deJornada ? "Resultado de la jornada" : "Resultado de la partida"} />
          {sePuedeEnviar && (
            // Cancelar el envío no es un fallo.
            <button type="button" class="principal" disabled={!lista} onClick={() => void navigator.share({ files: [imagen.archivo] }).catch(() => {})}>
              {lista ? "Compartir imagen" : "Preparando…"}
            </button>
          )}
          <button type="button" class={sePuedeEnviar ? "secundario" : "principal"} disabled={!lista} onClick={guardar}>
            {lista || sePuedeEnviar ? "Descargar imagen" : "Preparando…"}
          </button>
        </>
      )}
    </Hoja>
  );
}

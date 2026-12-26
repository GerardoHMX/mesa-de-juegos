import { useEffect, useRef, useState } from "preact/hooks";
import type { Foto, Id, Partida } from "../datos/tipos";
import { LISTA, useTienda } from "../estado";
import { nuevoId } from "../logica/azar";
import { puestos } from "../logica/partida";
import { aJpeg, LADO_TABLERO, leerFoto } from "../plataforma/imagenes";
import { CompartirImagen } from "./CompartirImagen";
import { BorrarConAviso } from "./Controles";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";
import { InsigniaJuego } from "./Juegos";
import { desenlace, fechaInicial } from "./Noche";
import type { AbrirPanel } from "./paneles";
import { TablaPuestos } from "./Resultado";

function useUrl(id: Id | undefined) {
  const tienda = useTienda();
  const [url, setUrl] = useState<string | null>();
  useEffect(() => {
    if (!id) return;
    let vigente = true;
    void tienda.urlFoto(id).then((u) => vigente && setUrl(u));
    return () => {
      vigente = false;
    };
  }, [id, tienda]);
  return url;
}

function FotoTablero({ id, numero, alQuitar }: { id: Id; numero: number; alQuitar: () => void }) {
  const url = useUrl(id);
  const [grande, setGrande] = useState(false);
  if (url === null) return <p class="nota">No se pudo abrir la foto {numero}.</p>;
  return (
    <>
      <button type="button" aria-label={`Ampliar la foto ${numero}`} onClick={() => setGrande(true)}>
        {url && <img src={url} alt={`Foto ${numero} del tablero`} />}
      </button>
      {grande && (
        <Hoja titulo={`Foto ${numero}`} alCerrar={() => setGrande(false)}>
          <img class="foto-grande" src={url!} alt={`Foto ${numero} del tablero`} />
          <BorrarConAviso texto="Quitar foto" pregunta="¿Borrar esta foto?" confirmar="Borrar" alBorrar={alQuitar} />
        </Hoja>
      )}
    </>
  );
}

/** Fotos del tablero y nota de una partida. */
function Recuerdos({ partida: p }: { partida: Partida }) {
  const tienda = useTienda();
  const archivo = useRef<HTMLInputElement>(null);
  const [preparando, setPreparando] = useState(false);
  const [error, setError] = useState("");
  const [nota, setNota] = useState(p.nota);
  const agregar = async (archivos: File[]) => {
    if (archivos.length === 0) return;
    setPreparando(true);
    setError("");
    const nuevas: Foto[] = [];
    for (const f of archivos)
      try {
        const lienzo = await leerFoto(f, LADO_TABLERO);
        nuevas.push({ id: nuevoId(), blob: await aJpeg(lienzo), ancho: lienzo.width, alto: lienzo.height, creadaEn: Date.now() });
      } catch {
        setError("Alguna imagen no se pudo abrir. Prueba con una foto JPG o PNG.");
      }
    if (nuevas.length) tienda.anotarPartida(p.id, { nuevas });
    setPreparando(false);
  };
  return (
    <>
      {p.fotos.length > 0 && (
        <div class="fotos">
          {p.fotos.map((id, i) => (
            <FotoTablero key={id} id={id} numero={i + 1} alQuitar={() => tienda.anotarPartida(p.id, { sobra: id })} />
          ))}
        </div>
      )}
      <input ref={archivo} type="file" accept="image/*" multiple hidden onChange={(e) => {
        void agregar([...(e.currentTarget.files ?? [])]);
        e.currentTarget.value = "";
      }} />
      <button type="button" class="secundario" disabled={preparando} onClick={() => archivo.current!.click()}>
        <Icono nombre="mas" />
        {preparando ? "Preparando…" : p.fotos.length ? "Añadir más fotos" : "Añadir fotos del tablero"}
      </button>
      {error && <p role="alert" class="error">{error}</p>}
      <label class="campo">
        <span>Nota</span>
        <textarea
          rows={3}
          maxLength={500}
          placeholder="Por ejemplo, quién tiene cada ficha"
          value={nota}
          onInput={(e) => setNota(e.currentTarget.value)}
          onChange={(e) => tienda.anotarPartida(p.id, { nota: e.currentTarget.value.trim() })}
        />
      </label>
    </>
  );
}

export function PanelGuardar({ partida: p, alCerrar }: { partida: Partida; alCerrar: () => void }) {
  const tienda = useTienda();
  return (
    <Hoja titulo="Guardar para otro día" alCerrar={alCerrar}>
      <p>Se guardan los puntos, los turnos y el tiempo. Una foto ayuda a volver a colocar el tablero.</p>
      <Recuerdos partida={p} />
      <button
        type="button"
        class="principal"
        onClick={() => {
          tienda.guardarParaLuego();
          tienda.avisar("Partida guardada");
          alCerrar();
        }}
      >
        Guardar partida
      </button>
    </Hoja>
  );
}

function lider(p: Partida): string {
  const primeros = puestos(p)[0] ?? [];
  if (p.config.tipo !== "puntos" || p.anotaciones.length === 0 || primeros.length > 1) return "";
  return `Va ganando ${p.participantes.find((x) => x.id === primeros[0])!.nombre}`;
}

const quienes = (p: Partida) => LISTA.format(p.participantes.map((x) => x.nombre));

function Miniatura({ partida: p }: { partida: Partida }) {
  const url = useUrl(p.fotos[0]);
  return url ? <img class="insignia" src={url} alt="" /> : <InsigniaJuego id={p.juegoId} />;
}

export function Guardadas({ verPartida, abrirPanel }: { verPartida: (id: Id) => void; abrirPanel: AbrirPanel }) {
  const { guardadas, partida } = useTienda();
  return (
    <>
      {guardadas.length === 0 && <p>No hay partidas guardadas para otro día. La que está en curso se guarda sola.</p>}
      <ul class="lista">
        {guardadas.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => verPartida(p.id)}>
              <Miniatura partida={p} />
              <span>
                {p.juegoNombre}
                <small>
                  {fechaInicial(p.actualizadaEn)}. {quienes(p)}.
                </small>
                {lider(p) && <small>{lider(p)}</small>}
              </span>
              <Icono nombre="avanzar" />
            </button>
          </li>
        ))}
      </ul>
      {partida?.estado === "activa" && (
        <button type="button" class="secundario" onClick={() => abrirPanel({ tipo: "guardar" })}>
          Guardar la partida en curso
        </button>
      )}
    </>
  );
}

/** Una partida guardada o terminada, con sus fotos y su nota. */
export function FichaPartida({ partida: p, alCerrar, alVolver }: { partida: Partida; alCerrar: () => void; alVolver: () => void }) {
  const tienda = useTienda();
  const [compartiendo, setCompartiendo] = useState(false);
  const guardada = p.estado === "guardada";
  const enMesa = tienda.partida?.id === p.id;
  const ocupada = tienda.partida?.estado === "activa";
  const abrir = async (accion: () => unknown) => {
    await accion();
    tienda.cambiarAjustes({ ultimaPantalla: "marcador" });
    if (ocupada) tienda.avisar("La partida anterior quedó guardada");
    alCerrar();
  };
  return (
    <>
      <p>
        {fechaInicial(p.terminadaEn ?? p.actualizadaEn)}. {quienes(p)}.
      </p>
      {guardada ? (
        <>
          <Recuerdos partida={p} />
          {p.config.tipo === "puntos" && <TablaPuestos partida={p} puestos={puestos(p)} />}
          <button type="button" class="principal" onClick={() => abrir(() => tienda.recuperar(p.id))}>
            Continuar partida
          </button>
          <BorrarConAviso
            texto="Borrar partida"
            pregunta="¿Borrar esta partida y sus fotos? No se puede recuperar."
            confirmar="Borrar"
            alBorrar={() => {
              tienda.borrarPartida(p.id);
              alVolver();
            }}
          />
        </>
      ) : (
        <>
          <strong>{desenlace(p)}</strong>
          <TablaPuestos partida={p} puestos={p.resultado!.puestos} />
          <button type="button" class="secundario" onClick={() => setCompartiendo(true)}>
            Compartir como imagen
          </button>
          {compartiendo && <CompartirImagen partida={p} alCerrar={() => setCompartiendo(false)} />}
          <Recuerdos partida={p} />
          {!enMesa && (
            <>
              <button type="button" class="secundario" onClick={() => abrir(() => tienda.corregir(p.id))}>
                Corregir el resultado
              </button>
              <BorrarConAviso
                texto={p.serieId ? "Borrar la serie completa" : "Borrar partida"}
                pregunta={
                  p.serieId
                    ? "Esta partida es parte de una serie. ¿Borrar la serie con todas sus partidas?"
                    : "¿Borrar esta partida? También sale de las estadísticas."
                }
                confirmar="Borrar"
                alBorrar={() => {
                  if (p.serieId) tienda.borrarSerie(p.serieId);
                  else tienda.borrarPartida(p.id);
                  alVolver();
                }}
              />
            </>
          )}
        </>
      )}
    </>
  );
}

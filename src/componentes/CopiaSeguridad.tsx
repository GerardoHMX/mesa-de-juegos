import { useRef, useState } from "preact/hooks";
import { ErrorAlmacen } from "../datos/almacen";
import { type Copia, ErrorCopia, leerCopia } from "../datos/copia";
import { useTienda } from "../estado";
import { Icono } from "./Iconos";
import { enMegas } from "./Menu";

const FECHA = new Intl.DateTimeFormat("es", { dateStyle: "long" });
const cuantas = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;

function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = archivo.name;
  enlace.click();
  // El navegador puede tardar en empezar a leerlo.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function Hacer() {
  const tienda = useTienda();
  const { ultimaCopia } = tienda.ajustes;
  const [archivo, setArchivo] = useState<File>();
  const [estado, setEstado] = useState<"" | "preparando" | "fallo">("");
  const crear = async () => {
    setEstado("preparando");
    try {
      const blob = await tienda.hacerCopia();
      const dia = new Date().toLocaleDateString("sv");
      setArchivo(new File([blob], `mesa-de-juegos-${dia}.mesa`, { type: blob.type }));
      setEstado("");
    } catch {
      setEstado("fallo");
    }
  };
  const hecha = () => tienda.cambiarAjustes({ ultimaCopia: Date.now() });
  const sePuedeEnviar = archivo && navigator.canShare?.({ files: [archivo] });
  return (
    <>
      <h3>Guardar una copia</h3>
      <p>Un archivo con todo: jugadores, juegos, partidas, fotos y ajustes. Guárdalo fuera de este dispositivo.</p>
      <p class="nota">
        {ultimaCopia ? `Última copia: ${FECHA.format(ultimaCopia)}.` : "Todavía no has guardado ninguna copia."}
      </p>
      {estado === "fallo" && <p role="alert">No se pudo crear la copia. Inténtalo otra vez.</p>}
      {!archivo ? (
        <button type="button" class="principal" disabled={estado === "preparando"} onClick={crear}>
          {estado === "preparando" ? "Preparando…" : "Crear copia"}
        </button>
      ) : (
        <>
          <p role="status">
            <strong>La copia está lista</strong> ({enMegas(archivo.size)}). Falta guardarla.
          </p>
          {sePuedeEnviar && (
            <button
              type="button"
              class="principal"
              // Cancelar el envío no es un fallo, pero tampoco cuenta como copia hecha.
              onClick={() => navigator.share({ files: [archivo] }).then(hecha, () => {})}
            >
              Guardar o enviar
            </button>
          )}
          <button
            type="button"
            class={sePuedeEnviar ? "secundario" : "principal"}
            onClick={() => {
              descargar(archivo);
              hecha();
              tienda.avisar("Copia descargada");
            }}
          >
            Descargar el archivo
          </button>
        </>
      )}
    </>
  );
}

const TEXTO_ERROR = {
  danada: "Este archivo no es una copia de Mesa de Juegos o está dañado. Tus datos no han cambiado.",
  posterior: "Esta copia es de una versión más nueva. Actualiza la app y prueba otra vez. Tus datos no han cambiado.",
  sin_espacio: "No hay espacio para esta copia. Tus datos no han cambiado.",
  otro: "No se pudo leer el archivo. Tus datos no han cambiado.",
};

function Recuperar({ alCerrar }: { alCerrar: () => void }) {
  const tienda = useTienda();
  const campo = useRef<HTMLInputElement>(null);
  const [copia, setCopia] = useState<Copia>();
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState("");

  const intentar = async (accion: () => Promise<void>) => {
    setError("");
    setOcupado(true);
    try {
      await accion();
    } catch (e) {
      const motivo = e instanceof ErrorCopia ? e.motivo : e instanceof ErrorAlmacen && e.motivo === "sin_espacio" ? e.motivo : "otro";
      setError(TEXTO_ERROR[motivo]);
    }
    setOcupado(false);
  };
  const aplicar = (modo: "combinar" | "reemplazar") =>
    intentar(async () => {
      await tienda.restaurar(copia!, modo);
      tienda.avisar(modo === "combinar" ? "Copia combinada" : "Copia recuperada");
      alCerrar();
    });

  return (
    <>
      <h3>Recuperar una copia</h3>
      <input
        ref={campo}
        type="file"
        class="oculto"
        tabIndex={-1}
        aria-label="Archivo de la copia"
        onChange={(e) => {
          const archivo = e.currentTarget.files?.[0];
          // Vacío, permite elegir otra vez el mismo archivo.
          e.currentTarget.value = "";
          if (!archivo) return;
          setCopia(undefined);
          setConfirmando(false);
          void intentar(async () => setCopia(await leerCopia(archivo)));
        }}
      />
      {error && <p role="alert" class="nota error">{error}</p>}
      {copia && (
        <>
          <p class="nota" role="status">
            Copia del {FECHA.format(copia.creadaEn)}: {cuantas(copia.datos.jugadores.length, "jugador", "jugadores")},{" "}
            {cuantas(copia.datos.partidas.length, "partida", "partidas")} y {cuantas(copia.datos.fotos.length, "foto", "fotos")}.
          </p>
          {!confirmando ? (
            <>
              <button type="button" class="principal" disabled={ocupado} onClick={() => aplicar("combinar")}>
                Combinar con lo que hay
              </button>
              <p>Añade lo que falte y conserva lo tuyo. Los jugadores con el mismo nombre se unen.</p>
              <button type="button" class="secundario peligro" disabled={ocupado} onClick={() => setConfirmando(true)}>
                Reemplazar todo
              </button>
            </>
          ) : (
            <div class="confirmacion">
              <p role="alert">
                <strong>¿Reemplazar todo? Se borrará lo que hay ahora en este dispositivo.</strong>
              </p>
              <div class="pareja">
                <button type="button" class="secundario" disabled={ocupado} onClick={() => setConfirmando(false)}>
                  Cancelar
                </button>
                <button type="button" class="secundario peligro lleno" disabled={ocupado} onClick={() => aplicar("reemplazar")}>
                  Reemplazar
                </button>
              </div>
            </div>
          )}
        </>
      )}
      <button type="button" class="secundario" disabled={ocupado} onClick={() => campo.current!.click()}>
        <Icono nombre="copia" />
        {ocupado && !copia ? "Comprobando…" : copia ? "Elegir otro archivo" : "Elegir archivo"}
      </button>
    </>
  );
}

export function CopiaSeguridad({ alCerrar }: { alCerrar: () => void }) {
  return (
    <>
      <Hacer />
      <Recuperar alCerrar={alCerrar} />
    </>
  );
}

import { useState } from "preact/hooks";
import type { Id, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { calcularResultado, faltaGanador, terminar, terminarConPatrimonio } from "../logica/partida";
import { AvatarParticipante } from "./Avatar";
import { BorrarConAviso, Numero, Segmento } from "./Controles";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";
import type { AbrirPanel } from "./paneles";
import { TablaPuestos } from "./Resultado";

export function PanelTerminar({ partida: p, ganador, alCerrar, abrirPanel }: {
  partida: Partida;
  ganador?: Id;
  alCerrar: () => void;
  abrirPanel: AbrirPanel;
}) {
  const tienda = useTienda();
  const [elegido, setElegido] = useState<Id | "empate" | undefined>(ganador);
  const elegir = faltaGanador(p);
  const activos = p.participantes.filter((x) => x.estado === "activo");
  const [aMano, setAMano] = useState(false);
  const [dinero, setDinero] = useState<Record<Id, number | undefined>>({});
  // Si la partida se corta, el patrimonio ordena a quienes no quebraron.
  const admitePatrimonio = elegir && p.config.patrimonio === true && activos.length > 1;
  const contando = admitePatrimonio && !aMano;
  const sinContar = activos.find((x) => dinero[x.id] === undefined);
  const falta = contando ? sinContar && `Falta el patrimonio de ${sinContar.nombre}` : elegir && !elegido && "Elige quién ganó";
  const previsto = elegir ? null : calcularResultado(p);

  return (
    <Hoja titulo="Terminar partida" alCerrar={alCerrar}>
      {admitePatrimonio && (
        <Segmento
          titulo="Cómo se decide"
          valor={aMano ? "mano" : "patrimonio"}
          opciones={[
            { valor: "patrimonio", texto: "Por patrimonio" },
            { valor: "mano", texto: "Elegir a mano" },
          ]}
          alCambiar={(v) => setAMano(v === "mano")}
        />
      )}
      {contando ? (
        <fieldset class="grupo">
          <legend>Patrimonio final</legend>
          <p>Suma dinero, propiedades y edificios. Quien quebró queda detrás.</p>
          {activos.map((x) => (
            <Numero
              key={x.id}
              texto={x.nombre}
              maximo={9}
              valor={dinero[x.id]}
              alCambiar={(v) => setDinero((d) => ({ ...d, [x.id]: v }))}
            />
          ))}
        </fieldset>
      ) : elegir ? (
        <fieldset class="grupo">
          <legend>¿Quién ganó?</legend>
          <div class="opciones">
            {activos.map((x) => (
              <label key={x.id}>
                <input type="radio" name="ganador" checked={elegido === x.id} onChange={() => setElegido(x.id)} />
                <AvatarParticipante x={x} tam={40} />
                <span>{x.nombre}</span>
                <Icono nombre="marcado" grosor={3} />
              </label>
            ))}
            {p.config.permiteEmpate && activos.length > 1 && (
              <label>
                <input type="radio" name="ganador" checked={elegido === "empate"} onChange={() => setElegido("empate")} />
                <span>{p.juegoId === "ajedrez" ? "Tablas" : "Empate"}</span>
                <Icono nombre="marcado" grosor={3} />
              </label>
            )}
          </div>
        </fieldset>
      ) : (
        <>
          <p>{previsto!.empate ? "Quedaría en empate:" : "Así quedaría:"}</p>
          <TablaPuestos partida={p} puestos={previsto!.puestos} />
        </>
      )}
      <button
        type="button"
        class="principal"
        disabled={!!falta}
        onClick={() => {
          const patrimonios = Object.fromEntries(activos.map((x) => [x.id, dinero[x.id] ?? 0]));
          tienda.actuar((q) => (contando ? terminarConPatrimonio(q, patrimonios) : terminar(q, elegir ? elegido : undefined)));
          tienda.cambiarAjustes({ ultimaPantalla: "marcador" });
          alCerrar();
        }}
      >
        {falta || "Terminar"}
      </button>
      <button type="button" class="secundario" onClick={() => abrirPanel({ tipo: "guardar" })}>
        Guardar para otro día
      </button>
      <BorrarConAviso
        texto="Descartar partida"
        pregunta="¿Borrar esta partida? No se puede recuperar."
        confirmar="Borrar"
        alBorrar={() => {
          tienda.descartarPartida();
          alCerrar();
        }}
      />
    </Hoja>
  );
}

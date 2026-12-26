import { useState } from "preact/hooks";
import type { Id, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { calcularResultado, faltaGanador, terminar } from "../logica/partida";
import { AvatarDe } from "./Avatar";
import { BorrarConAviso } from "./Controles";
import { Hoja } from "./Hoja";
import { Icono } from "./Iconos";
import { TablaPuestos } from "./Resultado";

export function PanelTerminar({ partida: p, ganador, alCerrar }: { partida: Partida; ganador?: Id; alCerrar: () => void }) {
  const tienda = useTienda();
  const [elegido, setElegido] = useState<Id | "empate" | undefined>(ganador);
  const elegir = faltaGanador(p);
  const activos = p.participantes.filter((x) => x.estado === "activo");
  const previsto = elegir ? null : calcularResultado(p);

  return (
    <Hoja titulo="Terminar partida" alCerrar={alCerrar}>
      {elegir ? (
        <fieldset class="grupo">
          <legend>¿Quién ganó?</legend>
          <div class="opciones">
            {activos.map((x) => (
              <label key={x.id}>
                <input type="radio" name="ganador" checked={elegido === x.id} onChange={() => setElegido(x.id)} />
                <AvatarDe id={x.jugadores[0]!} nombre={x.nombre} tam={40} />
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
        disabled={elegir && !elegido}
        onClick={() => {
          tienda.actuar((q) => terminar(q, elegir ? elegido : undefined));
          tienda.cambiarAjustes({ ultimaPantalla: "marcador" });
          alCerrar();
        }}
      >
        {elegir && !elegido ? "Elige quién ganó" : "Terminar"}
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

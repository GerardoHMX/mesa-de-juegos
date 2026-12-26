import type { Id, Serie } from "../datos/tipos";
import { LISTA, useTienda } from "../estado";
import { acabarAntes, type PasoSerie, tablaSerie } from "../logica/series";
import { AvatarParticipante } from "./Avatar";
import { BorrarConAviso } from "./Controles";
import { Hoja } from "./Hoja";
import { numero } from "./Marcador";
import type { AbrirPanel } from "./paneles";
import { useTextoGanador } from "./Resultado";

export const METODO = { partida: "con partida de desempate", sorteo: "por sorteo", compartido: "victoria compartida" };

function useEstadoSerie(s: Serie, paso: PasoSerie): string {
  const textoGanador = useTextoGanador();
  const nombres = (ids: Id[]) => LISTA.format(ids.map((id) => s.participantes.find((x) => x.id === id)?.nombre ?? "?"));
  switch (paso.tipo) {
    case "ronda":
      return `Toca la ronda ${paso.numero} de ${s.rondasPrevistas}${s.conFinal ? ", y después la final" : ""}`;
    case "final":
      return `Final: ${nombres(paso.entre)}`;
    case "finalistas":
      return `Empate por ${paso.plazas === 1 ? "una plaza" : "las 2 plazas"} en la final: ${nombres(paso.entre)}`;
    case "empate":
      return `Empate por la serie: ${nombres(paso.entre)}`;
    case "fin": {
      const primeros = s.participantes.filter((x) => paso.resultado.puestos[0]!.includes(x.id));
      return `${textoGanador(primeros)} la serie${paso.metodo ? `, ${METODO[paso.metodo]}` : ""}`;
    }
  }
}

/** Clasificación de una serie y lo que toca ahora. */
export function TarjetaSerie({ serie: s, abrirPanel, conAcciones = true }: {
  serie: Serie;
  abrirPanel: AbrirPanel;
  conAcciones?: boolean;
}) {
  const tienda = useTienda();
  const paso = tienda.paso(s);
  const { valor, puestos: porRondas } = tablaSerie(s, tienda.terminadas);
  // Al acabar manda el resultado: la final puede cambiar el orden.
  const puestos = paso.tipo === "fin" ? paso.resultado.puestos : porRondas;
  const estado = useEstadoSerie(s, paso);
  const porPuntos = s.config.tipo === "puntos";
  let puesto = 1;
  return (
    <section class="panel tarjeta">
      <h2>Serie de {s.juegoNombre}</h2>
      <p>{estado}</p>
      {s.conFinal && paso.tipo === "fin" && <p class="nota">Los {porPuntos ? "puntos" : "triunfos"} son los de las rondas.</p>}
      <ol class="puestos">
        {puestos.flatMap((g) => {
          const este = puesto;
          puesto += g.length;
          return g.map((id) => {
            const x = s.participantes.find((y) => y.id === id);
            return (
              x && (
                <li key={id}>
                  <b>{este}.º</b>
                  <AvatarParticipante x={x} tam={34} />
                  <span>{x.nombre}</span>
                  <output>
                    {numero(valor.get(id)!)}
                    <small>{porPuntos ? " puntos" : valor.get(id) === 1 ? " ronda" : " rondas"}</small>
                  </output>
                </li>
              )
            );
          });
        })}
      </ol>
      {conAcciones && paso.tipo !== "fin" && (
        <button
          type="button"
          class="principal"
          onClick={() =>
            paso.tipo === "ronda" || paso.tipo === "final"
              ? void tienda.seguirSerie(s.id)
              : abrirPanel({ tipo: "serie", id: s.id })
          }
        >
          {paso.tipo === "ronda" ? `Seguir con la ronda ${paso.numero}` : paso.tipo === "final" ? "Jugar la final" : "Resolver el empate"}
        </button>
      )}
    </section>
  );
}

export function PanelSerie({ id, alCerrar, abrirPanel }: { id: Id; alCerrar: () => void; abrirPanel: AbrirPanel }) {
  const tienda = useTienda();
  const s = tienda.serie(id);
  if (!s) return null;
  const paso = tienda.paso(s);
  const empate = paso.tipo === "empate" || paso.tipo === "finalistas";
  const jugar = async () => {
    await tienda.seguirSerie(id, true);
    tienda.cambiarAjustes({ ultimaPantalla: "marcador" });
    alCerrar();
  };
  return (
    <Hoja titulo="Serie" alCerrar={alCerrar}>
      <TarjetaSerie serie={s} abrirPanel={abrirPanel} conAcciones={false} />
      {empate && (
        <>
          <button type="button" class="principal" onClick={jugar}>
            Jugar un desempate
          </button>
          <button type="button" class="secundario" onClick={() => tienda.decidirSerie(id, "sorteo")}>
            Sortearlo
          </button>
          {paso.tipo === "empate" && (
            <button type="button" class="secundario" onClick={() => tienda.decidirSerie(id, "compartido")}>
              Compartir la victoria
            </button>
          )}
        </>
      )}
      {(paso.tipo === "ronda" || paso.tipo === "final") && (
        <button type="button" class="principal" onClick={jugar}>
          {paso.tipo === "final" ? "Jugar la final" : `Jugar la ronda ${paso.numero}`}
        </button>
      )}
      {paso.tipo === "fin" && (
        <button type="button" class="principal" onClick={alCerrar}>
          Listo
        </button>
      )}
      {(paso.tipo === "ronda" || paso.tipo === "final") && !tienda.sinEmpezar(s) && (
        <BorrarConAviso
          texto="Terminar la serie ahora"
          pregunta="¿Terminar con las rondas ya jugadas?"
          confirmar="Terminar"
          alBorrar={() => tienda.guardarSerie(acabarAntes(s, tienda.terminadas))}
        />
      )}
      {paso.tipo !== "fin" && (
        <BorrarConAviso
          texto="Borrar la serie"
          pregunta="¿Borrar la serie y todas sus partidas? No se puede recuperar."
          confirmar="Borrar"
          alBorrar={() => {
            alCerrar();
            tienda.borrarSerie(id);
          }}
        />
      )}
    </Hoja>
  );
}

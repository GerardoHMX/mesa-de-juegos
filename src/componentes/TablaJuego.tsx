import type { Id, Partida } from "../datos/tipos";
import { useTienda } from "../estado";
import { clasificarJuego, type FilaJuego } from "../logica/estadisticas";
import { AvatarDe } from "./Avatar";
import { numero } from "./Marcador";

const conDecimal = new Intl.NumberFormat("es", { maximumFractionDigits: 1 });
export const decimal = (n: number) => conDecimal.format(n);
export const conSigno = (n: number) => (n > 0 ? `+${n}` : numero(n));

type Columna = [titulo: string, valor: (f: FilaJuego) => string | number];

const JUGADAS: Columna = ["Jugadas", (f) => f.jugadas];
const GANADAS: Columna = ["Ganadas", (f) => f.ganadas];
const EMPATES: Columna = ["Empates", (f) => f.empates];
const PERDIDAS: Columna = ["Perdidas", (f) => f.perdidas];
const VICTORIAS: Columna = ["% victorias", (f) => `${f.porcentaje} %`];
const PUESTO: Columna = ["Puesto medio", (f) => decimal(f.puestoMedio)];

function columnas({ filas, porManos, tipo }: ReturnType<typeof clasificarJuego>): Columna[] {
  // La columna de empates solo aparece si hubo alguno.
  const base = [JUGADAS, GANADAS, ...(filas.some((f) => f.empates) ? [EMPATES] : []), PERDIDAS];
  if (porManos)
    return [
      ...base,
      ["Puntos a favor", (f) => f.favor],
      ["Puntos en contra", (f) => f.contra],
      ["Diferencia", (f) => conSigno(f.favor - f.contra)],
      VICTORIAS,
    ];
  switch (tipo) {
    case "resultado":
      return [...base, ["Puntos", (f) => decimal(f.duelos)], VICTORIAS];
    case "orden_llegada":
      return [
        JUGADAS,
        ["1.º", (f) => f.podio[0]],
        ["2.º", (f) => f.podio[1]],
        ["3.º", (f) => f.podio[2]],
        PUESTO,
        VICTORIAS,
      ];
    case "ultimo_en_pie":
      return [
        ...base,
        ["Quiebras", (f) => f.quiebras],
        PUESTO,
        ["Mejor patrimonio", (f) => (f.mejorPatrimonio === null ? "–" : f.mejorPatrimonio.toLocaleString("es"))],
        VICTORIAS,
      ];
    case "puntos":
      return [
        ...base,
        ["Puntos", (f) => numero(f.total)],
        ["Mejor partida", (f) => (f.mejor === null ? "–" : numero(f.mejor))],
        VICTORIAS,
      ];
  }
}

/** Clasificación de un juego, con las columnas que le corresponden. Con `solo`, muestra a esas personas. */
export function TablaJuego({ partidas, solo }: { partidas: readonly Partida[]; solo?: readonly Id[] }) {
  const tienda = useTienda();
  const tabla = clasificarJuego(partidas);
  const cols = columnas(tabla);
  const nombreJuego = partidas.at(-1)?.juegoNombre ?? "";
  return (
    <>
      <div class="tabla" role="region" tabIndex={0} aria-label={`Clasificación de ${nombreJuego}`}>
        <table>
          <thead>
            <tr>
              <th scope="col">Jugador</th>
              {cols.map(([t]) => (
                <th key={t} scope="col">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tabla.filas.map((f, i) => {
              if (solo && !solo.includes(f.jugador)) return null;
              const nombre = tienda.jugador(f.jugador)?.nombre ?? "?";
              return (
                <tr key={f.jugador}>
                  <th scope="row">
                    <span>
                      <b>{i + 1}</b>
                      <AvatarDe id={f.jugador} nombre={nombre} tam={28} />
                      <span>{nombre}</span>
                    </span>
                  </th>
                  {cols.map(([t, valor]) => (
                    <td key={t}>{valor(f)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {tabla.sinContra > 0 && (
        <p class="nota">
          {tabla.sinContra === 1 ? "1 partida no registró" : `${tabla.sinContra} partidas no registraron`} los puntos en contra.
          Cuenta en jugadas y ganadas, pero no en los puntos.
        </p>
      )}
    </>
  );
}

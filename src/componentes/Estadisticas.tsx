import type { ComponentChildren } from "preact";
import type { Id } from "../datos/tipos";
import { useTienda } from "../estado";
import { caraACara, filtrar, porJuego, resumir } from "../logica/estadisticas";
import { partidasDeNoche } from "../logica/noches";
import { AvatarDe } from "./Avatar";
import { Segmento } from "./Controles";
import { Icono } from "./Iconos";
import { InsigniaJuego } from "./Juegos";
import { Evolucion } from "./Evolucion";
import { desenlace, FilaPartida, textoBalance, tituloNoche, useGanadoresNoche } from "./Noche";
import { decimal, TablaJuego } from "./TablaJuego";

const DIA_MS = 86_400_000;
type Periodo = "todo" | "mes" | "ano" | "fechas";

export interface FiltroVista {
  vista: "jugadores" | "juegos" | "evolucion" | "duelos" | "historial";
  juego: Id;
  jugador: Id;
  periodo: Periodo;
  desde: string;
  hasta: string;
  rivales: [Id, Id];
}

export const FILTRO_INICIAL: FiltroVista = {
  vista: "jugadores",
  juego: "",
  jugador: "",
  periodo: "todo",
  desde: "",
  hasta: "",
  rivales: ["", ""],
};

/** Una fecha del calendario, en hora local. */
const inicioDe = (dia: string) => new Date(`${dia}T00:00`).getTime();

function rango({ periodo, desde, hasta }: FiltroVista): { desde?: number; hasta?: number } {
  if (periodo === "mes") return { desde: Date.now() - 30 * DIA_MS };
  if (periodo === "ano") return { desde: new Date(new Date().getFullYear(), 0, 1).getTime() };
  if (periodo !== "fechas") return {};
  // El último día entra completo. Se suma una fecha, no horas, por el cambio de horario.
  const fin = hasta ? new Date(inicioDe(hasta)) : null;
  fin?.setDate(fin.getDate() + 1);
  return { ...(desde && { desde: inicioDe(desde) }), ...(fin && { hasta: fin.getTime() }) };
}

function Elegir({ texto, valor, alCambiar, children }: {
  texto: string;
  valor: string;
  alCambiar: (v: string) => void;
  children: ComponentChildren;
}) {
  return (
    <label class="campo">
      <span>{texto}</span>
      <select value={valor} onChange={(e) => alCambiar(e.currentTarget.value)}>
        {children}
      </select>
    </label>
  );
}

export function Estadisticas({ filtro: f, alFiltrar, verPartida, verNoche }: {
  filtro: FiltroVista;
  alFiltrar: (f: FiltroVista) => void;
  verPartida: (id: Id) => void;
  verNoche: (id: Id) => void;
}) {
  const tienda = useTienda();
  const textoGanadores = useGanadoresNoche();
  const todas = tienda.terminadas;
  if (todas.length === 0) return <p>Aparecerán aquí al terminar la primera partida.</p>;

  const poner = (cambios: Partial<FiltroVista>) => alFiltrar({ ...f, ...cambios });
  const nombre = (id: Id) => tienda.jugador(id)?.nombre ?? "?";
  const juegos = porJuego(todas);
  const gente = resumir(todas).map((r) => r.jugador);
  gente.sort((a, b) => nombre(a).localeCompare(nombre(b), "es"));
  const partidas = filtrar(todas, {
    ...rango(f),
    ...(f.juego && f.vista !== "evolucion" && { juego: f.juego }),
    ...(f.jugador && f.vista !== "duelos" && { jugador: f.jugador }),
  });
  // La evolución es de una persona en un juego: sin elegir, quien más sale y lo que más juega.
  const persona = f.jugador || gente[0]!;
  const susJuegos = porJuego(filtrar(todas, { jugador: persona }));
  const suJuego = susJuegos.some((j) => j.id === f.juego) ? f.juego : susJuegos[0]!.id;
  const enEvolucion = f.vista === "evolucion";
  const veces = (n: number) => `${n} ${n === 1 ? "partida" : "partidas"}`;

  const a = f.rivales[0] || gente[0]!;
  const b = f.rivales[1] || gente.find((id) => id !== a) || a;

  return (
    <>
      <Segmento
        titulo="Qué ver"
        ocultarTitulo
        apilado
        valor={f.vista}
        opciones={[
          { valor: "jugadores", texto: "General" },
          { valor: "juegos", texto: "Por juego" },
          { valor: "evolucion", texto: "Evolución" },
          { valor: "duelos", texto: "Cara a cara" },
          { valor: "historial", texto: "Historial" },
        ]}
        alCambiar={(vista) => poner({ vista })}
      />
      <div class="filtros">
        <Elegir texto="Juego" valor={enEvolucion ? suJuego : f.juego} alCambiar={(juego) => poner({ juego })}>
          {!enEvolucion && <option value="">Todos</option>}
          {(enEvolucion ? susJuegos : juegos).map((j) => (
            <option key={j.id} value={j.id}>
              {j.nombre}
            </option>
          ))}
        </Elegir>
        {f.vista !== "duelos" && (
          <Elegir texto="Jugador" valor={enEvolucion ? persona : f.jugador} alCambiar={(jugador) => poner({ jugador })}>
            {!enEvolucion && <option value="">Todos</option>}
            {gente.map((id) => (
              <option key={id} value={id}>
                {nombre(id)}
              </option>
            ))}
          </Elegir>
        )}
        <Elegir texto="Fechas" valor={f.periodo} alCambiar={(v) => poner({ periodo: v as Periodo })}>
          <option value="todo">Todas</option>
          <option value="mes">Últimos 30 días</option>
          <option value="ano">Este año</option>
          <option value="fechas">Elegir…</option>
        </Elegir>
      </div>
      {f.periodo === "fechas" && (
        <div class="pareja">
          {(["desde", "hasta"] as const).map((k) => (
            <label key={k} class="campo">
              <span>{k === "desde" ? "Desde" : "Hasta"}</span>
              <input type="date" value={f[k]} onInput={(e) => poner({ [k]: e.currentTarget.value })} />
            </label>
          ))}
        </div>
      )}
      {partidas.length === 0 && <p class="nota">No hay partidas con estos filtros.</p>}

      {f.vista === "jugadores" && partidas.length > 0 && (
        <p>Cada partida da de 0 a 100 puntos de competición, según el puesto y sin importar el juego.</p>
      )}
      {enEvolucion && partidas.length > 0 && (
        <Evolucion
          key={`${persona} ${suJuego}`}
          jugador={persona}
          juego={suJuego}
          partidas={partidas.filter((p) => p.juegoId === suJuego && p.participantes.some((x) => x.jugadores.includes(persona)))}
          verPartida={verPartida}
        />
      )}

      {f.vista === "jugadores" && (
        <ul class="resumenes">
          {resumir(partidas)
            .filter((r) => !f.jugador || r.jugador === f.jugador)
            .map((r) => (
              <li key={r.jugador}>
                <AvatarDe id={r.jugador} nombre={nombre(r.jugador)} tam={44} />
                <div>
                  <strong>{nombre(r.jugador)}</strong>
                  <p>
                    {veces(r.jugadas)}, {r.porcentaje} % ganadas. {textoBalance(r)}.
                  </p>
                  <p>
                    Racha de {r.racha}. La mejor, {r.mejorRacha}.
                  </p>
                </div>
                <output>
                  {decimal(r.puntos)}
                  <small>puntos</small>
                  <small>media {decimal(r.media)}</small>
                </output>
              </li>
            ))}
        </ul>
      )}

      {f.vista === "juegos" &&
        porJuego(partidas).map((j) => (
          <section key={j.id} class="juego-resumen">
            <header>
              <InsigniaJuego id={j.id} />
              <h3>{j.nombre}</h3>
              <span>{veces(j.jugadas)}</span>
            </header>
            <TablaJuego partidas={partidas.filter((p) => p.juegoId === j.id)} />
          </section>
        ))}

      {f.vista === "duelos" && duelos()}

      {f.vista === "historial" &&
        [...tienda.noches]
          .sort((x, y) => y.inicio - x.inicio)
          .map((n) => {
            const suyas = partidasDeNoche(n, partidas).reverse();
            if (suyas.length === 0) return null;
            return (
              <section key={n.id} class="juego-resumen">
                <button type="button" class="cabeza-noche" onClick={() => verNoche(n.id)}>
                  <span>
                    <strong>{tituloNoche(n)}</strong>
                    <small>{textoGanadores(tienda.clasificacion(n))}</small>
                  </span>
                  <Icono nombre="avanzar" />
                </button>
                <ul class="lista">
                  {suyas.map((p) => (
                    <FilaPartida
                      key={p.id}
                      partida={p}
                      detalle={desenlace(p)}
                      alAbrir={() => verPartida(p.id)}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
    </>
  );

  function duelos() {
    if (gente.length < 2) return <p>Hacen falta dos jugadores con partidas.</p>;
    const r = caraACara(partidas, a, b);
    const elegir = (i: 0 | 1, id: Id) => {
      const otro = i ? a : b;
      poner({ rivales: id === otro ? [b, a] : i ? [a, id] : [id, b] });
    };
    return (
      <>
        <div class="pareja">
          {([a, b] as const).map((id, i) => (
            <Elegir key={i} texto={i ? "Contra" : "Jugador"} valor={id} alCambiar={(v) => elegir(i as 0 | 1, v)}>
              {gente.map((g) => (
                <option key={g} value={g}>
                  {nombre(g)}
                </option>
              ))}
            </Elegir>
          ))}
        </div>
        <div class="cara-a-cara">
          {([[a, r.a], [b, r.b]] as const).map(([id, n]) => (
            <div key={id}>
              <AvatarDe id={id} nombre={nombre(id)} tam={64} />
              <strong>{n}</strong>
              <span>{n === 1 ? "victoria" : "victorias"}</span>
            </div>
          ))}
        </div>
        <p>
          {r.jugadas === 0
            ? "No han jugado como rivales."
            : `${veces(r.jugadas)} como rivales. ${r.empates === 1 ? "1 empate" : `${r.empates} empates`}${r.otros ? ` y ${r.otros} que ganó otra persona` : ""}.`}
        </p>
      </>
    );
  }
}

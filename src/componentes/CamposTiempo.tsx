import type { ConfigTiempo } from "../datos/tipos";
import { Interruptor, Numero, Segmento } from "./Controles";

interface Props {
  valor: ConfigTiempo;
  conTurnos: boolean;
  admiteDoble: boolean;
  alCambiar: (c: ConfigTiempo) => void;
}

const INICIALES: Record<ConfigTiempo["modo"], ConfigTiempo> = {
  ninguno: { modo: "ninguno" },
  cuenta_atras: { modo: "cuenta_atras", segundos: 60, reiniciaPorTurno: true, pasaTurno: false },
  hacia_delante: { modo: "hacia_delante" },
  doble: { modo: "doble", segundos: 600, incremento: 0 },
};

const rapidos = (valores: number[]) => valores.map((valor) => ({ valor, texto: String(valor) }));

export function CamposTiempo({ valor: c, conTurnos, admiteDoble, alCambiar }: Props) {
  return (
    <>
      <Segmento
        titulo="Cronómetro"
        apilado
        valor={c.modo}
        opciones={[
          { valor: "ninguno", texto: "No usar" },
          { valor: "cuenta_atras", texto: "Cuenta atrás" },
          { valor: "hacia_delante", texto: "Hacia delante" },
          ...(admiteDoble ? [{ valor: "doble" as const, texto: "Reloj doble" }] : []),
        ]}
        alCambiar={(modo) => alCambiar(INICIALES[modo])}
      />
      {c.modo === "cuenta_atras" && (
        <>
          <Segmento
            titulo="Segundos para decidir"
            valor={c.segundos}
            opciones={rapidos([15, 30, 60, 90, 120])}
            alCambiar={(segundos) => alCambiar({ ...c, segundos })}
          />
          <Numero
            texto="Otro tiempo, en segundos"
            valor={c.segundos || undefined}
            alCambiar={(v) => alCambiar({ ...c, segundos: v ?? 0 })}
          />
          {conTurnos && (
            <Interruptor
              texto="Empezar de nuevo en cada turno"
              valor={c.reiniciaPorTurno}
              alCambiar={(reiniciaPorTurno) =>
                alCambiar({ ...c, reiniciaPorTurno, pasaTurno: c.pasaTurno && reiniciaPorTurno })
              }
            />
          )}
          {conTurnos && c.reiniciaPorTurno && (
            <Interruptor
              texto="Pasar el turno al acabarse"
              valor={c.pasaTurno}
              alCambiar={(pasaTurno) => alCambiar({ ...c, pasaTurno })}
            />
          )}
        </>
      )}
      {c.modo === "doble" && (
        <>
          <Segmento
            titulo="Minutos por jugador"
            valor={c.segundos / 60}
            opciones={rapidos([3, 5, 10, 15, 30])}
            alCambiar={(m) => alCambiar({ ...c, segundos: m * 60 })}
          />
          <Numero
            texto="Otro tiempo, en minutos"
            valor={c.segundos / 60 || undefined}
            alCambiar={(m) => alCambiar({ ...c, segundos: (m ?? 0) * 60 })}
          />
          <Numero
            texto="Segundos extra por jugada"
            valor={c.incremento || undefined}
            vacio="0"
            alCambiar={(v) => alCambiar({ ...c, incremento: v ?? 0 })}
          />
        </>
      )}
    </>
  );
}

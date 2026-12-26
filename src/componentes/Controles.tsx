import type { ComponentChildren } from "preact";
import { useId, useState } from "preact/hooks";

interface PropsSegmento<T> {
  titulo: string;
  valor: T;
  opciones: readonly { valor: T; texto: string }[];
  alCambiar: (valor: T) => void;
  ocultarTitulo?: boolean;
  apilado?: boolean;
}

/** Elección entre pocas opciones, hecha con botones de radio nativos. */
export function Segmento<T extends string | number>(p: PropsSegmento<T>) {
  const id = useId();
  return (
    <fieldset class="grupo">
      <legend class={p.ocultarTitulo ? "oculto" : ""}>{p.titulo}</legend>
      <div class={`segmento ${p.apilado ? "apilado" : p.opciones.length > 4 ? "a-medida" : ""}`}>
        {p.opciones.map((o) => (
          <label key={String(o.valor)}>
            <input type="radio" name={id} checked={o.valor === p.valor} onChange={() => p.alCambiar(o.valor)} />
            <span>{o.texto}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Interruptor(p: { texto: string; valor: boolean; alCambiar: (v: boolean) => void }) {
  return (
    <label class="interruptor">
      <span>{p.texto}</span>
      <input type="checkbox" role="switch" checked={p.valor} onChange={(e) => p.alCambiar(e.currentTarget.checked)} />
    </label>
  );
}

interface PropsNumero {
  texto: string;
  valor: number | undefined;
  alCambiar: (v: number | undefined) => void;
  vacio?: string;
  nota?: ComponentChildren;
  /** Cifras que admite. */
  maximo?: number;
}

/** Entero positivo, o nada. */
export function Numero({ texto, valor, alCambiar, vacio, nota, maximo = 6 }: PropsNumero) {
  return (
    <label class="campo en-linea">
      <span>
        {texto}
        {nota && <small>{nota}</small>}
      </span>
      <input
        type="text"
        inputMode="numeric"
        maxLength={maximo}
        placeholder={vacio}
        value={valor ?? ""}
        onInput={(e) => {
          const limpio = e.currentTarget.value.replace(/\D/g, "");
          e.currentTarget.value = limpio;
          alCambiar(limpio === "" ? undefined : Number(limpio));
        }}
      />
    </label>
  );
}

/** Acción que borra algo: pide una segunda pulsación con el aviso a la vista. */
export function BorrarConAviso(p: { texto: string; pregunta: string; confirmar: string; alBorrar: () => void }) {
  const [preguntando, setPreguntando] = useState(false);
  if (!preguntando)
    return (
      <button type="button" class="secundario peligro" onClick={() => setPreguntando(true)}>
        {p.texto}
      </button>
    );
  return (
    <div class="confirmacion">
      <p role="alert">
        <strong>{p.pregunta}</strong>
      </p>
      <div class="pareja">
        <button type="button" class="secundario" onClick={() => setPreguntando(false)}>
          Cancelar
        </button>
        <button type="button" class="secundario peligro lleno" onClick={p.alBorrar}>
          {p.confirmar}
        </button>
      </div>
    </div>
  );
}

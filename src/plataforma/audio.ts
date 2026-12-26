import { type ClaveSonido, FRECUENCIA, sintetizar } from "../logica/sonidos";

let contexto: AudioContext | undefined;
let salida: GainNode | undefined;
let nivel = 0.8;
const muestras = new Map<ClaveSonido, AudioBuffer>();
const sonando = new Map<ClaveSonido, AudioBufferSourceNode>();
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

function abrir() {
  if (!contexto) {
    contexto = new AudioContext();
    salida = contexto.createGain();
    salida.gain.value = nivel;
    // Evita que se sature al mezclar varios sonidos.
    const limitador = contexto.createDynamicsCompressor();
    limitador.threshold.value = -8;
    limitador.ratio.value = 12;
    salida.connect(limitador).connect(contexto.destination);
  }
  // En iPhone queda "interrupted" tras una llamada.
  if (contexto.state !== "running") void contexto.resume().catch(() => {});
  return contexto;
}

/** El navegador solo deja sonar tras un toque: se prepara en cada uno. */
export function prepararAudio() {
  if (!("AudioContext" in window)) return;
  for (const evento of ["click", "touchend", "keydown"])
    document.addEventListener(evento, () => void abrir(), { capture: true, passive: true });
}

function muestra(clave: ClaveSonido): AudioBuffer {
  let m = muestras.get(clave);
  if (!m) {
    const datos = sintetizar(clave);
    m = abrir().createBuffer(1, datos.length, FRECUENCIA);
    m.copyToChannel(datos, 0);
    muestras.set(clave, m);
  }
  return m;
}

/** `volumen` de 0 a 100. */
export function ponerVolumen(volumen: number, conSonido: boolean) {
  // El oído no es lineal: al cuadrado, la mitad del control suena a la mitad.
  nivel = conSonido ? (volumen / 100) ** 2 : 0;
  if (contexto && salida) salida.gain.setTargetAtTime(nivel, contexto.currentTime, 0.02);
}

/** Se mezcla con los que ya suenan. Si era el mismo, empieza de nuevo. */
export function reproducir(clave: ClaveSonido) {
  if (!("AudioContext" in window)) return;
  parar(clave);
  const fuente = abrir().createBufferSource();
  fuente.buffer = muestra(clave);
  fuente.connect(salida!);
  fuente.onended = () => {
    if (sonando.get(clave) !== fuente) return;
    sonando.delete(clave);
    avisar();
  };
  sonando.set(clave, fuente);
  fuente.start();
  avisar();
}

export function parar(clave?: ClaveSonido) {
  for (const [c, fuente] of [...sonando]) {
    if (clave && c !== clave) continue;
    sonando.delete(c);
    fuente.stop();
  }
  avisar();
}

export const suena = (clave: ClaveSonido) => sonando.has(clave);
export const algoSuena = () => sonando.size > 0;

export function alCambiarSonido(f: () => void) {
  oyentes.add(f);
  return () => void oyentes.delete(f);
}

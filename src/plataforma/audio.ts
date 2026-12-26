import { type ClaveCalculada, type ClaveEfecto, type ClaveSonido, FRECUENCIA, sintetizar } from "../logica/sonidos";
import urlAplausos from "../recursos/aplausos.mp3?url";

let contexto: AudioContext | undefined;
let salida: GainNode | undefined;
let nivel = 0.8;
const muestras = new Map<ClaveCalculada, AudioBuffer>();
let aplausos: Promise<AudioBuffer> | undefined;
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
    // Se lee ya, para que suene sin espera al tocar su botón.
    grabacion().catch(() => {});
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

/** Los aplausos son lo único grabado. Si falla la lectura, el siguiente toque lo intenta otra vez. */
function grabacion(): Promise<AudioBuffer> {
  aplausos ??= fetch(urlAplausos)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`Aplausos: ${r.status}`))))
    .then((datos) => contexto!.decodeAudioData(datos))
    .catch((error) => {
      aplausos = undefined;
      throw error;
    });
  return aplausos;
}

function calculada(clave: ClaveCalculada): AudioBuffer {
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
  fuente.connect(salida!);
  const acabar = () => {
    if (sonando.get(clave) !== fuente) return;
    sonando.delete(clave);
    avisar();
  };
  const empezar = (m: AudioBuffer) => {
    // Se pudo parar o reiniciar mientras se leía.
    if (sonando.get(clave) !== fuente) return;
    fuente.buffer = m;
    fuente.start();
  };
  fuente.onended = acabar;
  sonando.set(clave, fuente);
  if (clave === "aplausos") grabacion().then(empezar, acabar);
  else empezar(calculada(clave));
  avisar();
}

const VOLUMEN_EFECTO: Record<ClaveEfecto, number> = {
  toque: 0.3,
  dados: 0.85,
  cubilete: 0.85,
  moneda: 0.6,
  duelo: 0.8,
  gana: 0.6,
  empate: 0.6,
};
let vuelta = 0;

/** Sonido corto de acompañamiento: no cuenta en "Parar todo". */
export function efecto(clave: ClaveEfecto) {
  // Sin un toque previo quedaría en espera y sonaría a destiempo.
  if (!("AudioContext" in window) || nivel === 0 || navigator.userActivation?.hasBeenActive === false) return;
  const fuente = abrir().createBufferSource();
  fuente.buffer = calculada(clave);
  // Un pequeño cambio de tono evita que se repita idéntico.
  if (clave !== "gana") fuente.playbackRate.value = [1, 0.95, 1.04, 0.98, 1.06][vuelta++ % 5]!;
  const volumen = contexto!.createGain();
  volumen.gain.value = VOLUMEN_EFECTO[clave];
  fuente.connect(volumen).connect(salida!);
  fuente.start();
}

export function parar(clave?: ClaveSonido) {
  for (const [c, fuente] of [...sonando]) {
    if (clave && c !== clave) continue;
    sonando.delete(c);
    if (fuente.buffer) fuente.stop();
  }
  avisar();
}

export const suena = (clave: ClaveSonido) => sonando.has(clave);
export const algoSuena = () => sonando.size > 0;

export function alCambiarSonido(f: () => void) {
  oyentes.add(f);
  return () => void oyentes.delete(f);
}

const TOCABLES = "button, a, select, summary, input[type=checkbox], input[type=radio]";

/** Suena al pulsar cualquier botón, salvo los que ya tienen su propio sonido. */
export function sonarAlTocar(activo: () => boolean) {
  const alPulsar = (e: MouseEvent) => {
    const boton = (e.target as Element).closest?.(TOCABLES);
    if (boton && !boton.closest("[data-sonido-propio]") && activo()) efecto("toque");
  };
  document.addEventListener("click", alPulsar, true);
  return () => document.removeEventListener("click", alPulsar, true);
}

// Los sonidos se calculan aquí: no hay grabaciones ni licencias de terceros.

export const FRECUENCIA = 32000;
const DOS_PI = Math.PI * 2;

export const SONIDOS = [
  { clave: "aplausos", nombre: "Aplausos", color: "#c25400" },
  { clave: "victoria", nombre: "Victoria", color: "#8a5a00" },
  { clave: "redoble", nombre: "Redoble", color: "#c4162f" },
  { clave: "risas", nombre: "Risas", color: "#a8328f" },
  { clave: "sorpresa", nombre: "¡Ohhh!", color: "#7a3fc9" },
  { clave: "abucheo", nombre: "Abucheo", color: "#4a55c9" },
  { clave: "trombon", nombre: "Trombón triste", color: "#0a66d8" },
  { clave: "error", nombre: "Error tonto", color: "#d81e5b" },
  { clave: "suspense", nombre: "Suspense", color: "#3b4256" },
  { clave: "grillos", nombre: "Grillos", color: "#2f7d1f" },
  { clave: "bocina", nombre: "Bocina", color: "#0b7285" },
  { clave: "tictac", nombre: "Tic-tac", color: "#0b7f6d" },
] as const;

export type ClaveSonido = (typeof SONIDOS)[number]["clave"] | "alarma";

/** Variación repetible para las texturas. No decide ningún resultado del juego. */
function variador(semilla: number) {
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

type Azar = () => number;
const lienzo = (segundos: number) => new Float32Array(Math.round(segundos * FRECUENCIA));

/** Filtro paso banda con ganancia 1 en el centro. */
function banda(centro: number, q: number) {
  const w = (DOS_PI * centro) / FRECUENCIA;
  const alfa = Math.sin(w) / (2 * q);
  const [a0, a1, a2] = [1 + alfa, -2 * Math.cos(w), 1 - alfa];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return (x: number) => {
    const y = (alfa * (x - x2) - a1 * y1 - a2 * y2) / a0;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  };
}

/** Envolvente con subida y bajada, en segundos. */
const forma = (t: number, dura: number, sube: number, baja: number) =>
  t < 0 || t > dura ? 0 : Math.min(1, t / sube, (dura - t) / baja);

function mezclar(salida: Float32Array, en: number, dura: number, muestra: (t: number, i: number) => number) {
  const desde = Math.round(en * FRECUENCIA);
  const n = Math.min(Math.round(dura * FRECUENCIA), salida.length - desde);
  for (let i = 0; i < n; i++) salida[desde + i]! += muestra(i / FRECUENCIA, i);
}

interface Voz {
  en: number;
  dura: number;
  tono: (t: number) => number;
  formantes: readonly [number, number, number];
  volumen: number;
  sube: number;
  baja: number;
  aire?: number;
}

/** Voz sencilla: un pulso de garganta que pasa por tres resonancias. */
function cantar(salida: Float32Array, azar: Azar, v: Voz) {
  const filtros = v.formantes.map((f, i) => banda(f, [6, 9, 12][i]!));
  const pesos = [1, 0.6, 0.25];
  let fase = azar();
  mezclar(salida, v.en, v.dura, (t) => {
    fase = (fase + v.tono(t) / FRECUENCIA) % 1;
    const garganta = (1 - 2 * fase) * 0.8 + (azar() * 2 - 1) * (v.aire ?? 0.08);
    const voz = filtros.reduce((s, f, i) => s + f(garganta) * pesos[i]!, 0);
    return voz * v.volumen * forma(t, v.dura, v.sube, v.baja);
  });
}

/** Viento metal: armónicos que se abren con la intensidad. */
function metal(salida: Float32Array, en: number, dura: number, hz: number, op: {
  volumen?: number; brillo?: number; vibrato?: number; cae?: number; gua?: number; sube?: number;
} = {}) {
  const { volumen = 1, brillo = 9, vibrato = 0, cae = 0, gua = 0, sube = 0.03 } = op;
  let fase = 0;
  mezclar(salida, en, dura, (t) => {
    const e = forma(t, dura, sube, 0.08);
    fase += (hz * (1 + vibrato * Math.sin(DOS_PI * 5.5 * t) - (cae * t) / dura)) / FRECUENCIA;
    const abierto = brillo * (gua ? 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * gua * t)) : 1) * (0.4 + 0.6 * e);
    let s = 0;
    for (let k = 1; k <= 14; k++) s += (Math.sin(DOS_PI * fase * k) * Math.exp(-k / abierto)) / Math.sqrt(k);
    return s * e * volumen;
  });
}

function golpe(salida: Float32Array, azar: Azar, en: number, volumen: number, centro: number, cae: number, q = 0.9) {
  const f = banda(centro, q);
  mezclar(salida, en, cae * 7, (t) => f(azar() * 2 - 1) * Math.exp(-t / cae) * volumen);
}

/** Una palmada: el choque de las manos y el hueco que resuena entre ellas. */
function palmada(salida: Float32Array, azar: Azar, en: number, volumen: number, centro: number) {
  const hueco = banda(centro, 1.3);
  const piel = banda(centro * 2.3, 0.8);
  const cae = 0.011 + azar() * 0.009;
  // Los dedos no llegan todos a la vez.
  const segundo = 0.003 + azar() * 0.005;
  mezclar(salida, en, 0.11, (t) => {
    const ruido = azar() * 2 - 1;
    const sube = Math.min(1, t / 0.0012);
    const golpes = Math.exp(-t / cae) + (t > segundo ? 0.6 * Math.exp((segundo - t) / cae) : 0);
    return (hueco(ruido) + piel(ruido) * 0.35 * Math.exp(-t / 0.004)) * sube * golpes * volumen;
  });
}

/** Eco de una sala pequeña, con agudos que se apagan antes. */
function conSala(seco: Float32Array, cantidad: number): Float32Array {
  const eco = new Float32Array(seco.length);
  for (const [ms, vuelta] of [[29.7, 0.77], [37.1, 0.74], [41.1, 0.72], [43.7, 0.7]] as const) {
    const n = Math.round((ms / 1000) * FRECUENCIA);
    const cola = new Float32Array(n);
    let suave = 0;
    for (let i = 0; i < seco.length; i++) {
      const sale = cola[i % n]!;
      suave += (sale - suave) * 0.45;
      cola[i % n] = seco[i]! + suave * vuelta;
      eco[i]! += sale / 4;
    }
  }
  for (const ms of [5, 1.7]) {
    const n = Math.round((ms / 1000) * FRECUENCIA);
    const cola = new Float32Array(n);
    for (let i = 0; i < eco.length; i++) {
      const sale = cola[i % n]!;
      const entra = eco[i]! + sale * 0.6;
      cola[i % n] = entra;
      eco[i] = sale - entra * 0.6;
    }
  }
  return seco.map((v, i) => v * (1 - cantidad * 0.4) + eco[i]! * cantidad);
}

const VOCAL = {
  a: [750, 1250, 2600],
  o: [480, 860, 2500],
  u: [330, 760, 2300],
} as const;

const RECETAS: Record<ClaveSonido, (azar: Azar) => Float32Array> = {
  aplausos(azar) {
    const s = lienzo(4.2);
    for (let persona = 0; persona < 48; persona++) {
      const ritmo = 0.19 + azar() * 0.13;
      const centro = 750 + azar() * 1150;
      const cerca = 0.12 + azar() ** 2.5 * 0.88;
      const entra = azar() * 0.7;
      const fin = 2.4 + azar() * 1.1;
      for (let t = entra; t < fin; t += ritmo * (0.9 + azar() * 0.2))
        palmada(s, azar, t, cerca * Math.min(1, 0.4 + (t - entra) * 2, (fin - t) * 1.3), centro);
    }
    return conSala(s, 0.5);
  },
  victoria() {
    const s = lienzo(2.3);
    const notas: [number, number, number[]][] = [
      [0, 0.15, [392]],
      [0.16, 0.15, [392]],
      [0.32, 0.15, [392]],
      [0.48, 0.42, [523.3, 392]],
      [0.94, 0.2, [466.2, 349.2]],
      [1.16, 1.1, [523.3, 659.3, 784, 261.6]],
    ];
    for (const [en, dura, tonos] of notas)
      for (const hz of tonos) metal(s, en, dura, hz, { volumen: 1 / Math.sqrt(tonos.length), vibrato: 0.004 });
    return s;
  },
  redoble(azar) {
    const s = lienzo(3.2);
    for (let t = 0, i = 0; t < 2.2; t += 0.043 + azar() * 0.005, i++) {
      const v = 0.18 + 0.6 * (t / 2.2) ** 1.6;
      golpe(s, azar, t, v * (i % 2 ? 1 : 0.8), 2300, 0.017, 0.6);
      golpe(s, azar, t, v * 1.4, 210, 0.02, 2);
    }
    golpe(s, azar, 2.27, 2.6, 190, 0.06, 1.2);
    golpe(s, azar, 2.27, 1.6, 6200, 0.13, 0.5);
    return s;
  },
  risas(azar) {
    const s = lienzo(2.7);
    for (const [base, inicio, ritmo] of [[190, 0, 0.19], [285, 0.18, 0.17], [150, 0.36, 0.21], [330, 0.5, 0.155]] as const)
      for (let k = 0; k < 9; k++) {
        const en = inicio + k * ritmo * (0.95 + azar() * 0.1);
        const hz = base * (1.3 - k * 0.045);
        // Cada "ja" empieza con aire y sigue con la vocal.
        golpe(s, azar, en, 0.35 * (1 - k * 0.07), 1500, 0.016, 0.8);
        cantar(s, azar, {
          en: en + 0.03, dura: ritmo * 0.58, tono: (t) => hz * (1 - t * 0.9), formantes: VOCAL.a,
          volumen: 1.2 * (1 - k * 0.08), sube: 0.012, baja: 0.05, aire: 0.25,
        });
      }
    return s;
  },
  sorpresa(azar) {
    const s = lienzo(1.9);
    for (let i = 0; i < 12; i++) {
      const hz = (i % 2 ? 130 : 220) * (0.88 + azar() * 0.3);
      const [f1, f2, f3] = VOCAL.o;
      const boca = 0.92 + azar() * 0.18;
      cantar(s, azar, {
        en: azar() * 0.14, dura: 1.3 + azar() * 0.4,
        tono: (t) => hz * (1 + 0.32 * Math.sin(Math.min(1, t / 1.5) * Math.PI)),
        formantes: [f1 * boca, f2 * boca, f3 * boca], volumen: 1, sube: 0.12, baja: 0.5, aire: 0.14,
      });
    }
    return s;
  },
  abucheo(azar) {
    const s = lienzo(2.6);
    for (let i = 0; i < 14; i++) {
      const hz = (i % 3 ? 118 : 190) * (0.85 + azar() * 0.3);
      const [f1, f2, f3] = VOCAL.u;
      const boca = 0.9 + azar() * 0.2;
      cantar(s, azar, {
        en: azar() * 0.3, dura: 1.8 + azar() * 0.45,
        tono: (t) => hz * (1.06 - 0.1 * t + 0.012 * Math.sin(t * 30 + i)),
        formantes: [f1 * boca, f2 * boca, f3 * boca], volumen: 1, sube: 0.18, baja: 0.5, aire: 0.12,
      });
    }
    return s;
  },
  trombon() {
    const s = lienzo(3.2);
    [293.7, 277.2, 261.6].forEach((hz, i) => metal(s, i * 0.42, 0.38, hz, { brillo: 6, gua: 2.6, sube: 0.05 }));
    metal(s, 1.26, 1.85, 246.9, { brillo: 6, gua: 2.7, vibrato: 0.018, cae: 0.07, sube: 0.05 });
    return s;
  },
  error() {
    const s = lienzo(1.15);
    for (const [en, dura, hz] of [[0, 0.24, 175], [0.32, 0.75, 117]] as const) {
      let fase = 0;
      mezclar(s, en, dura, (t) => {
        fase += (hz * (1 + 0.05 * Math.sin(DOS_PI * 13 * t))) / FRECUENCIA;
        return Math.tanh(4 * Math.sin(DOS_PI * fase) + 1.4 * Math.sin(DOS_PI * fase * 3)) * forma(t, dura, 0.01, 0.06);
      });
    }
    return s;
  },
  suspense(azar) {
    const s = lienzo(3.6);
    const acordes: [number, number, number[]][] = [
      [0, 0.32, [130.8, 155.6, 196]],
      [0.42, 0.32, [123.5, 146.8, 185]],
      [0.86, 2.6, [116.5, 138.6, 164.8, 58.3]],
    ];
    for (const [en, dura, tonos] of acordes) {
      golpe(s, azar, en, 3, 80, 0.09, 1.5);
      for (const hz of tonos) metal(s, en, dura, hz, { brillo: 7, vibrato: dura > 1 ? 0.012 : 0, volumen: 0.6 });
    }
    return s;
  },
  grillos(azar) {
    const s = lienzo(3.4);
    for (const [hz, en, cada, v] of [[4300, 0.05, 0.62, 1], [4750, 0.32, 0.81, 0.45]] as const)
      for (let t = en; t < 3; t += cada * (0.96 + azar() * 0.08))
        for (let k = 0; k < 4; k++)
          mezclar(s, t + k * 0.052, 0.036, (u) => Math.sin(DOS_PI * hz * u) * forma(u, 0.036, 0.008, 0.02) * v);
    return s;
  },
  bocina() {
    const s = lienzo(1.9);
    for (const [en, dura] of [[0, 0.16], [0.24, 0.16], [0.48, 1.3]] as const)
      for (const hz of [466, 472, 587, 698])
        metal(s, en, dura, hz, { brillo: 16, volumen: 0.6, cae: 0.02, sube: 0.012 });
    return s;
  },
  tictac(azar) {
    const s = lienzo(5);
    for (let i = 0; i < 10; i++) {
      const hz = i % 2 ? 1750 : 2350;
      golpe(s, azar, i * 0.5, 1.2, hz, 0.006, 5);
      mezclar(s, i * 0.5, 0.09, (t) => Math.sin(DOS_PI * hz * t) * Math.exp(-t / 0.013) * 0.6);
    }
    return s;
  },
  alarma() {
    const s = lienzo(1.5);
    for (let i = 0; i < 3; i++)
      for (const [hz, v] of [[880, 1], [1318.5, 0.6]] as const)
        mezclar(s, i * 0.45, 0.4, (t) => Math.sin(DOS_PI * hz * t) * Math.exp(-t / 0.16) * forma(t, 0.4, 0.004, 0.05) * v);
    return s;
  },
};

/** Muestras entre -1 y 1, con un volumen parecido en todos los sonidos. */
export function sintetizar(clave: ClaveSonido): Float32Array<ArrayBuffer> {
  const s = RECETAS[clave](variador(clave.length * 7919 + clave.charCodeAt(0)));
  // El volumen se mide solo donde suena: los silencios no cuentan.
  let pico = 0;
  for (const v of s) pico = Math.max(pico, Math.abs(v));
  let suma = 0;
  let n = 0;
  for (const v of s) if (Math.abs(v) > pico * 0.05) [suma, n] = [suma + v * v, n + 1];
  // Con golpes cortos, igualar solo el volumen medio los saturaba y sonaban sucios.
  const ganancia = Math.min(0.24 / Math.sqrt(suma / n), 1.15 / pico);
  const final = 0.03 * FRECUENCIA;
  return Float32Array.from(s, (v, i) => Math.tanh(v * ganancia) * Math.min(1, (s.length - 1 - i) / final));
}

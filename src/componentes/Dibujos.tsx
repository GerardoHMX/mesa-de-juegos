export const Fondo = () => (
  <svg class="fondo" viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
    <path style="fill: var(--onda-1)" d="M0 170C110 60 230 250 390 90V844H0z" />
    <path style="fill: var(--onda-2)" d="M0 330C140 210 240 420 390 240V844H0z" />
    <path style="fill: var(--onda-3)" d="M0 500C120 400 250 580 390 420V844H0z" />
    <path style="fill: var(--onda-4)" d="M0 640C150 540 230 720 390 570V844H0z" />
    <path style="fill: var(--onda-5)" d="M0 770C130 670 270 810 390 700V844H0z" />
  </svg>
);

const Ficha = ({ x, y, giro, color, puntos, tinta }: {
  x: number; y: number; giro: number; color: string; puntos: [number, number][]; tinta: string;
}) => (
  <g transform={`translate(${x} ${y}) rotate(${giro} 45 45)`}>
    <rect y="8" width="90" height="90" rx="25" opacity=".2" />
    <rect width="90" height="90" rx="25" fill={color} />
    {puntos.map(([a, b]) => (
      <circle key={`${a}-${b}`} cx={23 + 22 * a} cy={23 + 22 * b} r="8" fill={tinta} />
    ))}
  </g>
);

export const DibujoMarcador = () => (
  <svg viewBox="0 0 220 130" aria-hidden="true">
    <rect x="22" y="70" width="52" height="54" rx="14" fill="#ff9f1a" />
    <rect x="84" y="24" width="52" height="100" rx="14" fill="#1f8bff" />
    <rect x="146" y="50" width="52" height="74" rx="14" fill="#ff4f86" />
    <circle cx="48" cy="48" r="13" fill="#ff9f1a" />
    <circle cx="172" cy="28" r="13" fill="#ff4f86" />
    <path d="M96 14l4-12 10 7 10-7 4 12z" fill="#ffc400" />
  </svg>
);

export const DibujoAzar = () => (
  <svg viewBox="0 0 220 130" aria-hidden="true">
    <Ficha x={14} y={16} giro={-9} color="#fff" tinta="#16171b" puntos={[[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]} />
    <Ficha x={116} y={16} giro={8} color="#e8305f" tinta="#fff" puntos={[[0, 0], [2, 0], [0, 2], [2, 2]]} />
  </svg>
);

export const DibujoSonidos = () => (
  <svg viewBox="0 0 220 130" aria-hidden="true" fill="none" stroke-width="13" stroke-linecap="round">
    <path d="M30 52v26" stroke="#ff9f1a" />
    <path d="M62 34v62" stroke="#ff4f86" />
    <path d="M94 14v102" stroke="#1f8bff" />
    <path d="M126 40v50" stroke="#0fae93" />
    <path d="M158 24v82" stroke="#ff4f86" />
    <path d="M190 52v26" stroke="#ff9f1a" />
  </svg>
);

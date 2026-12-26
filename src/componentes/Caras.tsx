import type { JSX } from "preact";

type Pelo =
  | "corto" | "rizo" | "largo" | "mono" | "calvo" | "coletas" | "cresta" | "bob" | "gorra" | "velo";

interface Persona {
  piel: string;
  color: string;
  pelo: Pelo;
  gafas?: boolean;
  barba?: string;
}

const PERSONAS: Record<string, Persona> = {
  p1: { piel: "#f3c39b", color: "#3a2418", pelo: "corto" },
  p2: { piel: "#f8d3b4", color: "#a4502a", pelo: "largo" },
  p3: { piel: "#c98a5e", color: "#1d1512", pelo: "rizo" },
  p4: { piel: "#e0a578", color: "#2b1a3d", pelo: "mono" },
  p5: { piel: "#f3c39b", color: "#8a4b22", pelo: "calvo", barba: "#8a4b22" },
  p6: { piel: "#f8d3b4", color: "#f0c04a", pelo: "coletas" },
  p7: { piel: "#8d5a3b", color: "#17110f", pelo: "bob" },
  p8: { piel: "#f3c39b", color: "#e9e9ee", pelo: "corto", gafas: true, barba: "#e9e9ee" },
  p9: { piel: "#e0a578", color: "#ffd23f", pelo: "gorra" },
  p10: { piel: "#f8d3b4", color: "#dcdce4", pelo: "mono", gafas: true },
  p11: { piel: "#e0a578", color: "#ffe0ec", pelo: "velo" },
  p12: { piel: "#c98a5e", color: "#35d0d6", pelo: "cresta" },
};

export const CLAVES_AVATAR: readonly { clave: string; nombre: string }[] = [
  { clave: "p1", nombre: "Pelo corto" },
  { clave: "p2", nombre: "Pelo largo" },
  { clave: "p3", nombre: "Pelo rizado" },
  { clave: "p4", nombre: "Moño" },
  { clave: "p5", nombre: "Calvo con barba" },
  { clave: "p6", nombre: "Coletas" },
  { clave: "p7", nombre: "Melena" },
  { clave: "p8", nombre: "Canoso con gafas" },
  { clave: "p9", nombre: "Gorra" },
  { clave: "p10", nombre: "Moño y gafas" },
  { clave: "p11", nombre: "Velo" },
  { clave: "p12", nombre: "Cresta" },
  { clave: "gato", nombre: "Gato" },
  { clave: "zorro", nombre: "Zorro" },
  { clave: "panda", nombre: "Panda" },
  { clave: "rana", nombre: "Rana" },
];

const FLEQUILLO = "M28 46c-1-18 10-25 22-25s23 7 22 25c-7-10-14-13-22-13s-15 3-22 13z";
const RAYA = "M28 48c-1-20 10-28 22-28s23 8 22 28c-6-4-12-9-16-17-6 9-17 14-28 17z";

const DETRAS: Partial<Record<Pelo, JSX.Element>> = {
  largo: <path d="M22 80C16 24 36 15 50 15s34 9 28 65z" />,
  mono: <circle cx="50" cy="14" r="12" />,
  coletas: (
    <>
      <ellipse cx="20" cy="54" rx="10" ry="17" />
      <ellipse cx="80" cy="54" rx="10" ry="17" />
    </>
  ),
  bob: <rect x="20" y="17" width="60" height="55" rx="26" />,
  velo: <path d="M50 14c22 0 32 16 31 40-1 18 6 26 6 46H13c0-20 7-28 6-46-1-24 9-40 31-40z" />,
};

const DELANTE: Partial<Record<Pelo, JSX.Element>> = {
  corto: <path d="M28 46c-3-22 12-28 25-27 14 0 22 9 19 27-4-9-8-12-14-12-10 3-22 1-30 12z" />,
  rizo: (
    <>
      <circle cx="31" cy="35" r="9" />
      <circle cx="41" cy="25" r="10" />
      <circle cx="57" cy="24" r="10" />
      <circle cx="68" cy="34" r="9" />
    </>
  ),
  largo: <path d={RAYA} />,
  mono: <path d={FLEQUILLO} />,
  coletas: <path d={RAYA} />,
  bob: <path d={FLEQUILLO} />,
  cresta: <path d="M40 36c-5-17 2-27 10-31 8 4 15 14 10 31-6-3-14-3-20 0z" />,
  gorra: (
    <>
      <path d="M26 39c0-17 11-25 24-25s24 8 24 25z" />
      <path d="M46 34h38c4 0 4 7 0 7H46z" opacity=".75" />
    </>
  ),
};

const Ojos = ({ y = 50, a = 41, b = 59 }) => (
  <g fill="#1b1b1f">
    <circle cx={a} cy={y} r="3.4" />
    <circle cx={b} cy={y} r="3.4" />
  </g>
);

const Sonrisa = ({ y = 59 }) => (
  <path d={`M43 ${y}c3 5 11 5 14 0`} fill="none" stroke="#1b1b1f" stroke-width="3" stroke-linecap="round" />
);

const Persona = ({ piel, color, pelo, gafas, barba }: Persona) => (
  <>
    <g fill={color}>{DETRAS[pelo]}</g>
    {pelo !== "velo" && <path d="M18 104c0-22 14-30 32-30s32 8 32 30z" fill="#fff" />}
    {pelo !== "velo" && <rect x="42" y="62" width="16" height="19" rx="8" fill={piel} />}
    <rect x="28" y="27" width="44" height="46" rx="21" fill={piel} />
    {barba && (
      <path d="M28 50c-1 22 9 30 22 30s23-8 22-30c-3 6-8 7-12 5-6-3-14-3-20 0-4 2-9 1-12-5z" fill={barba} />
    )}
    <g fill={color}>{DELANTE[pelo]}</g>
    <Ojos />
    <Sonrisa y={barba ? 62 : 59} />
    {gafas && (
      <g fill="none" stroke="#1b1b1f" stroke-width="2.600">
        <circle cx="40" cy="50" r="8.500" />
        <circle cx="60" cy="50" r="8.500" />
        <path d="M48.500 49h3" />
      </g>
    )}
  </>
);

const ANIMALES: Record<string, JSX.Element> = {
  gato: (
    <>
      <path d="M22 52 20 18l22 13h16l22-13-2 34z" fill="#8f94a3" />
      <ellipse cx="50" cy="56" rx="31" ry="27" fill="#a9aebc" />
      <Ojos y={52} a={38} b={62} />
      <path d="M46 60h8l-4 5z" fill="#ff8fab" />
      <path d="M50 65c-2 5-8 5-10 1M50 65c2 5 8 5 10 1M14 56h13M15 65l12-3M86 56H73M85 65l-12-3" fill="none" stroke="#1b1b1f" stroke-width="2.200" stroke-linecap="round" />
    </>
  ),
  zorro: (
    <>
      <path d="M18 14l24 16h16l24-16-2 40-30 32-30-32z" fill="#f07c2a" />
      <path d="M20 54c14-3 24 4 30 14 6-10 16-17 30-14L50 86z" fill="#fff" />
      <Ojos y={50} a={37} b={63} />
      <circle cx="50" cy="80" r="5.500" fill="#1b1b1f" />
    </>
  ),
  panda: (
    <>
      <circle cx="25" cy="29" r="12" fill="#1b1b1f" />
      <circle cx="75" cy="29" r="12" fill="#1b1b1f" />
      <ellipse cx="50" cy="54" rx="33" ry="30" fill="#fff" />
      <ellipse cx="37" cy="51" rx="9" ry="11" fill="#1b1b1f" transform="rotate(25 37 51)" />
      <ellipse cx="63" cy="51" rx="9" ry="11" fill="#1b1b1f" transform="rotate(-25 63 51)" />
      <circle cx="39" cy="50" r="3.200" fill="#fff" />
      <circle cx="61" cy="50" r="3.200" fill="#fff" />
      <ellipse cx="50" cy="63" rx="5" ry="3.500" fill="#1b1b1f" />
      <Sonrisa y={70} />
    </>
  ),
  rana: (
    <>
      <circle cx="31" cy="32" r="14" fill="#6cc04a" />
      <circle cx="69" cy="32" r="14" fill="#6cc04a" />
      <ellipse cx="50" cy="58" rx="35" ry="27" fill="#6cc04a" />
      <circle cx="31" cy="31" r="8" fill="#fff" />
      <circle cx="69" cy="31" r="8" fill="#fff" />
      <Ojos y={31} a={32} b={68} />
      <path d="M30 61c8 14 32 14 40 0" fill="none" stroke="#1b1b1f" stroke-width="3" stroke-linecap="round" />
    </>
  ),
};

export const Cara = ({ clave }: { clave: string }) => {
  const persona = PERSONAS[clave];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {persona ? <Persona {...persona} /> : ANIMALES[clave]}
    </svg>
  );
};

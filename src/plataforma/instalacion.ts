export type Plataforma = "iphone" | "ipad" | "android" | "mac-safari" | "otro";

interface DatosNavegador {
  userAgent: string;
  maxTouchPoints: number;
}

export function detectarPlataforma({ userAgent, maxTouchPoints }: DatosNavegador): Plataforma {
  if (/iPhone|iPod/.test(userAgent)) return "iphone";
  // El iPad se presenta como un Mac, pero tiene pantalla táctil.
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return "ipad";
  if (/Android/.test(userAgent)) return "android";
  if (/Macintosh/.test(userAgent) && /Safari\//.test(userAgent) && !/Chrom|Edg|Firefox/.test(userAgent))
    return "mac-safari";
  return "otro";
}

export const estaInstalada = () =>
  matchMedia("(display-mode: standalone)").matches ||
  (navigator as { standalone?: boolean }).standalone === true;

interface EventoInstalar extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let pendiente: EventoInstalar | null = null;
const oyentes = new Set<(disponible: boolean) => void>();
const avisar = () => oyentes.forEach((f) => f(pendiente !== null));

/** Se llama al arrancar: el navegador lanza el evento una sola vez y muy pronto. */
export function prepararInstalacion() {
  addEventListener("beforeinstallprompt", (evento) => {
    evento.preventDefault();
    pendiente = evento as EventoInstalar;
    avisar();
  });
  addEventListener("appinstalled", () => {
    pendiente = null;
    avisar();
  });
}

export function alCambiarInstalable(oyente: (disponible: boolean) => void) {
  oyentes.add(oyente);
  oyente(pendiente !== null);
  return () => void oyentes.delete(oyente);
}

export async function instalar() {
  const evento = pendiente;
  if (!evento) return;
  pendiente = null;
  avisar();
  await evento.prompt();
}

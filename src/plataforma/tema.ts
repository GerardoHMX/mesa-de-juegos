import type { Tema } from "../datos/tipos";

const oscuroEnSistema = matchMedia("(prefers-color-scheme: dark)");
const FONDOS = { claro: "#cdeaff", oscuro: "#0c1230" };
let elegido: Tema = "sistema";

export function aplicarTema(tema: Tema) {
  elegido = tema;
  const visto = tema === "sistema" ? (oscuroEnSistema.matches ? "oscuro" : "claro") : tema;
  document.documentElement.dataset.tema = visto;
  // Color de la barra del sistema, por encima del que corresponde al modo del dispositivo.
  for (const m of document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")) m.content = FONDOS[visto];
}

export function prepararTema() {
  aplicarTema(elegido);
  oscuroEnSistema.addEventListener("change", () => aplicarTema(elegido));
}

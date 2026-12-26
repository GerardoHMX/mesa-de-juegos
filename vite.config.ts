import preact from "@preact/preset-vite";
import type { Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";
import paquete from "./package.json" with { type: "json" };

// Impide que la app publicada cargue nada de otros servidores (apartado 8.5).
const politica = [
  "default-src 'self'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "object-src 'none'",
  "base-uri 'none'",
].join("; ");

const politicaDeContenido: Plugin = {
  name: "politica-de-contenido",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: { "http-equiv": "Content-Security-Policy", content: politica },
      injectTo: "head-prepend",
    },
  ],
};

export default defineConfig({
  // Rutas relativas: la app funciona en cualquier subcarpeta.
  base: "./",
  define: { __VERSION__: JSON.stringify(paquete.version) },
  plugins: [
    preact(),
    politicaDeContenido,
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["iconos/*.png"],
      manifest: {
        id: "./",
        name: "Mesa de Juegos",
        short_name: "Mesa",
        description: "Marcador, turnos y azar para acompañar tus juegos de mesa.",
        lang: "es",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#cdeaff",
        theme_color: "#cdeaff",
        icons: [
          { src: "iconos/icono-192.png", sizes: "192x192", type: "image/png" },
          { src: "iconos/icono-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "iconos/icono-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        cacheId: "mesa-de-juegos",
        globPatterns: ["**/*.{js,css,html,woff2,png,mp3}"],
        cleanupOutdatedCaches: true,
        // La página de descarga es independiente: ni se guarda ni la sustituye la app.
        globIgnores: ["descargar/**"],
        navigateFallbackDenylist: [/\/descargar(\/|$)/],
      },
    }),
  ],
  test: { include: ["pruebas/**/*.test.ts"] },
});

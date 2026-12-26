export const puedeEncenderse = () => "wakeLock" in navigator;

/** Impide que la pantalla se apague. Devuelve cómo soltarla. */
export function mantenerEncendida(): () => void {
  let bloqueo: WakeLockSentinel | undefined;
  let vivo = true;
  // El sistema la suelta al salir de la app: se pide de nuevo al volver.
  const pedir = () => {
    if (document.visibilityState !== "visible") return;
    navigator.wakeLock?.request("screen").then(
      (b) => {
        if (vivo) bloqueo = b;
        else void b.release();
      },
      () => {},
    );
  };
  pedir();
  document.addEventListener("visibilitychange", pedir);
  return () => {
    vivo = false;
    document.removeEventListener("visibilitychange", pedir);
    void bloqueo?.release();
  };
}

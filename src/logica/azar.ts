/**
 * Entero al azar entre 0 y n - 1, sin sesgo: se descartan los valores que
 * quedan fuera del mayor múltiplo exacto de n.
 */
export function enteroAlAzar(n: number): number {
  if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) throw new RangeError(`Rango no válido: ${n}`);
  const limite = Math.floor(2 ** 32 / n) * n;
  const valor = new Uint32Array(1);
  do crypto.getRandomValues(valor);
  while (valor[0]! >= limite);
  return valor[0]! % n;
}

/** Copia barajada (Fisher-Yates). */
export function barajar<T>(lista: readonly T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = enteroAlAzar(i + 1);
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

/** `crypto.randomUUID` no existe en Safari anterior a 15.4. */
export function nuevoId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

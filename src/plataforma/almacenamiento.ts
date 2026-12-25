/** Pide al navegador que no borre los datos por su cuenta. */
export async function pedirPersistencia(): Promise<boolean> {
  try {
    const s = navigator.storage;
    return (await s.persisted()) || (await s.persist());
  } catch {
    return false;
  }
}

export async function estadoAlmacenamiento() {
  try {
    const [protegido, uso] = await Promise.all([
      navigator.storage.persisted(),
      navigator.storage.estimate(),
    ]);
    return { protegido, bytes: uso.usage ?? null };
  } catch {
    return { protegido: false, bytes: null };
  }
}

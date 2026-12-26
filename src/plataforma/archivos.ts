export function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = archivo.name;
  enlace.click();
  // El navegador puede tardar en empezar a leerlo.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

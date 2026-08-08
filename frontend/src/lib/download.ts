/**
 * Descarga un Blob como archivo en el navegador.
 *
 * El patrón anterior revocaba la URL inmediatamente después de `click()`, lo que
 * en varios navegadores cancelaba la descarga de forma silenciosa (el blob se
 * invalidaba antes de que el navegador iniciara la descarga). Aquí el enlace se
 * adjunta al DOM (requisito en Firefox) y la revocación se difiere para que el
 * navegador alcance a leer la URL.
 */
export function descargarBlob(blob: Blob, nombreArchivo: string): void {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  document.body.appendChild(enlace)
  enlace.click()
  document.body.removeChild(enlace)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Estado de navegación persistido en sessionStorage.
 *
 * Solo guarda información de navegación: la sección activa del sidebar, la vista
 * interna y, si hace falta, el identificador para restaurar un detalle
 * (idVenta, idPedido, idCliente o código de cotización).
 *
 * Nunca guarda formularios, datos personales, contraseñas, información de pagos,
 * productos ni JWT.
 */

const CLAVE = 'mobiflow.navegacion.v1'

export interface EstadoNavegacion {
  seccion: string
  /** Vista interna dentro de la sección (p. ej. "Clientes", "Ventas registradas"). */
  vista?: string
  /** Identificador para restaurar un detalle. */
  id?: string
}

export function leerNavegacion(): EstadoNavegacion | null {
  try {
    const crudo = sessionStorage.getItem(CLAVE)
    if (crudo === null) return null
    const estado = JSON.parse(crudo) as EstadoNavegacion
    if (typeof estado.seccion !== 'string' || estado.seccion === '') return null
    return estado
  } catch {
    return null
  }
}

export function guardarNavegacion(estado: EstadoNavegacion): void {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(estado))
  } catch {
    // sessionStorage puede no estar disponible; la navegación sigue funcionando.
  }
}

/** Al pulsar una sección del sidebar se conserva la sección y se limpia la vista interna. */
export function guardarSeccion(seccion: string): void {
  guardarNavegacion({ seccion })
}

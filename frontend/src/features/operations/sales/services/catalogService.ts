import type { SillaBusqueda } from '../types/sale.types'
import { ApiError } from '../../../auth/types/auth.types'

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

function extraerMensaje(cuerpo: unknown): string {
  if (typeof cuerpo !== 'object' || cuerpo === null) return ''
  const mensaje = (cuerpo as { mensaje?: unknown }).mensaje
  return typeof mensaje === 'string' ? mensaje : ''
}

async function leerJson(respuesta: Response): Promise<unknown> {
  try {
    return await respuesta.json()
  } catch {
    return null
  }
}

export async function buscarSillas(token: string, texto: string): Promise<SillaBusqueda[]> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/sillas?buscar=${encodeURIComponent(texto.trim())}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) {
    throw new ApiError(401, 'Sesión no autorizada')
  }

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  const lista = await leerJson(respuesta)
  return Array.isArray(lista) ? (lista as SillaBusqueda[]) : []
}

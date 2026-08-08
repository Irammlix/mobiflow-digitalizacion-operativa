import type {
  ReporteVentasDetallado,
  ResumenOperativo,
  ResumenVendedores,
  ResumenVentasYCobros,
} from '../types/dashboard.types'
import { ApiError } from '../../auth/types/auth.types'

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

async function leerJson(respuesta: Response): Promise<unknown> {
  try {
    return await respuesta.json()
  } catch {
    return null
  }
}

function extraerMensaje(cuerpo: unknown): string {
  if (typeof cuerpo !== 'object' || cuerpo === null) return ''
  const mensaje = (cuerpo as { mensaje?: unknown }).mensaje
  return typeof mensaje === 'string' ? mensaje : ''
}

async function getConAuth<T>(ruta: string, token: string): Promise<T> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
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
    throw new ApiError(respuesta.status, 'No se pudo cargar la información')
  }

  return (await leerJson(respuesta)) as T
}

export function obtenerResumenOperativo(token: string): Promise<ResumenOperativo> {
  return getConAuth('/api/reportes/resumen-operativo', token)
}

export function obtenerResumenVentas(
  token: string,
  fechaInicio: string,
  fechaFin: string,
): Promise<ResumenVentasYCobros> {
  return getConAuth(
    `/api/reportes/resumen-ventas?fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`,
    token,
  )
}

export function obtenerVendedores(
  token: string,
  fechaInicio: string,
  fechaFin: string,
): Promise<ResumenVendedores> {
  return getConAuth(
    `/api/reportes/vendedores?fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`,
    token,
  )
}

export function obtenerVentasDetallado(
  token: string,
  fechaInicio: string,
  fechaFin: string,
): Promise<ReporteVentasDetallado> {
  return getConAuth(
    `/api/reportes/ventas-detallado?fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`,
    token,
  )
}

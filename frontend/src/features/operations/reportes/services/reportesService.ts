import { ApiError } from '../../../auth/types/auth.types'

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

export async function obtenerPdfReporteVentas(
  token: string,
  fechaInicio: string,
  fechaFin: string,
): Promise<Blob> {
  const consulta = new URLSearchParams({ fechaInicio, fechaFin })

  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/reportes/ventas-pdf?${consulta.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')

  if (!respuesta.ok) {
    let mensaje = ''
    try {
      const cuerpo = (await respuesta.json()) as { mensaje?: unknown }
      if (typeof cuerpo.mensaje === 'string') mensaje = cuerpo.mensaje
    } catch {
      // Sin cuerpo JSON; se usa el mensaje por defecto.
    }
    throw new ApiError(respuesta.status, mensaje || 'No se pudo generar el informe.')
  }

  return await respuesta.blob()
}

export async function obtenerExcelReporteVentas(
  token: string,
  fechaInicio: string,
  fechaFin: string,
): Promise<Blob> {
  const consulta = new URLSearchParams({ fechaInicio, fechaFin })

  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/reportes/ventas-excel?${consulta.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')

  if (!respuesta.ok) {
    let mensaje = ''
    try {
      const cuerpo = (await respuesta.json()) as { mensaje?: unknown }
      if (typeof cuerpo.mensaje === 'string') mensaje = cuerpo.mensaje
    } catch {
      // Sin cuerpo JSON; se usa el mensaje por defecto.
    }
    throw new ApiError(respuesta.status, mensaje || 'No se pudo generar el archivo Excel.')
  }

  return await respuesta.blob()
}

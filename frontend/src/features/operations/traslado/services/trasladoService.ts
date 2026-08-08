import { ApiError } from '../../../auth/types/auth.types'
import type {
  ActualizarEstadoTrasladoRespuesta,
  PedidoTraslado,
  PedidoTrasladoDetalle,
} from '../types/traslado.types'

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

export interface ListarTrasladoParams {
  fechaInicio?: string
  fechaFin?: string
  estado?: string
  buscar?: string
}

export async function listarTraslado(
  token: string,
  params: ListarTrasladoParams,
): Promise<PedidoTraslado[]> {
  const consulta = new URLSearchParams()

  if (params.fechaInicio !== undefined && params.fechaInicio !== '') {
    consulta.set('fechaInicio', params.fechaInicio)
  }
  if (params.fechaFin !== undefined && params.fechaFin !== '') {
    consulta.set('fechaFin', params.fechaFin)
  }
  if (params.estado !== undefined && params.estado !== '') {
    consulta.set('estado', params.estado)
  }
  if (params.buscar !== undefined && params.buscar.trim() !== '') {
    consulta.set('buscar', params.buscar.trim())
  }

  const sufijo = consulta.size > 0 ? `?${consulta.toString()}` : ''

  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/traslado${sufijo}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as PedidoTraslado[]
}

export async function obtenerDetalleTraslado(
  token: string,
  idPedido: string,
): Promise<PedidoTrasladoDetalle> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/traslado/${idPedido}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 404) {
    const cuerpo = await leerJson(respuesta)
    throw new ApiError(404, extraerMensaje(cuerpo) || 'El pedido no existe.')
  }

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as PedidoTrasladoDetalle
}

export async function actualizarEstadoTraslado(
  token: string,
  idPedidos: string[],
  estadoDestino: string,
): Promise<ActualizarEstadoTrasladoRespuesta> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/traslado`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ idPedidos, estadoDestino }),
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    if (respuesta.status === 409) {
      throw new ApiError(409, extraerMensaje(cuerpo) || 'Conflicto concurrente. Intente nuevamente.')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Transición de estado no permitida.')
  }

  return (await leerJson(respuesta)) as ActualizarEstadoTrasladoRespuesta
}

export async function obtenerPdfTraslado(
  token: string,
  idPedidos: string[],
): Promise<Blob> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/traslado-pdf`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/pdf',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ idPedidos }),
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'No se pudo generar el listado PDF.')
  }

  return await respuesta.blob()
}

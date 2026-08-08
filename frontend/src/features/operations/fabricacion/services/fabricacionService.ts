import { ApiError } from '../../../auth/types/auth.types'
import type {
  CambioEstadoFabricacionRespuesta,
  PedidoFabricacion,
} from '../types/fabricacion.types'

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

export interface ListarFabricacionParams {
  fechaInicio?: string
  fechaFin?: string
  estadoFabricacion?: string
}

export async function listarFabricacion(
  token: string,
  params: ListarFabricacionParams,
): Promise<PedidoFabricacion[]> {
  const consulta = new URLSearchParams()

  if (params.fechaInicio !== undefined && params.fechaInicio !== '') {
    consulta.set('fechaInicio', params.fechaInicio)
  }
  if (params.fechaFin !== undefined && params.fechaFin !== '') {
    consulta.set('fechaFin', params.fechaFin)
  }
  if (params.estadoFabricacion !== undefined && params.estadoFabricacion !== '') {
    consulta.set('estadoFabricacion', params.estadoFabricacion)
  }

  const sufijo = consulta.size > 0 ? `?${consulta.toString()}` : ''

  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/fabricacion${sufijo}`, {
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

  return (await leerJson(respuesta)) as PedidoFabricacion[]
}

export async function obtenerDetalleFabricacion(
  token: string,
  idPedido: string,
): Promise<PedidoFabricacion> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/fabricacion/${idPedido}`, {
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

  return (await leerJson(respuesta)) as PedidoFabricacion
}

export async function cambiarEstadoFabricacion(
  token: string,
  idPedido: string,
  nuevoEstado: string,
): Promise<CambioEstadoFabricacionRespuesta> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/${idPedido}/estado-fabricacion`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ nuevoEstado }),
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 404) {
      throw new ApiError(404, extraerMensaje(cuerpo) || 'El pedido no existe.')
    }
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Transición de estado no permitida.')
  }

  return (await leerJson(respuesta)) as CambioEstadoFabricacionRespuesta
}

export async function obtenerPdfFabricacion(
  token: string,
  idPedidos: string[],
): Promise<Blob> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/fabricacion-pdf`, {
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

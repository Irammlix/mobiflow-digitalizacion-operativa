import { ApiError } from '../../../auth/types/auth.types'
import type { PedidoDetalle, PedidosPaginados } from '../types/pedido.types'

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

export interface ListarPedidosParams {
  grupoEstado?: string
  estadoPago?: string
  fechaInicio?: string
  fechaFin?: string
  buscar?: string
  pagina?: number
  tamanoPagina?: number
}

export async function listarPedidos(
  token: string,
  params: ListarPedidosParams,
): Promise<PedidosPaginados> {
  const consulta = new URLSearchParams()

  if (params.grupoEstado !== undefined && params.grupoEstado !== '') {
    consulta.set('grupoEstado', params.grupoEstado)
  }
  if (params.fechaInicio !== undefined && params.fechaInicio !== '') {
    consulta.set('fechaInicio', params.fechaInicio)
  }
  if (params.fechaFin !== undefined && params.fechaFin !== '') {
    consulta.set('fechaFin', params.fechaFin)
  }
  if (params.estadoPago !== undefined && params.estadoPago !== '') {
    consulta.set('estadoPago', params.estadoPago)
  }
  if (params.buscar !== undefined && params.buscar.trim() !== '') {
    consulta.set('buscar', params.buscar.trim())
  }
  if (params.pagina !== undefined && params.pagina > 1) {
    consulta.set('pagina', String(params.pagina))
  }
  if (params.tamanoPagina !== undefined && params.tamanoPagina !== 20) {
    consulta.set('tamanoPagina', String(params.tamanoPagina))
  }

  const sufijo = consulta.size > 0 ? `?${consulta.toString()}` : ''

  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos${sufijo}`, {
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

  return (await leerJson(respuesta)) as PedidosPaginados
}

export async function obtenerPedidoDetalle(
  token: string,
  idPedido: string,
): Promise<PedidoDetalle> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/${idPedido}`, {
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

  return (await leerJson(respuesta)) as PedidoDetalle
}

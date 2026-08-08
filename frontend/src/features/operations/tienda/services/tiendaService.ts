import { ApiError } from '../../../auth/types/auth.types'
import type { PedidoDetalle, PedidoLista } from '../../pedidos/types/pedido.types'
import type {
  EntregarPedidoTiendaRespuesta,
  ListarPedidosTiendaParams,
} from '../types/tienda.types'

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

/**
 * Servicio del perfil Tienda: usa los endpoints dedicados /api/pedidos/tienda
 * y reutiliza el endpoint de entrega del backend (PATCH .../entregar) y los
 * servicios de ventas para vendedores y pagos. Patrón de trasladoService.ts.
 */
export async function listarPedidosTienda(
  token: string,
  params: ListarPedidosTiendaParams,
): Promise<PedidoLista[]> {
  const consulta = new URLSearchParams()
  consulta.set('modoFecha', params.modoFecha)

  if (params.fechaInicio !== undefined && params.fechaInicio !== '') {
    consulta.set('fechaInicio', params.fechaInicio)
  }
  if (params.fechaFin !== undefined && params.fechaFin !== '') {
    consulta.set('fechaFin', params.fechaFin)
  }
  if (params.estadoPago !== '') {
    consulta.set('estadoPago', params.estadoPago)
  }

  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/tienda?${consulta.toString()}`, {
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

  return (await leerJson(respuesta)) as PedidoLista[]
}

export async function obtenerDetallePedidoTienda(
  token: string,
  idPedido: string,
): Promise<PedidoDetalle> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/tienda/${idPedido}`, {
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

export async function entregarPedidoTienda(
  token: string,
  idPedido: string,
  idVendedor: string,
): Promise<EntregarPedidoTiendaRespuesta> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/pedidos/${idPedido}/entregar`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ idVendedor, esDeliveryExterno: false }),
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
    if (respuesta.status === 404) {
      throw new ApiError(404, extraerMensaje(cuerpo) || 'El pedido no existe.')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Transición de estado no permitida.')
  }

  return (await leerJson(respuesta)) as EntregarPedidoTiendaRespuesta
}

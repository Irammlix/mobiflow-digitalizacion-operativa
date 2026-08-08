import type {
  ConvertirCotizacionPayload,
  CotizacionDetalle,
  CotizacionRegistrada,
  CotizacionesPaginadas,
  CrearCotizacionPayload,
  PagoVentaRegistrado,
  RegistrarPagoVentaPayload,
  RegistrarVentaPayload,
  ResumenPagosVenta,
  VentaDetalle,
  VentaRegistrada,
  VentasPaginadas,
  VendedorActivo,
} from '../types/sale.types'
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

export async function obtenerVendedoresActivos(token: string): Promise<VendedorActivo[]> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/vendedores/activos`, {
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

  const lista = await leerJson(respuesta)
  return Array.isArray(lista) ? (lista as VendedorActivo[]) : []
}

export async function buscarCotizacion(
  token: string,
  codigo: string,
): Promise<CotizacionDetalle> {
  let respuesta: Response

  try {
    respuesta = await fetch(
      `${API_URL}/api/cotizaciones/${encodeURIComponent(codigo.trim())}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      },
    )
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 404) throw new ApiError(404, 'Cotización no encontrada')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as CotizacionDetalle
}

export async function registrarVenta(
  token: string,
  payload: RegistrarVentaPayload,
): Promise<VentaRegistrada> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/ventas`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 409) {
    const cuerpo = await leerJson(respuesta)
    throw new ApiError(409, extraerMensaje(cuerpo) || 'Conflicto al registrar la venta.')
  }

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as VentaRegistrada
}

export async function convertirCotizacionAVenta(
  token: string,
  codigo: string,
  payload: ConvertirCotizacionPayload,
): Promise<VentaRegistrada> {
  let respuesta: Response

  try {
    respuesta = await fetch(
      `${API_URL}/api/cotizaciones/${encodeURIComponent(codigo.trim())}/convertir-a-venta`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      },
    )
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 409) {
    const cuerpo = await leerJson(respuesta)
    throw new ApiError(409, extraerMensaje(cuerpo) || 'La cotización ya fue convertida.')
  }
  if (respuesta.status === 404) {
    const cuerpo = await leerJson(respuesta)
    throw new ApiError(404, extraerMensaje(cuerpo) || 'Cotización no encontrada.')
  }

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as VentaRegistrada
}

export async function obtenerVentaDetalle(
  token: string,
  idVenta: string,
): Promise<VentaDetalle> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/ventas/${idVenta}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 404) throw new ApiError(404, 'Venta no encontrada')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as VentaDetalle
}

export async function obtenerPagosVenta(
  token: string,
  idVenta: string,
): Promise<ResumenPagosVenta> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/ventas/${idVenta}/pagos`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 404) throw new ApiError(404, 'Venta no encontrada')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as ResumenPagosVenta
}

export interface ListarCotizacionesParams {
  fechaInicio?: string
  fechaFin?: string
  estado?: string
  buscar?: string
  pagina?: number
  tamanoPagina?: number
}

export async function listarCotizaciones(
  token: string,
  params: ListarCotizacionesParams,
): Promise<CotizacionesPaginadas> {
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
  if (params.pagina !== undefined && params.pagina > 1) {
    consulta.set('pagina', String(params.pagina))
  }
  if (params.tamanoPagina !== undefined && params.tamanoPagina !== 20) {
    consulta.set('tamanoPagina', String(params.tamanoPagina))
  }

  const sufijo = consulta.size > 0 ? `?${consulta.toString()}` : ''

  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/cotizaciones${sufijo}`, {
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

  return (await leerJson(respuesta)) as CotizacionesPaginadas
}

export async function obtenerPdfCotizacion(
  token: string,
  codigo: string,
): Promise<Blob> {
  let respuesta: Response

  try {
    respuesta = await fetch(
      `${API_URL}/api/cotizaciones/${encodeURIComponent(codigo.trim())}/pdf`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    )
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')

  if (!respuesta.ok) {
    throw new ApiError(respuesta.status, 'No se pudo generar el PDF')
  }

  return await respuesta.blob()
}

export interface ListarVentasParams {
  fechaInicio?: string
  fechaFin?: string
  tipoComprobante?: string
  buscar?: string
  estadoPago?: string
  pagina?: number
  tamanoPagina?: number
}

export async function listarVentas(
  token: string,
  params: ListarVentasParams,
): Promise<VentasPaginadas> {
  const consulta = new URLSearchParams()

  if (params.fechaInicio !== undefined && params.fechaInicio !== '') {
    consulta.set('fechaInicio', params.fechaInicio)
  }
  if (params.fechaFin !== undefined && params.fechaFin !== '') {
    consulta.set('fechaFin', params.fechaFin)
  }
  if (params.tipoComprobante !== undefined && params.tipoComprobante !== '') {
    consulta.set('tipoComprobante', params.tipoComprobante)
  }
  if (params.buscar !== undefined && params.buscar.trim() !== '') {
    consulta.set('buscar', params.buscar.trim())
  }
  if (params.estadoPago !== undefined && params.estadoPago !== '') {
    consulta.set('estadoPago', params.estadoPago)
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
    respuesta = await fetch(`${API_URL}/api/ventas${sufijo}`, {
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

  return (await leerJson(respuesta)) as VentasPaginadas
}

export async function registrarPagoVenta(
  token: string,
  idVenta: string,
  payload: RegistrarPagoVentaPayload,
): Promise<PagoVentaRegistrado> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/ventas/${idVenta}/pagos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 404) {
    const cuerpo = await leerJson(respuesta)
    throw new ApiError(404, extraerMensaje(cuerpo) || 'La venta no existe.')
  }
  if (respuesta.status === 409) {
    const cuerpo = await leerJson(respuesta)
    throw new ApiError(409, extraerMensaje(cuerpo) || 'El pago no se pudo registrar. Intente nuevamente.')
  }

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as PagoVentaRegistrado
}

export async function obtenerPdfVenta(
  token: string,
  idVenta: string,
): Promise<Blob> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/ventas/${idVenta}/pdf`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')

  if (!respuesta.ok) {
    throw new ApiError(respuesta.status, 'No se pudo generar el PDF')
  }

  return await respuesta.blob()
}

export async function crearCotizacion(
  token: string,
  payload: CrearCotizacionPayload,
): Promise<CotizacionRegistrada> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/cotizaciones`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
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

  return (await leerJson(respuesta)) as CotizacionRegistrada
}

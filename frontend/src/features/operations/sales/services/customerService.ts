import type {
  ActualizarContactoClienteRequest,
  ClienteCoincidencia,
  ClienteEncontrado,
  ClientesPaginados,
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

export interface ListarClientesParams {
  buscar?: string
  tipoDocumento?: string
  pagina?: number
  tamanoPagina?: number
}

export async function listarClientes(
  token: string,
  params: ListarClientesParams,
): Promise<ClientesPaginados> {
  const consulta = new URLSearchParams()

  if (params.buscar !== undefined && params.buscar.trim() !== '') {
    consulta.set('buscar', params.buscar.trim())
  }
  if (params.tipoDocumento !== undefined && params.tipoDocumento !== '') {
    consulta.set('tipoDocumento', params.tipoDocumento)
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
    respuesta = await fetch(`${API_URL}/api/clientes${sufijo}`, {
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

  return (await leerJson(respuesta)) as ClientesPaginados
}

export async function buscarCliente(
  token: string,
  tipoDocumento: string,
  numeroDocumento: string,
): Promise<ClienteEncontrado> {
  let respuesta: Response

  const consulta = new URLSearchParams({
    tipoDocumento,
    numeroDocumento,
  })

  try {
    respuesta = await fetch(`${API_URL}/api/clientes/buscar?${consulta.toString()}`, {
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

  if (respuesta.status === 404) {
    throw new ApiError(404, 'Cliente no registrado')
  }

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as ClienteEncontrado
}

export async function buscarCoincidenciasCliente(
  token: string,
  celular: string,
  correo: string,
): Promise<ClienteCoincidencia[]> {
  let respuesta: Response

  const consulta = new URLSearchParams()
  if (celular.trim() !== '') consulta.set('celular', celular.trim())
  if (correo.trim() !== '') consulta.set('correo', correo.trim())

  try {
    respuesta = await fetch(
      `${API_URL}/api/clientes/posibles-coincidencias?${consulta.toString()}`,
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
  return Array.isArray(lista) ? (lista as ClienteCoincidencia[]) : []
}

export async function actualizarContactoCliente(
  token: string,
  idCliente: string,
  datos: ActualizarContactoClienteRequest,
): Promise<ClienteEncontrado> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/clientes/${idCliente}/contacto`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(datos),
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

  return (await leerJson(respuesta)) as ClienteEncontrado
}

export interface CrearClienteDatos {
  tipoDocumento: string
  numeroDocumento: string | null
  nombre: string
  celular?: string
  correo?: string
  tipoCliente: string
}

export async function crearCliente(
  token: string,
  datos: CrearClienteDatos,
): Promise<ClienteEncontrado> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/clientes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(datos),
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 409) throw new ApiError(409, 'El documento ya está registrado.')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as ClienteEncontrado
}

export async function obtenerCliente(
  token: string,
  idCliente: string,
): Promise<ClienteEncontrado> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/clientes/${idCliente}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 404) throw new ApiError(404, 'Cliente no encontrado')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as ClienteEncontrado
}

export async function obtenerClienteGenerico(token: string): Promise<ClienteEncontrado> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/clientes/generico`, {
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

  return (await leerJson(respuesta)) as ClienteEncontrado
}

export async function completarDocumentoCliente(
  token: string,
  idCliente: string,
  datos: { tipoDocumento: string; numeroDocumento: string },
): Promise<ClienteEncontrado> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}/api/clientes/${idCliente}/completar-documento`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(datos),
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (respuesta.status === 401) throw new ApiError(401, 'Sesión no autorizada')
  if (respuesta.status === 409) throw new ApiError(409, 'El documento ya pertenece a otro cliente.')

  if (!respuesta.ok) {
    const cuerpo = await leerJson(respuesta)
    if (respuesta.status === 403) {
      throw new ApiError(403, extraerMensaje(cuerpo) || 'No tienes permisos para esta acción')
    }
    throw new ApiError(respuesta.status, extraerMensaje(cuerpo) || 'Solicitud inválida')
  }

  return (await leerJson(respuesta)) as ClienteEncontrado
}

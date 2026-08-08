import type { AccessType, LoginRequest, LoginResponse } from '../types/auth.types'
import { ApiError } from '../types/auth.types'

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

function endpointPara(tipoAcceso: AccessType): string {
  return tipoAcceso === 'tienda' ? '/api/auth/login-tienda' : '/api/auth/login-individual'
}

function extraerMensaje(cuerpo: unknown): string {
  if (typeof cuerpo !== 'object' || cuerpo === null) return ''
  const mensaje = (cuerpo as { mensaje?: unknown }).mensaje
  return typeof mensaje === 'string' ? mensaje : ''
}

function mensajeDeError(status: number, cuerpo: unknown): string {
  const mensajeBackend = extraerMensaje(cuerpo)

  if (status === 401) return 'Usuario o contraseña incorrectos'
  if (status === 403) return mensajeBackend || 'No puedes ingresar en este momento'
  if (status >= 400 && status < 500) return mensajeBackend || 'Solicitud inválida'
  return 'Ocurrió un error en el servidor'
}

export async function login(
  tipoAcceso: AccessType,
  request: LoginRequest,
): Promise<LoginResponse> {
  let respuesta: Response

  try {
    respuesta = await fetch(`${API_URL}${endpointPara(tipoAcceso)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  let cuerpo: unknown = null
  if (respuesta.status !== 204) {
    try {
      cuerpo = await respuesta.json()
    } catch {
      cuerpo = null
    }
  }

  if (!respuesta.ok) {
    throw new ApiError(respuesta.status, mensajeDeError(respuesta.status, cuerpo))
  }

  return cuerpo as LoginResponse
}

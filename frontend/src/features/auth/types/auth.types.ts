export type AccessType = 'tienda' | 'personal'

export interface LoginRequest {
  usuario: string
  password: string
}

export interface LoginResponse {
  mensaje: string
  tipoAcceso: string
  token: string
  expiraEn: string
  nombreCompleto: string
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

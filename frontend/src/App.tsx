import { useEffect, useState } from 'react'
import type { LoginResponse } from './features/auth/types/auth.types'
import LoginPage from './features/auth/pages/LoginPage'
import { AppLayout } from './layouts/AppLayout'
import './App.css'

const CLAVE_SESION = 'mobiflow_sesion'

function sesionVigente(valor: unknown): LoginResponse | null {
  if (typeof valor !== 'object' || valor === null) return null
  const posible = valor as Partial<LoginResponse>

  if (typeof posible.token !== 'string' || posible.token === '') return null
  if (typeof posible.tipoAcceso !== 'string' || posible.tipoAcceso === '') return null
  if (typeof posible.expiraEn !== 'string') return null

  const expiracion = Date.parse(posible.expiraEn)
  if (Number.isNaN(expiracion) || expiracion <= Date.now()) return null

  return {
    mensaje: typeof posible.mensaje === 'string' ? posible.mensaje : '',
    tipoAcceso: posible.tipoAcceso,
    token: posible.token,
    expiraEn: posible.expiraEn,
    nombreCompleto: typeof posible.nombreCompleto === 'string' ? posible.nombreCompleto : '',
  }
}

function App() {
  const [sesion, setSesion] = useState<LoginResponse | null>(() => {
    try {
      const guardada = sessionStorage.getItem(CLAVE_SESION)
      if (!guardada) return null
      return sesionVigente(JSON.parse(guardada))
    } catch {
      return null
    }
  })

  useEffect(() => {
    if (sesion === null) {
      sessionStorage.removeItem(CLAVE_SESION)
      return
    }
    sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion))
  }, [sesion])

  const cerrarSesion = () => setSesion(null)

  if (sesion !== null) {
    return (
      <AppLayout
        tipoAcceso={sesion.tipoAcceso}
        nombreCompleto={sesion.nombreCompleto}
        token={sesion.token}
        onCerrarSesion={cerrarSesion}
      />
    )
  }

  return <LoginPage onLoginCorrecto={setSesion} />
}

export default App

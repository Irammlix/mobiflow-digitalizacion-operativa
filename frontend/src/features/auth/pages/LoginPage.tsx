import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import isotipo from '../../../assets/brand/isotipo-mobiflow.svg'
import nombre from '../../../assets/brand/nombre-mobiflow.svg'
import type { AccessType, LoginResponse } from '../types/auth.types'
import { ApiError } from '../types/auth.types'
import { login } from '../services/authService'
import { AccessOption, IconoPersonal, IconoTienda } from '../components/AccessOption'
import { PasswordField } from '../components/PasswordField'

interface ErroresLogin {
  usuario?: string
  password?: string
}

interface LoginPageProps {
  onLoginCorrecto: (respuesta: LoginResponse) => void
}

function LoginPage({ onLoginCorrecto }: LoginPageProps) {
  const [paso, setPaso] = useState<'seleccion' | 'login'>('seleccion')
  const [tipoAcceso, setTipoAcceso] = useState<AccessType | null>(null)
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [mostrarPassword, setMostrarPassword] = useState(false)
  const [errores, setErrores] = useState<ErroresLogin>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const usuarioRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  const seleccionarAcceso = (tipo: AccessType) => {
    setTipoAcceso(tipo)
    setErrores({})
    setErrorGeneral(null)
    setPaso('login')
  }

  const volver = () => {
    setPaso('seleccion')
    setTipoAcceso(null)
    setUsuario('')
    setPassword('')
    setMostrarPassword(false)
    setErrores({})
    setErrorGeneral(null)
  }

  const manejarEnvio = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (cargando || tipoAcceso === null) return

    const nuevosErrores: ErroresLogin = {}
    if (usuario.trim() === '') nuevosErrores.usuario = 'Ingresa tu usuario'
    if (password === '') nuevosErrores.password = 'Ingresa tu contraseña'

    setErrores(nuevosErrores)
    setErrorGeneral(null)

    if (nuevosErrores.usuario) {
      usuarioRef.current?.focus()
      return
    }
    if (nuevosErrores.password) {
      passwordRef.current?.focus()
      return
    }

    setCargando(true)
    try {
      const respuesta = await login(tipoAcceso, { usuario, password })
      onLoginCorrecto(respuesta)
    } catch (err) {
      setErrorGeneral(
        err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor',
      )
    } finally {
      setCargando(false)
    }
  }

  const esTienda = tipoAcceso === 'tienda'

  return (
    <div className="login">
      <div className="login-tarjeta">
        {paso === 'seleccion' ? (
          <>
            <img className="login-isotipo" src={isotipo} alt="MobiFlow" />
            <h1 className="login-titulo">Bienvenido a MobiFlow</h1>
            <p className="login-subtitulo">Selecciona cómo deseas ingresar</p>
            <div className="access-options">
              <AccessOption
                icono={<IconoTienda />}
                titulo="Tienda"
                subtitulo="Atención comercial"
                onSeleccionar={() => seleccionarAcceso('tienda')}
              />
              <AccessOption
                icono={<IconoPersonal />}
                titulo="Personal"
                subtitulo="Administrador, Fabricador o Chofer"
                onSeleccionar={() => seleccionarAcceso('personal')}
              />
            </div>
          </>
        ) : (
          <form className="login-form" onSubmit={manejarEnvio} noValidate>
            <header className="login-form__cabecera">
              <img className="login-logo" src={nombre} alt="MobiFlow" />
              <h1 className="login-titulo">{esTienda ? 'Acceso de Tienda' : 'Acceso del personal'}</h1>
              <p className="login-subtitulo">
                {esTienda ? 'Ingresa las credenciales de la tienda' : 'Ingresa tus credenciales personales'}
              </p>
            </header>

            <div className="field">
              <label htmlFor="usuario">Usuario</label>
              <input
                id="usuario"
                ref={usuarioRef}
                type="text"
                value={usuario}
                disabled={cargando}
                onChange={(e) => setUsuario(e.target.value)}
                aria-invalid={errores.usuario ? true : undefined}
                aria-describedby={errores.usuario ? 'error-usuario' : undefined}
                autoComplete="username"
              />
              {errores.usuario && (
                <p id="error-usuario" className="field-error" role="alert">
                  {errores.usuario}
                </p>
              )}
            </div>

            <PasswordField
              valor={password}
              visible={mostrarPassword}
              error={errores.password}
              deshabilitado={cargando}
              inputRef={passwordRef}
              onCambio={setPassword}
              onAlternar={() => setMostrarPassword((v) => !v)}
            />

            {errorGeneral && (
              <p className="mensaje mensaje--error" role="alert">
                {errorGeneral}
              </p>
            )}

            <button type="submit" className="btn btn--primario" disabled={cargando}>
              {cargando ? 'Ingresando...' : 'Iniciar sesión'}
            </button>
            <button type="button" className="btn btn--secundario" onClick={volver} disabled={cargando}>
              Volver
            </button>
            <button type="button" className="ayuda">
              ¿Necesitas ayuda?
            </button>
            <p className="login-horario">Horario operativo: 9:00 a. m. - 8:00 p. m.</p>
          </form>
        )}
      </div>
    </div>
  )
}

export default LoginPage

import type { RefObject } from 'react'

export interface PasswordFieldProps {
  valor: string
  visible: boolean
  error: string | undefined
  deshabilitado: boolean
  inputRef: RefObject<HTMLInputElement | null>
  onCambio: (valor: string) => void
  onAlternar: () => void
}

export function PasswordField({
  valor,
  visible,
  error,
  deshabilitado,
  inputRef,
  onCambio,
  onAlternar,
}: PasswordFieldProps) {
  return (
    <div className="field">
      <label htmlFor="password">Contraseña</label>
      <div className="password-wrap">
        <input
          id="password"
          ref={inputRef}
          type={visible ? 'text' : 'password'}
          value={valor}
          disabled={deshabilitado}
          onChange={(e) => onCambio(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'error-password' : undefined}
          autoComplete="current-password"
        />
        <button
          type="button"
          className="password-toggle"
          disabled={deshabilitado}
          onClick={onAlternar}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
          <svg className="password-toggle__icono" viewBox="0 0 24 24" aria-hidden="true">
            {visible ? (
              <>
                <path
                  d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </>
            ) : (
              <>
                <path
                  d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M1 1l22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </>
            )}
          </svg>
        </button>
      </div>
      {error && (
        <p id="error-password" className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

import type { ReactNode } from 'react'

export function IconoTienda() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M8 20h32l-4-8H12l-4 8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M12 20v18h24V20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M19 38v-9h10v9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function IconoPersonal() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="18" cy="15" r="5.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path
        d="M10 34v-2.5a8 8 0 0 1 16 0V34"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="34" cy="17" r="4.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path
        d="M28.5 34v-2a6 6 0 0 1 11 0v2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

export interface AccessOptionProps {
  icono: ReactNode
  titulo: string
  subtitulo: string
  onSeleccionar: () => void
}

export function AccessOption({ icono, titulo, subtitulo, onSeleccionar }: AccessOptionProps) {
  return (
    <button type="button" className="access-option" onClick={onSeleccionar}>
      <span className="access-option__icono">{icono}</span>
      <span className="access-option__texto">
        <span className="access-option__titulo">{titulo}</span>
        <span className="access-option__subtitulo">{subtitulo}</span>
      </span>
      <svg className="access-option__flecha" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M6 3l5 5-5 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}

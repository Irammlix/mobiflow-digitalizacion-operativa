import type { ReactNode } from 'react'

function IconoBase({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

export function IconoGrafico() {
  return (
    <IconoBase>
      <path d="M4 20h16" />
      <path d="M8 20v-6" strokeWidth="3" />
      <path d="M13 20v-10" strokeWidth="3" />
      <path d="M18 20v-3" strokeWidth="3" />
    </IconoBase>
  )
}

export function IconoBilletera() {
  return (
    <IconoBase>
      <path d="M4 7h13a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7Z" />
      <path d="M4 10h11a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2H4" />
      <circle cx="17" cy="13" r="1" fill="currentColor" stroke="none" />
    </IconoBase>
  )
}

export function IconoReloj() {
  return (
    <IconoBase>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </IconoBase>
  )
}

export function IconoCarrito() {
  return (
    <IconoBase>
      <circle cx="9" cy="20" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="17" cy="20" r="1.4" fill="currentColor" stroke="none" />
      <path d="M3 4h2l2.4 12h9.2L20 8H6" />
    </IconoBase>
  )
}

export function IconoDocumento() {
  return (
    <IconoBase>
      <path d="M6 3h7l5 5v13H6V3Z" />
      <path d="M13 3v5h5" />
      <path d="M9 13h6M9 17h6" />
    </IconoBase>
  )
}

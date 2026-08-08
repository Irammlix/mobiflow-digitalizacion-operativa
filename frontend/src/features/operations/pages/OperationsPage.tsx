import { useState } from 'react'
import type { ReactNode } from 'react'
import { IconoCarrito, IconoDocumento } from '../../dashboard/components/icons'
import { NewSalePage } from '../sales/pages/NewSalePage'
import { NewQuotePage } from '../sales/pages/NewQuotePage'
import { CotizacionesRegistradasPage } from '../cotizaciones/pages/CotizacionesRegistradasPage'
import { VentasRegistradasPage } from '../ventas/pages/VentasRegistradasPage'
import { ClientesPage } from '../clientes/pages/ClientesPage'
import { guardarNavegacion, leerNavegacion } from '../../../lib/navigationState'
import '../OperationsPage.css'

interface OperationsPageProps {
  tipoAcceso: string
  nombreCompleto: string
  token: string
  onCerrarSesion: () => void
}

interface TarjetaOperacion {
  nombre: string
  texto: string
  color: string
  fondo: string
  Icono: () => ReactNode
}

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

function IconoPersona() {
  return (
    <IconoBase>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </IconoBase>
  )
}

function IconoLista() {
  return (
    <IconoBase>
      <path d="M8 6h13" />
      <path d="M8 12h13" />
      <path d="M8 18h13" />
      <path d="M3 6h.01" />
      <path d="M3 12h.01" />
      <path d="M3 18h.01" />
    </IconoBase>
  )
}

function IconoCarpeta() {
  return (
    <IconoBase>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
    </IconoBase>
  )
}

function IconoFlecha() {
  return (
    <IconoBase>
      <path d="m9 6 6 6-6 6" />
    </IconoBase>
  )
}

const TARJETAS: TarjetaOperacion[] = [
  {
    nombre: 'Nueva venta',
    texto: 'Registra una venta y su pago inicial',
    color: '#E30613',
    fondo: 'rgb(227 6 19 / 0.08)',
    Icono: IconoCarrito,
  },
  {
    nombre: 'Nueva cotización',
    texto: 'Prepara una propuesta para un cliente',
    color: '#2563EB',
    fondo: 'rgb(37 99 235 / 0.08)',
    Icono: IconoDocumento,
  },
  {
    nombre: 'Clientes',
    texto: 'Busca y registra clientes',
    color: '#7C3AED',
    fondo: 'rgb(124 58 237 / 0.08)',
    Icono: IconoPersona,
  },
  {
    nombre: 'Ventas registradas',
    texto: 'Consulta el historial de ventas',
    color: '#16A34A',
    fondo: 'rgb(22 163 74 / 0.08)',
    Icono: IconoLista,
  },
  {
    nombre: 'Cotizaciones registradas',
    texto: 'Consulta el historial y estados de cotizaciones',
    color: '#D97706',
    fondo: 'rgb(217 119 6 / 0.08)',
    Icono: IconoCarpeta,
  },
]

/** Vistas que representan formularios y, por seguridad, no se restauran al recargar. */
function vistaPersistible(vista: string | null): string | undefined {
  if (vista === 'Nueva venta' || vista === 'Nueva cotización') return undefined
  return vista ?? undefined
}

export function OperationsPage({
  tipoAcceso,
  nombreCompleto,
  token,
  onCerrarSesion,
}: OperationsPageProps) {
  const [vista, setVista] = useState<string | null>(() => {
    const estado = leerNavegacion()
    if (estado?.seccion !== 'Operaciones') return null
    const v = estado.vista
    return v === 'Clientes' || v === 'Ventas registradas' || v === 'Cotizaciones registradas'
      ? v
      : null
  })

  const navegar = (v: string | null) => {
    setVista(v)
    guardarNavegacion({ seccion: 'Operaciones', vista: vistaPersistible(v) })
  }

  if (vista === 'Nueva venta') {
    return (
      <NewSalePage
        tipoAcceso={tipoAcceso}
        token={token}
        onVolver={() => navegar(null)}
        onCerrarSesion={onCerrarSesion}
      />
    )
  }

  if (vista === 'Nueva cotización') {
    return (
      <NewQuotePage
        tipoAcceso={tipoAcceso}
        nombreCompleto={nombreCompleto}
        token={token}
        onVolver={() => navegar(null)}
        onCerrarSesion={onCerrarSesion}
      />
    )
  }

  if (vista === 'Ventas registradas') {
    return (
      <VentasRegistradasPage
        token={token}
        onVolver={() => navegar(null)}
        onCerrarSesion={onCerrarSesion}
      />
    )
  }

  if (vista === 'Cotizaciones registradas') {
    return (
      <CotizacionesRegistradasPage
        token={token}
        onVolver={() => navegar(null)}
        onCerrarSesion={onCerrarSesion}
      />
    )
  }

  if (vista === 'Clientes') {
    return (
      <ClientesPage
        token={token}
        onVolver={() => navegar(null)}
        onCerrarSesion={onCerrarSesion}
      />
    )
  }

  if (vista !== null) {
    return (
      <div className="operaciones">
        <div className="operaciones__provisional">
          <h2 className="operaciones__provisional-titulo">{vista}</h2>
          <p className="operaciones__provisional-texto">
            Esta sección está lista para continuar su implementación
          </p>
          <button
            type="button"
            className="operaciones__boton-volver"
            onClick={() => navegar(null)}
          >
            Volver a Operaciones
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="operaciones">
      <header className="operaciones__encabezado">
        <h2 className="operaciones__titulo">Operaciones</h2>
        <p className="operaciones__subtitulo">Gestiona clientes, cotizaciones y ventas</p>
      </header>

      <div className="operaciones__grid">
        {TARJETAS.map((tarjeta) => {
          const Icono = tarjeta.Icono
          return (
            <button
              key={tarjeta.nombre}
              type="button"
              className="operaciones-tarjeta"
              onClick={() => navegar(tarjeta.nombre)}
            >
              <span
                className="operaciones-tarjeta__icono"
                style={{ color: tarjeta.color, backgroundColor: tarjeta.fondo }}
                aria-hidden="true"
              >
                <Icono />
              </span>
              <span className="operaciones-tarjeta__contenido">
                <span className="operaciones-tarjeta__titulo">{tarjeta.nombre}</span>
                <span className="operaciones-tarjeta__texto">{tarjeta.texto}</span>
              </span>
              <span className="operaciones-tarjeta__flecha" aria-hidden="true">
                <IconoFlecha />
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

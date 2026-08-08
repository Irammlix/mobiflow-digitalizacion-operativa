import { useState } from 'react'
import type { ReactNode } from 'react'
import { IconoCarrito, IconoDocumento } from '../../../dashboard/components/icons'
import { NewSalePage } from '../../sales/pages/NewSalePage'
import { NewQuotePage } from '../../sales/pages/NewQuotePage'
import { guardarNavegacion } from '../../../../lib/navigationState'
import '../../OperationsPage.css'

interface OperacionesTiendaPageProps {
  tipoAcceso: string
  nombreCompleto: string
  token: string
  onCerrarSesion: () => void
}

type VistaOperaciones = 'inicio' | 'nueva-venta' | 'nueva-cotizacion'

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

function IconoFlecha() {
  return (
    <IconoBase>
      <path d="m9 6 6 6-6 6" />
    </IconoBase>
  )
}

const TARJETAS = [
  {
    nombre: 'Nueva venta',
    texto: 'Registra una venta y su pago inicial',
    color: '#E30613',
    fondo: 'rgb(227 6 19 / 0.08)',
    Icono: IconoCarrito,
    vista: 'nueva-venta' as VistaOperaciones,
  },
  {
    nombre: 'Nueva cotización',
    texto: 'Prepara una propuesta para un cliente',
    color: '#2563EB',
    fondo: 'rgb(37 99 235 / 0.08)',
    Icono: IconoDocumento,
    vista: 'nueva-cotizacion' as VistaOperaciones,
  },
]

/**
 * Hub del perfil Tienda. Los formularios de venta y cotización ya manejan la
 * selección del vendedor activo y la búsqueda/creación de clientes; aquí solo
 * se navega entre ellos. Las vistas de formulario no se restauran al recargar.
 */
export function OperacionesTiendaPage({
  tipoAcceso,
  nombreCompleto,
  token,
  onCerrarSesion,
}: OperacionesTiendaPageProps) {
  const [vista, setVista] = useState<VistaOperaciones>('inicio')

  const navegar = (v: VistaOperaciones) => {
    setVista(v)
    guardarNavegacion({ seccion: 'Operaciones' })
  }

  if (vista === 'nueva-venta') {
    return (
      <NewSalePage
        tipoAcceso={tipoAcceso}
        token={token}
        onVolver={() => navegar('inicio')}
        onCerrarSesion={onCerrarSesion}
      />
    )
  }

  if (vista === 'nueva-cotizacion') {
    return (
      <NewQuotePage
        tipoAcceso={tipoAcceso}
        nombreCompleto={nombreCompleto}
        token={token}
        onVolver={() => navegar('inicio')}
        onCerrarSesion={onCerrarSesion}
      />
    )
  }

  return (
    <div className="operaciones">
      <header className="operaciones__encabezado">
        <h2 className="operaciones__titulo">Operaciones</h2>
        <p className="operaciones__subtitulo">Registra ventas y cotizaciones</p>
      </header>

      <div className="operaciones__grid">
        {TARJETAS.map((tarjeta) => {
          const Icono = tarjeta.Icono
          return (
            <button
              key={tarjeta.nombre}
              type="button"
              className="operaciones-tarjeta"
              onClick={() => navegar(tarjeta.vista)}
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

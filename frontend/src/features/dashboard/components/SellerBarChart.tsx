import type { ReactNode } from 'react'
import type { VendedorDestacado } from '../types/dashboard.types'
import { mayusculas, soles } from '../utils/format'

interface SellerBarChartProps {
  titulo: string
  subtitulo: string
  lista: VendedorDestacado[]
  modo: 'ventas' | 'monto'
  color: string
  icono: ReactNode
}

function abreviar(nombre: string): string {
  if (nombre.length <= 9) return nombre
  return `${nombre.slice(0, 8).trimEnd()}…`
}

function abreviarMonto(monto: number): string {
  if (monto >= 1_000_000) return `S/ ${(monto / 1_000_000).toFixed(1)} M`
  if (monto >= 1_000) return `S/ ${(monto / 1_000).toFixed(1)} mil`
  return `S/ ${Math.round(monto)}`
}

export function SellerBarChart({ titulo, subtitulo, lista, modo, color, icono }: SellerBarChartProps) {
  if (lista.length === 0) {
    return (
      <section className="seller-chart">
        <header className="seller-chart__cabecera">
          <h3 className="seller-chart__titulo">{titulo}</h3>
          <p className="seller-chart__subtitulo">{subtitulo}</p>
        </header>
        <p className="seller-chart__vacio">Sin ventas registradas en el periodo</p>
      </section>
    )
  }

  if (lista.length === 1) {
    const v = lista[0]
    const valorTexto = modo === 'ventas' ? String(v.cantidadVentas) : soles(v.montoTotalVendido)
    const secundario = modo === 'ventas' ? 'ventas realizadas' : 'monto acumulado'
    const tituloSolo = modo === 'ventas' ? 'Más ventas realizadas' : 'Mayor monto vendido'

    return (
      <section className="seller-card" style={{ background: `${color}0A` }}>
        <header className="seller-card__cabecera">
          <span className="seller-card__icono" style={{ color, background: `${color}1A` }}>
            {icono}
          </span>
          <h3 className="seller-card__titulo">{tituloSolo}</h3>
        </header>
        <div className="seller-card__contenido">
          <span className="seller-card__nombre">{mayusculas(v.nombreCompleto)}</span>
          <span className="seller-card__valor">{valorTexto}</span>
          <span className="seller-card__secundario">{secundario}</span>
        </div>
        <p className="seller-card__nota">Único vendedor con ventas en el periodo</p>
      </section>
    )
  }

  const barras = lista.map((v) => {
    const valor = modo === 'ventas' ? v.cantidadVentas : v.montoTotalVendido
    return {
      nombre: mayusculas(v.nombreCompleto),
      valor,
      etiqueta:
        modo === 'ventas' ? String(v.cantidadVentas) : abreviarMonto(v.montoTotalVendido),
      textoCompleto: modo === 'ventas' ? String(v.cantidadVentas) : soles(v.montoTotalVendido),
    }
  })

  const maximo = Math.max(...barras.map((b) => b.valor), 1)
  const slot = 72
  const margen = 30
  const ancho = barras.length * slot + margen * 2
  const alto = 165
  const baseY = 138
  const topY = 34
  const altoPlot = baseY - topY

  return (
    <section className="seller-chart">
      <header className="seller-chart__cabecera">
        <h3 className="seller-chart__titulo">{titulo}</h3>
        <p className="seller-chart__subtitulo">{subtitulo}</p>
      </header>
      <svg
        className="seller-chart__svg"
        viewBox={`0 0 ${ancho} ${alto}`}
        role="img"
        aria-label={`${titulo}. ${barras.map((b) => `${b.nombre}: ${b.textoCompleto}`).join(', ')}`}
      >
        {[0, 0.5, 1].map((fraccion) => {
          const y = baseY - altoPlot * fraccion
          return (
            <line
              key={fraccion}
              x1={margen - 8}
              y1={y}
              x2={ancho - margen + 8}
              y2={y}
              className="seller-chart__referencia"
            />
          )
        })}
        {barras.map((b, i) => {
          const centroX = margen + i * slot + slot / 2
          const altura = (b.valor / maximo) * altoPlot
          const yBarra = baseY - altura

          return (
            <g key={b.nombre}>
              <title>{`${b.nombre}: ${b.textoCompleto}`}</title>
              <text x={centroX} y={yBarra - 8} textAnchor="middle" className="seller-chart__valor">
                {b.etiqueta}
              </text>
              <rect
                x={centroX - slot * 0.22}
                y={yBarra}
                width={slot * 0.44}
                height={altura}
                rx={3}
                fill={color}
              />
              <text x={centroX} y={baseY + 16} textAnchor="middle" className="seller-chart__nombre">
                {abreviar(b.nombre)}
              </text>
            </g>
          )
        })}
      </svg>
    </section>
  )
}

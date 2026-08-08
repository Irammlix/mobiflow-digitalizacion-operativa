import type { ReactNode } from 'react'

interface MetricCardProps {
  icono: ReactNode
  etiqueta: string
  valor: string
  color: string
}

export function MetricCard({ icono, etiqueta, valor, color }: MetricCardProps) {
  return (
    <article className="metric-card">
      <span className="metric-card__icono" style={{ color, background: `${color}1A` }}>
        {icono}
      </span>
      <div className="metric-card__texto">
        <span className="metric-card__etiqueta">{etiqueta}</span>
        <span className="metric-card__valor">{valor}</span>
      </div>
    </article>
  )
}

import { soles } from '../utils/format'

export interface MetodoCobro {
  nombre: string
  valor: number
  color: string
}

interface PaymentDonutChartProps {
  metodos: MetodoCobro[]
  total: number
}

export function PaymentDonutChart({ metodos, total }: PaymentDonutChartProps) {
  let fondo = 'conic-gradient(#e4e4e7 0deg 360deg)'

  if (total > 0) {
    let acumulado = 0
    const tramos = metodos.map((m) => {
      const desde = (acumulado / total) * 360
      acumulado += m.valor
      const hasta = (acumulado / total) * 360
      return `${m.color} ${desde}deg ${hasta}deg`
    })
    fondo = `conic-gradient(${tramos.join(',')})`
  }

  const totalTexto = soles(total)
  const largo = totalTexto.length > 12

  return (
    <div className="pago-donut">
      <div
        className="pago-donut__grafico"
        style={{ background: fondo }}
        role="img"
        aria-label="Gráfico de cobros por método de pago"
      >
        <div className="pago-donut__centro">
          <span
            className={`pago-donut__centro-valor${largo ? ' pago-donut__centro-valor--largo' : ''}`}
          >
            {totalTexto}
          </span>
          <span className="pago-donut__centro-titulo">Total cobrado</span>
        </div>
      </div>
      <ul className="pago-donut__leyenda">
        {metodos.map((m) => {
          const porcentaje = total > 0 ? Math.round((m.valor / total) * 100) : 0

          return (
            <li key={m.nombre} className="pago-donut__item">
              <span className="pago-donut__punto" style={{ background: m.color }} />
              <span className="pago-donut__nombre">{m.nombre}</span>
              <span className="pago-donut__monto">{soles(m.valor)}</span>
              <span className="pago-donut__porcentaje">{porcentaje}%</span>
            </li>
          )
        })}
      </ul>
      {total === 0 && <p className="pago-donut__vacio">Sin cobros registrados</p>}
    </div>
  )
}

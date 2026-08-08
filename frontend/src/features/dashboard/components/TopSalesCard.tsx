import type { VentaReporte } from '../types/dashboard.types'
import { claseComprobante, fechaCorta, mayusculas, nombreComprobante, soles } from '../utils/format'

interface TopSalesCardProps {
  ventas: VentaReporte[]
}

export function TopSalesCard({ ventas }: TopSalesCardProps) {
  return (
    <section className="top-sales">
      <h3 className="top-sales__titulo">Top 5 ventas</h3>
      {ventas.length === 0 ? (
        <p className="top-sales__vacio">Sin ventas registradas</p>
      ) : (
        <ol className="top-sales__lista">
          {ventas.map((v, indice) => (
            <li key={v.idVenta} className="top-sales__item">
              <span className="top-sales__posicion">{indice + 1}</span>
              <div className="top-sales__info">
                <span className="top-sales__monto">{soles(v.montoTotal)}</span>
                <span className="top-sales__cliente">{mayusculas(v.nombreCliente)}</span>
                <span className="top-sales__vendedor">Vendido por {mayusculas(v.nombreVendedor)}</span>
                <span className="top-sales__fecha">{fechaCorta(v.fechaRegistro)}</span>
                <span
                  className={`top-sales__comprobante top-sales__comprobante--${claseComprobante(v.tipoComprobante)}`}
                >
                  {nombreComprobante(v.tipoComprobante)}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

import { useCallback, useEffect, useState } from 'react'
import type {
  ReporteVentasDetallado,
  ResumenVendedores,
  ResumenVentasYCobros,
  VendedorDestacado,
  VentaReporte,
} from '../types/dashboard.types'
import { ApiError } from '../../auth/types/auth.types'
import {
  obtenerResumenVentas,
  obtenerVendedores,
  obtenerVentasDetallado,
} from '../services/dashboardService'
import { MetricCard } from '../components/MetricCard'
import { SellerBarChart } from '../components/SellerBarChart'
import { PaymentDonutChart } from '../components/PaymentDonutChart'
import { TopSalesCard } from '../components/TopSalesCard'
import {
  IconoBilletera,
  IconoCarrito,
  IconoDocumento,
  IconoGrafico,
  IconoReloj,
} from '../components/icons'
import { soles } from '../utils/format'
import '../DashboardPage.css'

interface DashboardPageProps {
  token: string
  onCerrarSesion: () => void
}

function partesLima(): { anio: string; mes: string; dia: string } {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())

  const obtener = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? ''

  return { anio: obtener('year'), mes: obtener('month'), dia: obtener('day') }
}

function hoyLimaISO(): string {
  const p = partesLima()
  return `${p.anio}-${p.mes}-${p.dia}`
}

function primerDiaMesLimaISO(): string {
  const p = partesLima()
  return `${p.anio}-${p.mes}-01`
}

export function DashboardPage({ token, onCerrarSesion }: DashboardPageProps) {
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [resumen, setResumen] = useState<ResumenVentasYCobros | null>(null)
  const [vendedores, setVendedores] = useState<ResumenVendedores | null>(null)
  const [detallado, setDetallado] = useState<ReporteVentasDetallado | null>(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)

    const fechaHoy = hoyLimaISO()
    const primerDia = primerDiaMesLimaISO()

    try {
      const [re, ve, de] = await Promise.all([
        obtenerResumenVentas(token, primerDia, fechaHoy),
        obtenerVendedores(token, primerDia, fechaHoy),
        obtenerVentasDetallado(token, primerDia, fechaHoy),
      ])
      setResumen(re)
      setVendedores(ve)
      setDetallado(de)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.status === 403) {
        setError(err.message)
      } else {
        setError('No se pudo cargar la información del Dashboard')
      }
    } finally {
      setCargando(false)
    }
  }, [token, onCerrarSesion])

  useEffect(() => {
    cargar()
  }, [cargar])

  const ventas = resumen?.ventas ?? {
    cantidadVentas: 0,
    montoTotalVendido: 0,
    promedioPorVenta: 0,
    unidadesVendidas: 0,
  }
  const cobros = resumen?.cobros ?? {
    totalCobrado: 0,
    efectivo: 0,
    yapeQr: 0,
    pos: 0,
    transferencia: 0,
    vueltoEntregado: 0,
  }

  const porVentas: VendedorDestacado[] = [...(vendedores?.vendedores ?? [])]
    .sort((a, b) => b.cantidadVentas - a.cantidadVentas)
    .slice(0, 5)

  const porMonto: VendedorDestacado[] = [...(vendedores?.vendedores ?? [])]
    .sort((a, b) => b.montoTotalVendido - a.montoTotalVendido)
    .slice(0, 5)

  const topVentas: VentaReporte[] = [...(detallado?.listaVentas ?? [])]
    .sort((a, b) => b.montoTotal - a.montoTotal)
    .slice(0, 5)

  const metodos = [
    { nombre: 'EFECTIVO', valor: cobros.efectivo, color: '#16A34A' },
    { nombre: 'YAPE QR', valor: cobros.yapeQr, color: '#7C3AED' },
    { nombre: 'POS', valor: cobros.pos, color: '#E30613' },
    { nombre: 'TRANSFERENCIA', valor: cobros.transferencia, color: '#EAB308' },
  ]

  const listaVentas = detallado?.listaVentas ?? []
  const boletas = listaVentas.filter(
    (v) => v.tipoComprobante === 'boleta' || v.tipoComprobante === 'comprobante_interno',
  )
  const facturas = listaVentas.filter((v) => v.tipoComprobante === 'factura')
  const montoBoletas = boletas.reduce((suma, v) => suma + v.montoTotal, 0)
  const montoFacturas = facturas.reduce((suma, v) => suma + v.montoTotal, 0)
  const denominadorComprobantes =
    ventas.montoTotalVendido > 0 ? ventas.montoTotalVendido : montoBoletas + montoFacturas
  const pctBoletas =
    denominadorComprobantes > 0 ? Math.round((montoBoletas / denominadorComprobantes) * 100) : 0
  const pctFacturas =
    denominadorComprobantes > 0 ? Math.round((montoFacturas / denominadorComprobantes) * 100) : 0

  return (
    <div className="dashboard">
      <header className="dashboard__encabezado">
        <div>
          <h2 className="dashboard__titulo">Resumen del negocio</h2>
          <p className="dashboard__subtitulo">Información del mes actual</p>
        </div>
        <button type="button" className="dashboard__actualizar" onClick={cargar} disabled={cargando}>
          {cargando ? 'Actualizando...' : 'Actualizar'}
        </button>
      </header>

      {cargando ? (
        <div className="dashboard-esqueleto">
          <div className="dashboard-esqueleto__bloque" />
          <div className="dashboard-esqueleto__bloque" />
          <div className="dashboard-esqueleto__bloque" />
          <div className="dashboard-esqueleto__bloque" />
          <div className="dashboard-esqueleto__bloque" />
          <div className="dashboard-esqueleto__bloque" />
        </div>
      ) : error !== null ? (
        <div className="dashboard-error">
          <p>{error}</p>
          <button type="button" className="btn btn--primario" onClick={cargar}>
            Reintentar
          </button>
        </div>
      ) : (
        <>
          <div className="dashboard__grid">
            <MetricCard
              icono={<IconoGrafico />}
              etiqueta="Monto vendido"
              valor={soles(ventas.montoTotalVendido)}
              color="#2563EB"
            />
            <MetricCard
              icono={<IconoBilletera />}
              etiqueta="Total cobrado"
              valor={soles(cobros.totalCobrado)}
              color="#16A34A"
            />
            <MetricCard
              icono={<IconoReloj />}
              etiqueta="Saldo pendiente"
              valor={soles(resumen?.saldoPendienteTotal ?? 0)}
              color="#D97706"
            />
            <MetricCard
              icono={<IconoCarrito />}
              etiqueta="Ventas realizadas"
              valor={String(ventas.cantidadVentas)}
              color="#E30613"
            />
          </div>

          <div className="dashboard__graficos">
            <SellerBarChart
              titulo="Ventas por vendedor"
              subtitulo="Cantidad de ventas realizadas"
              lista={porVentas}
              modo="ventas"
              color="#2563EB"
              icono={<IconoDocumento />}
            />
            <SellerBarChart
              titulo="Monto vendido por vendedor"
              subtitulo="Importe acumulado en soles"
              lista={porMonto}
              modo="monto"
              color="#E30613"
              icono={<IconoGrafico />}
            />
          </div>

          <div className="dashboard__abajo">
            <div className="dashboard__columna-izquierda">
              <section className="dashboard-seccion">
                <h3 className="dashboard-seccion__titulo">Cobros por método</h3>
                <PaymentDonutChart metodos={metodos} total={cobros.totalCobrado} />
              </section>
              <section className="dashboard-seccion">
                <h3 className="dashboard-seccion__titulo">Ventas por comprobante</h3>
                <div className="comprobante-barra">
                  <div
                    className="comprobante-barra__segmento comprobante-barra__segmento--boletas"
                    style={{ width: `${pctBoletas}%` }}
                  />
                  <div
                    className="comprobante-barra__segmento comprobante-barra__segmento--facturas"
                    style={{ width: `${pctFacturas}%` }}
                  />
                </div>
                <div className="comprobante-fila">
                  <span className="comprobante-fila__punto comprobante-fila__punto--boletas" />
                  <span className="comprobante-fila__etiqueta">Boletas</span>
                  <span className="comprobante-fila__detalle">
                    {boletas.length} ventas · {soles(montoBoletas)}
                  </span>
                  <span className="comprobante-fila__pct">{pctBoletas}%</span>
                </div>
                <div className="comprobante-fila">
                  <span className="comprobante-fila__punto comprobante-fila__punto--facturas" />
                  <span className="comprobante-fila__etiqueta">Facturas</span>
                  <span className="comprobante-fila__detalle">
                    {facturas.length} ventas · {soles(montoFacturas)}
                  </span>
                  <span className="comprobante-fila__pct">{pctFacturas}%</span>
                </div>
              </section>
            </div>
            <TopSalesCard ventas={topVentas} />
          </div>
        </>
      )}
    </div>
  )
}

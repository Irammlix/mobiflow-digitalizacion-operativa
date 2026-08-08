import { useCallback, useRef, useState } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { descargarBlob } from '../../../../lib/download'
import { obtenerExcelReporteVentas, obtenerPdfReporteVentas } from '../services/reportesService'
import '../ReportesPage.css'

type Periodo = 'hoy' | 'semana' | 'mes' | 'rango'

const PERIODOS: { valor: Periodo; etiqueta: string }[] = [
  { valor: 'hoy', etiqueta: 'Hoy' },
  { valor: 'semana', etiqueta: 'Esta semana' },
  { valor: 'mes', etiqueta: 'Este mes' },
  { valor: 'rango', etiqueta: 'Rango de fechas' },
]

/* ===== Utilidades de fecha en America/Lima ===== */

function aISO(anio: number, mes: number, dia: number): string {
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

function fechaActualLima(): { anio: number; mes: number; dia: number } {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  return {
    anio: Number(partes.find((p) => p.type === 'year')?.value ?? NaN),
    mes: Number(partes.find((p) => p.type === 'month')?.value ?? NaN),
    dia: Number(partes.find((p) => p.type === 'day')?.value ?? NaN),
  }
}

function fechaLimaISO(): string {
  const f = fechaActualLima()
  return aISO(f.anio, f.mes, f.dia)
}

function lunesSemanaLimaISO(): string {
  const f = fechaActualLima()
  const fecha = new Date(Date.UTC(f.anio, f.mes - 1, f.dia))
  const diasDesdeLunes = (fecha.getUTCDay() + 6) % 7
  fecha.setUTCDate(fecha.getUTCDate() - diasDesdeLunes)
  return aISO(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, fecha.getUTCDate())
}

function primerDiaMesLimaISO(): string {
  const f = fechaActualLima()
  return aISO(f.anio, f.mes, 1)
}

interface ReportesPageProps {
  token: string
  onCerrarSesion: () => void
}

export function ReportesPage({ token, onCerrarSesion }: ReportesPageProps) {
  const hoy = fechaLimaISO()

  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [descargando, setDescargando] = useState(false)
  const [tipoDescarga, setTipoDescarga] = useState<'pdf' | 'excel' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const descargandoRef = useRef(false)

  const rangoError = useCallback((): string | null => {
    if (periodo !== 'rango') return null
    if (fechaDesde === '' || fechaHasta === '') {
      return 'Indica las fechas Desde y Hasta del rango.'
    }
    if (fechaDesde > fechaHasta) {
      return 'La fecha Hasta no puede ser anterior a Desde.'
    }
    return null
  }, [periodo, fechaDesde, fechaHasta])

  const descargar = async (tipo: 'pdf' | 'excel') => {
    if (descargandoRef.current) return

    const rango = rangoError()
    if (rango !== null) {
      setError(rango)
      return
    }

    let inicio: string
    let fin: string

    if (periodo === 'hoy') {
      inicio = fechaLimaISO()
      fin = inicio
    } else if (periodo === 'semana') {
      inicio = lunesSemanaLimaISO()
      fin = fechaLimaISO()
    } else if (periodo === 'mes') {
      inicio = primerDiaMesLimaISO()
      fin = fechaLimaISO()
    } else {
      inicio = fechaDesde
      fin = fechaHasta
    }

    descargandoRef.current = true
    setDescargando(true)
    setTipoDescarga(tipo)
    setError(null)

    try {
      const blob =
        tipo === 'pdf'
          ? await obtenerPdfReporteVentas(token, inicio, fin)
          : await obtenerExcelReporteVentas(token, inicio, fin)
      descargarBlob(blob, `reporte-ventas-cobros-${inicio}-${fin}.${tipo === 'pdf' ? 'pdf' : 'xlsx'}`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      setError(tipo === 'pdf' ? 'No se pudo generar el informe.' : 'No se pudo generar el archivo Excel.')
    } finally {
      descargandoRef.current = false
      setDescargando(false)
      setTipoDescarga(null)
    }
  }

  return (
    <div className="reportes">
      <header className="reportes__encabezado">
        <div>
          <h2 className="reportes__titulo">Reportes</h2>
          <p className="reportes__subtitulo">
            Descarga el informe de ventas y cobros del período que necesites.
          </p>
        </div>
      </header>

      <section className="reportes__panel">
        <h3 className="reportes__panel-titulo">Período del informe</h3>

        <div className="reportes__radio" role="radiogroup" aria-label="Período">
          {PERIODOS.map((p) => (
            <label
              key={p.valor}
              className={`reportes__radio-opcion${
                periodo === p.valor ? ' reportes__radio-opcion--activa' : ''
              }`}
            >
              <input
                type="radio"
                name="periodo"
                value={p.valor}
                checked={periodo === p.valor}
                onChange={() => {
                  setPeriodo(p.valor)
                  setError(null)
                }}
                disabled={descargando}
              />
              <span>{p.etiqueta}</span>
            </label>
          ))}
        </div>

        {periodo === 'rango' && (
          <div className="reportes__rango">
            <label className="reportes__campo">
              <span className="reportes__etiqueta">Desde</span>
              <input
                type="date"
                className="reportes__input"
                value={fechaDesde}
                max={hoy}
                onChange={(e) => {
                  setFechaDesde(e.target.value)
                  setError(null)
                }}
                disabled={descargando}
              />
            </label>
            <label className="reportes__campo">
              <span className="reportes__etiqueta">Hasta</span>
              <input
                type="date"
                className="reportes__input"
                value={fechaHasta}
                max={hoy}
                onChange={(e) => {
                  setFechaHasta(e.target.value)
                  setError(null)
                }}
                disabled={descargando}
              />
            </label>
          </div>
        )}

        {error !== null && (
          <p className="reportes__error" role="alert">
            {error}
          </p>
        )}

        <p className="reportes__nota">
          El informe incluye ventas, cobros, métodos de pago y efectivo neto esperado.
        </p>

        <div className="reportes__acciones">
          <button
            type="button"
            className="reportes__boton-primario"
            onClick={() => void descargar('pdf')}
            disabled={descargando}
          >
            {descargando && tipoDescarga === 'pdf'
              ? 'Generando informe...'
              : 'Descargar informe PDF'}
          </button>
          <button
            type="button"
            className="reportes__boton-primario"
            onClick={() => void descargar('excel')}
            disabled={descargando}
          >
            {descargando && tipoDescarga === 'excel' ? 'Generando Excel...' : 'Descargar Excel'}
          </button>
        </div>
      </section>
    </div>
  )
}

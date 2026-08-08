import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { mayusculas } from '../../../dashboard/utils/format'
import { guardarNavegacion, leerNavegacion } from '../../../../lib/navigationState'
import { VistaDetalleFabricacion } from '../components/VistaDetalleFabricacion'
import { listarFabricacion, obtenerDetalleFabricacion } from '../services/fabricacionService'
import type { PedidoFabricacion } from '../types/fabricacion.types'
import {
  domingoSemanaLimaISO,
  fechaDateOnly,
  hoyLimaISO,
  lunesSemanaLimaISO,
  sumarDiasISO,
} from '../utils/fechas'
import '../Fabricacion.css'

type Periodo = 'esta_semana' | 'proxima_semana' | 'todos' | 'rango'

function etiquetaEstadoVisible(p: PedidoFabricacion, hoy: string): string {
  if (p.fechaEntregaComprometida < hoy && p.estadoFabricacion !== 'terminado') return 'ATRASADO'
  if (p.estadoFabricacion === 'terminado') return 'TERMINADO'
  if (p.estadoFabricacion === 'en_proceso') return 'EN FABRICACIÓN'
  return 'PENDIENTE'
}

function claseEstadoVisible(p: PedidoFabricacion, hoy: string): string {
  if (p.fechaEntregaComprometida < hoy && p.estadoFabricacion !== 'terminado') return 'atrasado'
  if (p.estadoFabricacion === 'terminado') return 'terminado'
  if (p.estadoFabricacion === 'en_proceso') return 'en-fabricacion'
  return 'pendiente'
}

function cantidadMuebles(p: PedidoFabricacion): number {
  return p.muebles.reduce((acc, m) => acc + (m.cantidad || 0), 0)
}

interface PlanFabricacionPageProps {
  token: string
  onCerrarSesion: () => void
}

export function PlanFabricacionPage({ token, onCerrarSesion }: PlanFabricacionPageProps) {
  const [periodo, setPeriodo] = useState<Periodo>('esta_semana')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [estadoFabricacion, setEstadoFabricacion] = useState('')

  const [pedidos, setPedidos] = useState<PedidoFabricacion[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [haConsultado, setHaConsultado] = useState(false)

  const [detalle, setDetalle] = useState<PedidoFabricacion | null>(null)
  const [detalleActivo, setDetalleActivo] = useState(false)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null)

  const consultar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const lunes = lunesSemanaLimaISO()
      let fechaInicio: string | undefined
      let fechaFin: string | undefined

      if (periodo === 'esta_semana') {
        fechaInicio = lunes
        fechaFin = domingoSemanaLimaISO()
      } else if (periodo === 'proxima_semana') {
        fechaInicio = sumarDiasISO(lunes, 7)
        fechaFin = sumarDiasISO(lunes, 13)
      } else if (periodo === 'rango') {
        fechaInicio = fechaDesde !== '' ? fechaDesde : undefined
        fechaFin = fechaHasta !== '' ? fechaHasta : undefined
      }

      const datos = await listarFabricacion(token, {
        fechaInicio,
        fechaFin,
        estadoFabricacion: estadoFabricacion !== '' ? estadoFabricacion : undefined,
      })
      setPedidos(datos)
      setHaConsultado(true)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.message) {
        setError(err.message)
      } else {
        setError('No se pudo cargar el plan de fabricación.')
      }
    } finally {
      setCargando(false)
    }
  }, [token, periodo, fechaDesde, fechaHasta, estadoFabricacion, onCerrarSesion])

  useEffect(() => {
    void consultar()
  }, [consultar])

  // Orden siempre: 1) atrasados, 2) entrega más cercana, 3) más lejana.
  const vista = useMemo(() => {
    const hoy = hoyLimaISO()
    return [...pedidos]
      .map((p) => ({
        pedido: p,
        atrasado: p.fechaEntregaComprometida < hoy && p.estadoFabricacion !== 'terminado',
      }))
      .sort((a, b) => {
        if (a.atrasado !== b.atrasado) return a.atrasado ? -1 : 1
        return a.pedido.fechaEntregaComprometida.localeCompare(
          b.pedido.fechaEntregaComprometida,
        )
      })
  }, [pedidos])

  const abrirDetalle = async (idPedido: string, esRestauracion = false) => {
    setDetalleActivo(true)
    setDetalle(null)
    setErrorDetalle(null)
    setCargandoDetalle(true)
    try {
      const d = await obtenerDetalleFabricacion(token, idPedido)
      setDetalle(d)
      guardarNavegacion({ seccion: 'Plan de fabricación', vista: 'detalle', id: idPedido })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (esRestauracion) {
        guardarNavegacion({ seccion: 'Plan de fabricación' })
        setDetalleActivo(false)
        setDetalle(null)
      } else if (err instanceof ApiError && err.status === 404) {
        setErrorDetalle('El pedido ya no está disponible.')
      } else if (err instanceof ApiError && err.message) {
        setErrorDetalle(err.message)
      } else {
        setErrorDetalle('No se pudo cargar el detalle del pedido.')
      }
    } finally {
      setCargandoDetalle(false)
    }
  }

  // Restaura el detalle guardado al recargar el navegador.
  useEffect(() => {
    const estado = leerNavegacion()
    if (
      estado?.seccion !== 'Plan de fabricación' ||
      estado.vista !== 'detalle' ||
      !estado.id
    ) {
      return
    }
    void abrirDetalle(estado.id, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const volverDeDetalle = () => {
    setDetalleActivo(false)
    setDetalle(null)
    setErrorDetalle(null)
    guardarNavegacion({ seccion: 'Plan de fabricación' })
  }

  const manejarEstadoCambiado = () => {
    volverDeDetalle()
    void consultar()
  }

  if (detalleActivo && detalle !== null) {
    return (
      <VistaDetalleFabricacion
        token={token}
        pedido={detalle}
        onCerrarSesion={onCerrarSesion}
        onVolver={volverDeDetalle}
        onEstadoCambiado={manejarEstadoCambiado}
      />
    )
  }

  return (
    <div className="fabricacion">
      <div className="fabricacion__encabezado">
        <div>
          <h2 className="fabricacion__titulo">Plan de fabricación</h2>
          <p className="fabricacion__subtitulo">
            Pedidos con muebles a fabricar, ordenados por entrega.
          </p>
        </div>
      </div>

      <div className="fabricacion__panel">
        <h3 className="fabricacion__panel-titulo">Filtros</h3>
        <div className="fabricacion__filtros">
          <div className="fabricacion__campo">
            <span className="fabricacion__etiqueta">Período</span>
            <div className="fabricacion__radio">
              <label className="fabricacion__radio-opcion">
                <input
                  type="radio"
                  name="periodo"
                  checked={periodo === 'esta_semana'}
                  onChange={() => setPeriodo('esta_semana')}
                />
                Esta semana
              </label>
              <label className="fabricacion__radio-opcion">
                <input
                  type="radio"
                  name="periodo"
                  checked={periodo === 'proxima_semana'}
                  onChange={() => setPeriodo('proxima_semana')}
                />
                Próxima semana
              </label>
              <label className="fabricacion__radio-opcion">
                <input
                  type="radio"
                  name="periodo"
                  checked={periodo === 'todos'}
                  onChange={() => setPeriodo('todos')}
                />
                Todos
              </label>
              <label className="fabricacion__radio-opcion">
                <input
                  type="radio"
                  name="periodo"
                  checked={periodo === 'rango'}
                  onChange={() => setPeriodo('rango')}
                />
                Rango de fechas
              </label>
            </div>
            {periodo === 'rango' && (
              <div className="fabricacion__rango">
                <div className="fabricacion__campo">
                  <label className="fabricacion__etiqueta" htmlFor="plan-desde">
                    Desde
                  </label>
                  <input
                    id="plan-desde"
                    type="date"
                    className="fabricacion__input"
                    value={fechaDesde}
                    onChange={(e) => setFechaDesde(e.target.value)}
                  />
                </div>
                <div className="fabricacion__campo">
                  <label className="fabricacion__etiqueta" htmlFor="plan-hasta">
                    Hasta
                  </label>
                  <input
                    id="plan-hasta"
                    type="date"
                    className="fabricacion__input"
                    value={fechaHasta}
                    onChange={(e) => setFechaHasta(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="fabricacion__campo">
            <label className="fabricacion__etiqueta" htmlFor="plan-estado">
              Estado de fabricación
            </label>
            <select
              id="plan-estado"
              className="fabricacion__select"
              value={estadoFabricacion}
              onChange={(e) => setEstadoFabricacion(e.target.value)}
            >
              <option value="">Todos</option>
              <option value="pendiente">Pendientes</option>
              <option value="en_proceso">En fabricación</option>
              <option value="terminado">Terminados</option>
            </select>
          </div>
        </div>
      </div>

      <div className="fabricacion__panel">
        <h3 className="fabricacion__panel-titulo">Pedidos del plan</h3>

        {cargando && !haConsultado ? (
          <div className="fabricacion__carga" role="status">
            Cargando plan de fabricación...
          </div>
        ) : error !== null ? (
          <div className="fabricacion__error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="fabricacion__boton-secundario"
              onClick={() => void consultar()}
            >
              Reintentar
            </button>
          </div>
        ) : errorDetalle !== null ? (
          <div className="fabricacion__error" role="alert">
            <p>{errorDetalle}</p>
            <button
              type="button"
              className="fabricacion__boton-secundario"
              onClick={volverDeDetalle}
            >
              Volver
            </button>
          </div>
        ) : vista.length === 0 ? (
          <div className="fabricacion__vacio">
            No se encontraron pedidos para los filtros seleccionados
          </div>
        ) : (
          <div className="fabricacion__tabla-contenedor">
            <table className="fabricacion__tabla">
              <colgroup>
                <col style={{ width: '14%' }} />
                <col style={{ width: '27%' }} />
                <col style={{ width: '13%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '16%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">N.° de pedido</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Cantidad de muebles</th>
                  <th scope="col">Fecha de entrega</th>
                  <th scope="col">Estado de fabricación</th>
                  <th scope="col">Acción</th>
                </tr>
              </thead>
              <tbody>
                {vista.map(({ pedido }) => (
                  <tr key={pedido.idPedido}>
                    <td data-label="N.° de pedido">
                      <strong className="fabricacion__numero">
                        {mayusculas(pedido.numeroPedido)}
                      </strong>
                    </td>
                    <td data-label="Cliente">{mayusculas(pedido.nombreCliente) || '—'}</td>
                    <td data-label="Cantidad de muebles">{cantidadMuebles(pedido)}</td>
                    <td data-label="Fecha de entrega">
                      {fechaDateOnly(pedido.fechaEntregaComprometida)}
                    </td>
                    <td data-label="Estado de fabricación">
                      <span
                        className={`fabricacion__estado fabricacion__estado--${claseEstadoVisible(pedido, hoyLimaISO())}`}
                      >
                        {etiquetaEstadoVisible(pedido, hoyLimaISO())}
                      </span>
                    </td>
                    <td data-label="Acción">
                      <button
                        type="button"
                        className="fabricacion__ver-detalle"
                        onClick={() => void abrirDetalle(pedido.idPedido)}
                        disabled={cargandoDetalle}
                      >
                        Ver detalle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

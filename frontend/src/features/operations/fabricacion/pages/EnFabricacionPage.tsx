import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { mayusculas } from '../../../dashboard/utils/format'
import { guardarNavegacion, leerNavegacion } from '../../../../lib/navigationState'
import { descargarBlob } from '../../../../lib/download'
import { VistaDetalleFabricacion } from '../components/VistaDetalleFabricacion'
import {
  listarFabricacion,
  obtenerDetalleFabricacion,
  obtenerPdfFabricacion,
} from '../services/fabricacionService'
import type { PedidoFabricacion } from '../types/fabricacion.types'
import { fechaDateOnly, hoyLimaISO } from '../utils/fechas'
import '../Fabricacion.css'

function cantidadMuebles(p: PedidoFabricacion): number {
  return p.muebles.reduce((acc, m) => acc + (m.cantidad || 0), 0)
}

interface EnFabricacionPageProps {
  token: string
  onCerrarSesion: () => void
}

export function EnFabricacionPage({ token, onCerrarSesion }: EnFabricacionPageProps) {
  const [pedidos, setPedidos] = useState<PedidoFabricacion[]>([])
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set())
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [haConsultado, setHaConsultado] = useState(false)
  const [descargando, setDescargando] = useState(false)

  const [detalle, setDetalle] = useState<PedidoFabricacion | null>(null)
  const [detalleActivo, setDetalleActivo] = useState(false)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null)

  const consultar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const datos = await listarFabricacion(token, { estadoFabricacion: 'en_proceso' })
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
        setError('No se pudo cargar el listado en fabricación.')
      }
    } finally {
      setCargando(false)
    }
  }, [token, onCerrarSesion])

  useEffect(() => {
    void consultar()
  }, [consultar])

  // Orden consistente con el plan: atrasados primero, luego por entrega.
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
      guardarNavegacion({ seccion: 'En fabricación', vista: 'detalle', id: idPedido })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (esRestauracion) {
        guardarNavegacion({ seccion: 'En fabricación' })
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
    if (estado?.seccion !== 'En fabricación' || estado.vista !== 'detalle' || !estado.id) {
      return
    }
    void abrirDetalle(estado.id, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const volverDeDetalle = () => {
    setDetalleActivo(false)
    setDetalle(null)
    setErrorDetalle(null)
    guardarNavegacion({ seccion: 'En fabricación' })
  }

  // Al terminar un pedido, deja de pertenecer a este listado: se recarga y se cierra el detalle.
  const manejarEstadoCambiado = () => {
    volverDeDetalle()
    setSeleccion(new Set())
    void consultar()
  }

  const alternarSeleccion = (idPedido: string) => {
    setSeleccion((prev) => {
      const siguiente = new Set(prev)
      if (siguiente.has(idPedido)) {
        siguiente.delete(idPedido)
      } else {
        siguiente.add(idPedido)
      }
      return siguiente
    })
  }

  const seleccionarTodos = () => {
    setSeleccion(new Set(vista.map(({ pedido }) => pedido.idPedido)))
  }

  const limpiarSeleccion = () => {
    setSeleccion(new Set())
  }

  const descargarPdf = async () => {
    if (seleccion.size === 0 || descargando) return
    setDescargando(true)
    setError(null)
    try {
      const blob = await obtenerPdfFabricacion(token, [...seleccion])
      descargarBlob(blob, `listado-fabricacion-${hoyLimaISO()}.pdf`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.message) {
        setError(err.message)
      } else {
        setError('No se pudo generar el listado PDF.')
      }
    } finally {
      setDescargando(false)
    }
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
          <h2 className="fabricacion__titulo">En fabricación</h2>
          <p className="fabricacion__subtitulo">
            Pedidos en proceso. Seleccione varios para descargar el listado.
          </p>
        </div>
      </div>

      <div className="fabricacion__panel">
        <div className="fabricacion__toolbar">
          <h3 className="fabricacion__panel-titulo fabricacion__toolbar-titulo">
            Pedidos en fabricación
          </h3>
          <div className="fabricacion__toolbar-acciones">
            <button
              type="button"
              className="fabricacion__boton-secundario"
              onClick={seleccionarTodos}
              disabled={vista.length === 0}
            >
              Seleccionar todos
            </button>
            <button
              type="button"
              className="fabricacion__boton-secundario"
              onClick={limpiarSeleccion}
              disabled={seleccion.size === 0}
            >
              Limpiar selección
            </button>
            <button
              type="button"
              className="fabricacion__boton-primario"
              onClick={() => void descargarPdf()}
              disabled={seleccion.size === 0 || descargando}
            >
              {descargando ? 'Generando...' : 'Descargar listado PDF'}
            </button>
          </div>
        </div>

        {cargando && !haConsultado ? (
          <div className="fabricacion__carga" role="status">
            Cargando pedidos en fabricación...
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
            No hay pedidos en fabricación
          </div>
        ) : (
          <>
            <p className="fabricacion__seleccion-info">
              {seleccion.size} {seleccion.size === 1 ? 'pedido seleccionado' : 'pedidos seleccionados'}
            </p>
            <div className="fabricacion__tabla-contenedor">
              <table className="fabricacion__tabla fabricacion__tabla--seleccion">
                <colgroup>
                  <col style={{ width: '56px' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '27%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '17%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col" className="fabricacion__col-checkbox">
                      <input
                        type="checkbox"
                        aria-label="Seleccionar todos"
                        checked={vista.length > 0 && vista.every(({ pedido }) => seleccion.has(pedido.idPedido))}
                        onChange={(e) =>
                          e.target.checked ? seleccionarTodos() : limpiarSeleccion()
                        }
                      />
                    </th>
                    <th scope="col">N.° de pedido</th>
                    <th scope="col">Cliente</th>
                    <th scope="col">Cantidad de muebles</th>
                    <th scope="col">Fecha de entrega</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {vista.map(({ pedido }) => (
                    <tr
                      key={pedido.idPedido}
                      className={
                        seleccion.has(pedido.idPedido) ? 'fabricacion__fila--seleccionada' : undefined
                      }
                    >
                      <td data-label="Seleccionar" className="fabricacion__col-checkbox">
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${mayusculas(pedido.numeroPedido)}`}
                          checked={seleccion.has(pedido.idPedido)}
                          onChange={() => alternarSeleccion(pedido.idPedido)}
                        />
                      </td>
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
          </>
        )}
      </div>
    </div>
  )
}

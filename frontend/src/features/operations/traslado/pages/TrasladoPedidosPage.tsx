import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { mayusculas } from '../../../dashboard/utils/format'
import { guardarNavegacion, leerNavegacion } from '../../../../lib/navigationState'
import { descargarBlob } from '../../../../lib/download'
import { VistaDetalleTraslado } from '../components/VistaDetalleTraslado'
import {
  actualizarEstadoTraslado,
  listarTraslado,
  obtenerDetalleTraslado,
  obtenerPdfTraslado,
} from '../services/trasladoService'
import type {
  PedidoTraslado,
  PedidoTrasladoDetalle,
  PedidoTrasladoOmitido,
} from '../types/traslado.types'
import {
  domingoSemanaLimaISO,
  fechaDateOnly,
  hoyLimaISO,
  lunesSemanaLimaISO,
  sumarDiasISO,
} from '../../fabricacion/utils/fechas'
import '../Traslado.css'

type Periodo = 'hoy' | 'manana' | 'semana'

const CLAVE_FILTROS = 'mobiflow.traslado.v1'
const PERIODOS: Periodo[] = ['hoy', 'manana', 'semana']

function leerPeriodoGuardado(): Periodo {
  try {
    const crudo = sessionStorage.getItem(CLAVE_FILTROS)
    if (!crudo) return 'hoy'
    const datos = JSON.parse(crudo) as { periodo?: string }
    return PERIODOS.includes(datos.periodo as Periodo)
      ? (datos.periodo as Periodo)
      : 'hoy'
  } catch {
    return 'hoy'
  }
}

function estadoVisible(pedido: PedidoTraslado): { texto: string; clase: string } {
  if (pedido.estado === 'pendiente') {
    if (pedido.puedePrepararse) return { texto: 'POR PREPARAR', clase: 'por-preparar' }
    return { texto: 'EN FABRICACIÓN', clase: 'en-fabricacion' }
  }
  if (pedido.estado === 'listo') return { texto: 'LISTO PARA TRASLADAR', clase: 'listo-para-trasladar' }
  return { texto: 'RECIBIDO EN TIENDA', clase: 'recibido-en-tienda' }
}

function textoMotivo(motivo: string): string {
  switch (motivo) {
    case 'no_encontrado':
      return 'ya no existe'
    case 'ya_listo':
      return 'ya estaba listo'
    case 'ya_despachado':
      return 'ya estaba recibido en tienda'
    case 'transicion_no_permitida':
      return 'no admite ese cambio'
    case 'sin_sillas':
      return 'no contiene sillas para preparar'
    case 'fabricacion_pendiente':
      return 'bloqueado por fabricación'
    case 'solo_desde_listo':
      return 'no estaba listo'
    default:
      return 'no se pudo actualizar'
  }
}

function resumenOmitidos(omitidos: PedidoTrasladoOmitido[]): string {
  const conteo = new Map<string, number>()
  for (const o of omitidos) {
    conteo.set(o.motivo, (conteo.get(o.motivo) ?? 0) + 1)
  }
  return [...conteo.entries()]
    .map(([motivo, cantidad]) => `${cantidad} ${textoMotivo(motivo)}`)
    .join(', ')
}

function resumenConteoProductos(pedido: PedidoTraslado): string {
  const partes: string[] = []
  if (pedido.cantidadSillas > 0) {
    partes.push(`${pedido.cantidadSillas} ${pedido.cantidadSillas === 1 ? 'silla' : 'sillas'}`)
  }
  if (pedido.cantidadMuebles > 0) {
    partes.push(`${pedido.cantidadMuebles} ${pedido.cantidadMuebles === 1 ? 'mueble' : 'muebles'}`)
  }
  return partes.join(' · ')
}

interface TrasladoPedidosPageProps {
  token: string
  onCerrarSesion: () => void
}

export function TrasladoPedidosPage({ token, onCerrarSesion }: TrasladoPedidosPageProps) {
  const [periodo, setPeriodo] = useState<Periodo>(leerPeriodoGuardado)

  const [pedidos, setPedidos] = useState<PedidoTraslado[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [haConsultado, setHaConsultado] = useState(false)

  const [seleccion, setSeleccion] = useState<Set<string>>(new Set())
  const [descargando, setDescargando] = useState(false)

  const [modal, setModal] = useState<'listo' | 'despachado' | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState<string | null>(null)

  const [detalle, setDetalle] = useState<PedidoTrasladoDetalle | null>(null)
  const [detalleActivo, setDetalleActivo] = useState(false)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null)

  // Conserva el período seleccionado (estado de navegación, sin datos sensibles).
  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE_FILTROS, JSON.stringify({ periodo }))
    } catch {
      // almacenamiento no disponible
    }
  }, [periodo])

  const consultar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const hoy = hoyLimaISO()
      let fechaInicio: string | undefined
      let fechaFin: string | undefined

      if (periodo === 'hoy') {
        fechaInicio = hoy
        fechaFin = hoy
      } else if (periodo === 'manana') {
        const manana = sumarDiasISO(hoy, 1)
        fechaInicio = manana
        fechaFin = manana
      } else {
        fechaInicio = lunesSemanaLimaISO()
        fechaFin = domingoSemanaLimaISO()
      }

      const datos = await listarTraslado(token, { fechaInicio, fechaFin })
      setPedidos(datos)
      setSeleccion(new Set())
      setHaConsultado(true)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.message) {
        setError(err.message)
      } else {
        setError('No se pudo cargar el traslado de pedidos.')
      }
    } finally {
      setCargando(false)
    }
  }, [token, periodo, onCerrarSesion])

  useEffect(() => {
    void consultar()
  }, [consultar])

  // Orden consistente con el backend: atrasados primero, luego por entrega.
  const vista = useMemo(() => {
    const hoy = hoyLimaISO()
    return [...pedidos]
      .map((p) => ({
        pedido: p,
        atrasado: p.fechaEntregaComprometida < hoy,
      }))
      .sort((a, b) => {
        if (a.atrasado !== b.atrasado) return a.atrasado ? -1 : 1
        return a.pedido.fechaEntregaComprometida.localeCompare(
          b.pedido.fechaEntregaComprometida,
        )
      })
  }, [pedidos])

  const seleccionarTodos = () => {
    setSeleccion(new Set(vista.map(({ pedido }) => pedido.idPedido)))
  }

  const limpiarSeleccion = () => {
    setSeleccion(new Set())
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

  const abrirDetalle = async (idPedido: string, esRestauracion = false) => {
    setDetalleActivo(true)
    setDetalle(null)
    setErrorDetalle(null)
    setCargandoDetalle(true)
    try {
      const d = await obtenerDetalleTraslado(token, idPedido)
      setDetalle(d)
      guardarNavegacion({ seccion: 'Traslado de pedidos', vista: 'detalle', id: idPedido })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (esRestauracion) {
        guardarNavegacion({ seccion: 'Traslado de pedidos' })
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
    if (estado?.seccion !== 'Traslado de pedidos' || estado.vista !== 'detalle' || !estado.id) {
      return
    }
    void abrirDetalle(estado.id, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const volverDeDetalle = () => {
    setDetalleActivo(false)
    setDetalle(null)
    setErrorDetalle(null)
    guardarNavegacion({ seccion: 'Traslado de pedidos' })
  }

  const manejarEstadoCambiado = () => {
    volverDeDetalle()
    setSeleccion(new Set())
    void consultar()
  }

  const ejecutarAccionMasiva = async () => {
    if (seleccion.size === 0 || enviando) return
    setEnviando(true)
    setResultado(null)
    setError(null)
    const destino = modal === 'listo' ? 'listo' : 'despachado'
    const seleccionados = [...seleccion]
    try {
      const respuesta = await actualizarEstadoTraslado(token, seleccionados, destino)
      setModal(null)
      const omitidos = respuesta.omitidos.length
      const base =
        respuesta.actualizados.length === 1
          ? '1 pedido actualizado'
          : `${respuesta.actualizados.length} pedidos actualizados`
      const textoOmitidos =
        omitidos > 0 ? ` · ${omitidos} omitidos: ${resumenOmitidos(respuesta.omitidos)}` : ''
      setResultado(`${base}${textoOmitidos}.`)
      setSeleccion(new Set())
      void consultar()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.message) {
        setError(err.message)
      } else {
        setError('No se pudieron actualizar los pedidos.')
      }
    } finally {
      setEnviando(false)
    }
  }

  const descargarPdf = async () => {
    if (seleccion.size === 0 || descargando) return
    setDescargando(true)
    setError(null)
    try {
      const blob = await obtenerPdfTraslado(token, [...seleccion])
      descargarBlob(blob, `listado-traslado-${hoyLimaISO()}.pdf`)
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

  // Resumen para el modal según la acción (misma forma siempre).
  const resumenModal = useMemo(() => {
    const seleccionados = vista
      .map(({ pedido }) => pedido)
      .filter((p) => seleccion.has(p.idPedido))

    const cambiaran = seleccionados.filter((p) => p.estado === 'pendiente' && p.puedePrepararse)
    const yaListos = seleccionados.filter((p) => p.estado === 'listo')
    const bloqueados = seleccionados.filter(
      (p) => p.estado === 'pendiente' && !p.puedePrepararse,
    )
    const recibidos = seleccionados.filter((p) => p.estado === 'despachado')

    return {
      cambiaran: cambiaran.length,
      yaListos: yaListos.length,
      bloqueados: bloqueados.length,
      recibidos: recibidos.length,
      listos: yaListos.length,
      otros: seleccionados.length - yaListos.length,
    }
  }, [vista, seleccion, modal])

  const haySeleccionPreparable = vista.some(
    ({ pedido }) =>
      seleccion.has(pedido.idPedido) &&
      pedido.estado === 'pendiente' &&
      pedido.puedePrepararse,
  )
  const haySeleccionListo = vista.some(
    ({ pedido }) => seleccion.has(pedido.idPedido) && pedido.estado === 'listo',
  )

  if (detalleActivo && detalle !== null) {
    return (
      <VistaDetalleTraslado
        token={token}
        pedido={detalle}
        onCerrarSesion={onCerrarSesion}
        onVolver={volverDeDetalle}
        onEstadoCambiado={manejarEstadoCambiado}
      />
    )
  }

  return (
    <div className="traslado">
      <div className="traslado__encabezado">
        <h2 className="traslado__titulo">Traslado de pedidos</h2>
        <p className="traslado__subtitulo">
          Prepara los pedidos y confirma su llegada a la tienda.
        </p>
      </div>

      <div
        className="traslado__periodo"
        role="radiogroup"
        aria-label="Fecha de entrega"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
          e.preventDefault()
          const indiceActual = PERIODOS.indexOf(periodo)
          const delta = e.key === 'ArrowRight' ? 1 : -1
          const siguiente = (indiceActual + delta + PERIODOS.length) % PERIODOS.length
          setPeriodo(PERIODOS[siguiente])
        }}
      >
        <span
          className="traslado__periodo-indicador"
          style={{ transform: `translateX(${PERIODOS.indexOf(periodo) * 100}%)` }}
          aria-hidden="true"
        />
        {PERIODOS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            tabIndex={-1}
            aria-checked={periodo === p}
            className={`traslado__periodo-opcion${
              periodo === p ? ' traslado__periodo-opcion--activa' : ''
            }`}
            onClick={() => setPeriodo(p)}
          >
            {p === 'hoy' ? 'HOY' : p === 'manana' ? 'MAÑANA' : 'ESTA SEMANA'}
          </button>
        ))}
      </div>

      <div className="traslado__acciones-superiores">
        <button
          type="button"
          className="traslado__boton-secundario"
          onClick={seleccionarTodos}
          disabled={vista.length === 0}
        >
          Seleccionar todos
        </button>
        <button
          type="button"
          className="traslado__boton-secundario traslado__boton-secundario--pdf"
          onClick={() => void descargarPdf()}
          disabled={seleccion.size === 0 || descargando}
        >
          {descargando ? 'Generando...' : 'Descargar PDF'}
        </button>
        <button
          type="button"
          className="traslado__boton-secundario traslado__boton-secundario--limpiar"
          onClick={limpiarSeleccion}
          disabled={seleccion.size === 0}
        >
          Limpiar selección
        </button>
      </div>

      <div className="traslado__acciones-operativas">
        <button
          type="button"
          className="traslado__boton-operativo traslado__boton-operativo--marcar"
          onClick={() => setModal('listo')}
          disabled={seleccion.size === 0 || !haySeleccionPreparable}
        >
          MARCAR COMO LISTOS
        </button>
        <button
          type="button"
          className="traslado__boton-operativo traslado__boton-operativo--confirmar"
          onClick={() => setModal('despachado')}
          disabled={seleccion.size === 0 || !haySeleccionListo}
        >
          CONFIRMAR LLEGADA A TIENDA
        </button>
      </div>

      {cargando && !haConsultado ? (
        <div className="traslado__carga" role="status">
          Cargando pedidos...
        </div>
      ) : error !== null ? (
        <div className="traslado__error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="traslado__boton-secundario"
            onClick={() => void consultar()}
          >
            Reintentar
          </button>
        </div>
      ) : errorDetalle !== null ? (
        <div className="traslado__error" role="alert">
          <p>{errorDetalle}</p>
          <button
            type="button"
            className="traslado__boton-secundario"
            onClick={volverDeDetalle}
          >
            Volver
          </button>
        </div>
      ) : vista.length === 0 ? (
        <div className="traslado__vacio">
          No se encontraron pedidos para el período seleccionado
        </div>
      ) : (
        <>
          <p className="traslado__seleccion-info">
            {seleccion.size}{' '}
            {seleccion.size === 1 ? 'pedido seleccionado' : 'pedidos seleccionados'}
          </p>
          {resultado !== null && (
            <div className="traslado__resultado" role="status">
              <p>{resultado}</p>
            </div>
          )}
          <div className="traslado__tabla-contenedor">
            <table className="traslado__tabla traslado__tabla--seleccion">
              <colgroup>
                <col style={{ width: '56px' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '12%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" className="traslado__col-checkbox">
                    <input
                      type="checkbox"
                      aria-label="Seleccionar todos"
                      checked={
                        vista.length > 0 &&
                        vista.every(({ pedido }) => seleccion.has(pedido.idPedido))
                      }
                      onChange={(e) =>
                        e.target.checked ? seleccionarTodos() : limpiarSeleccion()
                      }
                    />
                  </th>
                  <th scope="col">N.° de pedido</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Productos</th>
                  <th scope="col">Fecha de entrega</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Acción</th>
                </tr>
              </thead>
              <tbody>
                {vista.map(({ pedido }) => {
                  const estado = estadoVisible(pedido)
                  return (
                    <tr
                      key={pedido.idPedido}
                      className={
                        seleccion.has(pedido.idPedido)
                          ? 'traslado__fila--seleccionada'
                          : undefined
                      }
                    >
                      <td data-label="Seleccionar" className="traslado__col-checkbox">
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${mayusculas(pedido.numeroPedido)}`}
                          checked={seleccion.has(pedido.idPedido)}
                          onChange={() => alternarSeleccion(pedido.idPedido)}
                        />
                      </td>
                      <td data-label="N.° de pedido">
                        <strong className="traslado__numero">
                          {mayusculas(pedido.numeroPedido)}
                        </strong>
                      </td>
                      <td data-label="Cliente">{mayusculas(pedido.nombreCliente) || '—'}</td>
                      <td data-label="Productos">
                        <div className="traslado__productos">
                          <span className="traslado__productos-conteo">
                            {resumenConteoProductos(pedido)}
                          </span>
                          {pedido.resumenProductos.map((r) => (
                            <span
                              key={`${r.tipoItem}-${r.modeloONombre ?? ''}-${r.color ?? ''}-${r.cantidad}`}
                              className="traslado__productos-item"
                            >
                              {mayusculas(r.modeloONombre || 'Producto')}
                              {r.color ? ` · ${mayusculas(r.color)}` : ''}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td data-label="Fecha de entrega">
                        {fechaDateOnly(pedido.fechaEntregaComprometida)}
                      </td>
                      <td data-label="Estado">
                        <span className={`traslado__estado traslado__estado--${estado.clase}`}>
                          {estado.texto}
                        </span>
                      </td>
                      <td data-label="Acción">
                        <button
                          type="button"
                          className="traslado__ver-detalle"
                          onClick={() => void abrirDetalle(pedido.idPedido)}
                          disabled={cargandoDetalle}
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {modal !== null && (
        <div className="traslado__modal-fondo" role="dialog" aria-modal="true">
          <div className="traslado__modal">
            <h3 className="traslado__modal-titulo">
              {modal === 'listo' ? 'Preparar pedidos' : 'Confirmar llegada'}
            </h3>
            <p className="traslado__modal-texto">
              {modal === 'listo'
                ? 'Los pedidos seleccionados quedarán listos para trasladar.'
                : 'Los pedidos seleccionados se marcarán como recibidos en tienda.'}
            </p>
            <div className="traslado__modal-resumen">
              {modal === 'listo' ? (
                <>
                  <p>
                    Pedidos que cambiarán a listos:{' '}
                    <strong>{resumenModal.cambiaran}</strong>
                  </p>
                  {resumenModal.yaListos > 0 && (
                    <p>
                      Ya estaban listos (no se modificarán):{' '}
                      <strong>{resumenModal.yaListos}</strong>
                    </p>
                  )}
                  {resumenModal.bloqueados > 0 && (
                    <p>
                      Bloqueados por fabricación (no se modificarán):{' '}
                      <strong>{resumenModal.bloqueados}</strong>
                    </p>
                  )}
                  {resumenModal.recibidos > 0 && (
                    <p>
                      Recibidos en tienda (no se modificarán):{' '}
                      <strong>{resumenModal.recibidos}</strong>
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Se marcarán como recibidos en tienda:{' '}
                    <strong>{resumenModal.listos}</strong>
                  </p>
                  {resumenModal.otros > 0 && (
                    <p>
                      No cambiarán: <strong>{resumenModal.otros}</strong>
                    </p>
                  )}
                </>
              )}
            </div>
            <div className="traslado__modal-acciones">
              <button
                type="button"
                className="traslado__boton-secundario"
                disabled={enviando}
                onClick={() => setModal(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="traslado__boton-primario"
                disabled={enviando}
                onClick={() => void ejecutarAccionMasiva()}
              >
                {enviando ? 'Actualizando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

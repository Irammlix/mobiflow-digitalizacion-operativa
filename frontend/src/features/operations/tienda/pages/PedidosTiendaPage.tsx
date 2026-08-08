import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { fechaHoraCorta, mayusculas, soles } from '../../../dashboard/utils/format'
import { fechaDateOnly } from '../../fabricacion/utils/fechas'
import { guardarNavegacion, leerNavegacion } from '../../../../lib/navigationState'
import { obtenerVendedoresActivos, registrarPagoVenta } from '../../sales/services/salesService'
import type { DetalleVentaConsulta, VendedorActivo } from '../../sales/types/sale.types'
import type { PedidoDetalle, PedidoLista } from '../../pedidos/types/pedido.types'
import {
  entregarPedidoTienda,
  listarPedidosTienda,
  obtenerDetallePedidoTienda,
} from '../services/tiendaService'
import type {
  EstadoPagoTienda,
  ModoFechaTienda,
  RangoFechaTienda,
} from '../types/tienda.types'
import '../Tienda.css'
import '../../pedidos/PedidosPage.css'

interface PedidosTiendaPageProps {
  token: string
  onCerrarSesion: () => void
}

/* ===== Etiquetas y ayudas de presentación ===== */

function estadoTienda(estado: string): { texto: string; clase: string } {
  switch (estado) {
    case 'pendiente':
      return { texto: 'PENDIENTE', clase: 'pendiente' }
    case 'en_fabricacion':
      return { texto: 'EN FABRICACIÓN', clase: 'en-fabricacion' }
    case 'listo':
      return { texto: 'LISTO PARA TRASLADAR', clase: 'listo' }
    case 'despachado':
      return { texto: 'RECIBIDO EN TIENDA', clase: 'despachado' }
    case 'entregado':
      return { texto: 'ENTREGADO', clase: 'entregado' }
    default:
      return { texto: mayusculas(estado), clase: 'otro' }
  }
}

function pagoTienda(estadoPago: string): { texto: string; clase: string } {
  if (estadoPago === 'pagado') return { texto: 'PAGADO', clase: 'pagado' }
  return { texto: 'CON SALDO', clase: 'pago-parcial' }
}

function etiquetaMetodoPago(metodo: string): string {
  if (metodo === 'efectivo') return 'EFECTIVO'
  if (metodo === 'yape_qr') return 'YAPE QR'
  if (metodo === 'pos') return 'POS'
  if (metodo === 'transferencia') return 'TRANSFERENCIA'
  return mayusculas(metodo)
}

function etiquetaModalidad(modalidad: string): string {
  if (modalidad === 'retiro_inmediato') return 'RETIRO INMEDIATO'
  if (modalidad === 'entrega_programada') return 'ENTREGA PROGRAMADA'
  return mayusculas(modalidad)
}

function etiquetaDocumento(tipo: string): string {
  if (tipo === 'dni') return 'DNI'
  if (tipo === 'ruc') return 'RUC'
  if (tipo === 'ce') return 'CE'
  return 'SIN DOCUMENTO'
}

function documentoCliente(cliente: PedidoDetalle['cliente']): string {
  if (cliente.esGenerico) return 'Cliente sin identificar'
  if (!cliente.numeroDocumento) return '—'
  return `${etiquetaDocumento(cliente.tipoDocumento)} ${mayusculas(cliente.numeroDocumento)}`
}

function nombreProducto(detalle: DetalleVentaConsulta): string {
  if (detalle.tipoItem === 'mueble_personalizado') {
    return detalle.modeloNombreLibre ?? 'Mueble personalizado'
  }
  const modelo = detalle.modeloSilla ?? detalle.modeloNombreLibre ?? 'Silla'
  return detalle.color ? `${modelo} · ${detalle.color}` : modelo
}

function descripcionDetalle(detalle: DetalleVentaConsulta): string {
  if (detalle.tipoItem === 'mueble_personalizado') {
    return [
      detalle.medidas ? `Medidas: ${detalle.medidas}` : '',
      detalle.material ? `Material: ${detalle.material}` : '',
      detalle.color ? `Color: ${detalle.color}` : '',
      detalle.especificaciones ?? '',
      detalle.detalleAdicional ? `Detalle adicional: ${detalle.detalleAdicional}` : '',
    ]
      .filter((x) => x !== '')
      .join(' · ')
  }
  return [detalle.nombreCategoriaSilla ?? detalle.categoriaLibre, detalle.especificaciones ?? '']
    .filter((x) => x !== '')
    .join(' · ')
}

function parseNumero(texto: string): number | null {
  const normalizado = texto.trim().replace(',', '.')
  const valor = Number(normalizado)
  return Number.isFinite(valor) ? valor : null
}

const METODOS_PAGO: { valor: string; etiqueta: string }[] = [
  { valor: 'efectivo', etiqueta: 'EFECTIVO' },
  { valor: 'yape_qr', etiqueta: 'YAPE QR' },
  { valor: 'pos', etiqueta: 'POS' },
  { valor: 'transferencia', etiqueta: 'TRANSFERENCIA' },
]

/* ===== Selector segmentado (HOY|ELEGIR FECHA / TODOS|CON SALDO|PAGADOS) ===== */

interface OpcionSegmentada<T extends string> {
  valor: T
  etiqueta: string
}

function SelectorSegmentado<T extends string>({
  opciones,
  valor,
  etiquetaAria,
  onCambiar,
}: {
  opciones: OpcionSegmentada<T>[]
  valor: T
  etiquetaAria: string
  onCambiar: (v: T) => void
}) {
  const indice = opciones.findIndex((o) => o.valor === valor)
  return (
    <div
      className={`tienda__periodo${opciones.length === 3 ? ' tienda__periodo--tres' : ''}`}
      role="radiogroup"
      aria-label={etiquetaAria}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        const delta = e.key === 'ArrowRight' ? 1 : -1
        const siguiente = (indice + delta + opciones.length) % opciones.length
        onCambiar(opciones[siguiente].valor)
      }}
    >
      <span
        className="tienda__periodo-indicador"
        style={{ transform: `translateX(${indice * 100}%)` }}
        aria-hidden="true"
      />
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          tabIndex={-1}
          aria-checked={valor === o.valor}
          className={`tienda__periodo-opcion${
            valor === o.valor ? ' tienda__periodo-opcion--activa' : ''
          }`}
          onClick={() => onCambiar(o.valor)}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  )
}

/* ===== Página ===== */

export function PedidosTiendaPage({ token, onCerrarSesion }: PedidosTiendaPageProps) {
  // Vendedor activo fijo en la cabecera; se reutiliza para pagos y entregas.
  const [vendedores, setVendedores] = useState<VendedorActivo[]>([])
  const [idVendedor, setIdVendedor] = useState('')

  // Filtros del listado.
  const [modoFecha, setModoFecha] = useState<ModoFechaTienda>('hoy')
  const [rango, setRango] = useState<RangoFechaTienda | null>(null)
  const [estadoPago, setEstadoPago] = useState<EstadoPagoTienda>('')

  const [pedidos, setPedidos] = useState<PedidoLista[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<string | null>(null)

  const [detalle, setDetalle] = useState<PedidoDetalle | null>(null)
  const [detalleActivo, setDetalleActivo] = useState(false)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null)

  // Modal de fecha (ELEGIR FECHA).
  const [modalFecha, setModalFecha] = useState(false)
  const [formFechaInicio, setFormFechaInicio] = useState('')
  const [formFechaFin, setFormFechaFin] = useState('')
  const [errorFecha, setErrorFecha] = useState<string | null>(null)

  // Modal de pago.
  const [modalPago, setModalPago] = useState(false)
  const [metodoPago, setMetodoPago] = useState('efectivo')
  const [monto, setMonto] = useState('')
  const [observacion, setObservacion] = useState('')
  const [enviandoPago, setEnviandoPago] = useState(false)
  const [errorPago, setErrorPago] = useState<string | null>(null)

  // Modal de entrega.
  const [modalEntrega, setModalEntrega] = useState(false)
  const [enviandoEntrega, setEnviandoEntrega] = useState(false)
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null)

  // Carga los vendedores activos al montar.
  useEffect(() => {
    let activo = true
    const cargarVendedores = async () => {
      try {
        const lista = await obtenerVendedoresActivos(token)
        if (!activo) return
        setVendedores(lista)
        if (lista.length > 0) setIdVendedor(lista[0].idVendedor)
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onCerrarSesion()
        }
      }
    }
    void cargarVendedores()
    return () => {
      activo = false
    }
  }, [token, onCerrarSesion])

  const consultar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const datos = await listarPedidosTienda(token, {
        modoFecha,
        fechaInicio: modoFecha === 'rango' && rango ? rango.fechaInicio : undefined,
        fechaFin: modoFecha === 'rango' && rango?.fechaFin ? rango.fechaFin : undefined,
        estadoPago,
      })
      setPedidos(datos)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.message) {
        setError(err.message)
      } else {
        setError('No se pudo cargar los pedidos.')
      }
    } finally {
      setCargando(false)
    }
  }, [token, modoFecha, rango, estadoPago, onCerrarSesion])

  useEffect(() => {
    void consultar()
  }, [consultar])

  // Detalle.
  const abrirDetalle = useCallback(
    async (idPedido: string, esRestauracion = false) => {
      setDetalleActivo(true)
      setDetalle(null)
      setErrorDetalle(null)
      setCargandoDetalle(true)
      try {
        const d = await obtenerDetallePedidoTienda(token, idPedido)
        setDetalle(d)
        guardarNavegacion({ seccion: 'Pedidos', vista: 'detalle', id: idPedido })
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onCerrarSesion()
          return
        }
        if (esRestauracion) {
          guardarNavegacion({ seccion: 'Pedidos' })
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
    },
    [token, onCerrarSesion],
  )

  // Restaura el detalle guardado al recargar el navegador.
  useEffect(() => {
    const estado = leerNavegacion()
    if (estado?.seccion !== 'Pedidos' || estado.vista !== 'detalle' || !estado.id) {
      return
    }
    void abrirDetalle(estado.id, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const volverDeDetalle = () => {
    setDetalleActivo(false)
    setDetalle(null)
    setErrorDetalle(null)
    setModalPago(false)
    setModalEntrega(false)
    guardarNavegacion({ seccion: 'Pedidos' })
  }

  // Tras un pago o entrega se recarga el detalle y el listado.
  const recargarDetalle = async () => {
    if (!detalle) return
    try {
      const d = await obtenerDetallePedidoTienda(token, detalle.idPedido)
      setDetalle(d)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
    }
    void consultar()
  }

  // Registro de pago.
  const registrarPago = async () => {
    if (!detalle || !idVendedor || enviandoPago) return

    const valor = parseNumero(monto)
    if (valor === null || valor <= 0) {
      setErrorPago('Ingresa un importe mayor a 0.')
      return
    }
    if (Math.round(valor * 100) > Math.round(detalle.saldoPendiente * 100)) {
      setErrorPago(`El importe no puede superar el saldo pendiente (${soles(detalle.saldoPendiente)}).`)
      return
    }

    setEnviandoPago(true)
    setErrorPago(null)
    try {
      await registrarPagoVenta(token, detalle.idVenta, {
        metodoPago,
        monto: Math.round(valor * 100) / 100,
        montoRecibido: metodoPago === 'efectivo' ? Math.round(valor * 100) / 100 : null,
        referenciaOperacion: observacion.trim() === '' ? null : observacion.trim(),
        idVendedor,
      })
      setModalPago(false)
      setMonto('')
      setObservacion('')
      setMetodoPago('efectivo')
      setResultado('Pago registrado correctamente.')
      await recargarDetalle()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.message) {
        setErrorPago(err.message)
      } else {
        setErrorPago('No se pudo registrar el pago.')
      }
    } finally {
      setEnviandoPago(false)
    }
  }

  // Confirmar entrega.
  const confirmarEntrega = async () => {
    if (!detalle || !idVendedor || enviandoEntrega) return
    setEnviandoEntrega(true)
    setErrorEntrega(null)
    try {
      await entregarPedidoTienda(token, detalle.idPedido, idVendedor)
      setModalEntrega(false)
      setResultado('Pedido entregado correctamente.')
      await recargarDetalle()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.message) {
        setErrorEntrega(err.message)
      } else {
        setErrorEntrega('No se pudo marcar como entregado.')
      }
    } finally {
      setEnviandoEntrega(false)
    }
  }

  // Filtro de fecha.
  const etiquetaRango = useMemo(() => {
    if (!rango) return 'ELEGIR FECHA'
    if (!rango.fechaFin) return fechaDateOnly(rango.fechaInicio)
    return `${fechaDateOnly(rango.fechaInicio)} - ${fechaDateOnly(rango.fechaFin)}`
  }, [rango])

  const abrirModalFecha = () => {
    setFormFechaInicio(rango?.fechaInicio ?? '')
    setFormFechaFin(rango?.fechaFin ?? '')
    setErrorFecha(null)
    setModalFecha(true)
  }

  const cambiarModoFecha = (v: ModoFechaTienda) => {
    setResultado(null)
    if (v === 'hoy') setModoFecha('hoy')
    else abrirModalFecha()
  }

  const aplicarFecha = () => {
    if (!formFechaInicio) {
      setErrorFecha('Selecciona la fecha Desde.')
      return
    }
    if (formFechaFin && formFechaFin < formFechaInicio) {
      setErrorFecha('La fecha Hasta no puede ser anterior a Desde.')
      return
    }
    setRango({ fechaInicio: formFechaInicio, fechaFin: formFechaFin || undefined })
    setModoFecha('rango')
    setResultado(null)
    setModalFecha(false)
  }

  const cambiarEstadoPago = (v: EstadoPagoTienda) => {
    setResultado(null)
    setEstadoPago(v)
  }

  const sinVendedor = idVendedor === ''
  const hayVendedores = vendedores.length > 0

  // Vista de detalle.
  if (detalleActivo && detalle !== null) {
    const estado = estadoTienda(detalle.estado)
    const pago = pagoTienda(detalle.estadoPago)
    const puedeRegistrarPago = detalle.estado === 'despachado' && detalle.saldoPendiente > 0
    const puedeEntregar = detalle.estado === 'despachado' && detalle.saldoPendiente === 0
    const tienePagoPendiente = detalle.estado === 'despachado' && detalle.saldoPendiente > 0

    return (
      <div className="tienda">
        <div className="tienda__encabezado">
          <div>
            <h2 className="tienda__titulo">Detalle del pedido</h2>
            <p className="tienda__subtitulo">{mayusculas(detalle.numeroPedido)}</p>
          </div>
        </div>

        {resultado !== null && (
          <div className="tienda__resultado" role="status">
            <p>{resultado}</p>
          </div>
        )}

        <section className="pedidos__panel">
          <h3 className="pedidos__panel-titulo">Información del pedido</h3>
          <dl className="pedidos-detalle__datos">
            <div className="pedidos-detalle__dato">
              <dt>Número de venta</dt>
              <dd>{mayusculas(detalle.numeroInterno) || '—'}</dd>
            </div>
            <div className="pedidos-detalle__dato">
              <dt>Cliente</dt>
              <dd>
                <strong>{mayusculas(detalle.cliente.nombre)}</strong>
                <span> · {documentoCliente(detalle.cliente)}</span>
              </dd>
            </div>
            <div className="pedidos-detalle__dato">
              <dt>Celular</dt>
              <dd>{detalle.cliente.celular ? mayusculas(detalle.cliente.celular) : '—'}</dd>
            </div>
            <div className="pedidos-detalle__dato">
              <dt>Correo</dt>
              <dd>{detalle.cliente.correo ? detalle.cliente.correo.toLowerCase() : '—'}</dd>
            </div>
            <div className="pedidos-detalle__dato">
              <dt>Modalidad de entrega</dt>
              <dd>{etiquetaModalidad(detalle.modalidadEntrega)}</dd>
            </div>
            <div className="pedidos-detalle__dato">
              <dt>Fecha comprometida</dt>
              <dd>{fechaDateOnly(detalle.fechaEntregaComprometida)}</dd>
            </div>
            <div className="pedidos-detalle__dato">
              <dt>Estado del pedido</dt>
              <dd>
                <span className={`pedidos__estado pedidos__estado--${estado.clase}`}>
                  {estado.texto}
                </span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="pedidos__panel">
          <h3 className="pedidos__panel-titulo">Productos</h3>
          <div className="pedidos__tabla-contenedor pedidos-detalle__tabla-contenedor">
            <table className="pedidos__tabla pedidos-detalle__tabla">
              <thead>
                <tr>
                  <th scope="col">Cantidad</th>
                  <th scope="col">Producto</th>
                  <th scope="col">Detalle</th>
                  <th scope="col">Precio unitario</th>
                  <th scope="col">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {detalle.detalles.map((item, indice) => (
                  <tr key={indice}>
                    <td data-label="Cantidad">{item.cantidad}</td>
                    <td data-label="Producto">
                      <span className="pedidos-detalle__tipo">
                        {item.tipoItem === 'mueble_personalizado' ? 'MUEBLE' : 'SILLA'}
                      </span>
                      <strong className="pedidos-detalle__nombre">{nombreProducto(item)}</strong>
                    </td>
                    <td data-label="Detalle">
                      <span className="pedidos-detalle__detalle">{descripcionDetalle(item)}</span>
                    </td>
                    <td data-label="Precio unitario">{soles(item.precioUnitario)}</td>
                    <td data-label="Subtotal">
                      <strong className="pedidos-detalle__subtotal">{soles(item.subtotal)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="pedidos__panel">
          <h3 className="pedidos__panel-titulo">Pagos</h3>
          <dl className="pedidos-detalle__totales">
            <div className="pedidos-detalle__total-fila">
              <dt>Total de venta</dt>
              <dd>{soles(detalle.montoTotal)}</dd>
            </div>
            <div className="pedidos-detalle__total-fila">
              <dt>Total pagado</dt>
              <dd>{soles(detalle.totalPagado)}</dd>
            </div>
            <div className="pedidos-detalle__total-fila">
              <dt>Saldo pendiente</dt>
              <dd>{soles(detalle.saldoPendiente)}</dd>
            </div>
            <div className="pedidos-detalle__total-fila pedidos-detalle__total-grande">
              <dt>Estado de pago</dt>
              <dd>
                <span className={`pedidos__pago pedidos__pago--${pago.clase}`}>{pago.texto}</span>
              </dd>
            </div>
          </dl>

          <h4 className="pedidos-detalle__subtitulo">Historial de pagos</h4>
          {detalle.pagos.length === 0 ? (
            <div className="pedidos__vacio">No hay pagos registrados</div>
          ) : (
            <div className="pedidos__tabla-contenedor pedidos-detalle__tabla-contenedor">
              <table className="pedidos__tabla pedidos-detalle__tabla-pagos">
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Método</th>
                    <th scope="col">Monto</th>
                    <th scope="col">Efectivo recibido</th>
                    <th scope="col">Vuelto</th>
                    <th scope="col">Referencia</th>
                    <th scope="col">Responsable</th>
                  </tr>
                </thead>
                <tbody>
                  {detalle.pagos.map((p) => (
                    <tr key={p.idPagoVenta}>
                      <td data-label="Fecha">{fechaHoraCorta(p.fechaRegistro)}</td>
                      <td data-label="Método">{etiquetaMetodoPago(p.metodoPago)}</td>
                      <td data-label="Monto">{soles(p.monto)}</td>
                      <td data-label="Efectivo recibido">
                        {p.montoRecibido !== null ? soles(p.montoRecibido) : '—'}
                      </td>
                      <td data-label="Vuelto">{p.vuelto !== null ? soles(p.vuelto) : '—'}</td>
                      <td data-label="Referencia">{p.referenciaOperacion || '—'}</td>
                      <td data-label="Responsable">{p.nombreResponsable || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="tienda-detalle__acciones">
          <button
            type="button"
            className="pedidos__boton-secundario"
            onClick={volverDeDetalle}
            disabled={cargandoDetalle}
          >
            Volver
          </button>
          {!hayVendedores && (
            <p className="tienda__aviso-sin-vendedor">
              No hay vendedores activos disponibles.
            </p>
          )}
          {sinVendedor && hayVendedores && (
            <p className="tienda__aviso-sin-vendedor">Seleccione un vendedor activo.</p>
          )}
          {puedeRegistrarPago && (
            <button
              type="button"
              className="pedidos__boton-primario"
              onClick={() => {
                setMonto('')
                setObservacion('')
                setErrorPago(null)
                setModalPago(true)
              }}
              disabled={sinVendedor}
            >
              REGISTRAR PAGO
            </button>
          )}
          {tienePagoPendiente && (
            <div className="tienda__aviso-pago-pendiente">
              <p>Primero debe registrarse el pago pendiente.</p>
            </div>
          )}
          {puedeEntregar && (
            <button
              type="button"
              className="pedidos__boton-primario"
              onClick={() => {
                setErrorEntrega(null)
                setModalEntrega(true)
              }}
              disabled={sinVendedor}
            >
              MARCAR COMO ENTREGADO
            </button>
          )}
        </div>

        {modalPago && (
          <div className="pedidos__modal-fondo" role="presentation">
            <div
              className="pedidos__modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="tienda-modal-pago"
            >
              <div className="pedidos__modal-cabecera">
                <h3 id="tienda-modal-pago" className="pedidos__modal-titulo">
                  Registrar pago
                </h3>
              </div>

              <dl className="pedidos__modal-totales">
                <div className="pedidos__modal-total">
                  <dt>Total de venta</dt>
                  <dd>{soles(detalle.montoTotal)}</dd>
                </div>
                <div className="pedidos__modal-total">
                  <dt>Total pagado</dt>
                  <dd>{soles(detalle.totalPagado)}</dd>
                </div>
                <div className="pedidos__modal-total pedidos__modal-total--saldo">
                  <dt>Saldo pendiente</dt>
                  <dd>{soles(detalle.saldoPendiente)}</dd>
                </div>
              </dl>

              <label className="pedidos__campo">
                <span className="pedidos__etiqueta">Método de pago</span>
                <div className="pedidos__radio" role="radiogroup" aria-label="Método de pago">
                  {METODOS_PAGO.map((m) => (
                    <label
                      key={m.valor}
                      className={`pedidos__radio-opcion${
                        metodoPago === m.valor ? ' pedidos__radio-opcion--activa' : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="metodoPago"
                        value={m.valor}
                        checked={metodoPago === m.valor}
                        onChange={() => setMetodoPago(m.valor)}
                        disabled={enviandoPago}
                      />
                      <span>{m.etiqueta}</span>
                    </label>
                  ))}
                </div>
              </label>

              <label className="pedidos__campo">
                <span className="pedidos__etiqueta">Importe recibido</span>
                <input
                  type="text"
                  inputMode="decimal"
                  className="pedidos__input pedidos__input-monto"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  placeholder="0.00"
                  disabled={enviandoPago}
                  autoComplete="off"
                />
              </label>

              <label className="pedidos__campo">
                <span className="pedidos__etiqueta">Observación (opcional)</span>
                <input
                  type="text"
                  className="pedidos__input"
                  value={observacion}
                  onChange={(e) => setObservacion(e.target.value)}
                  placeholder="Referencia u observación"
                  disabled={enviandoPago}
                  autoComplete="off"
                />
              </label>

              {errorPago !== null && (
                <p className="pedidos__aviso-error-modal" role="alert">
                  {errorPago}
                </p>
              )}

              <div className="pedidos__modal-acciones">
                <button
                  type="button"
                  className="pedidos__boton-secundario"
                  onClick={() => setModalPago(false)}
                  disabled={enviandoPago}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="pedidos__boton-primario"
                  onClick={() => void registrarPago()}
                  disabled={enviandoPago}
                >
                  {enviandoPago ? 'Registrando...' : 'Registrar pago'}
                </button>
              </div>
            </div>
          </div>
        )}

        {modalEntrega && (
          <div className="pedidos__modal-fondo" role="presentation">
            <div
              className="pedidos__modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="tienda-modal-entrega"
            >
              <div className="pedidos__modal-cabecera">
                <h3 id="tienda-modal-entrega" className="pedidos__modal-titulo">
                  Confirmar entrega
                </h3>
              </div>

              <p className="tienda__modal-texto">
                ¿Confirmas que el pedido fue entregado al cliente?
              </p>

              {errorEntrega !== null && (
                <p className="pedidos__aviso-error-modal" role="alert">
                  {errorEntrega}
                </p>
              )}

              <div className="pedidos__modal-acciones">
                <button
                  type="button"
                  className="pedidos__boton-secundario"
                  onClick={() => setModalEntrega(false)}
                  disabled={enviandoEntrega}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="pedidos__boton-primario"
                  onClick={() => void confirmarEntrega()}
                  disabled={enviandoEntrega}
                >
                  {enviandoEntrega ? 'Confirmando...' : 'Confirmar entrega'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Listado.
  return (
    <div className="tienda">
      <div className="tienda__encabezado">
        <div>
          <h2 className="tienda__titulo">Pedidos</h2>
          <p className="tienda__subtitulo">Consulta los pedidos y gestiona pagos y entregas.</p>
        </div>
        <label className="tienda__vendedor">
          <span className="tienda__vendedor-etiqueta">Vendedor</span>
          <select
            value={idVendedor}
            onChange={(e) => setIdVendedor(e.target.value)}
            disabled={!hayVendedores}
          >
            <option value="">Selecciona un vendedor</option>
            {vendedores.map((v) => (
              <option key={v.idVendedor} value={v.idVendedor}>
                {mayusculas(v.nombreCompleto)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {resultado !== null && (
        <div className="tienda__resultado" role="status">
          <p>{resultado}</p>
        </div>
      )}

      {!hayVendedores && (
        <div className="tienda__aviso-sin-vendedor">
          <p>No hay vendedores activos disponibles. Seleccione un vendedor para operar.</p>
        </div>
      )}

      <div className="tienda__filtros">
        <div className="tienda__filtro">
          <p className="tienda__filtro-etiqueta">Fecha de entrega</p>
          <SelectorSegmentado
            opciones={[
              { valor: 'hoy', etiqueta: 'HOY' },
              { valor: 'rango', etiqueta: etiquetaRango },
            ]}
            valor={modoFecha}
            etiquetaAria="Fecha de entrega"
            onCambiar={cambiarModoFecha}
          />
        </div>

        <div className="tienda__filtro">
          <p className="tienda__filtro-etiqueta">Estado de pago</p>
          <SelectorSegmentado
            opciones={[
              { valor: '', etiqueta: 'TODOS' },
              { valor: 'pago_parcial', etiqueta: 'CON SALDO' },
              { valor: 'pagado', etiqueta: 'PAGADOS' },
            ]}
            valor={estadoPago}
            etiquetaAria="Estado de pago"
            onCambiar={cambiarEstadoPago}
          />
        </div>
      </div>

      {cargando ? (
        <div className="tienda__carga" role="status">
          Cargando pedidos...
        </div>
      ) : error !== null ? (
        <div className="tienda__error" role="alert">
          <p>{error}</p>
          <button type="button" className="pedidos__boton-secundario" onClick={() => void consultar()}>
            Reintentar
          </button>
        </div>
      ) : pedidos.length === 0 ? (
        <div className="tienda__vacio">No se encontraron pedidos para los filtros seleccionados</div>
      ) : (
        <div className="tienda__tabla-contenedor">
          <table className="tienda__tabla">
            <thead>
              <tr>
                <th scope="col">N.º pedido</th>
                <th scope="col">Cliente</th>
                <th scope="col">Fecha de entrega</th>
                <th scope="col">Estado de pedido</th>
                <th scope="col">Estado de pago</th>
                <th scope="col">Acción</th>
              </tr>
            </thead>
            <tbody>
              {pedidos.map((pedido) => {
                const estado = estadoTienda(pedido.estado)
                const pago = pagoTienda(pedido.estadoPago)
                return (
                  <tr key={pedido.idPedido}>
                    <td data-label="N.º pedido">
                      <strong className="tienda__numero">{mayusculas(pedido.numeroPedido)}</strong>
                    </td>
                    <td data-label="Cliente">{mayusculas(pedido.nombreCliente) || '—'}</td>
                    <td data-label="Fecha de entrega">
                      {fechaDateOnly(pedido.fechaEntregaComprometida)}
                    </td>
                    <td data-label="Estado de pedido">
                      <span className={`pedidos__estado pedidos__estado--${estado.clase}`}>
                        {estado.texto}
                      </span>
                    </td>
                    <td data-label="Estado de pago">
                      <span className={`pedidos__pago pedidos__pago--${pago.clase}`}>
                        {pago.texto}
                      </span>
                    </td>
                    <td data-label="Acción">
                      <button
                        type="button"
                        className="tienda__ver-detalle"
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
      )}

      {detalleActivo && cargandoDetalle && (
        <div className="tienda__carga" role="status">
          Cargando detalle del pedido...
        </div>
      )}

      {detalleActivo && errorDetalle !== null && (
        <div className="tienda__error" role="alert">
          <p>{errorDetalle}</p>
          <button type="button" className="pedidos__boton-secundario" onClick={volverDeDetalle}>
            Volver
          </button>
        </div>
      )}

      {modalFecha && (
        <div className="pedidos__modal-fondo" role="presentation">
          <div
            className="pedidos__modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tienda-modal-fecha"
          >
            <div className="pedidos__modal-cabecera">
              <h3 id="tienda-modal-fecha" className="pedidos__modal-titulo">
                Elegir fecha
              </h3>
            </div>

            <label className="pedidos__campo">
              <span className="pedidos__etiqueta">Desde (obligatorio)</span>
              <input
                type="date"
                className="pedidos__input"
                value={formFechaInicio}
                onChange={(e) => setFormFechaInicio(e.target.value)}
              />
            </label>

            <label className="pedidos__campo">
              <span className="pedidos__etiqueta">Hasta (opcional)</span>
              <input
                type="date"
                className="pedidos__input"
                value={formFechaFin}
                onChange={(e) => setFormFechaFin(e.target.value)}
              />
            </label>

            {errorFecha !== null && (
              <p className="pedidos__aviso-rango" role="alert">
                {errorFecha}
              </p>
            )}

            <div className="pedidos__modal-acciones">
              <button
                type="button"
                className="pedidos__boton-secundario"
                onClick={() => setModalFecha(false)}
              >
                Cancelar
              </button>
              <button type="button" className="pedidos__boton-primario" onClick={aplicarFecha}>
                Aplicar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

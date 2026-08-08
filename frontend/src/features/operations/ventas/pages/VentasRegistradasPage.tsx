import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { soles, fechaHoraCorta, mayusculas } from '../../../dashboard/utils/format'
import {
  listarVentas,
  obtenerPagosVenta,
  obtenerPdfVenta,
  obtenerVentaDetalle,
} from '../../sales/services/salesService'
import type {
  DetalleVentaConsulta,
  ResumenPagosVenta,
  VentaDetalle,
  VentaLista,
} from '../../sales/types/sale.types'
import { guardarNavegacion, leerNavegacion } from '../../../../lib/navigationState'
import { descargarBlob } from '../../../../lib/download'
import '../VentasRegistradasPage.css'

const TAMANO_PAGINA = 20

type TipoDocumento = 'boletas' | 'facturas'
type TipoBoleta = 'todas' | 'internas' | 'electronicas'
type Periodo = 'hoy' | 'semana' | 'rango'

interface FiltrosConsulta {
  tipoDocumento: TipoDocumento
  tipoBoleta: TipoBoleta
  periodo: Periodo
  fechaDesde: string
  fechaHasta: string
  estadoPago: string
  termino: string
}

interface VistaDetalleProps {
  detalle: VentaDetalle
  pagos: ResumenPagosVenta
  onDescargarPdf: () => void
  descargandoPdf: boolean
  errorPdf: string | null
  onVolver: () => void
}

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

function fechaDateOnly(valor: string): string {
  const [anio, mes, dia] = (valor ?? '').slice(0, 10).split('-')
  if (!anio || !mes || !dia) return '—'
  return `${dia}/${mes}/${anio}`
}

function etiquetaComprobante(tipo: string): string {
  if (tipo === 'boleta') return 'BOLETA ELECTRÓNICA'
  if (tipo === 'comprobante_interno') return 'BOLETA INTERNA'
  if (tipo === 'factura') return 'FACTURA ELECTRÓNICA'
  return mayusculas(tipo)
}

function etiquetaModalidad(modalidad: string): string {
  if (modalidad === 'retiro_inmediato') return 'RETIRO INMEDIATO'
  if (modalidad === 'entrega_programada') return 'ENTREGA PROGRAMADA'
  return mayusculas(modalidad)
}

function etiquetaEstadoPedido(estado: string): string {
  if (estado === 'pendiente') return 'PENDIENTE'
  if (estado === 'en_fabricacion') return 'EN FABRICACIÓN'
  if (estado === 'listo') return 'LISTO'
  if (estado === 'despachado') return 'DESPACHADO'
  if (estado === 'entregado') return 'ENTREGADO'
  return mayusculas(estado)
}

function etiquetaEstadoSunat(estado: string): string {
  if (estado === 'pendiente_envio_sunat') return 'PENDIENTE DE ENVÍO A SUNAT'
  if (estado === 'emitido') return 'EMITIDO'
  if (estado === 'rechazado') return 'RECHAZADO POR SUNAT'
  return mayusculas(estado)
}

function etiquetaEstadoPago(estado: string): string {
  if (estado === 'pagado') return 'PAGADO'
  if (estado === 'pago_parcial') return 'PAGO PARCIAL'
  return mayusculas(estado)
}

function claseEstadoPago(estado: string): string {
  if (estado === 'pagado') return 'pagado'
  if (estado === 'pago_parcial') return 'pago-parcial'
  return 'otro'
}

function etiquetaMetodoPago(metodo: string): string {
  if (metodo === 'efectivo') return 'EFECTIVO'
  if (metodo === 'yape_qr') return 'YAPE QR'
  if (metodo === 'pos') return 'POS'
  if (metodo === 'transferencia') return 'TRANSFERENCIA'
  return mayusculas(metodo)
}

function etiquetaTipoItem(detalle: DetalleVentaConsulta): string {
  return detalle.tipoItem === 'mueble_personalizado' ? 'MUEBLE' : 'SILLA'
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

function referenciaPedido(detalle: VentaDetalle): string {
  const id = detalle.pedido?.idPedido ?? ''
  if (!id || id === '00000000-0000-0000-0000-000000000000') return '—'
  return `PED-${id.slice(0, 8).toUpperCase()}`
}

function EtiquetaEstadoPago({ estado }: { estado: string }) {
  return (
    <span className={`ventas__estado ventas__estado--${claseEstadoPago(estado)}`}>
      {etiquetaEstadoPago(estado)}
    </span>
  )
}

function VistaDetalle({
  detalle,
  pagos,
  onDescargarPdf,
  descargandoPdf,
  errorPdf,
  onVolver,
}: VistaDetalleProps) {
  const esElectronica = detalle.tipoComprobante === 'boleta' || detalle.tipoComprobante === 'factura'
  const esGenerico = detalle.cliente.esGenerico
  const nombreCliente = esGenerico ? 'Cliente sin identificar' : mayusculas(detalle.cliente.nombre)
  const responsable = detalle.vendedor?.nombreCompleto ?? detalle.administrador?.nombreCompleto ?? '—'
  const tipoResponsable = detalle.vendedor ? 'VENDEDOR' : 'ADMINISTRADOR'
  const estadoPago = pagos.totalPagado >= pagos.totalVenta ? 'pagado' : 'pago_parcial'

  return (
    <>
      <header className="ventas__encabezado">
        <div>
          <h2 className="ventas__titulo">Detalle de venta</h2>
          <p className="ventas__subtitulo">Información completa de la venta {mayusculas(detalle.numeroInterno)}</p>
        </div>
        <div className="ventas__acciones">
          <button
            type="button"
            className="ventas__boton-secundario"
            onClick={onVolver}
            disabled={descargandoPdf}
          >
            Volver a Ventas
          </button>
          <button
            type="button"
            className="ventas__boton-primario"
            onClick={onDescargarPdf}
            disabled={descargandoPdf}
          >
            {descargandoPdf ? 'Generando PDF...' : 'Descargar PDF'}
          </button>
        </div>
      </header>

      {errorPdf !== null && (
        <div className="ventas__aviso" role="alert">
          {errorPdf}
        </div>
      )}

      <section className="ventas__panel">
        <h3 className="ventas__panel-titulo">Datos del documento</h3>
        <dl className="ventas-detalle__datos">
          <div className="ventas-detalle__dato">
            <dt>Número interno</dt>
            <dd>{mayusculas(detalle.numeroInterno) || '—'}</dd>
          </div>
          <div className="ventas-detalle__dato">
            <dt>Tipo de comprobante</dt>
            <dd>{etiquetaComprobante(detalle.tipoComprobante)}</dd>
          </div>
          <div className="ventas-detalle__dato">
            <dt>Fecha y hora</dt>
            <dd>{fechaHoraCorta(detalle.fechaRegistro)}</dd>
          </div>
          <div className="ventas-detalle__dato">
            <dt>Cliente</dt>
            <dd>{nombreCliente}</dd>
          </div>
          <div className="ventas-detalle__dato">
            <dt>Número de documento</dt>
            <dd>{esGenerico ? '—' : detalle.cliente.numeroDocumento || '—'}</dd>
          </div>
          <div className="ventas-detalle__dato">
            <dt>Responsable</dt>
            <dd>{responsable}</dd>
          </div>
          <div className="ventas-detalle__dato">
            <dt>Tipo de responsable</dt>
            <dd>{tipoResponsable}</dd>
          </div>
          <div className="ventas-detalle__dato">
            <dt>Modalidad</dt>
            <dd>{etiquetaModalidad(detalle.modalidadEntrega)}</dd>
          </div>
          {detalle.modalidadEntrega === 'entrega_programada' && (
            <div className="ventas-detalle__dato">
              <dt>Fecha comprometida</dt>
              <dd>{fechaDateOnly(detalle.fechaEntregaComprometida)}</dd>
            </div>
          )}
          <div className="ventas-detalle__dato">
            <dt>Pedido</dt>
            <dd>{referenciaPedido(detalle)}</dd>
          </div>
          <div className="ventas-detalle__dato">
            <dt>Estado del pedido</dt>
            <dd>{detalle.pedido?.estado ? etiquetaEstadoPedido(detalle.pedido.estado) : '—'}</dd>
          </div>
          {esElectronica && (
            <div className="ventas-detalle__dato">
              <dt>Estado SUNAT</dt>
              <dd>{etiquetaEstadoSunat(detalle.estadoComprobante)}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="ventas__panel">
        <h3 className="ventas__panel-titulo">Productos</h3>
        <div className="ventas__tabla-contenedor ventas-detalle__tabla-contenedor">
          <table className="ventas__tabla ventas-detalle__tabla">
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
                    <span className="ventas-detalle__tipo">{etiquetaTipoItem(item)}</span>
                    <strong className="ventas-detalle__nombre">{nombreProducto(item)}</strong>
                  </td>
                  <td data-label="Detalle">
                    <span className="ventas-detalle__detalle">{descripcionDetalle(item)}</span>
                  </td>
                  <td data-label="Precio unitario">{soles(item.precioUnitario)}</td>
                  <td data-label="Subtotal">
                    <strong className="ventas-detalle__subtotal">{soles(item.subtotal)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ventas__panel">
        <h3 className="ventas__panel-titulo">Pagos</h3>
        <dl className="ventas-detalle__totales">
          <div className="ventas-detalle__total-fila">
            <dt>Total de venta</dt>
            <dd>{soles(pagos.totalVenta)}</dd>
          </div>
          <div className="ventas-detalle__total-fila">
            <dt>Total pagado</dt>
            <dd>{soles(pagos.totalPagado)}</dd>
          </div>
          <div className="ventas-detalle__total-fila">
            <dt>Saldo pendiente</dt>
            <dd>{soles(pagos.saldoPendiente)}</dd>
          </div>
          <div className="ventas-detalle__total-fila ventas-detalle__total-grande">
            <dt>Estado de pago</dt>
            <dd>
              <EtiquetaEstadoPago estado={estadoPago} />
            </dd>
          </div>
        </dl>

        <h4 className="ventas-detalle__subtitulo">Historial de pagos</h4>
        {pagos.pagos.length === 0 ? (
          <div className="ventas__vacio">No hay pagos registrados</div>
        ) : (
          <div className="ventas__tabla-contenedor ventas-detalle__tabla-contenedor">
            <table className="ventas__tabla ventas-detalle__tabla-pagos">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Número de venta</th>
                  <th scope="col">Método</th>
                  <th scope="col">Monto</th>
                  <th scope="col">Efectivo recibido</th>
                  <th scope="col">Vuelto</th>
                  <th scope="col">Referencia</th>
                  <th scope="col">Responsable</th>
                </tr>
              </thead>
              <tbody>
                {pagos.pagos.map((p) => (
                  <tr key={p.idPagoVenta}>
                    <td data-label="Fecha">{fechaHoraCorta(p.fechaRegistro)}</td>
                    <td data-label="Número de venta">
                      <strong className="ventas__numero">{mayusculas(p.numeroInterno) || '—'}</strong>
                    </td>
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
    </>
  )
}

const PERIODOS: { valor: Periodo; etiqueta: string }[] = [
  { valor: 'hoy', etiqueta: 'Hoy' },
  { valor: 'semana', etiqueta: 'Esta semana' },
  { valor: 'rango', etiqueta: 'Rango de fechas' },
]

const TIPOS_DOCUMENTO: { valor: TipoDocumento; etiqueta: string }[] = [
  { valor: 'boletas', etiqueta: 'Boletas' },
  { valor: 'facturas', etiqueta: 'Facturas' },
]

const TIPOS_BOLETA: { valor: TipoBoleta; etiqueta: string }[] = [
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'internas', etiqueta: 'Internas' },
  { valor: 'electronicas', etiqueta: 'Electrónicas' },
]

interface VentasRegistradasPageProps {
  token: string
  onVolver: () => void
  onCerrarSesion: () => void
}

export function VentasRegistradasPage({
  token,
  onVolver,
  onCerrarSesion,
}: VentasRegistradasPageProps) {
  const hoy = fechaLimaISO()

  const [filtros, setFiltros] = useState<FiltrosConsulta>({
    tipoDocumento: 'boletas',
    tipoBoleta: 'todas',
    periodo: 'hoy',
    fechaDesde: hoy,
    fechaHasta: hoy,
    estadoPago: '',
    termino: '',
  })
  const [buscarTexto, setBuscarTexto] = useState('')
  const [pagina, setPagina] = useState(1)

  const [ventas, setVentas] = useState<VentaLista[]>([])
  const [totalRegistros, setTotalRegistros] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [haConsultado, setHaConsultado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [detalleActivo, setDetalleActivo] = useState(false)
  const [detalle, setDetalle] = useState<VentaDetalle | null>(null)
  const [pagosDetalle, setPagosDetalle] = useState<ResumenPagosVenta | null>(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null)
  const [descargandoPdf, setDescargandoPdf] = useState(false)
  const [errorPdf, setErrorPdf] = useState<string | null>(null)

  const consultandoRef = useRef(false)

  const rangoError = useCallback((): string | null => {
    if (filtros.periodo !== 'rango') return null
    if (filtros.fechaDesde === '' || filtros.fechaHasta === '') {
      return 'Indica las fechas Desde y Hasta del rango.'
    }
    if (filtros.fechaDesde > filtros.fechaHasta) {
      return 'La fecha Hasta no puede ser anterior a Desde.'
    }
    return null
  }, [filtros])

  const consultar = useCallback(async () => {
    if (consultandoRef.current) return

    const rango = rangoError()
    if (rango !== null) return

    let fechaInicio: string | undefined
    let fechaFin: string | undefined

    if (filtros.periodo === 'hoy') {
      fechaInicio = fechaLimaISO()
      fechaFin = fechaInicio
    } else if (filtros.periodo === 'semana') {
      fechaInicio = lunesSemanaLimaISO()
      fechaFin = fechaLimaISO()
    } else {
      fechaInicio = filtros.fechaDesde
      fechaFin = filtros.fechaHasta
    }

    let tipos: string
    if (filtros.tipoDocumento === 'facturas') {
      tipos = 'factura'
    } else if (filtros.tipoBoleta === 'internas') {
      tipos = 'comprobante_interno'
    } else if (filtros.tipoBoleta === 'electronicas') {
      tipos = 'boleta'
    } else {
      tipos = 'comprobante_interno,boleta'
    }

    consultandoRef.current = true
    setCargando(true)
    setError(null)

    try {
      const res = await listarVentas(token, {
        fechaInicio,
        fechaFin,
        tipoComprobante: tipos,
        buscar: filtros.termino,
        estadoPago: filtros.estadoPago === '' ? undefined : filtros.estadoPago,
        pagina,
        tamanoPagina: TAMANO_PAGINA,
      })

      setVentas(res.ventas)
      setTotalRegistros(res.totalRegistros)
      setTotalPaginas(res.totalPaginas)

      if (res.totalPaginas === 0) {
        if (pagina !== 1) setPagina(1)
      } else if (pagina > res.totalPaginas) {
        setPagina(res.totalPaginas)
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.status === 403) {
        setError(err.message)
      } else {
        setError('No se pudieron cargar las ventas')
      }
    } finally {
      consultandoRef.current = false
      setCargando(false)
      setHaConsultado(true)
    }
  }, [filtros, pagina, token, onCerrarSesion, rangoError])

  useEffect(() => {
    void consultar()
  }, [consultar])

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setFiltros((prev) => {
        if (prev.termino === buscarTexto.trim()) return prev
        return { ...prev, termino: buscarTexto.trim() }
      })
      setPagina(1)
    }, 350)
    return () => clearTimeout(temporizador)
  }, [buscarTexto])

  const aplicarFiltros = useCallback((parcial: Partial<FiltrosConsulta>) => {
    setFiltros((prev) => ({ ...prev, ...parcial }))
    setPagina(1)
  }, [])

  const cambiarPeriodo = (valor: Periodo) => {
    aplicarFiltros({ periodo: valor })
  }

  const cambiarTipoDocumento = (valor: TipoDocumento) => {
    aplicarFiltros({ tipoDocumento: valor })
  }

  const cambiarTipoBoleta = (valor: TipoBoleta) => {
    aplicarFiltros({ tipoBoleta: valor })
  }

  const onBuscarKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    setFiltros((prev) => ({ ...prev, termino: buscarTexto.trim() }))
    setPagina(1)
  }

  const abrirDetalle = async (idVenta: string, esRestauracion = false) => {
    setDetalleActivo(true)
    setDetalle(null)
    setPagosDetalle(null)
    setErrorDetalle(null)
    setErrorPdf(null)
    setCargandoDetalle(true)
    try {
      const [d, p] = await Promise.all([
        obtenerVentaDetalle(token, idVenta),
        obtenerPagosVenta(token, idVenta),
      ])
      setDetalle(d)
      setPagosDetalle(p)
      guardarNavegacion({ seccion: 'Operaciones', vista: 'Ventas registradas', id: idVenta })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (esRestauracion) {
        // La vista guardada ya no es válida: se vuelve a la pantalla principal.
        guardarNavegacion({ seccion: 'Operaciones', vista: 'Ventas registradas' })
        setDetalleActivo(false)
        setDetalle(null)
        setPagosDetalle(null)
      } else {
        setErrorDetalle(
          err instanceof ApiError && err.message
            ? err.message
            : 'No se pudo cargar el detalle de la venta',
        )
      }
    } finally {
      setCargandoDetalle(false)
    }
  }

  // Restaura el detalle guardado al recargar el navegador.
  useEffect(() => {
    const estado = leerNavegacion()
    if (estado?.seccion !== 'Operaciones' || estado.vista !== 'Ventas registradas' || !estado.id) {
      return
    }
    void abrirDetalle(estado.id, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const descargarPdf = async () => {
    if (detalle === null) return
    setDescargandoPdf(true)
    setErrorPdf(null)
    try {
      const blob = await obtenerPdfVenta(token, detalle.idVenta)
      descargarBlob(blob, `venta-${detalle.numeroInterno}.pdf`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      setErrorPdf('No se pudo generar el PDF')
    } finally {
      setDescargandoPdf(false)
    }
  }

  const volverDeDetalle = () => {
    setDetalleActivo(false)
    setDetalle(null)
    setPagosDetalle(null)
    setErrorDetalle(null)
    setErrorPdf(null)
    guardarNavegacion({ seccion: 'Operaciones', vista: 'Ventas registradas' })
  }

  if (detalleActivo) {
    return (
      <div className="ventas">
        {cargandoDetalle ? (
          <div className="ventas__carga" role="status">
            Cargando detalle de la venta...
          </div>
        ) : errorDetalle !== null ? (
          <div className="ventas__error" role="alert">
            <p>{errorDetalle}</p>
            <button
              type="button"
              className="ventas__boton-primario"
              onClick={volverDeDetalle}
            >
              Volver a Ventas
            </button>
          </div>
        ) : detalle !== null && pagosDetalle !== null ? (
          <VistaDetalle
            detalle={detalle}
            pagos={pagosDetalle}
            onDescargarPdf={() => void descargarPdf()}
            descargandoPdf={descargandoPdf}
            errorPdf={errorPdf}
            onVolver={volverDeDetalle}
          />
        ) : null}
      </div>
    )
  }

  const avisoRango = rangoError()

  return (
    <div className="ventas">
      <header className="ventas__encabezado">
        <div>
          <h2 className="ventas__titulo">Ventas registradas</h2>
          <p className="ventas__subtitulo">
            Consulta las boletas y facturas registradas
          </p>
        </div>
        <button
          type="button"
          className="ventas__boton-secundario"
          onClick={onVolver}
        >
          Volver a Operaciones
        </button>
      </header>

      <section className="ventas__panel ventas__filtros">
        <div className="ventas__filtros-fila">
          <div className="ventas__campo">
            <span className="ventas__etiqueta">Tipo de comprobante</span>
            <div className="ventas__segmento" role="radiogroup" aria-label="Tipo de comprobante">
              {TIPOS_DOCUMENTO.map((t) => (
                <label
                  key={t.valor}
                  className={`ventas__segmento-opcion${
                    filtros.tipoDocumento === t.valor ? ' ventas__segmento-opcion--activa' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="tipoDocumento"
                    value={t.valor}
                    checked={filtros.tipoDocumento === t.valor}
                    onChange={() => cambiarTipoDocumento(t.valor)}
                    disabled={cargando}
                  />
                  <span>{t.etiqueta}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="ventas__campo">
            <span className="ventas__etiqueta">Período</span>
            <div className="ventas__radio" role="radiogroup" aria-label="Período">
              {PERIODOS.map((p) => (
                <label
                  key={p.valor}
                  className={`ventas__radio-opcion${
                    filtros.periodo === p.valor ? ' ventas__radio-opcion--activa' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="periodo"
                    value={p.valor}
                    checked={filtros.periodo === p.valor}
                    onChange={() => cambiarPeriodo(p.valor)}
                    disabled={cargando}
                  />
                  <span>{p.etiqueta}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="ventas__campo">
            <span className="ventas__etiqueta">Estado de pago</span>
            <select
              className="ventas__select"
              value={filtros.estadoPago}
              onChange={(e) => aplicarFiltros({ estadoPago: e.target.value })}
              disabled={cargando}
            >
              <option value="">Todos</option>
              <option value="pago_parcial">Pago parcial</option>
              <option value="pagado">Pagado</option>
            </select>
          </label>
        </div>

        <div className="ventas__filtros-fila ventas__filtros-fila--segunda">
          {filtros.tipoDocumento === 'boletas' && (
            <div className="ventas__campo">
              <span className="ventas__etiqueta">Tipo de boleta</span>
              <div className="ventas__radio" role="radiogroup" aria-label="Tipo de boleta">
                {TIPOS_BOLETA.map((t) => (
                  <label
                    key={t.valor}
                    className={`ventas__radio-opcion${
                      filtros.tipoBoleta === t.valor ? ' ventas__radio-opcion--activa' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="tipoBoleta"
                      value={t.valor}
                      checked={filtros.tipoBoleta === t.valor}
                      onChange={() => cambiarTipoBoleta(t.valor)}
                      disabled={cargando}
                    />
                    <span>{t.etiqueta}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <label className="ventas__campo">
            <span className="ventas__etiqueta">Buscador</span>
            <input
              type="text"
              className="ventas__input"
              value={buscarTexto}
              onChange={(e) => setBuscarTexto(e.target.value)}
              onKeyDown={onBuscarKeyDown}
              placeholder="Buscar por número, documento o cliente"
              disabled={cargando}
              autoComplete="off"
            />
          </label>
        </div>

        {filtros.periodo === 'rango' && (
          <div className="ventas__filtros-fila ventas__rango">
            <label className="ventas__campo">
              <span className="ventas__etiqueta">Desde</span>
              <input
                type="date"
                className="ventas__input"
                value={filtros.fechaDesde}
                max={hoy}
                onChange={(e) => aplicarFiltros({ fechaDesde: e.target.value })}
                disabled={cargando}
              />
            </label>
            <label className="ventas__campo">
              <span className="ventas__etiqueta">Hasta</span>
              <input
                type="date"
                className="ventas__input"
                value={filtros.fechaHasta}
                max={hoy}
                onChange={(e) => aplicarFiltros({ fechaHasta: e.target.value })}
                disabled={cargando}
              />
            </label>
          </div>
        )}
        {avisoRango !== null && (
          <p className="ventas__aviso-rango" role="alert">
            {avisoRango}
          </p>
        )}
      </section>

      <section className="ventas__panel ventas__tabla-panel">
        <div className="ventas__tabla-encabezado">
          <h3 className="ventas__panel-titulo">Listado</h3>
          {cargando && (
            <span className="ventas__cargando-texto" role="status">
              Actualizando...
            </span>
          )}
        </div>

        {cargando && !haConsultado ? (
          <div className="ventas__carga" role="status">
            Cargando ventas...
          </div>
        ) : error !== null ? (
          <div className="ventas__error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="ventas__boton-primario"
              onClick={() => void consultar()}
            >
              Reintentar
            </button>
          </div>
        ) : ventas.length === 0 ? (
          <div className="ventas__vacio">
            No se encontraron ventas para los filtros seleccionados
          </div>
        ) : (
          <>
            <div className="ventas__tabla-contenedor">
              <table className="ventas__tabla">
                <thead>
                  <tr>
                    <th scope="col">Número</th>
                    <th scope="col">Fecha</th>
                    <th scope="col">Cliente</th>
                    <th scope="col" className="ventas__col-responsable">
                      Responsable
                    </th>
                    <th scope="col" className="ventas__col-total">
                      Total
                    </th>
                    <th scope="col" className="ventas__col-pagado">
                      Pagado
                    </th>
                    <th scope="col" className="ventas__col-saldo">
                      Saldo
                    </th>
                    <th scope="col">Estado</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {ventas.map((v) => (
                    <tr key={v.idVenta}>
                      <td data-label="Número">
                        <strong className="ventas__numero">{mayusculas(v.numeroInterno)}</strong>
                      </td>
                      <td data-label="Fecha">{fechaHoraCorta(v.fechaRegistro)}</td>
                      <td data-label="Cliente">
                        {v.esClienteGenerico ? 'Cliente sin identificar' : mayusculas(v.nombreCliente)}
                      </td>
                      <td data-label="Responsable" className="ventas__col-responsable">
                        {v.nombreVendedor || '—'}
                      </td>
                      <td data-label="Total" className="ventas__col-total">
                        <strong>{soles(v.montoTotal)}</strong>
                      </td>
                      <td data-label="Pagado" className="ventas__col-pagado">
                        {soles(v.totalPagado)}
                      </td>
                      <td data-label="Saldo" className="ventas__col-saldo">
                        {soles(v.saldoPendiente)}
                      </td>
                      <td data-label="Estado">
                        <EtiquetaEstadoPago estado={v.estadoPago} />
                      </td>
                      <td data-label="Acción">
                        <button
                          type="button"
                          className="ventas__ver-detalle"
                          onClick={() => void abrirDetalle(v.idVenta)}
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

            <nav className="ventas__paginacion" aria-label="Paginación de ventas">
              <div className="ventas__paginacion-info">
                <span>
                  Página {pagina} de {totalPaginas}
                </span>
                <span>
                  {totalRegistros} {totalRegistros === 1 ? 'venta' : 'ventas'} ·{' '}
                  {TAMANO_PAGINA} por página
                </span>
              </div>
              <div className="ventas__paginacion-botones">
                <button
                  type="button"
                  className="ventas__boton-secundario"
                  onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  disabled={cargando || pagina <= 1}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="ventas__boton-secundario"
                  onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                  disabled={cargando || pagina >= totalPaginas}
                >
                  Siguiente
                </button>
              </div>
            </nav>
          </>
        )}
      </section>
    </div>
  )
}

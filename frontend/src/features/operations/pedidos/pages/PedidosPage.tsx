import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { soles, fechaHoraCorta, mayusculas } from '../../../dashboard/utils/format'
import { obtenerPdfVenta, registrarPagoVenta } from '../../sales/services/salesService'
import type {
  DetalleVentaConsulta,
  RegistrarPagoVentaPayload,
} from '../../sales/types/sale.types'
import { listarPedidos, obtenerPedidoDetalle } from '../services/pedidosService'
import type { PedidoDetalle, PedidoHistorial, PedidoLista } from '../types/pedido.types'
import { guardarNavegacion, leerNavegacion } from '../../../../lib/navigationState'
import { descargarBlob } from '../../../../lib/download'
import '../PedidosPage.css'

const TAMANO_PAGINA = 20

type GrupoEstado = 'pendientes' | 'en_proceso' | 'finalizados'
type Periodo = 'hoy' | 'semana' | 'rango'

interface FiltrosConsulta {
  grupoEstado: GrupoEstado
  periodo: Periodo
  fechaDesde: string
  fechaHasta: string
  estadoPago: string
  termino: string
}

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

function fechaDateOnly(valor: string): string {
  const [anio, mes, dia] = (valor ?? '').slice(0, 10).split('-')
  if (!anio || !mes || !dia) return '—'
  return `${dia}/${mes}/${anio}`
}

/* ===== Etiquetas ===== */

function etiquetaEstadoPedido(estado: string): string {
  if (estado === 'pendiente') return 'PENDIENTE'
  if (estado === 'en_fabricacion') return 'EN FABRICACIÓN'
  if (estado === 'listo') return 'LISTO'
  if (estado === 'despachado') return 'DESPACHADO'
  if (estado === 'entregado') return 'ENTREGADO'
  return mayusculas(estado)
}

function claseEstadoPedido(estado: string): string {
  switch (estado) {
    case 'pendiente':
      return 'pendiente'
    case 'en_fabricacion':
      return 'en-fabricacion'
    case 'listo':
      return 'listo'
    case 'despachado':
      return 'despachado'
    case 'entregado':
      return 'entregado'
    default:
      return 'otro'
  }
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

function etiquetaEstadoFabricacion(estado: string): string {
  if (estado === 'pendiente') return 'PENDIENTE'
  if (estado === 'en_proceso') return 'EN PROCESO'
  if (estado === 'terminado') return 'TERMINADO'
  return mayusculas(estado)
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

function etiquetaMetodoPago(metodo: string): string {
  if (metodo === 'efectivo') return 'EFECTIVO'
  if (metodo === 'yape_qr') return 'YAPE QR'
  if (metodo === 'pos') return 'POS'
  if (metodo === 'transferencia') return 'TRANSFERENCIA'
  return mayusculas(metodo)
}

function etiquetaDocumento(tipo: string): string {
  if (tipo === 'dni') return 'DNI'
  if (tipo === 'ruc') return 'RUC'
  if (tipo === 'ce') return 'CE'
  return 'SIN DOCUMENTO'
}

function documentoCliente(cliente: PedidoDetalle['cliente']): string {
  if (cliente.esGenerico) return '—'
  if (!cliente.numeroDocumento) return '—'
  return `${etiquetaDocumento(cliente.tipoDocumento)} ${mayusculas(cliente.numeroDocumento)}`
}

function etiquetaTipoResponsable(tipo: string): string {
  if (tipo === 'vendedor') return 'VENDEDOR'
  if (tipo === 'personal_taller') return 'TALLER'
  if (tipo === 'administrador') return 'ADMINISTRADOR'
  return mayusculas(tipo)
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

function etiquetaCambioHistorial(historial: PedidoHistorial): string {
  const etiqueta =
    historial.tipoCambio === 'fabricacion'
      ? etiquetaEstadoFabricacion(historial.estadoNuevo)
      : etiquetaEstadoPedido(historial.estadoNuevo)
  return historial.tipoCambio === 'fabricacion' ? `Fabricación · ${etiqueta}` : etiqueta
}

function etiquetaEstadoAnteriorHistorial(historial: PedidoHistorial): string {
  if (historial.estadoAnterior === null) return '—'
  return historial.tipoCambio === 'fabricacion'
    ? etiquetaEstadoFabricacion(historial.estadoAnterior)
    : etiquetaEstadoPedido(historial.estadoAnterior)
}

/* ===== Insignias ===== */

function EtiquetaEstadoPedido({ estado }: { estado: string }) {
  return (
    <span className={`pedidos__estado pedidos__estado--${claseEstadoPedido(estado)}`}>
      {etiquetaEstadoPedido(estado)}
    </span>
  )
}

function EtiquetaEstadoPago({ estado }: { estado: string }) {
  return (
    <span className={`pedidos__pago pedidos__pago--${claseEstadoPago(estado)}`}>
      {etiquetaEstadoPago(estado)}
    </span>
  )
}

/* ===== Modal Registrar pago ===== */

const METODOS_PAGO: { valor: string; etiqueta: string }[] = [
  { valor: 'efectivo', etiqueta: 'EFECTIVO' },
  { valor: 'yape_qr', etiqueta: 'YAPE QR' },
  { valor: 'pos', etiqueta: 'POS' },
  { valor: 'transferencia', etiqueta: 'TRANSFERENCIA' },
]

function parseNumero(texto: string): number | null {
  const normalizado = texto.trim().replace(',', '.')
  const valor = Number(normalizado)
  return Number.isFinite(valor) ? valor : null
}

interface ModalRegistrarPagoProps {
  detalle: PedidoDetalle
  abierto: boolean
  registrando: boolean
  error: string | null
  onCerrar: () => void
  onRegistrar: (payload: RegistrarPagoVentaPayload) => void
}

function ModalRegistrarPago({
  detalle,
  abierto,
  registrando,
  error,
  onCerrar,
  onRegistrar,
}: ModalRegistrarPagoProps) {
  const [metodoPago, setMetodoPago] = useState('efectivo')
  const [monto, setMonto] = useState('')
  const [efectivoRecibido, setEfectivoRecibido] = useState('')
  const [referencia, setReferencia] = useState('')
  const [errorLocal, setErrorLocal] = useState<string | null>(null)

  useEffect(() => {
    if (!abierto) return
    setMetodoPago('efectivo')
    setMonto('')
    setEfectivoRecibido('')
    setReferencia('')
    setErrorLocal(null)
  }, [abierto])

  if (!abierto) return null

  const montoNum = parseNumero(monto)
  const recibidoNum = parseNumero(efectivoRecibido)
  const esEfectivo = metodoPago === 'efectivo'
  const vuelto =
    esEfectivo && montoNum !== null && recibidoNum !== null && recibidoNum >= montoNum
      ? recibidoNum - montoNum
      : null

  const enviar = () => {
    if (registrando) return

    if (montoNum === null || montoNum <= 0) {
      setErrorLocal('Ingresa un monto mayor a 0.')
      return
    }

    if (Math.round(montoNum * 100) > Math.round(detalle.saldoPendiente * 100)) {
      setErrorLocal('El monto no puede superar el saldo pendiente.')
      return
    }

    if (esEfectivo && (recibidoNum === null || recibidoNum < montoNum)) {
      setErrorLocal('El efectivo recibido debe ser mayor o igual al monto.')
      return
    }

    setErrorLocal(null)

    onRegistrar({
      metodoPago,
      monto: Math.round(montoNum * 100) / 100,
      montoRecibido: esEfectivo ? Math.round((recibidoNum ?? 0) * 100) / 100 : null,
      referenciaOperacion: esEfectivo ? null : referencia.trim() === '' ? null : referencia.trim(),
    })
  }

  return (
    <div className="pedidos__modal-fondo" role="presentation">
      <div
        className="pedidos__modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pedidos-modal-titulo"
      >
        <div className="pedidos__modal-cabecera">
          <h3 id="pedidos-modal-titulo" className="pedidos__modal-titulo">
            Registrar pago
          </h3>
          <button
            type="button"
            className="pedidos__modal-cerrar"
            onClick={onCerrar}
            disabled={registrando}
            aria-label="Cerrar"
          >
            ×
          </button>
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
                  disabled={registrando}
                />
                <span>{m.etiqueta}</span>
              </label>
            ))}
          </div>
        </label>

        <label className="pedidos__campo">
          <span className="pedidos__etiqueta">Monto a pagar</span>
          <input
            type="text"
            inputMode="decimal"
            className="pedidos__input pedidos__input-monto"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="0.00"
            disabled={registrando}
            autoComplete="off"
          />
        </label>

        {esEfectivo ? (
          <>
            <label className="pedidos__campo">
              <span className="pedidos__etiqueta">Efectivo recibido</span>
              <input
                type="text"
                inputMode="decimal"
                className="pedidos__input pedidos__input-monto"
                value={efectivoRecibido}
                onChange={(e) => setEfectivoRecibido(e.target.value)}
                placeholder="0.00"
                disabled={registrando}
                autoComplete="off"
              />
            </label>
            <div className="pedidos__modal-vuelto">
              <span>Vuelto</span>
              <strong>{vuelto !== null ? soles(vuelto) : '—'}</strong>
            </div>
          </>
        ) : (
          <label className="pedidos__campo">
            <span className="pedidos__etiqueta">Referencia de operación</span>
            <input
              type="text"
              className="pedidos__input"
              value={referencia}
              onChange={(e) => setReferencia(e.target.value)}
              placeholder="Opcional"
              disabled={registrando}
              autoComplete="off"
            />
          </label>
        )}

        {(errorLocal !== null || error !== null) && (
          <p className="pedidos__aviso-error-modal" role="alert">
            {errorLocal ?? error}
          </p>
        )}

        <div className="pedidos__modal-acciones">
          <button
            type="button"
            className="pedidos__boton-secundario"
            onClick={onCerrar}
            disabled={registrando}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="pedidos__boton-primario"
            onClick={enviar}
            disabled={registrando}
          >
            {registrando ? 'Registrando...' : 'Registrar pago'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ===== Vista de detalle ===== */

interface VistaDetalleProps {
  detalle: PedidoDetalle
  onDescargarPdf: () => void
  descargandoPdf: boolean
  errorPdf: string | null
  avisoPago: string | null
  onAbrirPago: () => void
  onVolver: () => void
}

function VistaDetalle({
  detalle,
  onDescargarPdf,
  descargandoPdf,
  errorPdf,
  avisoPago,
  onAbrirPago,
  onVolver,
}: VistaDetalleProps) {
  const nombreCliente = detalle.cliente.esGenerico
    ? 'Cliente sin identificar'
    : mayusculas(detalle.cliente.nombre)
  const responsable = detalle.responsable?.nombreCompleto ?? '—'
  const tipoResponsable = detalle.responsable?.tipo ?? ''
  const puedeRegistrarPago = detalle.saldoPendiente > 0

  return (
    <>
      <header className="pedidos__encabezado">
        <div>
          <h2 className="pedidos__titulo">Detalle de pedido</h2>
          <p className="pedidos__subtitulo">
            Información completa del pedido {mayusculas(detalle.numeroPedido)}
          </p>
        </div>
        <div className="pedidos__acciones">
          <button
            type="button"
            className="pedidos__boton-secundario"
            onClick={onVolver}
            disabled={descargandoPdf}
          >
            Volver a Pedidos
          </button>
          <button
            type="button"
            className="pedidos__boton-primario"
            onClick={onDescargarPdf}
            disabled={descargandoPdf}
          >
            {descargandoPdf ? 'Generando PDF...' : 'Descargar PDF'}
          </button>
          {puedeRegistrarPago && (
            <button type="button" className="pedidos__boton-primario" onClick={onAbrirPago}>
              Registrar pago
            </button>
          )}
        </div>
      </header>

      {avisoPago !== null && (
        <div className="pedidos__aviso-exito" role="status">
          {avisoPago}
        </div>
      )}

      {errorPdf !== null && (
        <div className="pedidos__aviso" role="alert">
          {errorPdf}
        </div>
      )}

      <section className="pedidos__panel">
        <h3 className="pedidos__panel-titulo">Datos del pedido</h3>
        <dl className="pedidos-detalle__datos">
          <div className="pedidos-detalle__dato">
            <dt>Número de pedido</dt>
            <dd>{detalle.numeroPedido}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Número interno de venta</dt>
            <dd>{mayusculas(detalle.numeroInterno) || '—'}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Tipo de comprobante</dt>
            <dd>{etiquetaComprobante(detalle.tipoComprobante)}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Fecha de venta</dt>
            <dd>{fechaHoraCorta(detalle.fechaRegistro)}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Cliente</dt>
            <dd>{nombreCliente}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Documento</dt>
            <dd>{documentoCliente(detalle.cliente)}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Celular</dt>
            <dd>{detalle.cliente.celular || '—'}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Correo</dt>
            <dd>{detalle.cliente.correo || '—'}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Responsable de la venta</dt>
            <dd>{responsable}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Tipo de responsable</dt>
            <dd>{tipoResponsable === '' ? '—' : etiquetaTipoResponsable(tipoResponsable)}</dd>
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
            <dt>Fecha de entrega real</dt>
            <dd>{detalle.fechaEntregaReal ? fechaHoraCorta(detalle.fechaEntregaReal) : '—'}</dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Estado del pedido</dt>
            <dd>
              <EtiquetaEstadoPedido estado={detalle.estado} />
            </dd>
          </div>
          <div className="pedidos-detalle__dato">
            <dt>Estado de fabricación</dt>
            <dd>
              {detalle.estadoFabricacion
                ? etiquetaEstadoFabricacion(detalle.estadoFabricacion)
                : '—'}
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
                    <span className="pedidos-detalle__tipo">{etiquetaTipoItem(item)}</span>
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
              <EtiquetaEstadoPago estado={detalle.estadoPago} />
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
                {detalle.pagos.map((p) => (
                  <tr key={p.idPagoVenta}>
                    <td data-label="Fecha">{fechaHoraCorta(p.fechaRegistro)}</td>
                    <td data-label="Número de venta">
                      <strong className="pedidos__numero">{mayusculas(p.numeroInterno) || '—'}</strong>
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

      <section className="pedidos__panel">
        <h3 className="pedidos__panel-titulo">Historial de cambios de estado</h3>
        {detalle.historial.length === 0 ? (
          <div className="pedidos__vacio">No hay cambios de estado registrados</div>
        ) : (
          <div className="pedidos__tabla-contenedor pedidos-detalle__tabla-contenedor">
            <table className="pedidos__tabla pedidos-detalle__tabla-historial">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Estado anterior</th>
                  <th scope="col">Estado nuevo</th>
                  <th scope="col">Responsable</th>
                </tr>
              </thead>
              <tbody>
                {detalle.historial.map((h, indice) => (
                  <tr key={indice}>
                    <td data-label="Fecha">{fechaHoraCorta(h.fechaCambio)}</td>
                    <td data-label="Estado anterior">{etiquetaEstadoAnteriorHistorial(h)}</td>
                    <td data-label="Estado nuevo">{etiquetaCambioHistorial(h)}</td>
                    <td data-label="Responsable">
                      {h.nombreResponsable || '—'}
                      {h.tipoResponsable && h.nombreResponsable
                        ? ` · ${etiquetaTipoResponsable(h.tipoResponsable)}`
                        : ''}
                    </td>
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

/* ===== Página principal ===== */

const GRUPOS_ESTADO: { valor: GrupoEstado; etiqueta: string }[] = [
  { valor: 'pendientes', etiqueta: 'Pendientes' },
  { valor: 'en_proceso', etiqueta: 'En proceso' },
  { valor: 'finalizados', etiqueta: 'Finalizados' },
]

const PERIODOS: { valor: Periodo; etiqueta: string }[] = [
  { valor: 'hoy', etiqueta: 'Hoy' },
  { valor: 'semana', etiqueta: 'Esta semana' },
  { valor: 'rango', etiqueta: 'Rango de fechas' },
]

interface PedidosPageProps {
  token: string
  onCerrarSesion: () => void
}

export function PedidosPage({ token, onCerrarSesion }: PedidosPageProps) {
  const hoy = fechaLimaISO()

  const [filtros, setFiltros] = useState<FiltrosConsulta>({
    grupoEstado: 'pendientes',
    periodo: 'hoy',
    fechaDesde: hoy,
    fechaHasta: hoy,
    estadoPago: '',
    termino: '',
  })
  const [buscarTexto, setBuscarTexto] = useState('')
  const [pagina, setPagina] = useState(1)

  const [pedidos, setPedidos] = useState<PedidoLista[]>([])
  const [totalRegistros, setTotalRegistros] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [haConsultado, setHaConsultado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [detalleActivo, setDetalleActivo] = useState(false)
  const [detalle, setDetalle] = useState<PedidoDetalle | null>(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null)
  const [descargandoPdf, setDescargandoPdf] = useState(false)
  const [errorPdf, setErrorPdf] = useState<string | null>(null)

  const [pagoModalAbierto, setPagoModalAbierto] = useState(false)
  const [pagando, setPagando] = useState(false)
  const [errorPago, setErrorPago] = useState<string | null>(null)
  const [avisoPago, setAvisoPago] = useState<string | null>(null)

  const consultandoRef = useRef(false)
  const pagandoRef = useRef(false)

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

    consultandoRef.current = true
    setCargando(true)
    setError(null)

    try {
      const res = await listarPedidos(token, {
        grupoEstado: filtros.grupoEstado,
        fechaInicio,
        fechaFin,
        estadoPago: filtros.estadoPago === '' ? undefined : filtros.estadoPago,
        buscar: filtros.termino,
        pagina,
        tamanoPagina: TAMANO_PAGINA,
      })

      setPedidos(res.pedidos)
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
      if (err instanceof ApiError && err.status === 0) {
        setError('No se pudieron cargar los pedidos')
      } else if (err instanceof ApiError && err.status === 403) {
        setError(err.message)
      } else if (err instanceof ApiError && err.status === 404) {
        setError('Pedido o venta no disponible')
      } else if (err instanceof ApiError && err.message) {
        setError(err.message)
      } else {
        setError('No se pudieron cargar los pedidos')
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

  const cambiarGrupo = (valor: GrupoEstado) => {
    aplicarFiltros({ grupoEstado: valor })
  }

  const cambiarPeriodo = (valor: Periodo) => {
    aplicarFiltros({ periodo: valor })
  }

  const onBuscarKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    setFiltros((prev) => ({ ...prev, termino: buscarTexto.trim() }))
    setPagina(1)
  }

  const abrirDetalle = async (idPedido: string, esRestauracion = false) => {
    setDetalleActivo(true)
    setDetalle(null)
    setErrorDetalle(null)
    setErrorPdf(null)
    setAvisoPago(null)
    setCargandoDetalle(true)
    try {
      const d = await obtenerPedidoDetalle(token, idPedido)
      setDetalle(d)
      guardarNavegacion({ seccion: 'Pedidos', vista: 'detalle', id: idPedido })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (esRestauracion) {
        // La vista guardada ya no es válida: se vuelve a la pantalla principal.
        guardarNavegacion({ seccion: 'Pedidos' })
        setDetalleActivo(false)
        setDetalle(null)
      } else if (err instanceof ApiError && err.status === 404) {
        setErrorDetalle('Pedido o venta no disponible')
      } else if (err instanceof ApiError && err.message) {
        setErrorDetalle(err.message)
      } else {
        setErrorDetalle('No se pudo cargar el detalle del pedido')
      }
    } finally {
      setCargandoDetalle(false)
    }
  }

  // Restaura el detalle guardado al recargar el navegador.
  useEffect(() => {
    const estado = leerNavegacion()
    if (estado?.seccion !== 'Pedidos' || estado.vista !== 'detalle' || !estado.id) return
    void abrirDetalle(estado.id, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const recargarDetalle = useCallback(
    async (idPedido: string) => {
      try {
        const d = await obtenerPedidoDetalle(token, idPedido)
        setDetalle(d)
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onCerrarSesion()
        }
        // Si falla la recarga tras un pago correcto, se conserva el detalle actual.
      }
    },
    [token, onCerrarSesion],
  )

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

  const abrirModalPago = () => {
    setErrorPago(null)
    setPagoModalAbierto(true)
  }

  const cerrarModalPago = () => {
    if (pagandoRef.current) return
    setPagoModalAbierto(false)
    setErrorPago(null)
  }

  const registrarPago = async (payload: RegistrarPagoVentaPayload) => {
    if (detalle === null || pagandoRef.current) return
    pagandoRef.current = true
    setPagando(true)
    setErrorPago(null)
    try {
      await registrarPagoVenta(token, detalle.idVenta, payload)
      setPagoModalAbierto(false)
      setAvisoPago('Pago registrado correctamente')
      await recargarDetalle(detalle.idPedido)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.status === 404) {
        setErrorPago('Pedido o venta no disponible')
      } else if (err instanceof ApiError && err.status === 409) {
        setErrorPago('Pago inválido o saldo actualizado. Revisa el saldo pendiente.')
      } else if (err instanceof ApiError && err.status === 403) {
        setErrorPago(err.message)
      } else if (err instanceof ApiError && err.message) {
        setErrorPago(err.message)
      } else {
        setErrorPago('No se pudo registrar el pago. Intente nuevamente.')
      }
    } finally {
      pagandoRef.current = false
      setPagando(false)
    }
  }

  const volverDeDetalle = () => {
    setDetalleActivo(false)
    setDetalle(null)
    setErrorDetalle(null)
    setErrorPdf(null)
    setAvisoPago(null)
    setPagoModalAbierto(false)
    setErrorPago(null)
    guardarNavegacion({ seccion: 'Pedidos' })
  }

  if (detalleActivo) {
    return (
      <div className="pedidos">
        {cargandoDetalle ? (
          <div className="pedidos__carga" role="status">
            Cargando detalle del pedido...
          </div>
        ) : errorDetalle !== null ? (
          <div className="pedidos__error" role="alert">
            <p>{errorDetalle}</p>
            <button
              type="button"
              className="pedidos__boton-primario"
              onClick={volverDeDetalle}
            >
              Volver a Pedidos
            </button>
          </div>
        ) : detalle !== null ? (
          <>
            <VistaDetalle
              detalle={detalle}
              onDescargarPdf={() => void descargarPdf()}
              descargandoPdf={descargandoPdf}
              errorPdf={errorPdf}
              avisoPago={avisoPago}
              onAbrirPago={abrirModalPago}
              onVolver={volverDeDetalle}
            />
            <ModalRegistrarPago
              detalle={detalle}
              abierto={pagoModalAbierto}
              registrando={pagando}
              error={errorPago}
              onCerrar={cerrarModalPago}
              onRegistrar={(payload) => void registrarPago(payload)}
            />
          </>
        ) : null}
      </div>
    )
  }

  const avisoRango = rangoError()

  return (
    <div className="pedidos">
      <header className="pedidos__encabezado">
        <div>
          <h2 className="pedidos__titulo">Pedidos</h2>
          <p className="pedidos__subtitulo">
            Consulta el estado de los pedidos, la entrega y sus pagos
          </p>
        </div>
      </header>

      <section className="pedidos__panel pedidos__filtros">
        <div className="pedidos__filtros-fila">
          <div className="pedidos__campo">
            <span className="pedidos__etiqueta">Estado del pedido</span>
            <div className="pedidos__segmento" role="radiogroup" aria-label="Grupo de estado">
              {GRUPOS_ESTADO.map((g) => (
                <label
                  key={g.valor}
                  className={`pedidos__segmento-opcion${
                    filtros.grupoEstado === g.valor ? ' pedidos__segmento-opcion--activa' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="grupoEstado"
                    value={g.valor}
                    checked={filtros.grupoEstado === g.valor}
                    onChange={() => cambiarGrupo(g.valor)}
                    disabled={cargando}
                  />
                  <span>{g.etiqueta}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="pedidos__campo">
            <span className="pedidos__etiqueta">Estado de pago</span>
            <select
              className="pedidos__select"
              value={filtros.estadoPago}
              onChange={(e) => aplicarFiltros({ estadoPago: e.target.value })}
              disabled={cargando}
            >
              <option value="">Todos</option>
              <option value="pago_parcial">Con saldo</option>
              <option value="pagado">Pagados</option>
            </select>
          </label>

          <div className="pedidos__campo">
            <span className="pedidos__etiqueta">Período</span>
            <div className="pedidos__radio" role="radiogroup" aria-label="Período">
              {PERIODOS.map((p) => (
                <label
                  key={p.valor}
                  className={`pedidos__radio-opcion${
                    filtros.periodo === p.valor ? ' pedidos__radio-opcion--activa' : ''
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
        </div>

        <label className="pedidos__campo pedidos__campo-buscador">
          <span className="pedidos__etiqueta">Buscador</span>
          <input
            type="text"
            className="pedidos__input"
            value={buscarTexto}
            onChange={(e) => setBuscarTexto(e.target.value)}
            onKeyDown={onBuscarKeyDown}
            placeholder="Buscar por pedido, venta, documento o cliente"
            disabled={cargando}
            autoComplete="off"
          />
        </label>

        {filtros.periodo === 'rango' && (
          <div className="pedidos__filtros-fila pedidos__rango">
            <label className="pedidos__campo">
              <span className="pedidos__etiqueta">Desde</span>
              <input
                type="date"
                className="pedidos__input"
                value={filtros.fechaDesde}
                max={hoy}
                onChange={(e) => aplicarFiltros({ fechaDesde: e.target.value })}
                disabled={cargando}
              />
            </label>
            <label className="pedidos__campo">
              <span className="pedidos__etiqueta">Hasta</span>
              <input
                type="date"
                className="pedidos__input"
                value={filtros.fechaHasta}
                max={hoy}
                onChange={(e) => aplicarFiltros({ fechaHasta: e.target.value })}
                disabled={cargando}
              />
            </label>
          </div>
        )}
        {avisoRango !== null && (
          <p className="pedidos__aviso-rango" role="alert">
            {avisoRango}
          </p>
        )}
      </section>

      <section className="pedidos__panel pedidos__tabla-panel">
        <div className="pedidos__tabla-encabezado">
          <h3 className="pedidos__panel-titulo">Listado</h3>
          {cargando && (
            <span className="pedidos__cargando-texto" role="status">
              Actualizando...
            </span>
          )}
        </div>

        {cargando && !haConsultado ? (
          <div className="pedidos__carga" role="status">
            Cargando pedidos...
          </div>
        ) : error !== null ? (
          <div className="pedidos__error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="pedidos__boton-primario"
              onClick={() => void consultar()}
            >
              Reintentar
            </button>
          </div>
        ) : pedidos.length === 0 ? (
          <div className="pedidos__vacio">
            No se encontraron pedidos para los filtros seleccionados
          </div>
        ) : (
          <>
            <div className="pedidos__tabla-contenedor">
              <table className="pedidos__tabla">
                <thead>
                  <tr>
                    <th scope="col">Pedido</th>
                    <th scope="col" className="pedidos__col-venta">
                      Venta
                    </th>
                    <th scope="col">Cliente</th>
                    <th scope="col">Fecha de entrega</th>
                    <th scope="col">Estado</th>
                    <th scope="col" className="pedidos__col-total">
                      Total
                    </th>
                    <th scope="col" className="pedidos__col-saldo">
                      Saldo
                    </th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {pedidos.map((p) => (
                    <tr key={p.idPedido}>
                      <td data-label="Pedido">
                        <strong className="pedidos__numero">{mayusculas(p.numeroPedido)}</strong>
                      </td>
                      <td data-label="Venta" className="pedidos__col-venta">
                        <span className="pedidos__venta">{mayusculas(p.numeroInterno) || '—'}</span>
                      </td>
                      <td data-label="Cliente">
                        {p.esClienteGenerico ? 'Cliente sin identificar' : mayusculas(p.nombreCliente)}
                      </td>
                      <td data-label="Fecha de entrega">
                        {fechaDateOnly(p.fechaEntregaComprometida)}
                      </td>
                      <td data-label="Estado">
                        <span className="pedidos__estados">
                          <EtiquetaEstadoPedido estado={p.estado} />
                          <EtiquetaEstadoPago estado={p.estadoPago} />
                        </span>
                      </td>
                      <td data-label="Total" className="pedidos__col-total">
                        <strong>{soles(p.montoTotal)}</strong>
                      </td>
                      <td data-label="Saldo" className="pedidos__col-saldo">
                        {soles(p.saldoPendiente)}
                      </td>
                      <td data-label="Acción">
                        <button
                          type="button"
                          className="pedidos__ver-detalle"
                          onClick={() => void abrirDetalle(p.idPedido)}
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

            <nav className="pedidos__paginacion" aria-label="Paginación de pedidos">
              <div className="pedidos__paginacion-info">
                <span>
                  Página {pagina} de {totalPaginas}
                </span>
                <span>
                  {totalRegistros} {totalRegistros === 1 ? 'pedido' : 'pedidos'} ·{' '}
                  {TAMANO_PAGINA} por página
                </span>
              </div>
              <div className="pedidos__paginacion-botones">
                <button
                  type="button"
                  className="pedidos__boton-secundario"
                  onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  disabled={cargando || pagina <= 1}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="pedidos__boton-secundario"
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

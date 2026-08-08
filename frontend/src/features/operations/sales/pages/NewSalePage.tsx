import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import {
  actualizarContactoCliente,
  buscarCliente,
  buscarCoincidenciasCliente,
  completarDocumentoCliente,
  crearCliente,
  obtenerClienteGenerico,
} from '../services/customerService'
import { buscarSillas } from '../services/catalogService'
import {
  buscarCotizacion,
  convertirCotizacionAVenta,
  obtenerPagosVenta,
  obtenerVentaDetalle,
  obtenerVendedoresActivos,
  registrarVenta,
} from '../services/salesService'
import type {
  ClienteCoincidencia,
  ConvertirCotizacionPayload,
  CotizacionDetalle,
  DetalleCotizacion,
  DetalleVentaConsulta,
  EstadoCliente,
  ItemVenta,
  RegistrarVentaPayload,
  ResumenPagosVenta,
  SillaBusqueda,
  TipoDocumento,
  VentaDetalle,
  VentaRegistrada,
  VendedorActivo,
} from '../types/sale.types'
import { mayusculas, soles } from '../../../dashboard/utils/format'
import { descargarBlob } from '../../../../lib/download'
import '../NewSalePage.css'

interface NewSalePageProps {
  tipoAcceso: string
  token: string
  onVolver: () => void
  onCerrarSesion: () => void
}

type GrupoComprobante = 'boleta' | 'factura'
type TipoBoleta = 'interna' | 'electronica'
type ToastTipo = 'verde' | 'gris' | 'naranja' | 'error'

export interface ToastDatos {
  tipo: ToastTipo
  titulo: string
  mensaje: string
}

interface ContactoOriginal {
  nombre: string
  celular: string
  correo: string
}

interface DatosClienteExistente {
  idCliente: string
  nombre: string
  celular: string | null
  correo: string | null
  requiereCompletarDocumento: boolean
  documentoPendiente: { tipoDocumento: TipoDocumento; numeroDocumento: string } | null
}

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

const REGEX_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function validarDocumento(tipo: TipoDocumento, numero: string): string | null {
  const valor = numero.trim()
  if (valor === '') return 'Ingresa el número de documento'
  if (tipo === 'dni' && !/^\d{8}$/.test(valor)) return 'El DNI debe tener exactamente 8 dígitos'
  if (tipo === 'ruc' && !/^\d{11}$/.test(valor)) return 'El RUC debe tener exactamente 11 dígitos'
  if (tipo === 'ce' && !/^[a-zA-Z0-9]{1,11}$/.test(valor)) {
    return 'El carné de extranjería debe tener entre 1 y 11 caracteres alfanuméricos'
  }
  return null
}

export function etiquetaNombre(tipo: TipoDocumento): string {
  return tipo === 'ruc' ? 'Nombre o razón social' : 'Nombre completo'
}

export function etiquetaDocumento(tipo: TipoDocumento | 'sin_documento'): string {
  if (tipo === 'dni') return 'DNI'
  if (tipo === 'ruc') return 'RUC'
  if (tipo === 'ce') return 'CE'
  return 'SIN DOCUMENTO'
}

function etiquetaTipoItem(item: ItemVenta): string {
  if (item.tipoItem === 'catalogo' || item.tipoItem === 'manual') return 'SILLA'
  return 'MUEBLE'
}

function reproducirTono(ctx: AudioContext, frecuencia: number, inicio: number, duracion: number) {
  const oscilador = ctx.createOscillator()
  const ganancia = ctx.createGain()
  oscilador.type = 'sine'
  oscilador.frequency.value = frecuencia
  ganancia.gain.setValueAtTime(0, inicio)
  ganancia.gain.linearRampToValueAtTime(0.06, inicio + 0.01)
  ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion)
  oscilador.connect(ganancia)
  ganancia.connect(ctx.destination)
  oscilador.start(inicio)
  oscilador.stop(inicio + duracion)
}

function IconoBase({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

function IconoBoleta() {
  return (
    <IconoBase>
      <path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </IconoBase>
  )
}

function IconoFactura() {
  return (
    <IconoBase>
      <path d="M6 3h7l5 5v13H6V3Z" />
      <path d="M13 3v5h5" />
      <path d="M9 13h6M9 17h6" />
    </IconoBase>
  )
}

export function IconoCerrar() {
  return (
    <IconoBase>
      <path d="M6 6l12 12M18 6L6 18" />
    </IconoBase>
  )
}

function Encabezado({ onVolver }: { onVolver: () => void }) {
  return (
    <header className="nueva-venta__encabezado">
      <div>
        <h2 className="nueva-venta__titulo">Nueva venta</h2>
        <p className="nueva-venta__subtitulo">
          Completa la información para registrar la operación
        </p>
      </div>
      <button type="button" className="nueva-venta__volver" onClick={onVolver}>
        Volver a Operaciones
      </button>
    </header>
  )
}

export function Toast({ toast, onCerrar }: { toast: ToastDatos; onCerrar: () => void }) {
  return (
    <div className={`toast toast--${toast.tipo}`} role="status" aria-live="polite">
      <div className="toast__texto">
        <strong>{toast.titulo}</strong>
        <span>{toast.mensaje}</span>
      </div>
      <button
        type="button"
        className="toast__cerrar"
        onClick={onCerrar}
        aria-label="Cerrar notificación"
      >
        <IconoCerrar />
      </button>
    </div>
  )
}

export function ModalCoincidencias({
  coincidencias,
  seleccionadaId,
  onSeleccionar,
  onUsar,
  onOtraPersona,
  onCancelar,
}: {
  coincidencias: ClienteCoincidencia[]
  seleccionadaId: string | null
  onSeleccionar: (id: string) => void
  onUsar: () => void
  onOtraPersona: () => void
  onCancelar: () => void
}) {
  const contenedorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const contenedor = contenedorRef.current
    if (contenedor === null) return

    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const elementos = contenedor.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    const primero = elementos[0]
    const ultimo = elementos[elementos.length - 1]
    primero?.focus()

    const manejarTeclado = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCancelar()
        return
      }
      if (e.key !== 'Tab') return
      if (elementos.length === 0) return
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault()
        primero.focus()
      }
    }

    document.addEventListener('keydown', manejarTeclado)

    return () => {
      document.body.style.overflow = overflowAnterior
      document.removeEventListener('keydown', manejarTeclado)
    }
  }, [onCancelar])

  return (
    <div className="modal-coincidencias" ref={contenedorRef}>
      <div
        className="modal-coincidencias__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-coincidencias-titulo"
      >
        <h3 id="modal-coincidencias-titulo">Posible cliente existente</h3>
        <p className="modal-coincidencias__texto">
          Encontramos clientes con el mismo celular o correo. Verifica antes de continuar.
        </p>
        <ul className="modal-coincidencias__lista">
          {coincidencias.slice(0, 5).map((c) => (
            <li key={c.idCliente}>
              <button
                type="button"
                className={`modal-coincidencias__item${
                  seleccionadaId === c.idCliente
                    ? ' modal-coincidencias__item--seleccionada'
                    : ''
                }`}
                onClick={() => onSeleccionar(c.idCliente)}
                aria-pressed={seleccionadaId === c.idCliente}
              >
                <span className="modal-coincidencias__info">
                  <strong>{mayusculas(c.nombre)}</strong>
                  <span>
                    {c.numeroDocumento
                      ? `${etiquetaDocumento(c.tipoDocumento)} ${mayusculas(c.numeroDocumento)}`
                      : 'SIN DOCUMENTO'}
                  </span>
                  {c.celular && <span>Celular: {c.celular}</span>}
                  {c.correo && <span>Correo: {c.correo}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="modal-coincidencias__acciones">
          <button
            type="button"
            className="modal-coincidencias__usar"
            onClick={onUsar}
            disabled={seleccionadaId === null}
          >
            Usar cliente seleccionado
          </button>
          <button type="button" className="modal-coincidencias__otro" onClick={onOtraPersona}>
            Es otra persona
          </button>
          <button type="button" className="modal-coincidencias__cancelar" onClick={onCancelar}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}

export function ModalPosiblesSillas({
  sillas,
  seleccionadaId,
  onSeleccionar,
  onUsar,
  onCancelar,
}: {
  sillas: SillaBusqueda[]
  seleccionadaId: string | null
  onSeleccionar: (id: string) => void
  onUsar: () => void
  onCancelar: () => void
}) {
  const contenedorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const contenedor = contenedorRef.current
    if (contenedor === null) return

    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const elementos = contenedor.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    const primero = elementos[0]
    const ultimo = elementos[elementos.length - 1]
    primero?.focus()

    const manejarTeclado = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCancelar()
        return
      }
      if (e.key !== 'Tab') return
      if (elementos.length === 0) return
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault()
        primero.focus()
      }
    }

    document.addEventListener('keydown', manejarTeclado)

    return () => {
      document.body.style.overflow = overflowAnterior
      document.removeEventListener('keydown', manejarTeclado)
    }
  }, [onCancelar])

  return (
    <div className="modal-sillas" ref={contenedorRef}>
      <div
        className="modal-sillas__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-sillas-titulo"
      >
        <h3 id="modal-sillas-titulo">Sillas similares</h3>
        <p className="modal-sillas__texto">
          Selecciona una silla registrada o conserva los datos escritos.
        </p>
        <ul className="modal-sillas__lista">
          {sillas.slice(0, 5).map((silla) => (
            <li key={silla.idSilla}>
              <button
                type="button"
                className={`modal-sillas__item${
                  seleccionadaId === silla.idSilla ? ' modal-sillas__item--seleccionada' : ''
                }`}
                onClick={() => onSeleccionar(silla.idSilla)}
                aria-pressed={seleccionadaId === silla.idSilla}
              >
                <span className="modal-sillas__info">
                  <strong>{silla.modelo}</strong>
                  <span>{silla.nombreCategoria}</span>
                  <span>Color: {silla.color}</span>
                  {silla.especificaciones && <span>{silla.especificaciones}</span>}
                  <span>Precio referencial: {soles(silla.precioReferencial)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="modal-sillas__acciones">
          <button
            type="button"
            className="modal-sillas__usar"
            onClick={onUsar}
            disabled={seleccionadaId === null}
          >
            Elegir
          </button>
          <button type="button" className="modal-sillas__cancelar" onClick={onCancelar}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}

export function ModalConfirmacionSinIdentificar({
  titulo,
  mensaje,
  onConfirmar,
  onCancelar,
}: {
  titulo: string
  mensaje: string
  onConfirmar: () => void
  onCancelar: () => void
}) {
  const contenedorRef = useRef<HTMLDivElement>(null)
  const botonSiRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const contenedor = contenedorRef.current
    if (contenedor === null) return

    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const elementos = contenedor.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    const primero = elementos[0]
    const ultimo = elementos[elementos.length - 1]
    botonSiRef.current?.focus()

    const manejarTeclado = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCancelar()
        return
      }
      if (e.key !== 'Tab') return
      if (elementos.length === 0) return
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault()
        primero.focus()
      }
    }

    document.addEventListener('keydown', manejarTeclado)

    return () => {
      document.body.style.overflow = overflowAnterior
      document.removeEventListener('keydown', manejarTeclado)
    }
  }, [onCancelar])

  return (
    <div className="modal-sin-id" ref={contenedorRef}>
      <div
        className="modal-sin-id__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-sin-id-titulo"
      >
        <h3 id="modal-sin-id-titulo" className="modal-sin-id__titulo">
          {titulo}
        </h3>
        <p className="modal-sin-id__mensaje">{mensaje}</p>
        <div className="modal-sin-id__acciones">
          <button
            ref={botonSiRef}
            type="button"
            className="modal-sin-id__boton modal-sin-id__boton--si"
            onClick={onConfirmar}
          >
            Sí, continuar
          </button>
          <button
            type="button"
            className="modal-sin-id__boton modal-sin-id__boton--no"
            onClick={onCancelar}
          >
            No, volver
          </button>
        </div>
      </div>
    </div>
  )
}

export function SeccionNuevaVenta({
  numero,
  titulo,
  activa,
  onActivar,
  children,
}: {
  numero: string
  titulo: string
  activa?: boolean
  onActivar?: () => void
  children: ReactNode
}) {
  return (
    <section
      className={`nueva-venta__tarjeta${activa ? ' nueva-venta__tarjeta--activa' : ''}`}
      onFocusCapture={onActivar}
    >
      <header className="nueva-venta__tarjeta-encabezado">
        <span className="nueva-venta__tarjeta-numero" aria-hidden="true">
          {numero}
        </span>
        <h2 className="nueva-venta__tarjeta-titulo">{titulo}</h2>
      </header>
      {children !== null && children !== undefined && (
        <div className="nueva-venta__tarjeta-contenido">{children}</div>
      )}
    </section>
  )
}

function nombreComprobanteLegible(tipo: string): string {
  if (tipo === 'boleta') return 'BOLETA ELECTRÓNICA'
  if (tipo === 'comprobante_interno') return 'BOLETA INTERNA'
  if (tipo === 'factura') return 'FACTURA ELECTRÓNICA'
  return mayusculas(tipo)
}

function etiquetaMetodoPago(metodo: string): string {
  if (metodo === 'efectivo') return 'EFECTIVO'
  if (metodo === 'yape_qr') return 'YAPE QR'
  if (metodo === 'pos') return 'POS'
  if (metodo === 'transferencia') return 'TRANSFERENCIA'
  return mayusculas(metodo)
}

function etiquetaEstadoPago(estado: string): string {
  if (estado === 'pagado') return 'PAGADO'
  if (estado === 'pago_parcial') return 'PAGO PARCIAL'
  if (estado === 'pendiente') return 'PENDIENTE'
  return mayusculas(estado)
}

function etiquetaEstadoPedido(estado: string): string {
  if (estado === 'pendiente') return 'PENDIENTE'
  if (estado === 'en_fabricacion') return 'EN FABRICACIÓN'
  if (estado === 'listo') return 'LISTO'
  if (estado === 'despachado') return 'DESPACHADO'
  if (estado === 'entregado') return 'ENTREGADO'
  return mayusculas(estado)
}

function etiquetaDocumentoCliente(tipo: string, numero: string | null): string {
  if (tipo === 'sin_documento') return 'SIN DOCUMENTO'
  if (numero === null || numero === '') return '—'
  return mayusculas(numero)
}

function etiquetaModalidad(modalidad: string): string {
  if (modalidad === 'retiro_inmediato') return 'RETIRO INMEDIATO'
  if (modalidad === 'entrega_programada') return 'ENTREGA PROGRAMADA'
  return mayusculas(modalidad)
}

function etiquetaEstadoSunat(estado: string): string {
  if (estado === 'pendiente_envio_sunat') return 'PENDIENTE DE ENVÍO A SUNAT'
  if (estado === 'emitido') return 'EMITIDO'
  if (estado === 'rechazado') return 'RECHAZADO POR SUNAT'
  return mayusculas(estado)
}

function formatFechaLima(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return iso
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(fecha)
}

function descripcionDetalleConsulta(d: DetalleVentaConsulta): string {
  if (d.tipoItem === 'mueble_personalizado') {
    return [
      d.modeloNombreLibre,
      d.medidas ? `Medidas: ${d.medidas}` : '',
      d.material ? `Material: ${d.material}` : '',
      d.color ? `Color: ${d.color}` : '',
      d.especificaciones ?? '',
      d.detalleAdicional ? `Detalle adicional: ${d.detalleAdicional}` : '',
    ]
      .filter((x) => x !== '')
      .join(' · ')
  }
  return [
    d.nombreCategoriaSilla ?? d.categoriaLibre ?? '',
    d.modeloSilla ?? d.modeloNombreLibre ?? '',
    d.color ? `Color: ${d.color}` : '',
    d.especificaciones ?? '',
  ]
    .filter((x) => x !== '')
    .join(' · ')
}

function mensajeEstadoCotizacion(estado: string): string {
  if (estado === 'expirada') {
    return 'Esta cotización expiró. Debe solicitarse una recotización.'
  }
  if (estado === 'pendiente_autorizacion') {
    return 'Esta cotización todavía necesita autorización.'
  }
  if (estado === 'convertida_venta') {
    return 'Esta cotización ya fue convertida en venta.'
  }
  return 'La cotización no está disponible.'
}

function detalleCotizacionAItem(d: DetalleCotizacion): ItemVenta {
  if (d.tipoItem === 'mueble_personalizado') {
    return {
      tipoItem: 'mueble_personalizado',
      modeloNombreLibre: d.modeloNombreLibre ?? '',
      medidas: d.medidas ?? '',
      material: d.material ?? '',
      color: d.color ?? '',
      especificaciones: d.especificaciones ?? '',
      detalleAdicional: d.detalleAdicional ?? null,
      cantidad: d.cantidad,
      precioUnitario: d.precioUnitario,
    }
  }
  if (d.tipoItem === 'catalogo' && d.idSilla) {
    return {
      tipoItem: 'catalogo',
      idSilla: d.idSilla,
      modelo: d.modeloSilla ?? d.modeloNombreLibre ?? '',
      color: d.color ?? '',
      nombreCategoria: d.nombreCategoriaSilla ?? d.categoriaLibre ?? '',
      especificaciones: d.especificaciones ?? '',
      precioReferencial: d.precioUnitario,
      cantidad: d.cantidad,
      precioUnitario: d.precioUnitario,
    }
  }
  return {
    tipoItem: 'manual',
    categoriaLibre: d.categoriaLibre ?? '',
    modeloNombreLibre: d.modeloNombreLibre ?? '',
    color: d.color ?? '',
    especificaciones: d.especificaciones ?? '',
    cantidad: d.cantidad,
    precioUnitario: d.precioUnitario,
  }
}

function PantallaConfirmacionVenta({
  venta,
  celular,
  correo,
  onDescargarPdf,
  onVerDetalle,
  onVolver,
}: {
  venta: VentaRegistrada
  celular: string
  correo: string
  onDescargarPdf: () => void
  onVerDetalle: () => void
  onVolver: () => void
}) {
  const esElectronica = venta.tipoComprobante === 'boleta' || venta.tipoComprobante === 'factura'
  const esRetiro = venta.modalidadEntrega === 'retiro_inmediato'

  return (
    <div className="nueva-venta">
      <div className="confirmacion">
        <h2 className="confirmacion__titulo">Venta registrada correctamente</h2>
        <dl className="resumen-venta confirmacion__datos">
          <div className="resumen-venta__fila">
            <dt>Comprobante</dt>
            <dd>{nombreComprobanteLegible(venta.tipoComprobante)}</dd>
          </div>
          {venta.numeroInterno && (
            <div className="resumen-venta__fila">
              <dt>Registro MobiFlow</dt>
              <dd>{venta.numeroInterno}</dd>
            </div>
          )}
          <div className="resumen-venta__fila">
            <dt>Total</dt>
            <dd>{soles(venta.montoTotal)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Total pagado</dt>
            <dd>{soles(venta.totalPagado)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Saldo pendiente</dt>
            <dd>{soles(venta.saldoPendiente)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Modalidad de entrega</dt>
            <dd>{esRetiro ? 'Retiro inmediato' : 'Entrega programada'}</dd>
          </div>
          {!esRetiro && (
            <div className="resumen-venta__fila">
              <dt>Fecha comprometida</dt>
              <dd>{venta.fechaEntregaComprometida}</dd>
            </div>
          )}
          <div className="resumen-venta__fila">
            <dt>Pedido</dt>
            <dd>{venta.idPedido ? `Generado · ${esRetiro ? 'Entregado' : 'Pendiente'}` : '—'}</dd>
          </div>
        </dl>

        {esElectronica && (
          <p className="confirmacion__sunat">Estado SUNAT: Pendiente de envío</p>
        )}

        <div className="confirmacion__acciones">
          <button
            type="button"
            className="confirmacion__boton confirmacion__boton--primario"
            onClick={onDescargarPdf}
          >
            Descargar PDF
          </button>
          <button type="button" className="confirmacion__boton" onClick={onVerDetalle}>
            Ver detalle
          </button>
          <button type="button" className="confirmacion__boton" onClick={onVolver}>
            Volver a Operaciones
          </button>
        </div>

        {(celular.trim() !== '' || correo.trim() !== '') && (
          <div className="confirmacion__envios">
            {celular.trim() !== '' && (
              <button type="button" className="confirmacion__boton" disabled>
                Enviar por WhatsApp · Próximamente
              </button>
            )}
            {correo.trim() !== '' && (
              <button type="button" className="confirmacion__boton" disabled>
                Enviar por correo · Próximamente
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function PantallaDetalleVenta({
  venta,
  pagos,
  onDescargarPdf,
  onVolver,
}: {
  venta: VentaDetalle
  pagos: ResumenPagosVenta
  onDescargarPdf: () => void
  onVolver: () => void
}) {
  const esElectronica = venta.tipoComprobante === 'boleta' || venta.tipoComprobante === 'factura'
  const esGenerico = venta.cliente.esGenerico
  const responsable = mayusculas(venta.vendedor?.nombreCompleto ?? venta.administrador?.nombreCompleto ?? '-')

  return (
    <div className="nueva-venta">
      <div className="confirmacion">
        <h2 className="confirmacion__titulo">Detalle de la venta</h2>
        <dl className="resumen-venta confirmacion__datos">
          <div className="resumen-venta__fila">
            <dt>Número interno</dt>
            <dd>{venta.numeroInterno || '—'}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Tipo de comprobante</dt>
            <dd>{nombreComprobanteLegible(venta.tipoComprobante)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Fecha</dt>
            <dd>{formatFechaLima(venta.fechaRegistro)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Cliente</dt>
            <dd>{esGenerico ? 'Cliente sin identificar' : mayusculas(venta.cliente.nombre)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Documento</dt>
            <dd>
              {esGenerico
                ? '—'
                : etiquetaDocumentoCliente(venta.cliente.tipoDocumento, venta.cliente.numeroDocumento)}
            </dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Responsable</dt>
            <dd>{responsable}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Modalidad de entrega</dt>
            <dd>{etiquetaModalidad(venta.modalidadEntrega)}</dd>
          </div>
          {venta.modalidadEntrega === 'entrega_programada' && (
            <div className="resumen-venta__fila">
              <dt>Fecha comprometida</dt>
              <dd>{venta.fechaEntregaComprometida}</dd>
            </div>
          )}
          <div className="resumen-venta__fila">
            <dt>Pedido</dt>
            <dd>
              {venta.pedido && venta.pedido.idPedido
                ? etiquetaEstadoPedido(venta.pedido.estado)
                : '—'}
            </dd>
          </div>
          {esElectronica && (
            <div className="resumen-venta__fila">
              <dt>Estado SUNAT</dt>
              <dd>{etiquetaEstadoSunat(venta.estadoComprobante)}</dd>
            </div>
          )}
        </dl>

        <h3 className="nueva-venta__seccion-titulo">Productos</h3>
        <div className="productos-lista">
          <div className="productos-tabla-contenedor">
            <table className="productos-tabla">
              <thead>
                <tr>
                  <th>Cant.</th>
                  <th>Descripción</th>
                  <th>P. unitario</th>
                  <th>Importe</th>
                </tr>
              </thead>
              <tbody>
                {venta.detalles.map((d) => (
                  <tr key={d.idDetalleVenta}>
                    <td data-label="Cant.">{d.cantidad}</td>
                    <td data-label="Descripción">
                      <span className="productos-tabla__detalle">
                        {descripcionDetalleConsulta(d)}
                      </span>
                    </td>
                    <td data-label="P. unitario">{soles(d.precioUnitario)}</td>
                    <td data-label="Importe">{soles(d.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <dl className="resumen-venta confirmacion__datos">
          <div className="resumen-venta__fila">
            <dt>Total</dt>
            <dd>{soles(venta.montoTotal)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Total pagado</dt>
            <dd>{soles(pagos.totalPagado)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Saldo pendiente</dt>
            <dd>{soles(pagos.saldoPendiente)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Estado de pago</dt>
            <dd>{etiquetaEstadoPago(pagos.estadoPago)}</dd>
          </div>
        </dl>

        <h3 className="nueva-venta__seccion-titulo">Historial de pagos</h3>
        {pagos.pagos.length === 0 ? (
          <p className="productos-lista__vacio">No hay pagos registrados.</p>
        ) : (
          <div className="productos-tabla-contenedor">
            <table className="productos-tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Método</th>
                  <th>Monto</th>
                  <th>Efectivo recibido</th>
                  <th>Vuelto</th>
                </tr>
              </thead>
              <tbody>
                {pagos.pagos.map((p) => (
                  <tr key={p.idPagoVenta}>
                    <td data-label="Fecha">{formatFechaLima(p.fechaRegistro)}</td>
                    <td data-label="Método">{etiquetaMetodoPago(p.metodoPago)}</td>
                    <td data-label="Monto">{soles(p.monto)}</td>
                    <td data-label="Efectivo recibido">
                      {p.montoRecibido !== null ? soles(p.montoRecibido) : '—'}
                    </td>
                    <td data-label="Vuelto">{p.vuelto !== null ? soles(p.vuelto) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="confirmacion__acciones">
          <button
            type="button"
            className="confirmacion__boton confirmacion__boton--primario"
            onClick={onDescargarPdf}
          >
            Descargar PDF
          </button>
          <button type="button" className="confirmacion__boton" onClick={onVolver}>
            Volver a Operaciones
          </button>
        </div>
      </div>
    </div>
  )
}

export function NewSalePage({ tipoAcceso, token, onVolver, onCerrarSesion }: NewSalePageProps) {
  const esTienda = tipoAcceso === 'tienda'
  const [grupo, setGrupo] = useState<GrupoComprobante>('boleta')
  const [tipoBoleta, setTipoBoleta] = useState<TipoBoleta>('interna')
  const [tipoDocumento, setTipoDocumento] = useState<TipoDocumento>('dni')
  const [numeroDocumento, setNumeroDocumento] = useState('')
  const [nombre, setNombre] = useState('')
  const [celular, setCelular] = useState('')
  const [correo, setCorreo] = useState('')
  const [estadoCliente, setEstadoCliente] = useState<EstadoCliente>({ estado: 'sin_buscar' })
  const [contactoOriginal, setContactoOriginal] = useState<ContactoOriginal | null>(null)
  const [editandoContacto, setEditandoContacto] = useState(false)
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null)
  const [tocados, setTocados] = useState({ nombre: false, celular: false, correo: false })
  const [toast, setToast] = useState<ToastDatos | null>(null)
  const [notificacionClienteNuevo, setNotificacionClienteNuevo] = useState(false)
  const [coincidencias, setCoincidencias] = useState<ClienteCoincidencia[]>([])
  const [modalAbierta, setModalAbierta] = useState(false)
  const [coincidenciaSeleccionadaId, setCoincidenciaSeleccionadaId] = useState<string | null>(null)
  const [tipoProducto, setTipoProducto] = useState<'silla' | 'mueble'>('silla')
  const [itemsVenta, setItemsVenta] = useState<ItemVenta[]>([])
  const [sillaCategoria, setSillaCategoria] = useState('')
  const [sillaModelo, setSillaModelo] = useState('')
  const [sillaColor, setSillaColor] = useState('')
  const [sillaEspecificaciones, setSillaEspecificaciones] = useState('')
  const [sillaCantidad, setSillaCantidad] = useState('1')
  const [sillaPrecio, setSillaPrecio] = useState('')
  const [sillaCatalogada, setSillaCatalogada] = useState<SillaBusqueda | null>(null)
  const [posiblesSillas, setPosiblesSillas] = useState<SillaBusqueda[]>([])
  const [buscandoSillas, setBuscandoSillas] = useState(false)
  const [modalSillasAbierta, setModalSillasAbierta] = useState(false)
  const [sillaSeleccionadaId, setSillaSeleccionadaId] = useState<string | null>(null)
  const [erroresSilla, setErroresSilla] = useState<{
    categoria?: string
    modelo?: string
    color?: string
    especificaciones?: string
    cantidad?: string
    precio?: string
  }>({})
  const [muebleNombre, setMuebleNombre] = useState('')
  const [muebleMedidas, setMuebleMedidas] = useState('')
  const [muebleMaterial, setMuebleMaterial] = useState('')
  const [muebleColor, setMuebleColor] = useState('')
  const [muebleEspecificaciones, setMuebleEspecificaciones] = useState('')
  const [muebleDetalle, setMuebleDetalle] = useState('')
  const [muebleCantidad, setMuebleCantidad] = useState('1')
  const [mueblePrecio, setMueblePrecio] = useState('')
  const [erroresMueble, setErroresMueble] = useState<{
    nombre?: string
    medidas?: string
    material?: string
    color?: string
    especificaciones?: string
    cantidad?: string
    precio?: string
  }>({})
  const [seccionActiva, setSeccionActiva] = useState('')
  const [fechaEntrega, setFechaEntrega] = useState('')
  const [modalidadEntrega, setModalidadEntrega] = useState<
    'retiro_inmediato' | 'entrega_programada'
  >('entrega_programada')
  const [tipoPago, setTipoPago] = useState<'parcial' | 'completo'>('parcial')
  const [pagoMetodo, setPagoMetodo] = useState<
    '' | 'efectivo' | 'yape_qr' | 'pos' | 'transferencia'
  >('')
  const [pagoMonto, setPagoMonto] = useState('')
  const [pagoMontoRecibido, setPagoMontoRecibido] = useState('')
  const [pagoReferencia, setPagoReferencia] = useState('')
  const [origen, setOrigen] = useState<'nueva' | 'cotizacion'>('nueva')
  const [codigoCotizacion, setCodigoCotizacion] = useState('')
  const [cotizacion, setCotizacion] = useState<CotizacionDetalle | null>(null)
  const [cotizacionDetectada, setCotizacionDetectada] = useState<CotizacionDetalle | null>(null)
  const [buscandoCotizacion, setBuscandoCotizacion] = useState(false)
  const [mensajeCotizacion, setMensajeCotizacion] = useState<string | null>(null)
  const [vendedores, setVendedores] = useState<VendedorActivo[]>([])
  const [idVendedor, setIdVendedor] = useState('')
  const [registrando, setRegistrando] = useState(false)
  const [ventaRegistrada, setVentaRegistrada] = useState<VentaRegistrada | null>(null)
  const [verDetalleActivo, setVerDetalleActivo] = useState(false)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [detalleVenta, setDetalleVenta] = useState<VentaDetalle | null>(null)
  const [detallePagos, setDetallePagos] = useState<ResumenPagosVenta | null>(null)
  const [modalVentaSinIdentificar, setModalVentaSinIdentificar] = useState(false)

  const buscandoRef = useRef(false)
  const coincidenciasRef = useRef(false)
  const registrandoRef = useRef(false)
  const enviandoVentaRef = useRef(false)
  const temporizadorToastRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const temporizadorNuevoRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const focoRetornoRef = useRef<HTMLElement | null>(null)
  const notificacionNuevoVisibleRef = useRef(false)
  const notificadoNuevoRef = useRef<string | null>(null)
  const claveConsultadaRef = useRef<string | null>(null)
  const claveDescartadaRef = useRef<string | null>(null)
  const claveResueltaRef = useRef<string | null>(null)
  const numeroRef = useRef<HTMLInputElement>(null)
  const nombreRef = useRef<HTMLInputElement>(null)
  const celularRef = useRef<HTMLInputElement>(null)
  const correoRef = useRef<HTMLInputElement>(null)
  const productosRef = useRef<HTMLLabelElement>(null)
  const sillaBusquedaRef = useRef('')
  const sillaManualConfirmadaRef = useRef<string | null>(null)
  const focoRetornoSillasRef = useRef<HTMLElement | null>(null)
  const sillaCategoriaRef = useRef<HTMLInputElement>(null)
  const sillaModeloRef = useRef<HTMLInputElement>(null)
  const sillaColorRef = useRef<HTMLInputElement>(null)
  const sillaEspecificacionesRef = useRef<HTMLTextAreaElement>(null)
  const sillaCantidadRef = useRef<HTMLInputElement>(null)
  const sillaPrecioRef = useRef<HTMLInputElement>(null)
  const agregarSillaRef = useRef<HTMLButtonElement>(null)
  const muebleNombreRef = useRef<HTMLInputElement>(null)
  const muebleMedidasRef = useRef<HTMLInputElement>(null)
  const muebleMaterialRef = useRef<HTMLInputElement>(null)
  const muebleColorRef = useRef<HTMLInputElement>(null)
  const muebleEspecificacionesRef = useRef<HTMLInputElement>(null)
  const muebleDetalleRef = useRef<HTMLInputElement>(null)
  const muebleCantidadRef = useRef<HTMLInputElement>(null)
  const mueblePrecioRef = useRef<HTMLInputElement>(null)
  const agregarMuebleRef = useRef<HTMLButtonElement>(null)
  const precioRefs = useRef<(HTMLInputElement | null)[]>([])

  const esFactura = grupo === 'factura'
  const esBoletaInterna = grupo === 'boleta' && tipoBoleta === 'interna'
  const buscando = estadoCliente.estado === 'buscando'
  const esExistente = estadoCliente.estado === 'existente'

  const esGenerico =
    esBoletaInterna &&
    numeroDocumento.trim() === '' &&
    nombre.trim() === '' &&
    celular.trim() === '' &&
    correo.trim() === ''

  // Reglas del comprobante al convertir una cotización en venta. El tipo de
  // documento del cliente ORIGINAL de la cotización fija qué comprobantes son
  // válidos: RUC → Factura; DNI/CE o sin documento → Boleta (interna o
  // electrónica con DNI/CE válido).
  const permiteFacturaCotizacion =
    origen === 'cotizacion' && cotizacion !== null && cotizacion.cliente.tipoDocumento === 'ruc'

  // Una cotización original con RUC se convierte SIEMPRE en Factura electrónica:
  // el comprobante queda bloqueado en Factura y el RUC/razón social no se pueden
  // editar (datos sensibles). El celular y el correo sí se pueden completar.
  const rucCotizacionBloqueado = permiteFacturaCotizacion

  const tieneDniOCeValido =
    (tipoDocumento === 'dni' || tipoDocumento === 'ce') &&
    numeroDocumento.trim() !== '' &&
    validarDocumento(tipoDocumento, numeroDocumento) === null

  const facturaDeshabilitada = origen === 'cotizacion' && !permiteFacturaCotizacion
  const boletaDeshabilitada = permiteFacturaCotizacion
  const electronicaDeshabilitada = origen === 'cotizacion' && !tieneDniOCeValido

  const requiereCompletarDocumento =
    estadoCliente.estado === 'existente' && estadoCliente.requiereCompletarDocumento

  const nombreReadOnly = esExistente || rucCotizacionBloqueado
  // Al convertir una cotización, celular y correo siempre se pueden editar o
  // completar (el RUC y la razón social sí están bloqueados). En venta nueva se
  // conserva el comportamiento existente de solo lectura según el cliente.
  const celularReadOnly =
    origen !== 'cotizacion' &&
    esExistente &&
    !editandoContacto &&
    contactoOriginal !== null &&
    contactoOriginal.celular !== ''
  const correoReadOnly =
    origen !== 'cotizacion' &&
    esExistente &&
    !editandoContacto &&
    contactoOriginal !== null &&
    contactoOriginal.correo !== ''

  const celularNormalizado = celular.replace(/\s+/g, '')
  const correoNormalizado = correo.trim().toLowerCase()

  const contactoExisteParaEditar =
    contactoOriginal !== null && (contactoOriginal.celular !== '' || contactoOriginal.correo !== '')

  const cambiosContactoPendientes =
    esExistente &&
    contactoOriginal !== null &&
    (celularNormalizado !== contactoOriginal.celular ||
      correoNormalizado !== contactoOriginal.correo)

  const claveCoincidencia = `${tipoDocumento}|${numeroDocumento.trim()}|${celular.replace(
    /\s+/g,
    '',
  )}|${correo.trim().toLowerCase()}`

  const esCompatibleConComprobante = (tipoDoc: 'dni' | 'ce' | 'ruc'): boolean => {
    if (esFactura) return tipoDoc === 'ruc'
    return tipoDoc === 'dni' || tipoDoc === 'ce'
  }

  const reproducirSonido = useCallback((tipo: 'nuevo' | 'coincidencias') => {
    try {
      const ventana = window as unknown as {
        AudioContext?: typeof AudioContext
        webkitAudioContext?: typeof AudioContext
      }
      const AudioCtor = ventana.AudioContext ?? ventana.webkitAudioContext
      if (AudioCtor === undefined) return
      if (audioContextRef.current === null) audioContextRef.current = new AudioCtor()
      const ctx = audioContextRef.current
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined)
      }
      const ahora = ctx.currentTime
      if (tipo === 'nuevo') {
        reproducirTono(ctx, 660, ahora, 0.18)
      } else {
        reproducirTono(ctx, 523, ahora, 0.15)
        reproducirTono(ctx, 784, ahora + 0.18, 0.15)
      }
    } catch {
      // Sin errores en consola: continuar en silencio.
    }
  }, [])

  const cerrarToast = useCallback(() => {
    if (temporizadorToastRef.current !== null) {
      clearTimeout(temporizadorToastRef.current)
      temporizadorToastRef.current = null
    }
    setToast(null)
  }, [])

  const mostrarToast = useCallback((datos: ToastDatos) => {
    if (temporizadorToastRef.current !== null) {
      clearTimeout(temporizadorToastRef.current)
      temporizadorToastRef.current = null
    }
    setToast(datos)
    temporizadorToastRef.current = setTimeout(() => {
      setToast(null)
      temporizadorToastRef.current = null
    }, 4500)
  }, [])

  const notificarClienteNuevo = useCallback(() => {
    if (!notificacionNuevoVisibleRef.current) {
      reproducirSonido('nuevo')
    }
    notificacionNuevoVisibleRef.current = true
    setNotificacionClienteNuevo(true)
    if (temporizadorNuevoRef.current !== null) clearTimeout(temporizadorNuevoRef.current)
    temporizadorNuevoRef.current = setTimeout(() => {
      setNotificacionClienteNuevo(false)
      notificacionNuevoVisibleRef.current = false
      temporizadorNuevoRef.current = null
    }, 4000)
  }, [reproducirSonido])

  const cerrarNotificacionNuevo = useCallback(() => {
    if (temporizadorNuevoRef.current !== null) clearTimeout(temporizadorNuevoRef.current)
    temporizadorNuevoRef.current = null
    notificacionNuevoVisibleRef.current = false
    setNotificacionClienteNuevo(false)
  }, [])

  useEffect(() => {
    return () => {
      if (temporizadorToastRef.current !== null) clearTimeout(temporizadorToastRef.current)
      if (temporizadorNuevoRef.current !== null) clearTimeout(temporizadorNuevoRef.current)
    }
  }, [])

  const notificarClienteNuevoUnaVez = useCallback(
    (clave: string) => {
      if (notificadoNuevoRef.current === clave) return
      notificadoNuevoRef.current = clave
      notificarClienteNuevo()
    },
    [notificarClienteNuevo],
  )

  const mostrarToastSinDocumento = useCallback(() => {
    mostrarToast({
      tipo: 'gris',
      titulo: 'Boleta interna',
      mensaje: 'El cliente continuará sin documento.',
    })
  }, [mostrarToast])

  const resetearResolucionCoincidencias = useCallback(() => {
    claveConsultadaRef.current = null
    claveDescartadaRef.current = null
    claveResueltaRef.current = null
    notificadoNuevoRef.current = null
  }, [])

  const aplicarClienteExistente = useCallback(
    (datos: DatosClienteExistente) => {
      setContactoOriginal({
        nombre: datos.nombre,
        celular: datos.celular ?? '',
        correo: datos.correo ?? '',
      })
      setNombre(datos.nombre)
      setCelular(datos.celular ?? '')
      setCorreo(datos.correo ?? '')
      setEditandoContacto(false)
      setCoincidencias([])
      setModalAbierta(false)
      setCoincidenciaSeleccionadaId(null)
      setEstadoCliente({
        estado: 'existente',
        idCliente: datos.idCliente,
        requiereCompletarDocumento: datos.requiereCompletarDocumento,
        documentoPendiente: datos.documentoPendiente,
      })
      mostrarToast({
        tipo: 'verde',
        titulo: 'Cliente encontrado',
        mensaje: 'Datos completados automáticamente.',
      })
    },
    [mostrarToast],
  )

  const focusTrasCliente = useCallback(
    (celularDato: string | null, correoDato: string | null) => {
      const celularEditable = celularDato === null || celularDato === ''
      const correoEditable = correoDato === null || correoDato === ''
      if (celularEditable) celularRef.current?.focus()
      else if (correoEditable) correoRef.current?.focus()
      else productosRef.current?.focus()
    },
    [],
  )

  const buscar = useCallback(
    async (tipo: TipoDocumento, numero: string) => {
      if (buscandoRef.current) return

      const limpio = numero.trim()
      const error = validarDocumento(tipo, limpio)
      if (error !== null) {
        setErrorBusqueda(error)
        setEstadoCliente({ estado: 'sin_buscar' })
        mostrarToast({ tipo: 'error', titulo: 'Documento inválido', mensaje: error })
        return
      }

      buscandoRef.current = true
      setErrorBusqueda(null)
      setEstadoCliente({ estado: 'buscando' })

      try {
        const cliente = await buscarCliente(token, tipo, limpio)
        aplicarClienteExistente({
          idCliente: cliente.idCliente,
          nombre: cliente.nombre,
          celular: cliente.celular,
          correo: cliente.correo,
          requiereCompletarDocumento: false,
          documentoPendiente: null,
        })
        focusTrasCliente(cliente.celular, cliente.correo)
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onCerrarSesion()
          return
        }
        if (err instanceof ApiError && err.status === 404) {
          setEstadoCliente({ estado: 'nuevo' })
          setContactoOriginal(null)
          setEditandoContacto(false)
          setCoincidencias([])
          setModalAbierta(false)
          setCoincidenciaSeleccionadaId(null)
          notificarClienteNuevoUnaVez(`${tipo}|${limpio}`)
          nombreRef.current?.focus()
          return
        }
        const mensaje =
          err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor'
        setErrorBusqueda(mensaje)
        setEstadoCliente({ estado: 'sin_buscar' })
        mostrarToast({ tipo: 'error', titulo: 'Error', mensaje })
      } finally {
        buscandoRef.current = false
      }
    },
    [
      token,
      onCerrarSesion,
      aplicarClienteExistente,
      notificarClienteNuevoUnaVez,
      focusTrasCliente,
      mostrarToast,
    ],
  )

  const consultarCoincidencias = useCallback(
    async (explicita: boolean): Promise<boolean> => {
      const tel = celular.replace(/\s+/g, '')
      const mail = correo.trim().toLowerCase()
      if (tel === '' && mail === '') return false
      const clienteEnPreparacion =
        estadoCliente.estado === 'nuevo' ||
        (estadoCliente.estado !== 'existente' &&
          esBoletaInterna &&
          numeroDocumento.trim() === '')
      if (!clienteEnPreparacion) return false
      if (
        claveCoincidencia === claveDescartadaRef.current ||
        claveCoincidencia === claveResueltaRef.current
      ) {
        return false
      }
      if (!explicita && claveCoincidencia === claveConsultadaRef.current) return false
      if (coincidenciasRef.current) return false

      coincidenciasRef.current = true
      try {
        const lista = await buscarCoincidenciasCliente(token, tel, mail)
        claveConsultadaRef.current = claveCoincidencia
        if (lista.length > 0) {
          const activo = document.activeElement
          focoRetornoRef.current = activo instanceof HTMLElement ? activo : null
          setCoincidencias(lista)
          setCoincidenciaSeleccionadaId(null)
          setModalAbierta(true)
          reproducirSonido('coincidencias')
          return true
        }
        setCoincidencias([])
        return false
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onCerrarSesion()
          return false
        }
        setCoincidencias([])
        return false
      } finally {
        coincidenciasRef.current = false
      }
    },
    [
      celular,
      correo,
      claveCoincidencia,
      estadoCliente,
      esBoletaInterna,
      numeroDocumento,
      token,
      onCerrarSesion,
      reproducirSonido,
    ],
  )

  useEffect(() => {
    const clienteEnPreparacion =
      estadoCliente.estado === 'nuevo' ||
      (estadoCliente.estado !== 'existente' &&
        esBoletaInterna &&
        numeroDocumento.trim() === '')
    if (!clienteEnPreparacion) {
      setCoincidencias([])
      return
    }
    const tieneContacto = celular.trim() !== '' || correo.trim() !== ''
    if (!tieneContacto) {
      setCoincidencias([])
      return
    }
    const temporizador = setTimeout(() => {
      void consultarCoincidencias(false)
    }, 700)
    return () => clearTimeout(temporizador)
  }, [celular, correo, estadoCliente, esBoletaInterna, numeroDocumento, consultarCoincidencias])

  const cerrarModal = useCallback(() => {
    setModalAbierta(false)
    setCoincidencias([])
    setCoincidenciaSeleccionadaId(null)
    if (focoRetornoRef.current !== null) {
      focoRetornoRef.current.focus()
      focoRetornoRef.current = null
    }
  }, [])

  const cancelarModal = useCallback(() => {
    cerrarModal()
  }, [cerrarModal])

  const esOtraPersona = useCallback(() => {
    claveDescartadaRef.current = claveCoincidencia
    cerrarModal()
    if (!esBoletaInterna && numeroDocumento.trim() === '') {
      numeroRef.current?.focus()
    } else if (nombre.trim() === '') {
      nombreRef.current?.focus()
    } else if (celular.trim() === '') {
      celularRef.current?.focus()
    } else if (correo.trim() === '') {
      correoRef.current?.focus()
    } else {
      productosRef.current?.focus()
    }
  }, [claveCoincidencia, cerrarModal, esBoletaInterna, numeroDocumento, nombre, celular, correo])

  const usarCoincidenciaSeleccionada = () => {
    const seleccionada = coincidencias.find((c) => c.idCliente === coincidenciaSeleccionadaId)
    if (seleccionada === undefined) return
    const clave = claveCoincidencia

    // CASO A: el cliente seleccionado ya tiene un documento real.
    if (
      seleccionada.tipoDocumento === 'dni' ||
      seleccionada.tipoDocumento === 'ce' ||
      seleccionada.tipoDocumento === 'ruc'
    ) {
      if (!esCompatibleConComprobante(seleccionada.tipoDocumento)) {
        mostrarToast({
          tipo: 'error',
          titulo: 'Cliente incompatible',
          mensaje: 'Este cliente no es compatible con el comprobante seleccionado.',
        })
        return
      }
      claveResueltaRef.current = clave
      cerrarModal()
      setTipoDocumento(seleccionada.tipoDocumento)
      setNumeroDocumento(seleccionada.numeroDocumento ?? '')
      aplicarClienteExistente({
        idCliente: seleccionada.idCliente,
        nombre: seleccionada.nombre,
        celular: seleccionada.celular,
        correo: seleccionada.correo,
        requiereCompletarDocumento: false,
        documentoPendiente: null,
      })
      focusTrasCliente(seleccionada.celular, seleccionada.correo)
      return
    }

    // CASO B/C: el cliente seleccionado está sin documento.
    const usuarioEscribioDocumento = numeroDocumento.trim() !== ''
    const documentoPendiente = usuarioEscribioDocumento
      ? { tipoDocumento, numeroDocumento: numeroDocumento.trim() }
      : null
    claveResueltaRef.current = clave
    cerrarModal()
    aplicarClienteExistente({
      idCliente: seleccionada.idCliente,
      nombre: seleccionada.nombre,
      celular: seleccionada.celular,
      correo: seleccionada.correo,
      requiereCompletarDocumento: usuarioEscribioDocumento,
      documentoPendiente,
    })
    if (usuarioEscribioDocumento) {
      mostrarToast({
        tipo: 'naranja',
        titulo: 'Documento pendiente de actualización',
        mensaje: 'Al confirmar la venta se actualizará el documento de este cliente.',
      })
    }
    focusTrasCliente(seleccionada.celular, seleccionada.correo)
  }

  const limpiarResolucionCliente = (borrarDatos: boolean, borrarDocumento = true) => {
    if (borrarDocumento) setNumeroDocumento('')
    setErrorBusqueda(null)
    setEstadoCliente({ estado: 'sin_buscar' })
    setContactoOriginal(null)
    setEditandoContacto(false)
    setCoincidencias([])
    setModalAbierta(false)
    setCoincidenciaSeleccionadaId(null)
    resetearResolucionCoincidencias()
    if (borrarDatos) {
      setNombre('')
      setCelular('')
      setCorreo('')
      setTocados({ nombre: false, celular: false, correo: false })
    }
  }

  const cambiarGrupo = (nuevo: GrupoComprobante) => {
    setGrupo(nuevo)
    setTipoBoleta('interna')
    setTipoDocumento(nuevo === 'factura' ? 'ruc' : 'dni')
    limpiarResolucionCliente(true)
    numeroRef.current?.focus()
    if (nuevo === 'boleta') mostrarToastSinDocumento()
  }

  const cambiarTipoBoleta = (nuevo: TipoBoleta) => {
    setTipoBoleta(nuevo)
    if (origen === 'cotizacion' && cotizacion !== null) {
      // Al convertir una cotización, alternar entre boleta interna y electrónica
      // no debe limpiar ni modificar los datos del cliente ya cargados.
      return
    }
    // Venta nueva: comportamiento existente.
    if (tipoDocumento === 'ruc') setTipoDocumento('dni')
    limpiarResolucionCliente(true, false)
    if (numeroDocumento.trim() === '') numeroRef.current?.focus()
    if (nuevo === 'interna') mostrarToastSinDocumento()
  }

  const cambiarTipoDocumento = (tipo: TipoDocumento) => {
    setTipoDocumento(tipo)
    setNumeroDocumento('')
    setErrorBusqueda(null)
    if (esExistente) {
      setNombre('')
      setCelular('')
      setCorreo('')
    }
    setEstadoCliente({ estado: 'sin_buscar' })
    setContactoOriginal(null)
    setEditandoContacto(false)
    resetearResolucionCoincidencias()
    numeroRef.current?.focus()
  }

  const onNumeroDocumentoChange = (valor: string) => {
    setNumeroDocumento(valor)
    setErrorBusqueda(null)
    if (estadoCliente.estado === 'existente' || estadoCliente.estado === 'nuevo') {
      setEstadoCliente({ estado: 'sin_buscar' })
      setContactoOriginal(null)
      setEditandoContacto(false)
      if (estadoCliente.estado === 'existente') {
        setNombre('')
        setCelular('')
        setCorreo('')
      }
    }
    resetearResolucionCoincidencias()
    if (esBoletaInterna && valor.trim() === '') {
      mostrarToastSinDocumento()
    }
    const numero = valor.trim()
    const longitudEsperada = tipoDocumento === 'dni' ? 8 : tipoDocumento === 'ruc' ? 11 : 0
    if (numero.length === longitudEsperada && longitudEsperada > 0) {
      buscar(tipoDocumento, numero)
    }
  }

  const comprobarInicioDatosPersonales = (hayDato: boolean) => {
    if (!esBoletaInterna) return
    if (numeroDocumento.trim() !== '') return
    if (!hayDato) return
    notificarClienteNuevoUnaVez('sin-documento')
  }

  const onNombreChange = (valor: string) => {
    if (nombreReadOnly) return
    setNombre(valor)
    comprobarInicioDatosPersonales(valor.trim() !== '' || celular.trim() !== '' || correo.trim() !== '')
  }

  const onCelularChange = (valor: string) => {
    if (celularReadOnly) return
    setCelular(valor)
    comprobarInicioDatosPersonales(nombre.trim() !== '' || valor.trim() !== '' || correo.trim() !== '')
  }

  const onCorreoChange = (valor: string) => {
    if (correoReadOnly) return
    setCorreo(valor)
    comprobarInicioDatosPersonales(nombre.trim() !== '' || celular.trim() !== '' || valor.trim() !== '')
  }

  const cambiarDocumento = () => {
    setNumeroDocumento('')
    setErrorBusqueda(null)
    setEstadoCliente({ estado: 'sin_buscar' })
    setContactoOriginal(null)
    setEditandoContacto(false)
    resetearResolucionCoincidencias()
    numeroRef.current?.focus()
  }

  const editarContacto = () => {
    setEditandoContacto(true)
  }

  const cancelarEdicionContacto = () => {
    if (contactoOriginal === null) return
    setNombre(contactoOriginal.nombre)
    setCelular(contactoOriginal.celular)
    setCorreo(contactoOriginal.correo)
    setEditandoContacto(false)
  }

  const onNumeroKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (buscando) return
    const numero = numeroDocumento.trim()
    if (estadoCliente.estado === 'existente' || estadoCliente.estado === 'nuevo') {
      if (estadoCliente.estado === 'existente') {
        focusTrasCliente(contactoOriginal?.celular ?? null, contactoOriginal?.correo ?? null)
      } else {
        nombreRef.current?.focus()
      }
      return
    }
    if (tipoDocumento === 'ce') {
      buscar(tipoDocumento, numero)
      return
    }
    const error = validarDocumento(tipoDocumento, numero)
    if (error !== null) {
      setErrorBusqueda(error)
      setEstadoCliente({ estado: 'sin_buscar' })
      mostrarToast({ tipo: 'error', titulo: 'Documento inválido', mensaje: error })
      return
    }
    buscar(tipoDocumento, numero)
  }

  const onNombreKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const nombreObligatorio =
      !esGenerico &&
      (estadoCliente.estado === 'nuevo' ||
        (esBoletaInterna && numeroDocumento.trim() === ''))
    if (nombreObligatorio && nombre.trim() === '') {
      setTocados((t) => ({ ...t, nombre: true }))
      return
    }
    celularRef.current?.focus()
  }

  const onCelularKeyDown = async (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const tel = celular.trim()
    if (tel !== '' && !/^\d{1,15}$/.test(tel)) {
      setTocados((t) => ({ ...t, celular: true }))
      return
    }
    const abrioModal = await consultarCoincidencias(true)
    if (!abrioModal) correoRef.current?.focus()
  }

  const onCorreoKeyDown = async (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const mail = correo.trim()
    if (mail !== '' && !REGEX_CORREO.test(mail)) {
      setTocados((t) => ({ ...t, correo: true }))
      return
    }
    const abrioModal = await consultarCoincidencias(true)
    if (!abrioModal) {
      productosRef.current?.focus()
    }
  }

  const errorNombre =
    tocados.nombre &&
    nombre.trim() === '' &&
    !esGenerico &&
    (estadoCliente.estado === 'nuevo' || (esBoletaInterna && numeroDocumento.trim() === ''))
      ? 'El nombre es obligatorio'
      : null

  const errorCelular =
    tocados.celular && celular.trim() !== '' && !/^\d{1,15}$/.test(celular.trim())
      ? 'El celular debe contener solo dígitos (máximo 15)'
      : null

  const errorCorreo =
    tocados.correo && correo.trim() !== '' && !REGEX_CORREO.test(correo.trim())
      ? 'Ingresa un correo válido'
      : null

  const totalProvisional = itemsVenta.reduce(
    (suma, item) => suma + item.cantidad * item.precioUnitario,
    0,
  )
  const totalUnidades = itemsVenta.reduce((suma, item) => suma + item.cantidad, 0)

  const soloSillas =
    itemsVenta.length > 0 && itemsVenta.every((item) => item.tipoItem !== 'mueble_personalizado')
  const retiroDisponible = soloSillas

  const fechaMinimaLima = (() => {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date())
    const obtener = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? ''
    return `${obtener('year')}-${obtener('month')}-${obtener('day')}`
  })()

  useEffect(() => {
    if (!retiroDisponible && modalidadEntrega === 'retiro_inmediato') {
      setModalidadEntrega('entrega_programada')
    }
  }, [retiroDisponible, modalidadEntrega])

  // Si en una cotización sin DNI/CE válido se queda Boleta electrónica
  // (p. ej. tras borrar el documento), se mantiene Boleta interna.
  useEffect(() => {
    if (
      origen === 'cotizacion' &&
      cotizacion !== null &&
      tipoBoleta === 'electronica' &&
      !tieneDniOCeValido
    ) {
      setTipoBoleta('interna')
    }
  }, [origen, cotizacion, tipoBoleta, tieneDniOCeValido])

  useEffect(() => {
    if (!esTienda) return
    const cargarVendedores = async () => {
      try {
        const lista = await obtenerVendedoresActivos(token)
        setVendedores(lista)
        if (lista.length > 0) setIdVendedor(lista[0].idVendedor)
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onCerrarSesion()
        }
      }
    }
    void cargarVendedores()
  }, [esTienda, token, onCerrarSesion])

  const nombreComprobanteSeleccionado = esFactura
    ? 'FACTURA ELECTRÓNICA'
    : tipoBoleta === 'interna'
      ? 'BOLETA INTERNA'
      : 'BOLETA ELECTRÓNICA'

  const nombreClienteResumen = (() => {
    if (estadoCliente.estado === 'existente') return mayusculas(nombre.trim()) || 'Cliente encontrado'
    if (esGenerico) return 'Cliente sin identificar'
    if (nombre.trim() !== '') return mayusculas(nombre.trim())
    return 'Cliente pendiente de registro'
  })()

  useEffect(() => {
    const categoria = sillaCategoria.trim()
    const modelo = sillaModelo.trim()
    sillaBusquedaRef.current = modelo
    if (categoria === '' || modelo.length < 2) {
      setPosiblesSillas([])
      setBuscandoSillas(false)
      return
    }
    setBuscandoSillas(true)
    const temporizador = setTimeout(() => {
      void (async () => {
        try {
          const lista = await buscarSillas(token, modelo)
          if (sillaBusquedaRef.current !== modelo) return
          setPosiblesSillas(lista)
          setBuscandoSillas(false)
          const combo = `${categoria.toLowerCase()}|${modelo.toLowerCase()}`
          if (lista.length > 0 && sillaManualConfirmadaRef.current !== combo) {
            const activo = document.activeElement
            focoRetornoSillasRef.current = activo instanceof HTMLElement ? activo : null
            setSillaSeleccionadaId(null)
            setModalSillasAbierta(true)
          }
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            onCerrarSesion()
            return
          }
          if (sillaBusquedaRef.current !== modelo) return
          setPosiblesSillas([])
          setBuscandoSillas(false)
        }
      })()
    }, 350)
    return () => clearTimeout(temporizador)
  }, [sillaCategoria, sillaModelo, token, onCerrarSesion])

  const usarSillaSeleccionada = () => {
    const silla = posiblesSillas.find((s) => s.idSilla === sillaSeleccionadaId)
    if (silla === undefined) return
    sillaManualConfirmadaRef.current = `${silla.nombreCategoria.toLowerCase()}|${silla.modelo.toLowerCase()}`
    setSillaCatalogada(silla)
    setSillaCategoria(silla.nombreCategoria)
    setSillaModelo(silla.modelo)
    setSillaColor(silla.color)
    setSillaEspecificaciones(silla.especificaciones ?? '')
    setSillaPrecio(String(silla.precioReferencial))
    if (sillaCantidad.trim() === '') setSillaCantidad('1')
    setModalSillasAbierta(false)
    setSillaSeleccionadaId(null)
    if (focoRetornoSillasRef.current !== null) {
      focoRetornoSillasRef.current.focus()
      focoRetornoSillasRef.current = null
    }
    sillaEspecificacionesRef.current?.focus()
  }

  const continuarComoManual = () => {
    sillaManualConfirmadaRef.current = `${sillaCategoria
      .trim()
      .toLowerCase()}|${sillaModelo.trim().toLowerCase()}`
    setSillaCatalogada(null)
    setSillaSeleccionadaId(null)
    setModalSillasAbierta(false)
    if (focoRetornoSillasRef.current !== null) {
      focoRetornoSillasRef.current.focus()
      focoRetornoSillasRef.current = null
    }
    sillaEspecificacionesRef.current?.focus()
  }

  const agregarSilla = () => {
    const categoria = sillaCategoria.trim()
    const modelo = sillaModelo.trim()
    const color = sillaColor.trim()
    const cantidadNumero = Number(sillaCantidad)
    const precio = Number(sillaPrecio)
    const errores: {
      categoria?: string
      modelo?: string
      color?: string
      especificaciones?: string
      cantidad?: string
      precio?: string
    } = {}
    if (categoria === '') errores.categoria = 'La categoría es obligatoria'
    if (modelo === '') errores.modelo = 'El modelo es obligatorio'
    if (color === '') errores.color = 'El color es obligatorio'
    if (sillaEspecificaciones.trim() === '') {
      errores.especificaciones = 'Las especificaciones son obligatorias'
    }
    if (!Number.isInteger(cantidadNumero) || cantidadNumero <= 0) {
      errores.cantidad = 'La cantidad debe ser un entero mayor que cero'
    }
    if (!Number.isFinite(precio) || precio < 0) {
      errores.precio = 'El precio debe ser mayor o igual a cero'
    }
    if (Object.keys(errores).length > 0) {
      setErroresSilla(errores)
      mostrarToast({
        tipo: 'error',
        titulo: 'Campos incompletos',
        mensaje: 'Completa los campos obligatorios marcados en rojo.',
      })
      return
    }
    if (sillaCatalogada !== null) {
      setItemsVenta((prev) => [
        ...prev,
        {
          tipoItem: 'catalogo',
          idSilla: sillaCatalogada.idSilla,
          modelo,
          color,
          nombreCategoria: categoria,
          especificaciones: sillaEspecificaciones.trim(),
          precioReferencial: sillaCatalogada.precioReferencial,
          cantidad: cantidadNumero,
          precioUnitario: precio,
        },
      ])
    } else {
      setItemsVenta((prev) => [
        ...prev,
        {
          tipoItem: 'manual',
          categoriaLibre: categoria,
          modeloNombreLibre: modelo,
          color,
          especificaciones: sillaEspecificaciones.trim(),
          cantidad: cantidadNumero,
          precioUnitario: precio,
        },
      ])
    }
    setSillaCategoria('')
    setSillaModelo('')
    setSillaColor('')
    setSillaEspecificaciones('')
    setSillaCantidad('1')
    setSillaPrecio('')
    setSillaCatalogada(null)
    setErroresSilla({})
    mostrarToast({ tipo: 'verde', titulo: 'Silla agregada', mensaje: 'Silla agregada.' })
  }

  const agregarMueble = () => {
    const nombre = muebleNombre.trim()
    const medidas = muebleMedidas.trim()
    const material = muebleMaterial.trim()
    const color = muebleColor.trim()
    const especificaciones = muebleEspecificaciones.trim()
    const cantidadNumero = Number(muebleCantidad)
    const precio = Number(mueblePrecio)
    const errores: {
      nombre?: string
      medidas?: string
      material?: string
      color?: string
      especificaciones?: string
      cantidad?: string
      precio?: string
    } = {}
    if (nombre === '') errores.nombre = 'El nombre del mueble es obligatorio'
    if (medidas === '') errores.medidas = 'Las medidas son obligatorias'
    if (material === '') errores.material = 'El material es obligatorio'
    if (color === '') errores.color = 'El color es obligatorio'
    if (especificaciones === '') errores.especificaciones = 'Las especificaciones son obligatorias'
    if (!Number.isInteger(cantidadNumero) || cantidadNumero <= 0) {
      errores.cantidad = 'La cantidad debe ser un entero mayor que cero'
    }
    if (!Number.isFinite(precio) || precio < 0) {
      errores.precio = 'El precio debe ser mayor o igual a cero'
    }
    if (Object.keys(errores).length > 0) {
      setErroresMueble(errores)
      mostrarToast({
        tipo: 'error',
        titulo: 'Campos incompletos',
        mensaje: 'Completa los campos obligatorios marcados en rojo.',
      })
      return
    }
    setItemsVenta((prev) => [
      ...prev,
      {
        tipoItem: 'mueble_personalizado',
        modeloNombreLibre: nombre,
        medidas,
        material,
        color,
        especificaciones,
        detalleAdicional: muebleDetalle.trim() || null,
        cantidad: cantidadNumero,
        precioUnitario: precio,
      },
    ])
    setMuebleNombre('')
    setMuebleMedidas('')
    setMuebleMaterial('')
    setMuebleColor('')
    setMuebleEspecificaciones('')
    setMuebleDetalle('')
    setMuebleCantidad('1')
    setMueblePrecio('')
    setErroresMueble({})
    mostrarToast({ tipo: 'verde', titulo: 'Mueble agregado', mensaje: 'Mueble agregado.' })
  }

  const actualizarCantidad = (indice: number, valor: string) => {
    setItemsVenta((prev) =>
      prev.map((item, i) => {
        if (i !== indice) return item
        const numero = Math.floor(Number(valor))
        if (!Number.isFinite(numero) || numero < 1) return { ...item, cantidad: 1 }
        return { ...item, cantidad: numero }
      }),
    )
  }

  const ajustarCantidad = (indice: number, delta: number) => {
    const item = itemsVenta[indice]
    if (item === undefined) return
    const siguiente = item.cantidad + delta
    if (siguiente < 1) return
    setItemsVenta((prev) => prev.map((it, i) => (i === indice ? { ...it, cantidad: siguiente } : it)))
  }

  const actualizarPrecio = (indice: number, valor: string) => {
    setItemsVenta((prev) =>
      prev.map((item, i) => {
        if (i !== indice) return item
        const numero = Number(valor)
        if (!Number.isFinite(numero) || numero < 0) return { ...item, precioUnitario: 0 }
        return { ...item, precioUnitario: numero }
      }),
    )
  }

  const eliminarItem = (indice: number) => {
    setItemsVenta((prev) => prev.filter((_, i) => i !== indice))
    mostrarToast({ tipo: 'verde', titulo: 'Producto eliminado', mensaje: 'Producto eliminado.' })
  }

  const onSillaCategoriaChange = (valor: string) => {
    setSillaCategoria(valor)
    if (sillaCatalogada !== null) setSillaCatalogada(null)
    setErroresSilla((prev) => ({ ...prev, categoria: undefined }))
  }

  const onSillaModeloChange = (valor: string) => {
    setSillaModelo(valor)
    if (sillaCatalogada !== null) setSillaCatalogada(null)
    setErroresSilla((prev) => ({ ...prev, modelo: undefined }))
  }

  const onSillaCategoriaKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (sillaCategoria.trim() === '') {
      setErroresSilla((prev) => ({ ...prev, categoria: 'La categoría es obligatoria' }))
      return
    }
    setErroresSilla((prev) => ({ ...prev, categoria: undefined }))
    sillaModeloRef.current?.focus()
  }

  const onSillaModeloKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (sillaModelo.trim() === '') {
      setErroresSilla((prev) => ({ ...prev, modelo: 'El modelo es obligatorio' }))
      return
    }
    setErroresSilla((prev) => ({ ...prev, modelo: undefined }))
    const combo = `${sillaCategoria.trim().toLowerCase()}|${sillaModelo.trim().toLowerCase()}`
    if (posiblesSillas.length > 0 && sillaManualConfirmadaRef.current !== combo) {
      const activo = document.activeElement
      focoRetornoSillasRef.current = activo instanceof HTMLElement ? activo : null
      setSillaSeleccionadaId(null)
      setModalSillasAbierta(true)
      return
    }
    sillaColorRef.current?.focus()
  }

  const onSillaColorChange = (valor: string) => {
    setSillaColor(valor)
    setErroresSilla((prev) => ({ ...prev, color: undefined }))
  }

  const onSillaColorKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (sillaColor.trim() === '') {
      setErroresSilla((prev) => ({ ...prev, color: 'El color es obligatorio' }))
      return
    }
    setErroresSilla((prev) => ({ ...prev, color: undefined }))
    sillaEspecificacionesRef.current?.focus()
  }

  const onSillaEspecificacionesKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter') return
    if (e.shiftKey) return
    e.preventDefault()
    sillaCantidadRef.current?.focus()
  }

  const onSillaCantidadKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const n = Number(sillaCantidad)
    if (!Number.isInteger(n) || n <= 0) {
      setErroresSilla((prev) => ({
        ...prev,
        cantidad: 'La cantidad debe ser un entero mayor que cero',
      }))
      return
    }
    setErroresSilla((prev) => ({ ...prev, cantidad: undefined }))
    sillaPrecioRef.current?.focus()
  }

  const onSillaPrecioKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const n = Number(sillaPrecio)
    if (!Number.isFinite(n) || n < 0) {
      setErroresSilla((prev) => ({
        ...prev,
        precio: 'El precio debe ser mayor o igual a cero',
      }))
      return
    }
    setErroresSilla((prev) => ({ ...prev, precio: undefined }))
    agregarSillaRef.current?.focus()
  }

  const onMuebleNombreKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (muebleNombre.trim() === '') {
      setErroresMueble((prev) => ({ ...prev, nombre: 'El nombre del mueble es obligatorio' }))
      return
    }
    setErroresMueble((prev) => ({ ...prev, nombre: undefined }))
    muebleMedidasRef.current?.focus()
  }

  const onMuebleMedidasKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    muebleMaterialRef.current?.focus()
  }

  const onMuebleMaterialKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    muebleColorRef.current?.focus()
  }

  const onMuebleColorKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    muebleEspecificacionesRef.current?.focus()
  }

  const onMuebleEspecificacionesKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    muebleDetalleRef.current?.focus()
  }

  const onMuebleDetalleKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    muebleCantidadRef.current?.focus()
  }

  const onMuebleCantidadKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const n = Number(muebleCantidad)
    if (!Number.isInteger(n) || n <= 0) {
      setErroresMueble((prev) => ({
        ...prev,
        cantidad: 'La cantidad debe ser un entero mayor que cero',
      }))
      return
    }
    setErroresMueble((prev) => ({ ...prev, cantidad: undefined }))
    mueblePrecioRef.current?.focus()
  }

  const onMueblePrecioKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const n = Number(mueblePrecio)
    if (!Number.isFinite(n) || n < 0) {
      setErroresMueble((prev) => ({
        ...prev,
        precio: 'El precio debe ser mayor o igual a cero',
      }))
      return
    }
    setErroresMueble((prev) => ({ ...prev, precio: undefined }))
    agregarMuebleRef.current?.focus()
  }

  const onItemCantidadKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>, indice: number) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    precioRefs.current[indice]?.focus()
  }

  const onItemPrecioKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>, indice: number) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    precioRefs.current[indice + 1]?.focus()
  }

  const tipoComprobante = esFactura
    ? 'factura'
    : tipoBoleta === 'interna'
      ? 'comprobante_interno'
      : 'boleta'

  const clienteResolvible = (() => {
    if (origen === 'cotizacion') return cotizacion !== null
    if (estadoCliente.estado === 'existente') return true
    if (esGenerico) return true
    if (numeroDocumento.trim() !== '') return true
    return esBoletaInterna
  })()

  const fechaValida = (() => {
    if (modalidadEntrega === 'retiro_inmediato') return retiroDisponible
    return fechaEntrega.trim() !== '' && fechaEntrega >= fechaMinimaLima
  })()

  const pagoAplicado = (() => {
    if (modalidadEntrega === 'retiro_inmediato') return totalProvisional
    if (tipoPago === 'completo') return totalProvisional
    const monto = Number(pagoMonto)
    return Number.isFinite(monto) ? monto : 0
  })()

  const pagoValido = (() => {
    if (pagoMetodo === '') return false

    const montoPagar =
      modalidadEntrega === 'retiro_inmediato' || tipoPago === 'completo'
        ? totalProvisional
        : Number(pagoMonto)

    if (!Number.isFinite(montoPagar) || montoPagar <= 0) return false
    if (tipoPago === 'parcial' && montoPagar > totalProvisional) return false

    if (pagoMetodo === 'efectivo') {
      const recibido = Number(pagoMontoRecibido)
      return Number.isFinite(recibido) && recibido >= montoPagar
    }

    return true
  })()

  const puedeRegistrar =
    !registrando &&
    (origen === 'cotizacion'
      ? cotizacion !== null && itemsVenta.length > 0 && fechaValida && pagoValido
      : clienteResolvible &&
        itemsVenta.length > 0 &&
        (!esTienda || idVendedor !== '') &&
        fechaValida &&
        pagoValido)

  const pagoVuelto =
    pagoMetodo === 'efectivo' ? Math.max(0, Number(pagoMontoRecibido) - pagoAplicado) : 0

  useEffect(() => {
    if (origen === 'cotizacion') {
      setBuscandoCotizacion(false)
      return
    }
    const codigo = codigoCotizacion.trim()
    if (codigo.length < 2) {
      setCotizacionDetectada(null)
      setMensajeCotizacion(null)
      setBuscandoCotizacion(false)
      return
    }
    setBuscandoCotizacion(true)
    setMensajeCotizacion(null)
    const temporizador = setTimeout(() => {
      void (async () => {
        try {
          const cot = await buscarCotizacion(token, codigo)
          if (codigoCotizacion.trim() !== codigo) return
          if (cot.estado !== 'vigente') {
            setCotizacionDetectada(null)
            setMensajeCotizacion(mensajeEstadoCotizacion(cot.estado))
            return
          }
          setCotizacionDetectada(cot)
          setMensajeCotizacion(null)
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            onCerrarSesion()
            return
          }
          if (codigoCotizacion.trim() !== codigo) return
          setCotizacionDetectada(null)
          setMensajeCotizacion(
            err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor',
          )
        } finally {
          if (codigoCotizacion.trim() === codigo) setBuscandoCotizacion(false)
        }
      })()
    }, 350)
    return () => clearTimeout(temporizador)
  }, [codigoCotizacion, origen, token, onCerrarSesion])

  const aplicarCotizacion = useCallback(() => {
    const cot = cotizacionDetectada
    if (cot === null) return
    const cliente = cot.cliente
    const tipoDoc = cliente.tipoDocumento

    // Ajusta el comprobante para que sea compatible con el documento del
    // cliente de la cotización (RUC → factura; DNI/CE/sin documento → boleta
    // interna). Así el select de tipo de documento muestra un valor coherente.
    setCotizacion(cot)
    setOrigen('cotizacion')
    setIdVendedor(cot.vendedor?.idVendedor ?? '')
    setGrupo(tipoDoc === 'ruc' ? 'factura' : 'boleta')
    setTipoBoleta('interna')
    setTipoDocumento(
      tipoDoc === 'dni' || tipoDoc === 'ce' || tipoDoc === 'ruc'
        ? (tipoDoc as TipoDocumento)
        : 'dni',
    )
    setNumeroDocumento(cliente.numeroDocumento ?? '')
    setNombre(cliente.nombre)
    setCelular(cliente.celular ?? '')
    setCorreo(cliente.correo ?? '')
    // Baseline del contacto del cliente de la cotización: sirve para detectar
    // cambios reales al confirmar y actualizar solo lo que se modificó.
    setContactoOriginal({
      nombre: cliente.nombre,
      celular: cliente.celular ?? '',
      correo: cliente.correo ?? '',
    })
    setEditandoContacto(false)
    setEstadoCliente({
      estado: 'existente',
      idCliente: cliente.idCliente,
      requiereCompletarDocumento: false,
      documentoPendiente: null,
    })
    setItemsVenta(cot.detalles.map(detalleCotizacionAItem))
  }, [cotizacionDetectada])

  const quitarCotizacion = useCallback(() => {
    setCotizacion(null)
    setCotizacionDetectada(null)
    setOrigen('nueva')
    setCodigoCotizacion('')
    setMensajeCotizacion(null)
    setItemsVenta([])
    setEstadoCliente({ estado: 'sin_buscar' })
    setNombre('')
    setCelular('')
    setCorreo('')
    setContactoOriginal(null)
    setEditandoContacto(false)
  }, [])

  const resolverCliente = useCallback(
    async (): Promise<{ idCliente: string; error?: string }> => {
      if (estadoCliente.estado === 'existente') {
        const id = estadoCliente.idCliente
        if (cambiosContactoPendientes && contactoOriginal !== null) {
          try {
            await actualizarContactoCliente(token, id, {
              nombre:
                nombre.trim() !== contactoOriginal.nombre ? nombre.trim() : undefined,
              celular:
                celular.replace(/\s+/g, '') !== contactoOriginal.celular
                  ? celular.trim()
                  : undefined,
              correo:
                correo.trim().toLowerCase() !== contactoOriginal.correo
                  ? correo.trim().toLowerCase()
                  : undefined,
            })
          } catch (err) {
            return {
              idCliente: '',
              error: err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor',
            }
          }
        }
        if (estadoCliente.requiereCompletarDocumento && estadoCliente.documentoPendiente) {
          try {
            const dp = estadoCliente.documentoPendiente
            await completarDocumentoCliente(token, id, {
              tipoDocumento: dp.tipoDocumento,
              numeroDocumento: dp.numeroDocumento,
            })
          } catch (err) {
            return {
              idCliente: '',
              error: err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor',
            }
          }
        }
        return { idCliente: id }
      }

      if (esGenerico) {
        try {
          const generico = await obtenerClienteGenerico(token)
          return { idCliente: generico.idCliente }
        } catch (err) {
          return {
            idCliente: '',
            error: err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor',
          }
        }
      }

      const tieneDocumento = numeroDocumento.trim() !== ''
      try {
        const creado = await crearCliente(token, {
          tipoDocumento: tieneDocumento ? tipoDocumento : 'sin_documento',
          numeroDocumento: tieneDocumento ? numeroDocumento.trim() : null,
          nombre: nombre.trim(),
          celular: celular.trim() || undefined,
          correo: correo.trim().toLowerCase() || undefined,
          tipoCliente: tieneDocumento && tipoDocumento === 'ruc' ? 'corporativo' : 'particular',
        })
        return { idCliente: creado.idCliente }
      } catch (err) {
        return {
          idCliente: '',
          error: err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor',
        }
      }
    },
    [
      estadoCliente,
      cambiosContactoPendientes,
      contactoOriginal,
      esGenerico,
      nombre,
      celular,
      correo,
      numeroDocumento,
      tipoDocumento,
      token,
    ],
  )

  const registrarVentaCore = useCallback(
    async (idCliente: string) => {
      if (registrandoRef.current) return
      registrandoRef.current = true
      setRegistrando(true)
      try {
      const detalles = itemsVenta.map((item) => {
        if (item.tipoItem === 'mueble_personalizado') {
          return {
            tipoItem: 'mueble_personalizado',
            modeloNombreLibre: item.modeloNombreLibre,
            medidas: item.medidas,
            material: item.material,
            color: item.color,
            especificaciones: item.especificaciones,
            detalleAdicional: item.detalleAdicional ?? null,
            cantidad: item.cantidad,
            precioUnitario: item.precioUnitario,
          }
        }
        if (item.tipoItem === 'catalogo') {
          return {
            tipoItem: 'catalogo',
            idSilla: item.idSilla,
            cantidad: item.cantidad,
            precioUnitario: item.precioUnitario,
          }
        }
        return {
          tipoItem: 'manual',
          categoriaLibre: item.categoriaLibre,
          modeloNombreLibre: item.modeloNombreLibre,
          color: item.color,
          especificaciones: item.especificaciones,
          cantidad: item.cantidad,
          precioUnitario: item.precioUnitario,
        }
      })

      const pagoInicial =
        pagoAplicado > 0
          ? {
              metodoPago: pagoMetodo,
              monto: pagoAplicado,
              montoRecibido: pagoMetodo === 'efectivo' ? Number(pagoMontoRecibido) : null,
              referenciaOperacion:
                pagoMetodo !== 'efectivo' && pagoReferencia.trim() !== ''
                  ? pagoReferencia.trim()
                  : null,
            }
          : null

      const fechaEnvio = modalidadEntrega === 'entrega_programada' ? fechaEntrega : null

      let venta: VentaRegistrada
      if (origen === 'cotizacion') {
        if (cotizacion === null) return
        const payload: ConvertirCotizacionPayload = {
          tipoComprobante,
          modalidadEntrega,
          fechaEntregaComprometida: fechaEnvio,
          pagoInicial,
        }
        if (idCliente !== '') payload.idCliente = idCliente
        venta = await convertirCotizacionAVenta(token, cotizacion.codigo, payload)
      } else {
        const payload: RegistrarVentaPayload = {
          idCliente,
          idVendedor: esTienda ? idVendedor : null,
          tipoComprobante,
          modalidadEntrega,
          fechaEntregaComprometida: fechaEnvio,
          detalles,
          pagoInicial,
        }
        venta = await registrarVenta(token, payload)
      }

      setVentaRegistrada(venta)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      const mensaje =
        err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor'
      mostrarToast({ tipo: 'error', titulo: 'No se pudo registrar la venta', mensaje })
    } finally {
      registrandoRef.current = false
      setRegistrando(false)
    }
    },
    [
      origen,
      cotizacion,
      itemsVenta,
      pagoAplicado,
      pagoMetodo,
      pagoMontoRecibido,
      pagoReferencia,
      token,
      tipoComprobante,
      modalidadEntrega,
      fechaEntrega,
      idVendedor,
      esTienda,
      registrando,
      onCerrarSesion,
      mostrarToast,
    ],
  )

  const registrarVentaHandler = useCallback(async () => {
    if (registrando || enviandoVentaRef.current) return
    enviandoVentaRef.current = true
    setRegistrando(true)
    try {
      if (origen === 'nueva' && esGenerico) {
        setModalVentaSinIdentificar(true)
        return
      }
      // Para Venta nueva y para conversión de cotización: resolverCliente
      // conserva el mismo idCliente, y antes de convertir actualiza el contacto
      // (PATCH /api/clientes/{id}/contacto) SOLO si celular o correo cambiaron.
      // Si esa actualización falla, se aborta sin convertir y se muestra el
      // mensaje del backend.
      const resuelto = await resolverCliente()
      if (resuelto.error !== undefined) {
        mostrarToast({ tipo: 'error', titulo: 'Cliente', mensaje: resuelto.error })
        return
      }
      await registrarVentaCore(resuelto.idCliente)
    } finally {
      enviandoVentaRef.current = false
      setRegistrando(false)
    }
  }, [registrando, origen, esGenerico, resolverCliente, registrarVentaCore, mostrarToast])

  const confirmarVentaSinIdentificar = useCallback(async () => {
    setModalVentaSinIdentificar(false)
    try {
      const generico = await obtenerClienteGenerico(token)
      await registrarVentaCore(generico.idCliente)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      mostrarToast({
        tipo: 'error',
        titulo: 'Cliente',
        mensaje: 'No se pudo obtener el cliente sin identificar.',
      })
    }
  }, [token, registrarVentaCore, onCerrarSesion, mostrarToast])

  const cancelarVentaSinIdentificar = useCallback(() => {
    setModalVentaSinIdentificar(false)
    numeroRef.current?.focus()
  }, [])

  const descargarPdf = useCallback(async () => {
    if (ventaRegistrada === null) return
    try {
      const respuesta = await fetch(`${API_URL}/api/ventas/${ventaRegistrada.idVenta}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!respuesta.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'PDF',
          mensaje: 'No se pudo generar el PDF',
        })
        return
      }
      const blob = await respuesta.blob()
      descargarBlob(blob, `venta-${ventaRegistrada.numeroInterno ?? ventaRegistrada.idVenta}.pdf`)
    } catch {
      mostrarToast({
        tipo: 'error',
        titulo: 'PDF',
        mensaje: 'No se pudo generar el PDF',
      })
    }
  }, [ventaRegistrada, token, mostrarToast])

  const descargarCotizacionPdf = useCallback(async () => {
    if (origen !== 'cotizacion' || cotizacion === null) return
    try {
      const respuesta = await fetch(
        `${API_URL}/api/cotizaciones/${encodeURIComponent(cotizacion.codigo)}/pdf`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      if (!respuesta.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'PDF',
          mensaje: 'No se pudo generar el PDF',
        })
        return
      }
      const blob = await respuesta.blob()
      descargarBlob(blob, `cotizacion-${cotizacion.codigo}.pdf`)
    } catch {
      mostrarToast({
        tipo: 'error',
        titulo: 'PDF',
        mensaje: 'No se pudo generar el PDF',
      })
    }
  }, [origen, cotizacion, token, mostrarToast])

  const verDetalle = useCallback(async () => {
    if (ventaRegistrada === null) return
    if (cargandoDetalle) return
    setCargandoDetalle(true)
    try {
      const [detalle, pagos] = await Promise.all([
        obtenerVentaDetalle(token, ventaRegistrada.idVenta),
        obtenerPagosVenta(token, ventaRegistrada.idVenta),
      ])
      setDetalleVenta(detalle)
      setDetallePagos(pagos)
      setVerDetalleActivo(true)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      mostrarToast({
        tipo: 'error',
        titulo: 'Detalle',
        mensaje: 'No se pudo cargar el detalle de la venta',
      })
    } finally {
      setCargandoDetalle(false)
    }
  }, [ventaRegistrada, cargandoDetalle, token, onCerrarSesion, mostrarToast])

  if (ventaRegistrada !== null) {
    if (verDetalleActivo && detalleVenta !== null && detallePagos !== null) {
      return (
        <PantallaDetalleVenta
          venta={detalleVenta}
          pagos={detallePagos}
          onDescargarPdf={descargarPdf}
          onVolver={onVolver}
        />
      )
    }

    return (
      <PantallaConfirmacionVenta
        venta={ventaRegistrada}
        celular={celular}
        correo={correo}
        onDescargarPdf={descargarPdf}
        onVerDetalle={verDetalle}
        onVolver={onVolver}
      />
    )
  }

  return (
    <div className="nueva-venta">
      <Encabezado onVolver={onVolver} />

      <div className="origen-venta">
        <div className="cotizacion-codigo">
          <label className="cotizacion-codigo__label" htmlFor="codigo-cotizacion">
            Código Cotización:
          </label>
          <input
            id="codigo-cotizacion"
            className="nueva-venta__input cotizacion-codigo__input"
            value={codigoCotizacion}
            onChange={(e) => setCodigoCotizacion(e.target.value)}
            autoComplete="off"
            placeholder="Ingresa el código"
            disabled={buscandoCotizacion || origen === 'cotizacion'}
          />
        </div>

        {buscandoCotizacion && (
          <p className="nueva-venta__buscando" role="status">
            Buscando cotización...
          </p>
        )}

        {mensajeCotizacion !== null && (
          <p className="nueva-venta__error cotizacion-mensaje">{mensajeCotizacion}</p>
        )}

        {cotizacionDetectada !== null && origen === 'nueva' && (
          <div className="cotizacion-resumen">
            <p>
              Cotización <strong>{mayusculas(cotizacionDetectada.codigo)}</strong> · Cliente:{' '}
              {mayusculas(cotizacionDetectada.cliente.nombre)} · Total:{' '}
              <strong>{soles(cotizacionDetectada.montoTotal)}</strong>
            </p>
            <button
              type="button"
              className="nueva-venta__buscar"
              onClick={() => aplicarCotizacion()}
            >
              Aplicar
            </button>
          </div>
        )}

        {origen === 'cotizacion' && cotizacion !== null && (
          <div className="cotizacion-resumen">
            <p>
              Cotización aplicada: <strong>{cotizacion.codigo}</strong> · Total:{' '}
              <strong>{soles(cotizacion.montoTotal)}</strong>
            </p>
            <button
              type="button"
              className="nueva-venta__buscar"
              onClick={() => void descargarCotizacionPdf()}
            >
              Descargar PDF
            </button>
            <button type="button" className="nueva-venta__cambiar" onClick={quitarCotizacion}>
              Quitar
            </button>
          </div>
        )}
      </div>

      <SeccionNuevaVenta
        numero="1"
        titulo="Comprobante y cliente"
        activa={seccionActiva === 'comprobante'}
        onActivar={() => setSeccionActiva('comprobante')}
      >
        {origen === 'nueva' && esTienda && (
          <div className="nueva-venta__seccion">
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Vendedor</span>
              <select
                className="nueva-venta__select"
                value={idVendedor}
                onChange={(e) => setIdVendedor(e.target.value)}
              >
                <option value="">Selecciona un vendedor</option>
                {vendedores.map((v) => (
                  <option key={v.idVendedor} value={v.idVendedor}>
                    {v.nombreCompleto}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        <fieldset className="nueva-venta__seccion">
          <legend className="nueva-venta__seccion-titulo">Comprobante</legend>
          <div className="nueva-venta__comprobantes">
            <label
              className={`comprobante-opcion${
                grupo === 'boleta' ? ' comprobante-opcion--activa' : ''
              }${boletaDeshabilitada ? ' comprobante-opcion--deshabilitada' : ''}`}
            >
              <input
                type="radio"
                name="comprobante"
                value="boleta"
                checked={grupo === 'boleta'}
                onChange={() => cambiarGrupo('boleta')}
                disabled={boletaDeshabilitada}
              />
              <span className="comprobante-opcion__icono" aria-hidden="true">
                <IconoBoleta />
              </span>
              <span className="comprobante-opcion__nombre">Boleta</span>
            </label>
            <label
              className={`comprobante-opcion comprobante-opcion--factura${
                esFactura ? ' comprobante-opcion--activa' : ''
              }${facturaDeshabilitada ? ' comprobante-opcion--deshabilitada' : ''}`}
            >
              <input
                type="radio"
                name="comprobante"
                value="factura"
                checked={esFactura}
                onChange={() => cambiarGrupo('factura')}
                disabled={facturaDeshabilitada}
              />
              <span className="comprobante-opcion__icono" aria-hidden="true">
                <IconoFactura />
              </span>
              <span className="comprobante-opcion__nombre">Factura</span>
            </label>
          </div>
        </fieldset>

        {grupo === 'boleta' && (
          <fieldset className="nueva-venta__seccion">
            <legend className="nueva-venta__seccion-titulo">Tipo de boleta</legend>
            <div className="segmentado" role="radiogroup" aria-label="Tipo de boleta">
              <label
                className={`segmentado__opcion${
                  tipoBoleta === 'interna' ? ' segmentado__opcion--activa' : ''
                }`}
              >
                <input
                  type="radio"
                  name="tipo-boleta"
                  value="interna"
                  checked={tipoBoleta === 'interna'}
                  onChange={() => cambiarTipoBoleta('interna')}
                />
                <span>Boleta interna</span>
              </label>
              <label
                className={`segmentado__opcion${
                  tipoBoleta === 'electronica' ? ' segmentado__opcion--activa' : ''
                }${electronicaDeshabilitada ? ' segmentado__opcion--deshabilitada' : ''}`}
              >
                <input
                  type="radio"
                  name="tipo-boleta"
                  value="electronica"
                  checked={tipoBoleta === 'electronica'}
                  onChange={() => cambiarTipoBoleta('electronica')}
                  disabled={electronicaDeshabilitada}
                />
                <span>Boleta electrónica</span>
              </label>
            </div>
          </fieldset>
        )}

        <div className="nueva-venta__seccion">
          <h3 className="nueva-venta__seccion-titulo">Documento</h3>
          {esFactura && <p className="nueva-venta__nota">Para facturas solo se usa RUC.</p>}
          <div className="nueva-venta__documento-fila">
            <label className="nueva-venta__campo nueva-venta__campo-tipo">
              <span className="nueva-venta__etiqueta">Tipo de documento</span>
              <select
                className="nueva-venta__select"
                value={tipoDocumento}
                onChange={(e) => cambiarTipoDocumento(e.target.value as TipoDocumento)}
                disabled={buscando || esFactura || origen === 'cotizacion'}
              >
                {esFactura ? (
                  <option value="ruc">RUC</option>
                ) : (
                  <>
                    <option value="dni">DNI</option>
                    <option value="ce">CE</option>
                  </>
                )}
              </select>
            </label>
            <label className="nueva-venta__campo nueva-venta__campo-numero">
              <span className="nueva-venta__etiqueta">
                Número de documento{esBoletaInterna ? ' (opcional)' : ''}
              </span>
              <input
                ref={numeroRef}
                className="nueva-venta__input"
                value={numeroDocumento}
                onChange={(e) => onNumeroDocumentoChange(e.target.value)}
                onKeyDown={onNumeroKeyDown}
                disabled={buscando}
                readOnly={origen === 'cotizacion' || rucCotizacionBloqueado}
                maxLength={tipoDocumento === 'ce' ? 11 : tipoDocumento === 'dni' ? 8 : 11}
                inputMode={tipoDocumento === 'ce' ? 'text' : 'numeric'}
                autoComplete="off"
                aria-invalid={errorBusqueda !== null ? true : undefined}
              />
            </label>
            {tipoDocumento === 'ce' && (
              <button
                type="button"
                className="nueva-venta__buscar"
                onClick={() => buscar(tipoDocumento, numeroDocumento)}
                disabled={buscando}
              >
                {buscando ? 'Buscando...' : 'Buscar'}
              </button>
            )}
          </div>
          {buscando && (
            <p className="nueva-venta__buscando" role="status">
              Buscando cliente...
            </p>
          )}
        </div>

        <div className="nueva-venta__seccion">
          <h3 className="nueva-venta__seccion-titulo">Datos del cliente</h3>
          <div className="cliente-datos">
            <label className="nueva-venta__campo cliente-datos__nombre">
              <span className="nueva-venta__etiqueta">{etiquetaNombre(tipoDocumento)}</span>
              <input
                ref={nombreRef}
                className="nueva-venta__input"
                value={nombre}
                onChange={(e) => onNombreChange(e.target.value)}
                onKeyDown={onNombreKeyDown}
                onBlur={() => setTocados((t) => ({ ...t, nombre: true }))}
                readOnly={nombreReadOnly}
                disabled={buscando}
                autoComplete="off"
                aria-invalid={errorNombre !== null ? true : undefined}
                aria-describedby={errorNombre !== null ? 'error-nombre' : undefined}
              />
              {errorNombre !== null && (
                <span id="error-nombre" className="nueva-venta__error">
                  {errorNombre}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Celular (opcional)</span>
              <input
                ref={celularRef}
                className="nueva-venta__input"
                value={celular}
                onChange={(e) => onCelularChange(e.target.value)}
                onKeyDown={onCelularKeyDown}
                onBlur={() => setTocados((t) => ({ ...t, celular: true }))}
                readOnly={celularReadOnly}
                disabled={buscando}
                inputMode="numeric"
                maxLength={15}
                autoComplete="off"
                aria-invalid={errorCelular !== null ? true : undefined}
                aria-describedby={errorCelular !== null ? 'error-celular' : undefined}
              />
              {errorCelular !== null && (
                <span id="error-celular" className="nueva-venta__error">
                  {errorCelular}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Correo electrónico (opcional)</span>
              <input
                ref={correoRef}
                className="nueva-venta__input"
                type="email"
                value={correo}
                onChange={(e) => onCorreoChange(e.target.value)}
                onKeyDown={onCorreoKeyDown}
                onBlur={() => setTocados((t) => ({ ...t, correo: true }))}
                readOnly={correoReadOnly}
                disabled={buscando}
                autoComplete="off"
                aria-invalid={errorCorreo !== null ? true : undefined}
                aria-describedby={errorCorreo !== null ? 'error-correo' : undefined}
              />
              {errorCorreo !== null && (
                <span id="error-correo" className="nueva-venta__error">
                  {errorCorreo}
                </span>
              )}
            </label>
          </div>

          {esExistente && (
            <div className="cliente-datos__acciones">
              {requiereCompletarDocumento && (
                <>
                  <span className="nueva-venta__pendiente-doc">Documento nuevo pendiente</span>
                  <button
                    type="button"
                    className="nueva-venta__cambiar"
                    onClick={cambiarDocumento}
                  >
                    Cambiar documento
                  </button>
                </>
              )}
              {origen !== 'cotizacion' &&
                (editandoContacto ? (
                  <button
                    type="button"
                    className="nueva-venta__cambiar"
                    onClick={cancelarEdicionContacto}
                  >
                    Cancelar edición
                  </button>
                ) : (
                  (contactoExisteParaEditar || cambiosContactoPendientes) && (
                    <button type="button" className="nueva-venta__cambiar" onClick={editarContacto}>
                      Editar contacto
                    </button>
                  )
                ))}
            </div>
          )}
          {cambiosContactoPendientes && (
            <p className="nueva-venta__nota-contacto">
              Los cambios de contacto se guardarán al confirmar la venta.
            </p>
          )}
        </div>
      </SeccionNuevaVenta>

      <SeccionNuevaVenta
        numero="2"
        titulo="Productos"
        activa={seccionActiva === 'productos'}
        onActivar={() => setSeccionActiva('productos')}
      >
        <p className="nueva-venta__productos-intro">
          {origen === 'cotizacion'
            ? 'Productos cargados desde la cotización.'
            : 'Agrega los productos incluidos en la venta.'}
        </p>

        {origen === 'nueva' && (
          <>
            <div className="segmentado" role="radiogroup" aria-label="Tipo de producto">
          <label
            className={`segmentado__opcion${
              tipoProducto === 'silla' ? ' segmentado__opcion--activa' : ''
            }`}
            ref={productosRef}
            tabIndex={-1}
          >
            <input
              type="radio"
              name="tipo-producto"
              value="silla"
              checked={tipoProducto === 'silla'}
              onChange={() => setTipoProducto('silla')}
            />
            <span>Silla</span>
          </label>
          <label
            className={`segmentado__opcion${
              tipoProducto === 'mueble' ? ' segmentado__opcion--activa' : ''
            }`}
          >
            <input
              type="radio"
              name="tipo-producto"
              value="mueble"
              checked={tipoProducto === 'mueble'}
              onChange={() => setTipoProducto('mueble')}
            />
            <span>Mueble</span>
          </label>
        </div>

        {tipoProducto === 'silla' && (
          <div className="producto-form">
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Categoría</span>
              <input
                ref={sillaCategoriaRef}
                className="nueva-venta__input"
                value={sillaCategoria}
                onChange={(e) => onSillaCategoriaChange(e.target.value)}
                onKeyDown={onSillaCategoriaKeyDown}
                autoComplete="off"
                aria-invalid={erroresSilla.categoria !== undefined ? true : undefined}
                aria-describedby={
                  erroresSilla.categoria !== undefined ? 'error-silla-categoria' : undefined
                }
              />
              {erroresSilla.categoria !== undefined && (
                <span id="error-silla-categoria" className="nueva-venta__error">
                  {erroresSilla.categoria}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Modelo</span>
              <input
                ref={sillaModeloRef}
                className="nueva-venta__input"
                value={sillaModelo}
                onChange={(e) => onSillaModeloChange(e.target.value)}
                onKeyDown={onSillaModeloKeyDown}
                autoComplete="off"
                aria-invalid={erroresSilla.modelo !== undefined ? true : undefined}
                aria-describedby={
                  erroresSilla.modelo !== undefined ? 'error-silla-modelo' : undefined
                }
              />
              {erroresSilla.modelo !== undefined && (
                <span id="error-silla-modelo" className="nueva-venta__error">
                  {erroresSilla.modelo}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Color</span>
              <input
                ref={sillaColorRef}
                className="nueva-venta__input"
                value={sillaColor}
                onChange={(e) => onSillaColorChange(e.target.value)}
                onKeyDown={onSillaColorKeyDown}
                autoComplete="off"
                aria-invalid={erroresSilla.color !== undefined ? true : undefined}
                aria-describedby={erroresSilla.color !== undefined ? 'error-silla-color' : undefined}
              />
              {erroresSilla.color !== undefined && (
                <span id="error-silla-color" className="nueva-venta__error">
                  {erroresSilla.color}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo producto-form__ancho-completo">
              <span className="nueva-venta__etiqueta">Especificaciones</span>
              <textarea
                ref={sillaEspecificacionesRef}
                className="nueva-venta__input nueva-venta__textarea"
                value={sillaEspecificaciones}
                onChange={(e) => setSillaEspecificaciones(e.target.value)}
                onKeyDown={onSillaEspecificacionesKeyDown}
                rows={3}
                autoComplete="off"
                aria-invalid={erroresSilla.especificaciones !== undefined ? true : undefined}
                aria-describedby={
                  erroresSilla.especificaciones !== undefined
                    ? 'error-silla-especificaciones'
                    : undefined
                }
              />
              {erroresSilla.especificaciones !== undefined && (
                <span id="error-silla-especificaciones" className="nueva-venta__error">
                  {erroresSilla.especificaciones}
                </span>
              )}
              <span className="nueva-venta__nota">
                Enter avanza al siguiente campo · Shift+Enter inserta salto de línea
              </span>
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Cantidad</span>
              <input
                ref={sillaCantidadRef}
                className="nueva-venta__input"
                value={sillaCantidad}
                onChange={(e) => setSillaCantidad(e.target.value)}
                onKeyDown={onSillaCantidadKeyDown}
                inputMode="numeric"
                autoComplete="off"
                aria-invalid={erroresSilla.cantidad !== undefined ? true : undefined}
                aria-describedby={
                  erroresSilla.cantidad !== undefined ? 'error-silla-cantidad' : undefined
                }
              />
              {erroresSilla.cantidad !== undefined && (
                <span id="error-silla-cantidad" className="nueva-venta__error">
                  {erroresSilla.cantidad}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Precio unitario</span>
              <input
                ref={sillaPrecioRef}
                className="nueva-venta__input"
                value={sillaPrecio}
                onChange={(e) => setSillaPrecio(e.target.value)}
                onKeyDown={onSillaPrecioKeyDown}
                inputMode="decimal"
                placeholder="0.00"
                autoComplete="off"
                aria-invalid={erroresSilla.precio !== undefined ? true : undefined}
                aria-describedby={erroresSilla.precio !== undefined ? 'error-silla-precio' : undefined}
              />
              {erroresSilla.precio !== undefined && (
                <span id="error-silla-precio" className="nueva-venta__error">
                  {erroresSilla.precio}
                </span>
              )}
            </label>
            <button
              ref={agregarSillaRef}
              type="button"
              className="producto-form__agregar producto-form__ancho-completo"
              onClick={agregarSilla}
            >
              Agregar silla
            </button>
            {buscandoSillas && (
              <p className="nueva-venta__buscando producto-form__ancho-completo" role="status">
                Buscando sillas...
              </p>
            )}
          </div>
        )}

        {tipoProducto === 'mueble' && (
          <div className="producto-form">
            <label className="nueva-venta__campo producto-form__ancho-completo">
              <span className="nueva-venta__etiqueta">Mueble</span>
              <input
                ref={muebleNombreRef}
                className="nueva-venta__input"
                value={muebleNombre}
                onChange={(e) => setMuebleNombre(e.target.value)}
                onKeyDown={onMuebleNombreKeyDown}
                autoComplete="off"
                aria-invalid={erroresMueble.nombre !== undefined ? true : undefined}
                aria-describedby={erroresMueble.nombre !== undefined ? 'error-mueble-nombre' : undefined}
              />
              {erroresMueble.nombre !== undefined && (
                <span id="error-mueble-nombre" className="nueva-venta__error">
                  {erroresMueble.nombre}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo producto-form__ancho-completo">
              <span className="nueva-venta__etiqueta">Medidas</span>
              <input
                ref={muebleMedidasRef}
                className="nueva-venta__input"
                value={muebleMedidas}
                onChange={(e) => setMuebleMedidas(e.target.value)}
                onKeyDown={onMuebleMedidasKeyDown}
                autoComplete="off"
                aria-invalid={erroresMueble.medidas !== undefined ? true : undefined}
                aria-describedby={erroresMueble.medidas !== undefined ? 'error-mueble-medidas' : undefined}
              />
              {erroresMueble.medidas !== undefined && (
                <span id="error-mueble-medidas" className="nueva-venta__error">
                  {erroresMueble.medidas}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Material</span>
              <input
                ref={muebleMaterialRef}
                className="nueva-venta__input"
                value={muebleMaterial}
                onChange={(e) => setMuebleMaterial(e.target.value)}
                onKeyDown={onMuebleMaterialKeyDown}
                autoComplete="off"
                aria-invalid={erroresMueble.material !== undefined ? true : undefined}
                aria-describedby={erroresMueble.material !== undefined ? 'error-mueble-material' : undefined}
              />
              {erroresMueble.material !== undefined && (
                <span id="error-mueble-material" className="nueva-venta__error">
                  {erroresMueble.material}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Color</span>
              <input
                ref={muebleColorRef}
                className="nueva-venta__input"
                value={muebleColor}
                onChange={(e) => setMuebleColor(e.target.value)}
                onKeyDown={onMuebleColorKeyDown}
                autoComplete="off"
                aria-invalid={erroresMueble.color !== undefined ? true : undefined}
                aria-describedby={erroresMueble.color !== undefined ? 'error-mueble-color' : undefined}
              />
              {erroresMueble.color !== undefined && (
                <span id="error-mueble-color" className="nueva-venta__error">
                  {erroresMueble.color}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo producto-form__ancho-completo">
              <span className="nueva-venta__etiqueta">Especificaciones</span>
              <input
                ref={muebleEspecificacionesRef}
                className="nueva-venta__input"
                value={muebleEspecificaciones}
                onChange={(e) => setMuebleEspecificaciones(e.target.value)}
                onKeyDown={onMuebleEspecificacionesKeyDown}
                autoComplete="off"
                aria-invalid={erroresMueble.especificaciones !== undefined ? true : undefined}
                aria-describedby={
                  erroresMueble.especificaciones !== undefined
                    ? 'error-mueble-especificaciones'
                    : undefined
                }
              />
              {erroresMueble.especificaciones !== undefined && (
                <span id="error-mueble-especificaciones" className="nueva-venta__error">
                  {erroresMueble.especificaciones}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo producto-form__ancho-completo">
              <span className="nueva-venta__etiqueta">Detalle adicional (opcional)</span>
              <input
                ref={muebleDetalleRef}
                className="nueva-venta__input"
                value={muebleDetalle}
                onChange={(e) => setMuebleDetalle(e.target.value)}
                onKeyDown={onMuebleDetalleKeyDown}
                autoComplete="off"
              />
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Cantidad</span>
              <input
                ref={muebleCantidadRef}
                className="nueva-venta__input"
                value={muebleCantidad}
                onChange={(e) => setMuebleCantidad(e.target.value)}
                onKeyDown={onMuebleCantidadKeyDown}
                inputMode="numeric"
                autoComplete="off"
                aria-invalid={erroresMueble.cantidad !== undefined ? true : undefined}
                aria-describedby={erroresMueble.cantidad !== undefined ? 'error-mueble-cantidad' : undefined}
              />
              {erroresMueble.cantidad !== undefined && (
                <span id="error-mueble-cantidad" className="nueva-venta__error">
                  {erroresMueble.cantidad}
                </span>
              )}
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Precio unitario</span>
              <input
                ref={mueblePrecioRef}
                className="nueva-venta__input"
                value={mueblePrecio}
                onChange={(e) => setMueblePrecio(e.target.value)}
                onKeyDown={onMueblePrecioKeyDown}
                inputMode="decimal"
                placeholder="0.00"
                autoComplete="off"
                aria-invalid={erroresMueble.precio !== undefined ? true : undefined}
                aria-describedby={erroresMueble.precio !== undefined ? 'error-mueble-precio' : undefined}
              />
              {erroresMueble.precio !== undefined && (
                <span id="error-mueble-precio" className="nueva-venta__error">
                  {erroresMueble.precio}
                </span>
              )}
            </label>
            <button
              ref={agregarMuebleRef}
              type="button"
              className="producto-form__agregar producto-form__ancho-completo"
              onClick={agregarMueble}
            >
              Agregar mueble
            </button>
          </div>
        )}
          </>
        )}

        <div className="productos-lista">
          <h3 className="nueva-venta__seccion-titulo">Productos agregados</h3>
          {itemsVenta.length === 0 ? (
            <p className="productos-lista__vacio">No has agregado productos todavía.</p>
          ) : (
            <div className="productos-tabla-contenedor">
              <table className="productos-tabla">
                <thead>
                  <tr>
                    <th>Cantidad</th>
                    <th>Producto</th>
                    <th>Detalle</th>
                    <th>Precio unitario</th>
                    <th>Subtotal</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {itemsVenta.map((item, indice) => (
                    <tr key={indice}>
                      <td data-label="Cantidad">
                        <div className="productos-tabla__cantidad">
                          <button
                            type="button"
                            className="productos-tabla__paso"
                            onClick={() => ajustarCantidad(indice, -1)}
                            aria-label="Disminuir cantidad"
                            disabled={origen === 'cotizacion' || registrando}
                          >
                            −
                          </button>
                          <input
                            className="nueva-venta__input productos-tabla__cantidad-input"
                            value={item.cantidad}
                            onChange={(e) => actualizarCantidad(indice, e.target.value)}
                            onKeyDown={(e) => onItemCantidadKeyDown(e, indice)}
                            inputMode="numeric"
                            autoComplete="off"
                            disabled={origen === 'cotizacion' || registrando}
                          />
                          <button
                            type="button"
                            className="productos-tabla__paso"
                            onClick={() => ajustarCantidad(indice, 1)}
                            aria-label="Aumentar cantidad"
                            disabled={origen === 'cotizacion' || registrando}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td data-label="Producto">
                        <span className="productos-tabla__tipo">{etiquetaTipoItem(item)}</span>
                        <strong className="productos-tabla__nombre">
                          {item.tipoItem === 'catalogo' ? item.modelo : item.modeloNombreLibre}
                        </strong>
                        {item.tipoItem !== 'mueble_personalizado' && (
                          <span className="productos-tabla__detalle">{item.color}</span>
                        )}
                      </td>
                      <td data-label="Detalle">
                        {item.tipoItem === 'mueble_personalizado' ? (
                          <>
                            <span className="productos-tabla__detalle">{item.medidas}</span>
                            <span className="productos-tabla__detalle">
                              Material: {item.material}
                            </span>
                            <span className="productos-tabla__detalle">Color: {item.color}</span>
                            <span className="productos-tabla__detalle">
                              {item.especificaciones}
                            </span>
                            {item.detalleAdicional !== null && (
                              <span className="productos-tabla__detalle">
                                {item.detalleAdicional}
                              </span>
                            )}
                          </>
                        ) : item.tipoItem === 'catalogo' ? (
                          <>
                            <span className="productos-tabla__detalle">
                              {item.nombreCategoria}
                            </span>
                            <span className="productos-tabla__detalle">
                              {item.especificaciones}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="productos-tabla__detalle">
                              {item.categoriaLibre}
                            </span>
                            <span className="productos-tabla__detalle">
                              {item.especificaciones}
                            </span>
                          </>
                        )}
                      </td>
                      <td data-label="Precio unitario">
                        <input
                          ref={(el) => {
                            precioRefs.current[indice] = el
                          }}
                          className="nueva-venta__input productos-tabla__precio-input"
                          value={item.precioUnitario}
                          onChange={(e) => actualizarPrecio(indice, e.target.value)}
                          onKeyDown={(e) => onItemPrecioKeyDown(e, indice)}
                          inputMode="decimal"
                          autoComplete="off"
                          disabled={origen === 'cotizacion' || registrando}
                        />
                      </td>
                      <td data-label="Subtotal">
                        <strong className="productos-tabla__subtotal">
                          {soles(item.cantidad * item.precioUnitario)}
                        </strong>
                      </td>
                      <td data-label="Acción">
                        <button
                          type="button"
                          className="productos-tabla__eliminar"
                          onClick={() => eliminarItem(indice)}
                          disabled={origen === 'cotizacion' || registrando}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {itemsVenta.length > 0 && (
            <div className="productos-resumen">
              <span className="productos-resumen__dato">
                Líneas de producto: {itemsVenta.length}
              </span>
              <span className="productos-resumen__dato">
                Total de unidades: {totalUnidades}
              </span>
              <strong className="productos-resumen__total">
                Total provisional: {soles(totalProvisional)}
              </strong>
            </div>
          )}
        </div>
      </SeccionNuevaVenta>

      <SeccionNuevaVenta
        numero="3"
        titulo="Entrega"
        activa={seccionActiva === 'entrega'}
        onActivar={() => setSeccionActiva('entrega')}
      >
        <div className="segmentado" role="radiogroup" aria-label="Modalidad de entrega">
          <label
            className={`segmentado__opcion${
              modalidadEntrega === 'retiro_inmediato' ? ' segmentado__opcion--activa' : ''
            }`}
          >
            <input
              type="radio"
              name="modalidad-entrega"
              value="retiro_inmediato"
              checked={modalidadEntrega === 'retiro_inmediato'}
              onChange={() => setModalidadEntrega('retiro_inmediato')}
              disabled={!retiroDisponible}
            />
            <span>Retiro inmediato</span>
          </label>
          <label
            className={`segmentado__opcion${
              modalidadEntrega === 'entrega_programada' ? ' segmentado__opcion--activa' : ''
            }`}
          >
            <input
              type="radio"
              name="modalidad-entrega"
              value="entrega_programada"
              checked={modalidadEntrega === 'entrega_programada'}
              onChange={() => setModalidadEntrega('entrega_programada')}
            />
            <span>Entrega programada</span>
          </label>
        </div>

        {modalidadEntrega === 'retiro_inmediato' ? (
          <div className="entrega-aviso">
            <p>El cliente se lleva los productos ahora.</p>
            <p>Debe pagarse el total completo: {soles(totalProvisional)}.</p>
          </div>
        ) : (
          <label className="nueva-venta__campo entrega-fecha">
            <span className="nueva-venta__etiqueta">Fecha de entrega comprometida</span>
            <input
              type="date"
              className="nueva-venta__input"
              value={fechaEntrega}
              min={fechaMinimaLima}
              onChange={(e) => setFechaEntrega(e.target.value)}
            />
          </label>
        )}

        {!retiroDisponible && (
          <p className="entrega-nota">El retiro inmediato está disponible solo para sillas.</p>
        )}
      </SeccionNuevaVenta>

      <SeccionNuevaVenta
        numero="4"
        titulo="Pago"
        activa={seccionActiva === 'pago'}
        onActivar={() => setSeccionActiva('pago')}
      >
        {modalidadEntrega === 'retiro_inmediato' ? (
          <div className="pago-total">
            <p className="pago-total__titulo">Pago total</p>
            <p className="pago-total__monto">{soles(totalProvisional)}</p>
            <div className="pago-parcial">
              <label className="nueva-venta__campo">
                <span className="nueva-venta__etiqueta">Método de pago</span>
                <select
                  className="nueva-venta__select"
                  value={pagoMetodo}
                  onChange={(e) =>
                    setPagoMetodo(
                      e.target.value as
                        | ''
                        | 'efectivo'
                        | 'yape_qr'
                        | 'pos'
                        | 'transferencia',
                    )
                  }
                >
                  <option value="">Selecciona un método</option>
                  <option value="efectivo">Efectivo</option>
                  <option value="yape_qr">Yape / QR</option>
                  <option value="pos">POS</option>
                  <option value="transferencia">Transferencia</option>
                </select>
              </label>
              {pagoMetodo === 'efectivo' && (
                <>
                  <label className="nueva-venta__campo">
                    <span className="nueva-venta__etiqueta">Total a pagar</span>
                    <input
                      className="nueva-venta__input"
                      value={soles(totalProvisional)}
                      readOnly
                    />
                  </label>
                  <label className="nueva-venta__campo">
                    <span className="nueva-venta__etiqueta">Efectivo recibido</span>
                    <input
                      className="nueva-venta__input"
                      value={pagoMontoRecibido}
                      onChange={(e) => setPagoMontoRecibido(e.target.value)}
                      inputMode="decimal"
                      placeholder="0.00"
                      autoComplete="off"
                    />
                  </label>
                  <p className="pago-total__nota">Vuelto: {soles(pagoVuelto)}</p>
                </>
              )}
              {pagoMetodo !== '' && pagoMetodo !== 'efectivo' && (
                <label className="nueva-venta__campo">
                  <span className="nueva-venta__etiqueta">
                    Referencia de operación (opcional)
                  </span>
                  <input
                    className="nueva-venta__input"
                    value={pagoReferencia}
                    onChange={(e) => setPagoReferencia(e.target.value)}
                    placeholder="Ej.: 20250804123456"
                    autoComplete="off"
                  />
                </label>
              )}
            </div>
            <p className="pago-total__nota">
              El retiro inmediato exige el pago completo de la venta.
            </p>
          </div>
        ) : (
          <div className="pago-opciones">
            <div
              className="segmentado"
              role="radiogroup"
              aria-label="Tipo de pago"
            >
              <label
                className={`segmentado__opcion${
                  tipoPago === 'parcial' ? ' segmentado__opcion--activa' : ''
                }`}
              >
                <input
                  type="radio"
                  name="tipo-pago"
                  value="parcial"
                  checked={tipoPago === 'parcial'}
                  onChange={() => setTipoPago('parcial')}
                />
                <span>Adelanto parcial</span>
              </label>
              <label
                className={`segmentado__opcion${
                  tipoPago === 'completo' ? ' segmentado__opcion--activa' : ''
                }`}
              >
                <input
                  type="radio"
                  name="tipo-pago"
                  value="completo"
                  checked={tipoPago === 'completo'}
                  onChange={() => setTipoPago('completo')}
                />
                <span>Pago completo</span>
              </label>
            </div>

            {tipoPago === 'parcial' && (
              <div className="pago-parcial">
                <label className="nueva-venta__campo">
                  <span className="nueva-venta__etiqueta">Monto del adelanto</span>
                  <input
                    className="nueva-venta__input"
                    value={pagoMonto}
                    onChange={(e) => setPagoMonto(e.target.value)}
                    inputMode="decimal"
                    placeholder="0.00"
                    autoComplete="off"
                  />
                </label>
                <label className="nueva-venta__campo">
                  <span className="nueva-venta__etiqueta">Método de pago</span>
                  <select
                    className="nueva-venta__select"
                    value={pagoMetodo}
                    onChange={(e) =>
                      setPagoMetodo(
                        e.target.value as
                          | ''
                          | 'efectivo'
                          | 'yape_qr'
                          | 'pos'
                          | 'transferencia',
                      )
                    }
                  >
                    <option value="">Selecciona un método</option>
                    <option value="efectivo">Efectivo</option>
                    <option value="yape_qr">Yape / QR</option>
                    <option value="pos">POS</option>
                    <option value="transferencia">Transferencia</option>
                  </select>
                </label>
                {pagoMetodo === 'efectivo' && (
                  <>
                    <label className="nueva-venta__campo">
                      <span className="nueva-venta__etiqueta">Efectivo recibido</span>
                      <input
                        className="nueva-venta__input"
                        value={pagoMontoRecibido}
                        onChange={(e) => setPagoMontoRecibido(e.target.value)}
                        inputMode="decimal"
                        placeholder="0.00"
                        autoComplete="off"
                      />
                    </label>
                    <p className="pago-total__nota">Vuelto: {soles(pagoVuelto)}</p>
                  </>
                )}
                {pagoMetodo !== '' && pagoMetodo !== 'efectivo' && (
                  <label className="nueva-venta__campo">
                    <span className="nueva-venta__etiqueta">
                      Referencia de operación (opcional)
                    </span>
                    <input
                      className="nueva-venta__input"
                      value={pagoReferencia}
                      onChange={(e) => setPagoReferencia(e.target.value)}
                      placeholder="Ej.: 20250804123456"
                      autoComplete="off"
                    />
                  </label>
                )}
              </div>
            )}

            {tipoPago === 'completo' && (
              <div className="pago-parcial">
                <label className="nueva-venta__campo">
                  <span className="nueva-venta__etiqueta">Método de pago</span>
                  <select
                    className="nueva-venta__select"
                    value={pagoMetodo}
                    onChange={(e) =>
                      setPagoMetodo(
                        e.target.value as
                          | ''
                          | 'efectivo'
                          | 'yape_qr'
                          | 'pos'
                          | 'transferencia',
                      )
                    }
                  >
                    <option value="">Selecciona un método</option>
                    <option value="efectivo">Efectivo</option>
                    <option value="yape_qr">Yape / QR</option>
                    <option value="pos">POS</option>
                    <option value="transferencia">Transferencia</option>
                  </select>
                </label>
                {pagoMetodo === 'efectivo' && (
                  <>
                    <label className="nueva-venta__campo">
                      <span className="nueva-venta__etiqueta">Total a pagar</span>
                      <input
                        className="nueva-venta__input"
                        value={soles(totalProvisional)}
                        readOnly
                      />
                    </label>
                    <label className="nueva-venta__campo">
                      <span className="nueva-venta__etiqueta">Efectivo recibido</span>
                      <input
                        className="nueva-venta__input"
                        value={pagoMontoRecibido}
                        onChange={(e) => setPagoMontoRecibido(e.target.value)}
                        inputMode="decimal"
                        placeholder="0.00"
                        autoComplete="off"
                      />
                    </label>
                    <p className="pago-total__nota">Vuelto: {soles(pagoVuelto)}</p>
                  </>
                )}
                {pagoMetodo !== '' && pagoMetodo !== 'efectivo' && (
                  <label className="nueva-venta__campo">
                    <span className="nueva-venta__etiqueta">
                      Referencia de operación (opcional)
                    </span>
                    <input
                      className="nueva-venta__input"
                      value={pagoReferencia}
                      onChange={(e) => setPagoReferencia(e.target.value)}
                      placeholder="Ej.: 20250804123456"
                      autoComplete="off"
                    />
                  </label>
                )}
              </div>
            )}
          </div>
        )}
      </SeccionNuevaVenta>

      <SeccionNuevaVenta
        numero="5"
        titulo="Resumen y confirmación"
        activa={seccionActiva === 'resumen'}
        onActivar={() => setSeccionActiva('resumen')}
      >
        <dl className="resumen-venta">
          <div className="resumen-venta__fila">
            <dt>Comprobante</dt>
            <dd>{nombreComprobanteSeleccionado}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Cliente</dt>
            <dd>{nombreClienteResumen}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Productos</dt>
            <dd>
              {itemsVenta.length} {itemsVenta.length === 1 ? 'producto' : 'productos'}
            </dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Total</dt>
            <dd>{soles(totalProvisional)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Total pagado</dt>
            <dd>{soles(pagoAplicado)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Saldo pendiente</dt>
            <dd>{soles(Math.max(0, totalProvisional - pagoAplicado))}</dd>
          </div>
          {pagoMetodo !== '' && (
            <div className="resumen-venta__fila">
              <dt>Método de pago</dt>
              <dd>{etiquetaMetodoPago(pagoMetodo)}</dd>
            </div>
          )}
          {pagoMetodo === 'efectivo' && (
            <div className="resumen-venta__fila">
              <dt>Efectivo recibido</dt>
              <dd>{soles(Number(pagoMontoRecibido) || 0)}</dd>
            </div>
          )}
          {pagoMetodo === 'efectivo' && (
            <div className="resumen-venta__fila">
              <dt>Vuelto</dt>
              <dd>{soles(pagoVuelto)}</dd>
            </div>
          )}
        </dl>
      </SeccionNuevaVenta>

      <div className="registrar-pie">
        <button
          type="button"
          className="registrar-pie__boton"
          onClick={() => void registrarVentaHandler()}
          disabled={!puedeRegistrar}
        >
          {registrando ? 'Registrando venta...' : 'Registrar venta'}
        </button>
      </div>

      {toast !== null && <Toast toast={toast} onCerrar={cerrarToast} />}

      {notificacionClienteNuevo && (
        <div className="notificacion-cliente-nuevo" role="status" aria-live="polite">
          <div className="notificacion-cliente-nuevo__texto">
            <strong>Cliente nuevo</strong>
            <span>¡Bienvenido a MobiFlow! Completa sus datos para continuar.</span>
          </div>
          <button
            type="button"
            className="notificacion-cliente-nuevo__cerrar"
            onClick={cerrarNotificacionNuevo}
            aria-label="Cerrar notificación"
          >
            <IconoCerrar />
          </button>
        </div>
      )}

      {modalAbierta && (
        <ModalCoincidencias
          coincidencias={coincidencias}
          seleccionadaId={coincidenciaSeleccionadaId}
          onSeleccionar={setCoincidenciaSeleccionadaId}
          onUsar={usarCoincidenciaSeleccionada}
          onOtraPersona={esOtraPersona}
          onCancelar={cancelarModal}
        />
      )}

      {modalSillasAbierta && (
        <ModalPosiblesSillas
          sillas={posiblesSillas}
          seleccionadaId={sillaSeleccionadaId}
          onSeleccionar={setSillaSeleccionadaId}
          onUsar={usarSillaSeleccionada}
          onCancelar={continuarComoManual}
        />
      )}

      {modalVentaSinIdentificar && (
        <ModalConfirmacionSinIdentificar
          titulo="Venta sin cliente identificado"
          mensaje="No se registraron datos del cliente. ¿Deseas continuar usando Cliente sin identificar?"
          onConfirmar={() => void confirmarVentaSinIdentificar()}
          onCancelar={cancelarVentaSinIdentificar}
        />
      )}
    </div>
  )
}

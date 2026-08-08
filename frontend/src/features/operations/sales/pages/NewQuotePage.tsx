import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import {
  buscarCliente,
  buscarCoincidenciasCliente,
  crearCliente,
  obtenerClienteGenerico,
} from '../services/customerService'
import { buscarSillas } from '../services/catalogService'
import { crearCotizacion, obtenerVendedoresActivos } from '../services/salesService'
import type {
  ClienteCoincidencia,
  CotizacionRegistrada,
  ItemVenta,
  SillaBusqueda,
  TipoDocumento,
} from '../types/sale.types'
import { mayusculas, soles } from '../../../dashboard/utils/format'
import { descargarBlob } from '../../../../lib/download'
import {
  IconoCerrar,
  ModalCoincidencias,
  ModalConfirmacionSinIdentificar,
  ModalPosiblesSillas,
  SeccionNuevaVenta,
  Toast,
  etiquetaDocumento,
  etiquetaNombre,
  validarDocumento,
} from './NewSalePage'
import type { ToastDatos } from './NewSalePage'
import '../NewSalePage.css'

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

const REGEX_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

type EstadoClienteCot =
  | { estado: 'sin_buscar' }
  | { estado: 'buscando' }
  | { estado: 'nuevo' }
  | { estado: 'existente'; idCliente: string }

interface ContactoOriginal {
  nombre: string
  celular: string
  correo: string
}

interface NewQuotePageProps {
  tipoAcceso: string
  nombreCompleto: string
  token: string
  onVolver: () => void
  onCerrarSesion: () => void
}

function etiquetaTipoItem(item: ItemVenta): string {
  if (item.tipoItem === 'catalogo' || item.tipoItem === 'manual') return 'SILLA'
  return 'MUEBLE'
}

function descripcionItem(item: ItemVenta): string {
  if (item.tipoItem === 'mueble_personalizado') {
    return [
      item.modeloNombreLibre,
      item.medidas ? `Medidas: ${item.medidas}` : '',
      item.material ? `Material: ${item.material}` : '',
      item.color ? `Color: ${item.color}` : '',
      item.especificaciones,
      item.detalleAdicional ? `Detalle adicional: ${item.detalleAdicional}` : '',
    ]
      .filter((x) => x !== '')
      .join(' · ')
  }
  if (item.tipoItem === 'catalogo') {
    return [
      item.nombreCategoria,
      item.modelo,
      item.color ? `Color: ${item.color}` : '',
      item.especificaciones,
    ]
      .filter((x) => x !== '')
      .join(' · ')
  }
  return [
    item.categoriaLibre,
    item.modeloNombreLibre,
    item.color ? `Color: ${item.color}` : '',
    item.especificaciones,
  ]
    .filter((x) => x !== '')
    .join(' · ')
}

function fechaExpiraLima(dias: number): string | null {
  if (!Number.isInteger(dias) || dias <= 0) return null
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const anio = Number(partes.find((p) => p.type === 'year')?.value)
  const mes = Number(partes.find((p) => p.type === 'month')?.value)
  const dia = Number(partes.find((p) => p.type === 'day')?.value)
  const fechaLima = new Date(Date.UTC(anio, mes - 1, dia))
  fechaLima.setUTCDate(fechaLima.getUTCDate() + dias)
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(fechaLima)
}

function EncabezadoCotizacion({ onVolver }: { onVolver: () => void }) {
  return (
    <header className="nueva-venta__encabezado">
      <div>
        <h2 className="nueva-venta__titulo">Nueva cotización</h2>
        <p className="nueva-venta__subtitulo">
          Completa la información para registrar la cotización
        </p>
      </div>
      <button type="button" className="nueva-venta__volver" onClick={onVolver}>
        Volver a Operaciones
      </button>
    </header>
  )
}

function PantallaConfirmacionCotizacion({
  cotizacion,
  nombreCliente,
  onDescargarPdf,
  onVerDetalle,
  onVolver,
}: {
  cotizacion: CotizacionRegistrada
  nombreCliente: string
  onDescargarPdf: () => void
  onVerDetalle: () => void
  onVolver: () => void
}) {
  return (
    <div className="nueva-venta">
      <div className="confirmacion">
        <h2 className="confirmacion__titulo">Cotización registrada correctamente</h2>
        <dl className="resumen-venta confirmacion__datos">
          <div className="resumen-venta__fila">
            <dt>Código de cotización</dt>
            <dd>{cotizacion.codigo}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Responsable</dt>
            <dd>{cotizacion.nombreResponsable || '—'}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Tipo de responsable</dt>
            <dd>{cotizacion.tipoResponsable === 'administrador' ? 'Administrador' : 'Vendedor'}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Cliente</dt>
            <dd>{nombreCliente}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Total</dt>
            <dd>{soles(cotizacion.montoTotal)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Fecha de expiración</dt>
            <dd>{cotizacion.fechaExpiracion}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Estado</dt>
            <dd>Vigente</dd>
          </div>
        </dl>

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
      </div>
    </div>
  )
}

function PantallaDetalleCotizacion({
  cotizacion,
  nombreCliente,
  documentoCliente,
  detalles,
  diasVigencia,
  onDescargarPdf,
  onVolver,
}: {
  cotizacion: CotizacionRegistrada
  nombreCliente: string
  documentoCliente: string
  detalles: ItemVenta[]
  diasVigencia: number
  onDescargarPdf: () => void
  onVolver: () => void
}) {
  const expiracion = fechaExpiraLima(diasVigencia)
  const total = detalles.reduce((suma, item) => suma + item.cantidad * item.precioUnitario, 0)

  return (
    <div className="nueva-venta">
      <div className="confirmacion">
        <h2 className="confirmacion__titulo">Detalle de la cotización</h2>
        <dl className="resumen-venta confirmacion__datos">
          <div className="resumen-venta__fila">
            <dt>Código</dt>
            <dd>{cotizacion.codigo}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Responsable</dt>
            <dd>{cotizacion.nombreResponsable || '—'}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Tipo de responsable</dt>
            <dd>{cotizacion.tipoResponsable === 'administrador' ? 'Administrador' : 'Vendedor'}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Cliente</dt>
            <dd>{nombreCliente}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Documento</dt>
            <dd>{documentoCliente}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Estado</dt>
            <dd>Vigente</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Vigencia</dt>
            <dd>{diasVigencia} días</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Fecha de expiración</dt>
            <dd>{expiracion ?? cotizacion.fechaExpiracion}</dd>
          </div>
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
                {detalles.map((item, indice) => (
                  <tr key={indice}>
                    <td data-label="Cant.">{item.cantidad}</td>
                    <td data-label="Descripción">
                      <span className="productos-tabla__detalle">{descripcionItem(item)}</span>
                    </td>
                    <td data-label="P. unitario">{soles(item.precioUnitario)}</td>
                    <td data-label="Importe">{soles(item.cantidad * item.precioUnitario)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <dl className="resumen-venta confirmacion__datos">
          <div className="resumen-venta__fila">
            <dt>Total</dt>
            <dd>{soles(total)}</dd>
          </div>
        </dl>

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

export function NewQuotePage({
  tipoAcceso,
  nombreCompleto,
  token,
  onVolver,
  onCerrarSesion,
}: NewQuotePageProps) {
  const esTienda = tipoAcceso === 'tienda'

  const [tipoDocumento, setTipoDocumento] = useState<TipoDocumento>('dni')
  const [numeroDocumento, setNumeroDocumento] = useState('')
  const [nombre, setNombre] = useState('')
  const [celular, setCelular] = useState('')
  const [correo, setCorreo] = useState('')
  const [estadoCliente, setEstadoCliente] = useState<EstadoClienteCot>({ estado: 'sin_buscar' })
  const [contactoOriginal, setContactoOriginal] = useState<ContactoOriginal | null>(null)
  const [editandoContacto, setEditandoContacto] = useState(false)
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null)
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

  const [diasVigencia, setDiasVigencia] = useState('7')
  const [vendedores, setVendedores] = useState<{ idVendedor: string; nombreCompleto: string }[]>([])
  const [idVendedor, setIdVendedor] = useState('')
  const [registrando, setRegistrando] = useState(false)
  const [cotizacionRegistrada, setCotizacionRegistrada] = useState<CotizacionRegistrada | null>(null)
  const [verDetalleActivo, setVerDetalleActivo] = useState(false)
  const [modalCotizacionSinIdentificar, setModalCotizacionSinIdentificar] = useState(false)

  const buscandoRef = useRef(false)
  const coincidenciasRef = useRef(false)
  const registrandoRef = useRef(false)
  const temporizadorToastRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const temporizadorNuevoRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sillaBusquedaRef = useRef('')
  const sillaManualConfirmadaRef = useRef<string | null>(null)
  const focoRetornoSillasRef = useRef<HTMLElement | null>(null)
  const notificacionNuevoVisibleRef = useRef(false)
  const numeroRef = useRef<HTMLInputElement>(null)
  const nombreRef = useRef<HTMLInputElement>(null)
  const celularRef = useRef<HTMLInputElement>(null)
  const correoRef = useRef<HTMLInputElement>(null)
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
  const productosRef = useRef<HTMLLabelElement>(null)
  const vendedorRef = useRef<HTMLSelectElement>(null)

  const buscando = estadoCliente.estado === 'buscando'
  const esExistente = estadoCliente.estado === 'existente'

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

  useEffect(() => {
    return () => {
      if (temporizadorToastRef.current !== null) clearTimeout(temporizadorToastRef.current)
      if (temporizadorNuevoRef.current !== null) clearTimeout(temporizadorNuevoRef.current)
    }
  }, [])

  const notificarClienteNuevo = useCallback(() => {
    notificacionNuevoVisibleRef.current = true
    setNotificacionClienteNuevo(true)
    if (temporizadorNuevoRef.current !== null) clearTimeout(temporizadorNuevoRef.current)
    temporizadorNuevoRef.current = setTimeout(() => {
      setNotificacionClienteNuevo(false)
      notificacionNuevoVisibleRef.current = false
      temporizadorNuevoRef.current = null
    }, 4000)
  }, [])

  const cerrarNotificacionNuevo = useCallback(() => {
    if (temporizadorNuevoRef.current !== null) clearTimeout(temporizadorNuevoRef.current)
    temporizadorNuevoRef.current = null
    notificacionNuevoVisibleRef.current = false
    setNotificacionClienteNuevo(false)
  }, [])

  const aplicarClienteExistente = useCallback(
    (datos: { idCliente: string; nombre: string; celular: string | null; correo: string | null }) => {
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
      setEstadoCliente({ estado: 'existente', idCliente: datos.idCliente })
      mostrarToast({ tipo: 'verde', titulo: 'Cliente encontrado', mensaje: 'Datos completados automáticamente.' })
    },
    [mostrarToast],
  )

  const focusTrasCliente = useCallback(
    (celularDato: string | null, correoDato: string | null) => {
      const celularEditable = celularDato === null || celularDato === ''
      const correoEditable = correoDato === null || correoDato === ''
      if (celularEditable) celularRef.current?.focus()
      else if (correoEditable) correoRef.current?.focus()
      else if (esTienda) vendedorRef.current?.focus()
      else productosRef.current?.focus()
    },
    [esTienda],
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
          notificarClienteNuevo()
          nombreRef.current?.focus()
          return
        }
        const mensaje = err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor'
        setErrorBusqueda(mensaje)
        setEstadoCliente({ estado: 'sin_buscar' })
        mostrarToast({ tipo: 'error', titulo: 'Error', mensaje })
      } finally {
        buscandoRef.current = false
      }
    },
    [token, onCerrarSesion, aplicarClienteExistente, notificarClienteNuevo, focusTrasCliente, mostrarToast],
  )

  const consultarCoincidencias = useCallback(
    async (): Promise<boolean> => {
      const tel = celular.replace(/\s+/g, '')
      const mail = correo.trim().toLowerCase()
      if (tel === '' && mail === '') return false
      if (estadoCliente.estado !== 'nuevo') return false
      if (coincidenciasRef.current) return false
      coincidenciasRef.current = true
      try {
        const lista = await buscarCoincidenciasCliente(token, tel, mail)
        if (lista.length > 0) {
          setCoincidencias(lista)
          setCoincidenciaSeleccionadaId(null)
          setModalAbierta(true)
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
    [celular, correo, estadoCliente, token, onCerrarSesion],
  )

  const cerrarModal = useCallback(() => {
    setModalAbierta(false)
    setCoincidencias([])
    setCoincidenciaSeleccionadaId(null)
  }, [])

  const usarCoincidenciaSeleccionada = () => {
    const seleccionada = coincidencias.find((c) => c.idCliente === coincidenciaSeleccionadaId)
    if (seleccionada === undefined) return
    cerrarModal()
    aplicarClienteExistente({
      idCliente: seleccionada.idCliente,
      nombre: seleccionada.nombre,
      celular: seleccionada.celular,
      correo: seleccionada.correo,
    })
    focusTrasCliente(seleccionada.celular, seleccionada.correo)
  }

  const esOtraPersona = useCallback(() => {
    cerrarModal()
    if (nombre.trim() === '') nombreRef.current?.focus()
    else if (celular.trim() === '') celularRef.current?.focus()
    else if (correo.trim() === '') correoRef.current?.focus()
    else if (esTienda) vendedorRef.current?.focus()
    else productosRef.current?.focus()
  }, [cerrarModal, nombre, celular, correo, esTienda])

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
    const numero = valor.trim()
    const longitudEsperada = tipoDocumento === 'dni' ? 8 : tipoDocumento === 'ruc' ? 11 : 0
    if (numero.length === longitudEsperada && longitudEsperada > 0) {
      buscar(tipoDocumento, numero)
    }
  }

  const onNumeroKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (buscando) return
    const numero = numeroDocumento.trim()
    if (tipoDocumento === 'ce') {
      buscar('ce', numero)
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
    if (nombre.trim() === '' && estadoCliente.estado === 'nuevo') {
      mostrarToast({
        tipo: 'error',
        titulo: 'Nombre requerido',
        mensaje: 'Completa el nombre o razón social.',
      })
      return
    }
    celularRef.current?.focus()
  }

  const onCelularKeyDown = async (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const tel = celular.trim()
    if (tel !== '' && !/^\d{1,15}$/.test(tel)) {
      mostrarToast({
        tipo: 'error',
        titulo: 'Celular inválido',
        mensaje: 'El celular debe contener solo dígitos (máximo 15).',
      })
      return
    }
    const abrioModal = await consultarCoincidencias()
    if (!abrioModal) correoRef.current?.focus()
  }

  const onCorreoKeyDown = async (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const mail = correo.trim()
    if (mail !== '' && !REGEX_CORREO.test(mail)) {
      mostrarToast({
        tipo: 'error',
        titulo: 'Correo inválido',
        mensaje: 'Ingresa un correo válido.',
      })
      return
    }
    const abrioModal = await consultarCoincidencias()
    if (!abrioModal) {
      if (esTienda) vendedorRef.current?.focus()
      else productosRef.current?.focus()
    }
  }

  const onVendedorKeyDown = (e: ReactKeyboardEvent<HTMLSelectElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    productosRef.current?.focus()
  }

  // ---- Búsqueda de sillas (catálogo solo como referencia) ----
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
    sillaManualConfirmadaRef.current = `${sillaCategoria.trim().toLowerCase()}|${sillaModelo.trim().toLowerCase()}`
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
    const errores: typeof erroresSilla = {}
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
    const nombreM = muebleNombre.trim()
    const medidas = muebleMedidas.trim()
    const material = muebleMaterial.trim()
    const color = muebleColor.trim()
    const especificaciones = muebleEspecificaciones.trim()
    const cantidadNumero = Number(muebleCantidad)
    const precio = Number(mueblePrecio)
    const errores: typeof erroresMueble = {}
    if (nombreM === '') errores.nombre = 'El nombre del mueble es obligatorio'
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
        modeloNombreLibre: nombreM,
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

  const eliminarItem = (indice: number) => {
    setItemsVenta((prev) => prev.filter((_, i) => i !== indice))
    mostrarToast({ tipo: 'verde', titulo: 'Producto eliminado', mensaje: 'Producto eliminado.' })
  }

  // ---- Flujo con Enter en el formulario de Silla ----
  const onSillaCategoriaKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (sillaCategoria.trim() === '') {
      setErroresSilla((prev) => ({ ...prev, categoria: 'La categoría es obligatoria' }))
      mostrarToast({ tipo: 'error', titulo: 'Categoría requerida', mensaje: 'Completa la categoría.' })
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
      mostrarToast({ tipo: 'error', titulo: 'Modelo requerido', mensaje: 'Completa el modelo.' })
      return
    }
    setErroresSilla((prev) => ({ ...prev, modelo: undefined }))
    const combo = `${sillaCategoria.trim().toLowerCase()}|${sillaModelo.trim().toLowerCase()}`
    if (posiblesSillas.length > 0 && sillaManualConfirmadaRef.current !== combo) {
      setSillaSeleccionadaId(null)
      setModalSillasAbierta(true)
      return
    }
    sillaColorRef.current?.focus()
  }

  const onSillaColorKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (sillaColor.trim() === '') {
      setErroresSilla((prev) => ({ ...prev, color: 'El color es obligatorio' }))
      mostrarToast({ tipo: 'error', titulo: 'Color requerido', mensaje: 'Completa el color.' })
      return
    }
    setErroresSilla((prev) => ({ ...prev, color: undefined }))
    sillaEspecificacionesRef.current?.focus()
  }

  const onSillaEspecificacionesKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter') return
    if (e.shiftKey) return
    e.preventDefault()
    if (sillaEspecificaciones.trim() === '') {
      setErroresSilla((prev) => ({ ...prev, especificaciones: 'Las especificaciones son obligatorias' }))
      mostrarToast({
        tipo: 'error',
        titulo: 'Especificaciones requeridas',
        mensaje: 'Completa las especificaciones.',
      })
      return
    }
    setErroresSilla((prev) => ({ ...prev, especificaciones: undefined }))
    sillaCantidadRef.current?.focus()
  }

  const onSillaCantidadKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const n = Number(sillaCantidad)
    if (!Number.isInteger(n) || n <= 0) {
      setErroresSilla((prev) => ({ ...prev, cantidad: 'La cantidad debe ser un entero mayor que cero' }))
      mostrarToast({
        tipo: 'error',
        titulo: 'Cantidad inválida',
        mensaje: 'La cantidad debe ser un entero mayor que cero.',
      })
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
      setErroresSilla((prev) => ({ ...prev, precio: 'El precio debe ser mayor o igual a cero' }))
      mostrarToast({
        tipo: 'error',
        titulo: 'Precio inválido',
        mensaje: 'El precio debe ser mayor o igual a cero.',
      })
      return
    }
    setErroresSilla((prev) => ({ ...prev, precio: undefined }))
    agregarSillaRef.current?.focus()
  }

  // ---- Flujo con Enter en el formulario de Mueble ----
  const onMuebleNombreKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (muebleNombre.trim() === '') {
      setErroresMueble((prev) => ({ ...prev, nombre: 'El nombre del mueble es obligatorio' }))
      mostrarToast({ tipo: 'error', titulo: 'Nombre requerido', mensaje: 'Completa el nombre del mueble.' })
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
      setErroresMueble((prev) => ({ ...prev, cantidad: 'La cantidad debe ser un entero mayor que cero' }))
      mostrarToast({
        tipo: 'error',
        titulo: 'Cantidad inválida',
        mensaje: 'La cantidad debe ser un entero mayor que cero.',
      })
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
      setErroresMueble((prev) => ({ ...prev, precio: 'El precio debe ser mayor o igual a cero' }))
      mostrarToast({
        tipo: 'error',
        titulo: 'Precio inválido',
        mensaje: 'El precio debe ser mayor o igual a cero.',
      })
      return
    }
    setErroresMueble((prev) => ({ ...prev, precio: undefined }))
    agregarMuebleRef.current?.focus()
  }

  // ---- Vendedores (solo para tienda; el administrador usa su propio usuario) ----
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

  // ---- Totales / resumen ----
  const totalProvisional = itemsVenta.reduce(
    (suma, item) => suma + item.cantidad * item.precioUnitario,
    0,
  )
  const totalUnidades = itemsVenta.reduce((suma, item) => suma + item.cantidad, 0)
  const subtotal = totalProvisional / 1.18
  const igv = totalProvisional - subtotal

  const diasValido = Number.isInteger(Number(diasVigencia)) && Number(diasVigencia) > 0
  const expiracionTexto = fechaExpiraLima(Number(diasVigencia))

  const clienteSinIdentificar =
    numeroDocumento.trim() === '' &&
    nombre.trim() === '' &&
    celular.trim() === '' &&
    correo.trim() === ''

  const clienteListo =
    estadoCliente.estado === 'existente' ||
    (estadoCliente.estado === 'nuevo' && nombre.trim() !== '')

  const puedeRegistrar =
    !registrando &&
    (clienteListo || clienteSinIdentificar) &&
    itemsVenta.length > 0 &&
    (!esTienda || idVendedor !== '') &&
    diasValido

  const nombreClienteResumen = (() => {
    if (estadoCliente.estado === 'existente') return mayusculas(nombre.trim()) || 'Cliente encontrado'
    if (estadoCliente.estado === 'nuevo') return mayusculas(nombre.trim()) || 'Cliente pendiente de registro'
    return 'Cliente pendiente de registro'
  })()

  const documentoResumen = (() => {
    if (estadoCliente.estado === 'existente' || estadoCliente.estado === 'nuevo') {
      return `${etiquetaDocumento(tipoDocumento)} ${mayusculas(numeroDocumento.trim())}`
    }
    return '—'
  })()

  const resolverCliente = useCallback(async (): Promise<{ idCliente: string; error?: string }> => {
    if (estadoCliente.estado === 'existente') {
      return { idCliente: estadoCliente.idCliente }
    }
    if (estadoCliente.estado !== 'nuevo') {
      return { idCliente: '', error: 'El cliente es obligatorio' }
    }
    try {
      const creado = await crearCliente(token, {
        tipoDocumento,
        numeroDocumento: numeroDocumento.trim(),
        nombre: nombre.trim(),
        celular: celular.trim() || undefined,
        correo: correo.trim().toLowerCase() || undefined,
        tipoCliente: tipoDocumento === 'ruc' ? 'corporativo' : 'particular',
      })
      return { idCliente: creado.idCliente }
    } catch (err) {
      return {
        idCliente: '',
        error: err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor',
      }
    }
  }, [estadoCliente, tipoDocumento, numeroDocumento, nombre, celular, correo, token])

  const registrarCotizacionCore = useCallback(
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

      const cotizacion = await crearCotizacion(token, {
        idCliente,
        idVendedor: esTienda ? idVendedor : null,
        diasVigencia: Number(diasVigencia),
        detalles,
      })
      setCotizacionRegistrada(cotizacion)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      const mensaje =
        err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor'
      mostrarToast({ tipo: 'error', titulo: 'No se pudo registrar la cotización', mensaje })
    } finally {
      registrandoRef.current = false
      setRegistrando(false)
    }
    },
    [
      registrando,
      itemsVenta,
      token,
      esTienda,
      idVendedor,
      diasVigencia,
      onCerrarSesion,
      mostrarToast,
    ],
  )

  const registrarCotizacionHandler = useCallback(async () => {
    if (registrando) return
    if (clienteSinIdentificar) {
      setModalCotizacionSinIdentificar(true)
      return
    }
    const resuelto = await resolverCliente()
    if (resuelto.error !== undefined) {
      mostrarToast({ tipo: 'error', titulo: 'Cliente', mensaje: resuelto.error })
      return
    }
    await registrarCotizacionCore(resuelto.idCliente)
  }, [registrando, clienteSinIdentificar, resolverCliente, registrarCotizacionCore, mostrarToast])

  const confirmarCotizacionSinIdentificar = useCallback(async () => {
    setModalCotizacionSinIdentificar(false)
    try {
      const generico = await obtenerClienteGenerico(token)
      await registrarCotizacionCore(generico.idCliente)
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
  }, [token, registrarCotizacionCore, onCerrarSesion, mostrarToast])

  const cancelarCotizacionSinIdentificar = useCallback(() => {
    setModalCotizacionSinIdentificar(false)
    numeroRef.current?.focus()
  }, [])

  const descargarPdfCotizacion = useCallback(async () => {
    if (cotizacionRegistrada === null) return
    try {
      const respuesta = await fetch(
        `${API_URL}/api/cotizaciones/${encodeURIComponent(cotizacionRegistrada.codigo)}/pdf`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      if (!respuesta.ok) {
        mostrarToast({ tipo: 'error', titulo: 'PDF', mensaje: 'No se pudo generar el PDF' })
        return
      }
      const blob = await respuesta.blob()
      descargarBlob(blob, `cotizacion-${cotizacionRegistrada.codigo}.pdf`)
    } catch {
      mostrarToast({ tipo: 'error', titulo: 'PDF', mensaje: 'No se pudo generar el PDF' })
    }
  }, [cotizacionRegistrada, token, mostrarToast])

  const verDetalle = useCallback(() => {
    if (cotizacionRegistrada === null) return
    setVerDetalleActivo(true)
  }, [cotizacionRegistrada])

  if (cotizacionRegistrada !== null) {
    if (verDetalleActivo) {
      return (
        <PantallaDetalleCotizacion
          cotizacion={cotizacionRegistrada}
          nombreCliente={nombreClienteResumen}
          documentoCliente={documentoResumen}
          detalles={itemsVenta}
          diasVigencia={Number(diasVigencia)}
          onDescargarPdf={descargarPdfCotizacion}
          onVolver={onVolver}
        />
      )
    }

    return (
      <PantallaConfirmacionCotizacion
        cotizacion={cotizacionRegistrada}
        nombreCliente={nombreClienteResumen}
        onDescargarPdf={descargarPdfCotizacion}
        onVerDetalle={verDetalle}
        onVolver={onVolver}
      />
    )
  }

  return (
    <div className="nueva-venta">
      <EncabezadoCotizacion onVolver={onVolver} />

      <SeccionNuevaVenta numero="1" titulo="Cliente">
        {esTienda && (
          <div className="nueva-venta__seccion">
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Vendedor</span>
              <select
                ref={vendedorRef}
                className="nueva-venta__select"
                value={idVendedor}
                onChange={(e) => setIdVendedor(e.target.value)}
                onKeyDown={onVendedorKeyDown}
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
        {!esTienda && (
          <div className="nueva-venta__seccion">
            <p className="nueva-venta__nota">Responsable: {nombreCompleto}</p>
          </div>
        )}
        <div className="nueva-venta__seccion">
          <div className="nueva-venta__documento-fila">
            <label className="nueva-venta__campo nueva-venta__campo-tipo">
              <span className="nueva-venta__etiqueta">Tipo de documento</span>
              <select
                className="nueva-venta__select"
                value={tipoDocumento}
                onChange={(e) => {
                  setTipoDocumento(e.target.value as TipoDocumento)
                  setNumeroDocumento('')
                  setErrorBusqueda(null)
                  setEstadoCliente({ estado: 'sin_buscar' })
                  setContactoOriginal(null)
                  setEditandoContacto(false)
                  numeroRef.current?.focus()
                }}
                disabled={buscando}
              >
                <option value="dni">DNI</option>
                <option value="ce">CE</option>
                <option value="ruc">RUC</option>
              </select>
            </label>
            <label className="nueva-venta__campo nueva-venta__campo-numero">
              <span className="nueva-venta__etiqueta">Número de documento</span>
              <input
                ref={numeroRef}
                className="nueva-venta__input"
                value={numeroDocumento}
                onChange={(e) => onNumeroDocumentoChange(e.target.value)}
                onKeyDown={onNumeroKeyDown}
                disabled={buscando}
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
                onClick={() => buscar('ce', numeroDocumento)}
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
                onChange={(e) => setNombre(e.target.value)}
                onKeyDown={onNombreKeyDown}
                readOnly={esExistente}
                disabled={buscando}
                autoComplete="off"
              />
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Celular (opcional)</span>
              <input
                ref={celularRef}
                className="nueva-venta__input"
                value={celular}
                onChange={(e) => setCelular(e.target.value)}
                onKeyDown={onCelularKeyDown}
                readOnly={esExistente && !editandoContacto && (contactoOriginal?.celular ?? '') !== ''}
                disabled={buscando}
                inputMode="numeric"
                maxLength={15}
                autoComplete="off"
              />
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Correo electrónico (opcional)</span>
              <input
                ref={correoRef}
                className="nueva-venta__input"
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                onKeyDown={onCorreoKeyDown}
                readOnly={esExistente && !editandoContacto && (contactoOriginal?.correo ?? '') !== ''}
                disabled={buscando}
                autoComplete="off"
              />
            </label>
          </div>
          {esExistente && (
            <div className="cliente-datos__acciones">
              {editandoContacto ? (
                <button
                  type="button"
                  className="nueva-venta__cambiar"
                  onClick={() => {
                    if (contactoOriginal !== null) {
                      setNombre(contactoOriginal.nombre)
                      setCelular(contactoOriginal.celular)
                      setCorreo(contactoOriginal.correo)
                    }
                    setEditandoContacto(false)
                  }}
                >
                  Cancelar edición
                </button>
              ) : (
                (contactoOriginal?.celular !== '' || contactoOriginal?.correo !== '') && (
                  <button
                    type="button"
                    className="nueva-venta__cambiar"
                    onClick={() => setEditandoContacto(true)}
                  >
                    Editar contacto
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </SeccionNuevaVenta>

      <SeccionNuevaVenta numero="2" titulo="Productos">
        <p className="nueva-venta__productos-intro">Agrega los productos incluidos en la cotización.</p>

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
                onKeyDown={onSillaCategoriaKeyDown}
                onChange={(e) => {
                  setSillaCategoria(e.target.value)
                  if (sillaCatalogada !== null) setSillaCatalogada(null)
                  setErroresSilla((prev) => ({ ...prev, categoria: undefined }))
                }}
                autoComplete="off"
              />
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Modelo</span>
              <input
                ref={sillaModeloRef}
                className="nueva-venta__input"
                value={sillaModelo}
                onKeyDown={onSillaModeloKeyDown}
                onChange={(e) => {
                  setSillaModelo(e.target.value)
                  if (sillaCatalogada !== null) setSillaCatalogada(null)
                  setErroresSilla((prev) => ({ ...prev, modelo: undefined }))
                }}
                autoComplete="off"
              />
            </label>
            <label className="nueva-venta__campo">
              <span className="nueva-venta__etiqueta">Color</span>
              <input
                ref={sillaColorRef}
                className="nueva-venta__input"
                value={sillaColor}
                onChange={(e) => setSillaColor(e.target.value)}
                onKeyDown={onSillaColorKeyDown}
                autoComplete="off"
              />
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
              />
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
              />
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
              />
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
              />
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
              />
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
              />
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
              />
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
              />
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
              />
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
              />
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
                      <td data-label="Cantidad">{item.cantidad}</td>
                      <td data-label="Producto">
                        <span className="productos-tabla__tipo">{etiquetaTipoItem(item)}</span>
                        <strong className="productos-tabla__nombre">
                          {item.tipoItem === 'catalogo' ? item.modelo : item.modeloNombreLibre}
                        </strong>
                      </td>
                      <td data-label="Detalle">
                        <span className="productos-tabla__detalle">{descripcionItem(item)}</span>
                      </td>
                      <td data-label="Precio unitario">{soles(item.precioUnitario)}</td>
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

      <SeccionNuevaVenta numero="3" titulo="Vigencia">
        <div className="pago-parcial">
          <label className="nueva-venta__campo">
            <span className="nueva-venta__etiqueta">Días de vigencia</span>
            <input
              className="nueva-venta__input"
              value={diasVigencia}
              onChange={(e) => setDiasVigencia(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
            />
          </label>
          <p className="pago-total__nota">
            {diasValido && expiracionTexto !== null
              ? `Fecha de expiración: ${expiracionTexto}`
              : 'Indica un número entero de días mayor que cero.'}
          </p>
        </div>
      </SeccionNuevaVenta>

      <SeccionNuevaVenta numero="4" titulo="Resumen">
        <dl className="resumen-venta">
          <div className="resumen-venta__fila">
            <dt>Cliente</dt>
            <dd>{nombreClienteResumen}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Documento</dt>
            <dd>{documentoResumen}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Productos</dt>
            <dd>
              {itemsVenta.length} {itemsVenta.length === 1 ? 'producto' : 'productos'}
            </dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Total de unidades</dt>
            <dd>{totalUnidades}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Subtotal</dt>
            <dd>{soles(subtotal)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>IGV incluido</dt>
            <dd>{soles(igv)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Total</dt>
            <dd>{soles(totalProvisional)}</dd>
          </div>
          <div className="resumen-venta__fila">
            <dt>Fecha de expiración</dt>
            <dd>{diasValido && expiracionTexto !== null ? expiracionTexto : '—'}</dd>
          </div>
        </dl>
      </SeccionNuevaVenta>

      <div className="registrar-pie">
        <button
          type="button"
          className="registrar-pie__boton"
          onClick={() => void registrarCotizacionHandler()}
          disabled={!puedeRegistrar}
        >
          {registrando ? 'Registrando cotización...' : 'Registrar cotización'}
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
          onCancelar={cerrarModal}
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

      {modalCotizacionSinIdentificar && (
        <ModalConfirmacionSinIdentificar
          titulo="Cotización sin cliente identificado"
          mensaje="No se registraron datos del cliente. ¿Deseas continuar usando Cliente sin identificar?"
          onConfirmar={() => void confirmarCotizacionSinIdentificar()}
          onCancelar={cancelarCotizacionSinIdentificar}
        />
      )}
    </div>
  )
}

export type TipoComprobante = 'boleta' | 'factura' | 'comprobante_interno'

export type TipoDocumento = 'dni' | 'ruc' | 'ce'

export type TipoCliente = 'particular' | 'corporativo'

export type TipoDocumentoCliente = TipoDocumento | 'sin_documento'

export interface ClienteEncontrado {
  idCliente: string
  tipoDocumento: TipoDocumento
  numeroDocumento: string | null
  nombre: string
  celular: string | null
  correo: string | null
  tipoCliente: TipoCliente
  esGenerico: boolean
}

export interface ClienteLista {
  idCliente: string
  tipoDocumento: TipoDocumentoCliente
  numeroDocumento: string | null
  nombre: string
  celular: string | null
  correo: string | null
  tipoCliente: TipoCliente
  esGenerico: boolean
}

export interface ClientesPaginados {
  pagina: number
  tamanoPagina: number
  totalRegistros: number
  totalPaginas: number
  clientes: ClienteLista[]
}

export interface ClienteCoincidencia {
  idCliente: string
  tipoDocumento: TipoDocumento | 'sin_documento'
  numeroDocumento: string | null
  nombre: string
  celular: string | null
  correo: string | null
}

export interface ActualizarContactoClienteRequest {
  nombre?: string
  celular?: string
  correo?: string
}

export interface SillaBusqueda {
  idSilla: string
  modelo: string
  color: string
  nombreCategoria: string
  fotoUrl: string | null
  especificaciones: string | null
  precioReferencial: number
}

export interface ProductoCatalogoVenta {
  tipoItem: 'catalogo'
  idSilla: string
  modelo: string
  color: string
  nombreCategoria: string
  especificaciones: string
  precioReferencial: number
  cantidad: number
  precioUnitario: number
}

export interface ProductoManualVenta {
  tipoItem: 'manual'
  categoriaLibre: string
  modeloNombreLibre: string
  color: string
  especificaciones: string
  cantidad: number
  precioUnitario: number
}

export interface MueblePersonalizadoVenta {
  tipoItem: 'mueble_personalizado'
  modeloNombreLibre: string
  medidas: string
  material: string
  color: string
  especificaciones: string
  detalleAdicional: string | null
  cantidad: number
  precioUnitario: number
}

export type ItemVenta = ProductoCatalogoVenta | ProductoManualVenta | MueblePersonalizadoVenta

export interface VendedorActivo {
  idVendedor: string
  nombres: string
  apellidos: string
  nombreCompleto: string
}

export interface DetalleCotizacion {
  tipoItem: string
  idSilla: string | null
  categoriaLibre: string | null
  modeloNombreLibre: string | null
  especificaciones: string | null
  medidas: string | null
  material: string | null
  color: string | null
  detalleAdicional: string | null
  cantidad: number
  precioUnitario: number
  subtotal: number
  modeloSilla: string | null
  nombreCategoriaSilla: string | null
}

export interface CotizacionDetalle {
  idCotizacion: string
  codigo: string
  idCotizacionOrigen: string | null
  codigoCotizacionOrigen: string | null
  estado: string
  fechaRegistro: string
  fechaExpiracion: string
  montoTotal: number
  cliente: {
    idCliente: string
    tipoDocumento: string
    numeroDocumento: string | null
    nombre: string
    celular: string | null
    correo: string | null
    esGenerico: boolean
  }
  vendedor: {
    idVendedor: string
    nombreCompleto: string
  } | null
  administrador: {
    idAdministrador: string
    nombreCompleto: string
  } | null
  nombreResponsable: string
  tipoResponsable: string
  detalles: DetalleCotizacion[]
}

export interface CotizacionLista {
  idCotizacion: string
  codigo: string
  estado: string
  fechaRegistro: string
  fechaExpiracion: string
  montoTotal: number
  nombreCliente: string
  numeroDocumento: string | null
  nombreResponsable: string
  tipoResponsable: string
}

export interface CotizacionesPaginadas {
  pagina: number
  tamanoPagina: number
  totalRegistros: number
  totalPaginas: number
  cotizaciones: CotizacionLista[]
}

export interface VentaRegistrada {
  idVenta: string
  tipoComprobante: string
  estadoComprobante: string
  numeroInterno: string
  numeroComprobanteSunat: string | null
  fechaRegistro: string
  fechaEntregaComprometida: string
  modalidadEntrega: string
  montoTotal: number
  totalPagado: number
  saldoPendiente: number
  pedidoEstado: string | null
  idPedido: string | null
}

export interface VentaLista {
  idVenta: string
  tipoComprobante: string
  estadoComprobante: string
  numeroInterno: string
  numeroComprobanteSunat: string | null
  fechaRegistro: string
  fechaEntregaComprometida: string
  modalidadEntrega: string
  montoTotal: number
  totalPagado: number
  saldoPendiente: number
  estadoPago: string
  nombreCliente: string
  numeroDocumento: string | null
  esClienteGenerico: boolean
  nombreVendedor: string
  idPedido: string | null
  estadoPedido: string | null
}

export interface VentasPaginadas {
  pagina: number
  tamanoPagina: number
  totalRegistros: number
  totalPaginas: number
  ventas: VentaLista[]
}

export interface DetalleVentaConsulta {
  idDetalleVenta: string
  tipoItem: string
  idSilla: string | null
  modeloSilla: string | null
  nombreCategoriaSilla: string | null
  categoriaLibre: string | null
  modeloNombreLibre: string | null
  especificaciones: string | null
  medidas: string | null
  material: string | null
  color: string | null
  detalleAdicional: string | null
  cantidad: number
  precioUnitario: number
  subtotal: number
}

export interface VentaDetalle {
  idVenta: string
  tipoComprobante: string
  estadoComprobante: string
  numeroInterno: string
  numeroComprobanteSunat: string | null
  fechaRegistro: string
  fechaEntregaComprometida: string
  modalidadEntrega: string
  montoTotal: number
  cliente: {
    idCliente: string
    tipoDocumento: string
    numeroDocumento: string | null
    nombre: string
    esGenerico: boolean
  }
  vendedor: { idVendedor: string; nombreCompleto: string } | null
  administrador: { idAdministrador: string; nombreCompleto: string } | null
  pedido: {
    idPedido: string
    estado: string
    estadoFabricacion: string | null
    fechaEntregaComprometida: string
  }
  detalles: DetalleVentaConsulta[]
}

export interface PagoVentaConsulta {
  idPagoVenta: string
  numeroInterno: string
  metodoPago: string
  monto: number
  montoRecibido: number | null
  vuelto: number | null
  referenciaOperacion: string | null
  fechaRegistro: string
  idVendedor: string | null
  idAdministrador: string | null
  nombreResponsable: string
  tipoResponsable: string
}

export interface ResumenPagosVenta {
  idVenta: string
  totalVenta: number
  totalPagado: number
  saldoPendiente: number
  estadoPago: string
  pagos: PagoVentaConsulta[]
}

export interface RegistrarPagoVentaPayload {
  metodoPago: string
  monto: number
  montoRecibido?: number | null
  referenciaOperacion?: string | null
  idVendedor?: string | null
}

export interface PagoVentaRegistrado {
  idPagoVenta: string
  idVenta: string
  metodoPago: string
  monto: number
  montoRecibido: number | null
  vuelto: number | null
  referenciaOperacion: string | null
  fechaRegistro: string
  totalVenta: number
  totalPagado: number
  saldoPendiente: number
  estadoPago: string
}

export interface CrearDetalleCotizacionPayload {
  tipoItem: string
  idSilla?: string | null
  categoriaLibre?: string | null
  modeloNombreLibre?: string | null
  especificaciones?: string | null
  medidas?: string | null
  material?: string | null
  color?: string | null
  detalleAdicional?: string | null
  cantidad: number
  precioUnitario: number
}

export interface CrearCotizacionPayload {
  idCliente: string
  idVendedor: string | null
  diasVigencia: number
  detalles: CrearDetalleCotizacionPayload[]
}

export interface CotizacionRegistrada {
  idCotizacion: string
  codigo: string
  estado: string
  fechaRegistro: string
  fechaExpiracion: string
  montoTotal: number
  nombreResponsable: string
  tipoResponsable: string
}

export interface DetalleVentaPayload {
  tipoItem: string
  idSilla?: string | null
  categoriaLibre?: string | null
  modeloNombreLibre?: string | null
  especificaciones?: string | null
  medidas?: string | null
  material?: string | null
  color?: string | null
  detalleAdicional?: string | null
  cantidad: number
  precioUnitario: number
}

export interface PagoPayload {
  metodoPago: string
  monto: number
  montoRecibido?: number | null
  referenciaOperacion?: string | null
}

export interface RegistrarVentaPayload {
  idCliente: string
  idVendedor?: string | null
  tipoComprobante: string
  modalidadEntrega: string
  fechaEntregaComprometida: string | null
  detalles: DetalleVentaPayload[]
  pagoInicial?: PagoPayload | null
}

export interface ConvertirCotizacionPayload {
  tipoComprobante: string
  modalidadEntrega: string
  fechaEntregaComprometida: string | null
  pagoInicial?: PagoPayload | null
  /** Cliente definitivo de la venta; si se omite, hereda el de la cotización. */
  idCliente?: string
}

export type EstadoCliente =
  | { estado: 'sin_buscar' }
  | { estado: 'buscando' }
  | { estado: 'nuevo' }
  | { estado: 'generico' }
  | {
      estado: 'existente'
      idCliente: string
      requiereCompletarDocumento: boolean
      documentoPendiente: { tipoDocumento: TipoDocumento; numeroDocumento: string } | null
    }

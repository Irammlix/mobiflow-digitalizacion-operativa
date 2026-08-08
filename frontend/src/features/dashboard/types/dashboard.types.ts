export interface ProductoStockBajo {
  idSilla: string
  modelo: string
  stockDisponible: number
  umbralAlertaStock: number
  estaAgotada: boolean
}

export interface ResumenCotizaciones {
  vigente: number
  expirada: number
  pendienteAutorizacion: number
  convertidaVenta: number
}

export interface ResumenPedidos {
  pendiente: number
  enFabricacion: number
  listo: number
  despachado: number
  entregado: number
}

export interface ResumenInventario {
  sillasActivas: number
  stockBajo: number
  agotadas: number
  productos: ProductoStockBajo[]
}

export interface ResumenComprobantes {
  pendienteEnvioSunat: number
  rechazado: number
  emitido: number
}

export interface ResumenOperativo {
  cotizaciones: ResumenCotizaciones
  pedidos: ResumenPedidos
  inventario: ResumenInventario
  comprobantes: ResumenComprobantes
  fechaGeneracion: string
}

export interface ResumenVentas {
  cantidadVentas: number
  montoTotalVendido: number
  promedioPorVenta: number
  unidadesVendidas: number
}

export interface ResumenCobros {
  totalCobrado: number
  efectivo: number
  yapeQr: number
  pos: number
  transferencia: number
  vueltoEntregado: number
}

export interface ResumenVentasYCobros {
  ventas: ResumenVentas
  cobros: ResumenCobros
  saldoPendienteTotal: number
  fechaGeneracion: string
}

export interface VendedorDestacado {
  posicion: number
  idVendedor: string
  nombreCompleto: string
  cantidadVentas: number
  montoTotalVendido: number
  promedioPorVenta: number
  unidadesVendidas: number
}

export interface ResumenVendedores {
  vendedores: VendedorDestacado[]
  fechaGeneracion: string
}

export interface VentaReporte {
  idVenta: string
  fechaRegistro: string
  nombreCliente: string
  numeroDocumento: string
  nombreVendedor: string
  tipoComprobante: string
  estadoComprobante: string
  montoTotal: number
  totalPagado: number
  saldoPendiente: number
  estadoPago: string
}

export interface ReporteVentasDetallado {
  ventas: ResumenVentas
  cobros: ResumenCobros
  saldoPendienteTotal: number
  listaVentas: VentaReporte[]
  fechaGeneracion: string
}

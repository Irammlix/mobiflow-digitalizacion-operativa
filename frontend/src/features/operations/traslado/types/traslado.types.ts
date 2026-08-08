export interface ResumenProductoTraslado {
  tipoItem: string
  cantidad: number
  modeloONombre: string | null
  color: string | null
}

export interface PedidoTraslado {
  idPedido: string
  numeroPedido: string
  idVenta: string
  nombreCliente: string
  numeroDocumento: string | null
  fechaEntregaComprometida: string
  estado: string
  estadoFabricacion: string | null
  puedePrepararse: boolean
  tieneMuebles: boolean
  cantidadSillas: number
  cantidadMuebles: number
  resumenProductos: ResumenProductoTraslado[]
}

export interface ProductoTraslado {
  idDetalleVenta: string
  tipoItem: string
  cantidad: number
  modeloSilla: string | null
  categoriaLibre: string | null
  nombreMueble: string | null
  especificaciones: string | null
  medidas: string | null
  material: string | null
  color: string | null
  detalleAdicional: string | null
}

export interface PedidoTrasladoDetalle extends PedidoTraslado {
  celular: string | null
  productos: ProductoTraslado[]
}

export interface PedidoTrasladoActualizado {
  idPedido: string
  estado: string
}

export interface PedidoTrasladoOmitido {
  idPedido: string
  motivo: string
}

export interface ActualizarEstadoTrasladoRespuesta {
  conflictoConcurrente: boolean
  actualizados: PedidoTrasladoActualizado[]
  omitidos: PedidoTrasladoOmitido[]
}

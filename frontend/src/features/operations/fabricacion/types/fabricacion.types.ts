export interface MuebleFabricacion {
  idDetalleVenta: string
  nombreMueble: string | null
  cantidad: number
  especificaciones: string | null
  medidas: string | null
  material: string | null
  color: string | null
  detalleAdicional: string | null
}

export interface PedidoFabricacion {
  idPedido: string
  numeroPedido: string
  idVenta: string
  nombreCliente: string
  numeroDocumento: string | null
  fechaEntregaComprometida: string
  estado: string
  estadoFabricacion: string | null
  esCorporativo: boolean
  muebles: MuebleFabricacion[]
}

export interface CambioEstadoFabricacionRespuesta {
  idPedido: string
  estado: string
  estadoFabricacion: string
  fechaCambio: string
}

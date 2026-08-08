import type { DetalleVentaConsulta, PagoVentaConsulta } from '../../sales/types/sale.types'

export interface PedidoLista {
  idPedido: string
  numeroPedido: string
  idVenta: string
  numeroInterno: string
  nombreCliente: string
  numeroDocumento: string | null
  esClienteGenerico: boolean
  fechaEntregaComprometida: string
  fechaEntregaReal: string | null
  estado: string
  estadoFabricacion: string | null
  montoTotal: number
  totalPagado: number
  saldoPendiente: number
  estadoPago: string
}

export interface PedidosPaginados {
  pagina: number
  tamanoPagina: number
  totalRegistros: number
  totalPaginas: number
  pedidos: PedidoLista[]
}

export interface PedidoHistorial {
  fechaCambio: string
  estadoAnterior: string | null
  estadoNuevo: string
  nombreResponsable: string
  tipoResponsable: string
  tipoCambio: string
}

export interface PedidoDetalle {
  idPedido: string
  numeroPedido: string
  idVenta: string
  numeroInterno: string
  tipoComprobante: string
  fechaRegistro: string
  modalidadEntrega: string
  fechaEntregaComprometida: string
  fechaEntregaReal: string | null
  estado: string
  estadoFabricacion: string | null
  montoTotal: number
  totalPagado: number
  saldoPendiente: number
  estadoPago: string
  cliente: {
    tipoDocumento: string
    nombre: string
    numeroDocumento: string | null
    celular: string | null
    correo: string | null
    esGenerico: boolean
  }
  responsable: { nombreCompleto: string; tipo: string } | null
  detalles: DetalleVentaConsulta[]
  pagos: PagoVentaConsulta[]
  historial: PedidoHistorial[]
}

import type { PedidoDetalle, PedidoLista } from '../../pedidos/types/pedido.types'

/**
 * Tipos del perfil Tienda. Reutilizan los DTO existentes de pedidos y ventas;
 * aquí solo se definen las formas propias del perfil (filtros y respuestas de
 * entrega). No se duplica PedidoLista/PedidoDetalle.
 */

export type ModoFechaTienda = 'hoy' | 'rango'

export type EstadoPagoTienda = '' | 'pago_parcial' | 'pagado'

export interface RangoFechaTienda {
  fechaInicio: string
  fechaFin?: string
}

export interface ListarPedidosTiendaParams {
  modoFecha: ModoFechaTienda
  fechaInicio?: string
  fechaFin?: string
  estadoPago: EstadoPagoTienda
}

export interface EntregarPedidoTiendaRespuesta {
  idPedido: string
  estado: string
  fechaEntregaReal: string | null
}

export type { PedidoLista, PedidoDetalle }

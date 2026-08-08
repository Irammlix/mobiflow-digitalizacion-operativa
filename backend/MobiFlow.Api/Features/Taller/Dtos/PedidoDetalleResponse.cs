using MobiFlow.Api.Features.Ventas.Dtos;

namespace MobiFlow.Api.Features.Taller.Dtos;

public class ClientePedidoDetalleResponse
{
    public string TipoDocumento { get; set; } = string.Empty;

    public string Nombre { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public string? Celular { get; set; }

    public string? Correo { get; set; }

    public bool EsGenerico { get; set; }
}

public class ResponsablePedidoDetalleResponse
{
    public string NombreCompleto { get; set; } = string.Empty;

    /// <summary>Valores posibles: vendedor, administrador.</summary>
    public string Tipo { get; set; } = string.Empty;
}

public class PedidoHistorialResponse
{
    public DateTimeOffset FechaCambio { get; set; }

    public string? EstadoAnterior { get; set; }

    public string EstadoNuevo { get; set; } = string.Empty;

    public string NombreResponsable { get; set; } = string.Empty;

    /// <summary>Valores posibles: vendedor, personal_taller, administrador.</summary>
    public string TipoResponsable { get; set; } = string.Empty;

    /// <summary>Valores posibles: estado, fabricacion.</summary>
    public string TipoCambio { get; set; } = string.Empty;
}

public class PedidoDetalleResponse
{
    public Guid IdPedido { get; set; }

    /// <summary>Identificador legible del pedido, p. ej. PED-3F2504E0.</summary>
    public string NumeroPedido { get; set; } = string.Empty;

    public Guid IdVenta { get; set; }

    public string NumeroInterno { get; set; } = string.Empty;

    public string TipoComprobante { get; set; } = string.Empty;

    public DateTimeOffset FechaRegistro { get; set; }

    public string ModalidadEntrega { get; set; } = string.Empty;

    public DateOnly FechaEntregaComprometida { get; set; }

    public DateTimeOffset? FechaEntregaReal { get; set; }

    public string Estado { get; set; } = string.Empty;

    public string? EstadoFabricacion { get; set; }

    public decimal MontoTotal { get; set; }

    public decimal TotalPagado { get; set; }

    public decimal SaldoPendiente { get; set; }

    /// <summary>Valores posibles: pago_parcial, pagado.</summary>
    public string EstadoPago { get; set; } = string.Empty;

    public ClientePedidoDetalleResponse Cliente { get; set; } = new();

    public ResponsablePedidoDetalleResponse? Responsable { get; set; }

    public List<DetalleVentaResponse> Detalles { get; set; } = new();

    public List<PagoVentaDetalleResponse> Pagos { get; set; } = new();

    public List<PedidoHistorialResponse> Historial { get; set; } = new();
}

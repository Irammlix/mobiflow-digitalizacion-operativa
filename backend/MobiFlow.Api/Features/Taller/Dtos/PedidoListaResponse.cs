namespace MobiFlow.Api.Features.Taller.Dtos;

public class PedidoListaResponse
{
    public Guid IdPedido { get; set; }

    /// <summary>Identificador legible del pedido, p. ej. PED-3F2504E0.</summary>
    public string NumeroPedido { get; set; } = string.Empty;

    public Guid IdVenta { get; set; }

    public string NumeroInterno { get; set; } = string.Empty;

    public string NombreCliente { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public bool EsClienteGenerico { get; set; }

    public DateOnly FechaEntregaComprometida { get; set; }

    public DateTimeOffset? FechaEntregaReal { get; set; }

    public string Estado { get; set; } = string.Empty;

    public string? EstadoFabricacion { get; set; }

    public decimal MontoTotal { get; set; }

    public decimal TotalPagado { get; set; }

    public decimal SaldoPendiente { get; set; }

    /// <summary>Valores posibles: pago_parcial, pagado.</summary>
    public string EstadoPago { get; set; } = string.Empty;
}

namespace MobiFlow.Api.Features.Ventas.Dtos;

public class VentaListaResponse
{
    public Guid IdVenta { get; set; }

    public string TipoComprobante { get; set; } = string.Empty;

    public string EstadoComprobante { get; set; } = string.Empty;

    public string NumeroInterno { get; set; } = string.Empty;

    public string? NumeroComprobanteSunat { get; set; }

    public DateTimeOffset FechaRegistro { get; set; }

    public DateOnly FechaEntregaComprometida { get; set; }

    public string ModalidadEntrega { get; set; } = string.Empty;

    public decimal MontoTotal { get; set; }

    public decimal TotalPagado { get; set; }

    public decimal SaldoPendiente { get; set; }

    /// <summary>Valores posibles: pago_parcial, pagado.</summary>
    public string EstadoPago { get; set; } = string.Empty;

    public string NombreCliente { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public bool EsClienteGenerico { get; set; }

    public string NombreVendedor { get; set; } = string.Empty;

    public Guid? IdPedido { get; set; }

    public string? EstadoPedido { get; set; }
}

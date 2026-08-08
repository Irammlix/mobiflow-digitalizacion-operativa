namespace MobiFlow.Api.Features.Ventas.Dtos;

public class VentaCreadaResponse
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

    public string? PedidoEstado { get; set; }

    public Guid? IdPedido { get; set; }
}

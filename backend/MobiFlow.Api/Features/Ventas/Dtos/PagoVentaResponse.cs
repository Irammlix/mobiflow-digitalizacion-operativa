namespace MobiFlow.Api.Features.Ventas.Dtos;

public class PagoVentaResponse
{
    public Guid IdPagoVenta { get; set; }

    public Guid IdVenta { get; set; }

    public string MetodoPago { get; set; } = string.Empty;

    public decimal Monto { get; set; }

    public decimal? MontoRecibido { get; set; }

    public decimal? Vuelto { get; set; }

    public string? ReferenciaOperacion { get; set; }

    public DateTimeOffset FechaRegistro { get; set; }

    public decimal TotalVenta { get; set; }

    public decimal TotalPagado { get; set; }

    public decimal SaldoPendiente { get; set; }

    public string EstadoPago { get; set; } = string.Empty;
}

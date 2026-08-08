namespace MobiFlow.Api.Features.Ventas.Dtos;

public class ResumenPagosVentaResponse
{
    public Guid IdVenta { get; set; }

    public decimal TotalVenta { get; set; }

    public decimal TotalPagado { get; set; }

    public decimal SaldoPendiente { get; set; }

    public string EstadoPago { get; set; } = string.Empty;

    public List<PagoVentaDetalleResponse> Pagos { get; set; } = new();
}

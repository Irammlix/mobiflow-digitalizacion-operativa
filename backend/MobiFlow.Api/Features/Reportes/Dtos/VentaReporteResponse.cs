namespace MobiFlow.Api.Features.Reportes.Dtos;

public class VentaReporteResponse
{
    public Guid IdVenta { get; set; }

    public string NumeroInterno { get; set; } = string.Empty;

    public DateTimeOffset FechaRegistro { get; set; }

    public string NombreCliente { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public string NombreVendedor { get; set; } = string.Empty;

    public string TipoComprobante { get; set; } = string.Empty;

    public string EstadoComprobante { get; set; } = string.Empty;

    public string ModalidadEntrega { get; set; } = string.Empty;

    /// <summary>Unidades vendidas (suma de cantidades de los detalles).</summary>
    public int Unidades { get; set; }

    public decimal MontoTotal { get; set; }

    public decimal TotalPagado { get; set; }

    public decimal SaldoPendiente { get; set; }

    public string EstadoPago { get; set; } = string.Empty;
}

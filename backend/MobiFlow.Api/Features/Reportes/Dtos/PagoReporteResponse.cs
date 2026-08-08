namespace MobiFlow.Api.Features.Reportes.Dtos;

public class PagoReporteResponse
{
    public Guid IdPagoVenta { get; set; }

    public Guid IdVenta { get; set; }

    public string NumeroInterno { get; set; } = string.Empty;

    public string NombreCliente { get; set; } = string.Empty;

    public DateTimeOffset FechaRegistro { get; set; }

    public string MetodoPago { get; set; } = string.Empty;

    public decimal Monto { get; set; }

    public decimal? MontoRecibido { get; set; }

    public decimal? Vuelto { get; set; }

    public string? ReferenciaOperacion { get; set; }

    public string? NombreResponsable { get; set; }

    public string? TipoResponsable { get; set; }
}

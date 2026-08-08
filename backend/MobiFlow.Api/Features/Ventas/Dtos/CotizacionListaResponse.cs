namespace MobiFlow.Api.Features.Ventas.Dtos;

public class CotizacionListaResponse
{
    public Guid IdCotizacion { get; set; }

    public string Codigo { get; set; } = string.Empty;

    public string Estado { get; set; } = string.Empty;

    public DateTimeOffset FechaRegistro { get; set; }

    public DateOnly FechaExpiracion { get; set; }

    public decimal MontoTotal { get; set; }

    public string NombreCliente { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public string NombreResponsable { get; set; } = string.Empty;

    public string TipoResponsable { get; set; } = string.Empty;
}

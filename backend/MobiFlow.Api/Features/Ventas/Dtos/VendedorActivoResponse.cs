namespace MobiFlow.Api.Features.Ventas.Dtos;

public class VendedorActivoResponse
{
    public Guid IdVendedor { get; set; }

    public string Nombres { get; set; } = string.Empty;

    public string Apellidos { get; set; } = string.Empty;

    public string NombreCompleto { get; set; } = string.Empty;
}

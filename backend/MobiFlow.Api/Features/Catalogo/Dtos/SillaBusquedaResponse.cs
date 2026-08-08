namespace MobiFlow.Api.Features.Catalogo.Dtos;

public class SillaBusquedaResponse
{
    public Guid IdSilla { get; set; }

    public string Modelo { get; set; } = string.Empty;

    public string Color { get; set; } = string.Empty;

    public string NombreCategoria { get; set; } = string.Empty;

    public string? FotoUrl { get; set; }

    public string? Especificaciones { get; set; }

    public decimal PrecioReferencial { get; set; }

    public int StockDisponible { get; set; }

    public bool EstaAgotada { get; set; }
}

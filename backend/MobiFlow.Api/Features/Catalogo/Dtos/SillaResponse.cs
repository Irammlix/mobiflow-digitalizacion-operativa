namespace MobiFlow.Api.Features.Catalogo.Dtos;

public class SillaResponse
{
    public Guid IdSilla { get; set; }

    public Guid IdCategoriaSilla { get; set; }

    public string Modelo { get; set; } = string.Empty;

    public string Color { get; set; } = string.Empty;

    public string? FotoUrl { get; set; }

    public string? Especificaciones { get; set; }

    public decimal PrecioReferencial { get; set; }

    public int StockDisponible { get; set; }

    public int UmbralAlertaStock { get; set; }

    public string EstadoCatalogacion { get; set; } = "catalogado";

    public bool EsActivo { get; set; }

    public DateTimeOffset FechaRegistro { get; set; }
}

namespace MobiFlow.Api.Features.Catalogo.Dtos;

public class CrearSillaRequest
{
    public Guid IdCategoriaSilla { get; set; }

    public string Modelo { get; set; } = string.Empty;

    public string Color { get; set; } = string.Empty;

    public string? FotoUrl { get; set; }

    public string? Especificaciones { get; set; }

    public decimal PrecioReferencial { get; set; }

    public int StockInicial { get; set; }

    public int? UmbralAlertaStock { get; set; }
}

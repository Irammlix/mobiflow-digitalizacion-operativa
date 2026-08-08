namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ProductoStockBajoResponse
{
    public Guid IdSilla { get; set; }

    public string Modelo { get; set; } = string.Empty;

    public int StockDisponible { get; set; }

    public int UmbralAlertaStock { get; set; }

    public bool EstaAgotada { get; set; }
}

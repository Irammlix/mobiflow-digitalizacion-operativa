namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ResumenInventarioResponse
{
    public int SillasActivas { get; set; }

    public int StockBajo { get; set; }

    public int Agotadas { get; set; }

    public List<ProductoStockBajoResponse> Productos { get; set; } = new();
}

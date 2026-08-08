namespace MobiFlow.Api.Features.Catalogo.Dtos;

public class IngresoStockRequest
{
    public int Cantidad { get; set; }

    public string Origen { get; set; } = string.Empty;
}

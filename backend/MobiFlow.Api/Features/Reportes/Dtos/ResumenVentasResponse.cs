namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ResumenVentasResponse
{
    public int CantidadVentas { get; set; }

    public decimal MontoTotalVendido { get; set; }

    public decimal PromedioPorVenta { get; set; }

    public int UnidadesVendidas { get; set; }
}

namespace MobiFlow.Api.Features.Reportes.Dtos;

public class DesempenoVendedorResponse
{
    public int Posicion { get; set; }

    public Guid IdVendedor { get; set; }

    public string NombreCompleto { get; set; } = string.Empty;

    public int CantidadVentas { get; set; }

    public decimal MontoTotalVendido { get; set; }

    public decimal PromedioPorVenta { get; set; }

    public int UnidadesVendidas { get; set; }
}

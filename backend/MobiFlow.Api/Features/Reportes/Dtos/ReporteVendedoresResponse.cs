namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ReporteVendedoresResponse
{
    public PeriodoReporte Periodo { get; set; } = new();

    public DateTimeOffset FechaGeneracion { get; set; }

    public List<DesempenoVendedorResponse> Vendedores { get; set; } = new();
}

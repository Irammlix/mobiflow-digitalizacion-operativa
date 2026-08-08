namespace MobiFlow.Api.Features.Reportes.Dtos;

public class PeriodoReporte
{
    public DateOnly FechaInicio { get; set; }

    public DateOnly FechaFin { get; set; }
}

public class ResumenVentasYCobrosResponse
{
    public PeriodoReporte Periodo { get; set; } = new();

    public ResumenVentasResponse Ventas { get; set; } = new();

    public ResumenCobrosResponse Cobros { get; set; } = new();

    public decimal SaldoPendienteTotal { get; set; }

    public DateTimeOffset FechaGeneracion { get; set; }
}

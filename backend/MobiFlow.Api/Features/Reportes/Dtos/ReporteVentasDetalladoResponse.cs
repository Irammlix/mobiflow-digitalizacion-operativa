namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ReporteVentasDetalladoResponse
{
    public PeriodoReporte Periodo { get; set; } = new();

    public DateTimeOffset FechaGeneracion { get; set; }

    public ResumenVentasResponse Ventas { get; set; } = new();

    public ResumenCobrosResponse Cobros { get; set; } = new();

    public decimal SaldoPendienteTotal { get; set; }

    public List<VentaReporteResponse> ListaVentas { get; set; } = new();

    public List<PagoReporteResponse> ListaPagos { get; set; } = new();

    public List<ResumenMetodoPagoResponse> ResumenMetodosPago { get; set; } = new();
}

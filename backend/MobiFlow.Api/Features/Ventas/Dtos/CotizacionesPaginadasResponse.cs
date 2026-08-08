namespace MobiFlow.Api.Features.Ventas.Dtos;

public class CotizacionesPaginadasResponse
{
    public int Pagina { get; set; }

    public int TamanoPagina { get; set; }

    public int TotalRegistros { get; set; }

    public int TotalPaginas { get; set; }

    public List<CotizacionListaResponse> Cotizaciones { get; set; } = new();
}

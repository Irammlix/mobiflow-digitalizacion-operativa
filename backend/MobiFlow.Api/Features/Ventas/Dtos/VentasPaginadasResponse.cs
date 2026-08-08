namespace MobiFlow.Api.Features.Ventas.Dtos;

public class VentasPaginadasResponse
{
    public int Pagina { get; set; }

    public int TamanoPagina { get; set; }

    public int TotalRegistros { get; set; }

    public int TotalPaginas { get; set; }

    public List<VentaListaResponse> Ventas { get; set; } = new();
}

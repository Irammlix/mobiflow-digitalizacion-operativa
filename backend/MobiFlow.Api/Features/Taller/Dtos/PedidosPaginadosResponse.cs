namespace MobiFlow.Api.Features.Taller.Dtos;

public class PedidosPaginadosResponse
{
    public int Pagina { get; set; }

    public int TamanoPagina { get; set; }

    public int TotalRegistros { get; set; }

    public int TotalPaginas { get; set; }

    public List<PedidoListaResponse> Pedidos { get; set; } = new();
}

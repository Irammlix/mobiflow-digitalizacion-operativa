namespace MobiFlow.Api.Features.Ventas.Dtos;

public class ClientesPaginadosResponse
{
    public int Pagina { get; set; }

    public int TamanoPagina { get; set; }

    public int TotalRegistros { get; set; }

    public int TotalPaginas { get; set; }

    public List<ClienteResponse> Clientes { get; set; } = new();
}

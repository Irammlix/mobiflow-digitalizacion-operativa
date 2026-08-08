namespace MobiFlow.Api.Features.Taller.Dtos;

public class PedidoFabricacionResponse
{
    public Guid IdPedido { get; set; }

    public string NumeroPedido { get; set; } = string.Empty;

    public Guid IdVenta { get; set; }

    public string NombreCliente { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public DateOnly FechaEntregaComprometida { get; set; }

    public string Estado { get; set; } = string.Empty;

    public string? EstadoFabricacion { get; set; }

    public bool EsCorporativo { get; set; }

    public List<MuebleFabricacionResponse> Muebles { get; set; } = new();
}

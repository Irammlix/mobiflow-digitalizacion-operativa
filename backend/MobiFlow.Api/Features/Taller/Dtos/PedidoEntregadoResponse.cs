namespace MobiFlow.Api.Features.Taller.Dtos;

public class PedidoEntregadoResponse
{
    public Guid IdPedido { get; set; }

    public string Estado { get; set; } = string.Empty;

    public DateTimeOffset? FechaEntregaReal { get; set; }
}

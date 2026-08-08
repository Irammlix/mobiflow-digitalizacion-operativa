namespace MobiFlow.Api.Features.Taller.Dtos;

public class EntregarPedidoRequest
{
    public Guid? IdVendedor { get; set; }

    public bool EsDeliveryExterno { get; set; }
}

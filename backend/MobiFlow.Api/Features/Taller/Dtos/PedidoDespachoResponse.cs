namespace MobiFlow.Api.Features.Taller.Dtos;

public class PedidoDespachoResponse
{
    public Guid IdPedido { get; set; }

    public Guid IdVenta { get; set; }

    public string NombreCliente { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public DateOnly FechaEntregaComprometida { get; set; }

    public string Estado { get; set; } = string.Empty;

    public bool TieneDomicilioEspecial { get; set; }

    public List<ProductoDespachoResponse> Productos { get; set; } = new();
}

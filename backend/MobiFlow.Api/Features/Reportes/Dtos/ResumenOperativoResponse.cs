namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ResumenOperativoResponse
{
    public ResumenCotizacionesResponse Cotizaciones { get; set; } = new();

    public ResumenPedidosResponse Pedidos { get; set; } = new();

    public ResumenInventarioResponse Inventario { get; set; } = new();

    public ResumenComprobantesResponse Comprobantes { get; set; } = new();

    public DateTimeOffset FechaGeneracion { get; set; }
}

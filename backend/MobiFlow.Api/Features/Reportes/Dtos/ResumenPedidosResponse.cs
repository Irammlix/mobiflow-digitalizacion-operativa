namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ResumenPedidosResponse
{
    public int Pendiente { get; set; }

    public int EnFabricacion { get; set; }

    public int Listo { get; set; }

    public int Despachado { get; set; }

    public int Entregado { get; set; }
}

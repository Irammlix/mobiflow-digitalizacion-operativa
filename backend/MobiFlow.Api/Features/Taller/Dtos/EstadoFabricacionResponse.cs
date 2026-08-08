namespace MobiFlow.Api.Features.Taller.Dtos;

public class EstadoFabricacionResponse
{
    public Guid IdPedido { get; set; }

    public string Estado { get; set; } = string.Empty;

    public string EstadoFabricacion { get; set; } = string.Empty;

    public DateTimeOffset FechaCambio { get; set; }
}

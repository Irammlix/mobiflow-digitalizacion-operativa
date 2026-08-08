namespace MobiFlow.Api.Features.Taller.Dtos;

/// <summary>
/// Actualiza el estado de uno o varios pedidos desde "Traslado de pedidos".
/// EstadoDestino solo admite "listo" (preparar) o "despachado" (recibido en tienda).
/// </summary>
public sealed class ActualizarEstadoTrasladoRequest
{
    public List<Guid> IdPedidos { get; set; } = new();

    public string EstadoDestino { get; set; } = string.Empty;
}

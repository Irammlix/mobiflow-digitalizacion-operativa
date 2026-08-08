namespace MobiFlow.Api.Features.Taller.Dtos;

public sealed class PedidoTrasladoActualizadoResponse
{
    public Guid IdPedido { get; set; }

    public string Estado { get; set; } = string.Empty;
}

public sealed class PedidoTrasladoOmitidoResponse
{
    public Guid IdPedido { get; set; }

    /// <summary>Motivo por el que no se actualizó (no_encontrado, ya_listo, transicion_no_permitida, sin_sillas, fabricacion_pendiente, solo_desde_listo, ya_despachado).</summary>
    public string Motivo { get; set; } = string.Empty;
}

/// <summary>
/// Resultado de la actualización múltiple de "Traslado de pedidos".
/// Incluye qué pedidos cambiaron y cuáles fueron omitidos, con el motivo de cada omisión.
/// </summary>
public sealed class ActualizarEstadoTrasladoResponse
{
    public bool ConflictoConcurrente { get; set; }

    public List<PedidoTrasladoActualizadoResponse> Actualizados { get; set; } = new();

    public List<PedidoTrasladoOmitidoResponse> Omitidos { get; set; } = new();
}

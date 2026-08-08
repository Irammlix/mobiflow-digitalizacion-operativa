namespace MobiFlow.Api.Features.Taller.Dtos;

/// <summary>
/// Resumen de un producto dentro del listado de "Traslado de pedidos".
/// Solo datos necesarios para la columna Productos: tipo, cantidad, modelo o
/// nombre y color. Nunca precios ni información financiera.
/// </summary>
public sealed class ResumenProductoTrasladoResponse
{
    public string TipoItem { get; set; } = string.Empty;

    public int Cantidad { get; set; }

    /// <summary>Modelo de la silla o nombre del mueble.</summary>
    public string? ModeloONombre { get; set; }

    public string? Color { get; set; }
}

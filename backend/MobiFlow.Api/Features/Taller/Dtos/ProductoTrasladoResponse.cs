namespace MobiFlow.Api.Features.Taller.Dtos;

/// <summary>
/// Producto dentro del detalle de "Traslado de pedidos" (perfil Chofer).
/// Incluye Especificaciones (requeridas por silla y mueble) y nunca precios.
/// </summary>
public sealed class ProductoTrasladoResponse
{
    public Guid IdDetalleVenta { get; set; }

    public string TipoItem { get; set; } = string.Empty;

    public int Cantidad { get; set; }

    /// <summary>Modelo de la silla (solo cuando TipoItem == "catalogo").</summary>
    public string? ModeloSilla { get; set; }

    /// <summary>Categoría libre de la silla (solo cuando TipoItem == "catalogo").</summary>
    public string? CategoriaLibre { get; set; }

    /// <summary>Nombre del mueble personalizado (solo cuando TipoItem == "mueble_personalizado").</summary>
    public string? NombreMueble { get; set; }

    public string? Especificaciones { get; set; }

    public string? Medidas { get; set; }

    public string? Material { get; set; }

    public string? Color { get; set; }

    public string? DetalleAdicional { get; set; }
}

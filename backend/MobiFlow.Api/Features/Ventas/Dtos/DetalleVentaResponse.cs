namespace MobiFlow.Api.Features.Ventas.Dtos;

public class DetalleVentaResponse
{
    public Guid IdDetalleVenta { get; set; }

    public string TipoItem { get; set; } = string.Empty;

    public Guid? IdSilla { get; set; }

    public string? ModeloSilla { get; set; }

    public string? NombreCategoriaSilla { get; set; }

    public string? CategoriaLibre { get; set; }

    public string? ModeloNombreLibre { get; set; }

    public string? Especificaciones { get; set; }

    public string? Medidas { get; set; }

    public string? Material { get; set; }

    public string? Color { get; set; }

    public string? DetalleAdicional { get; set; }

    public int Cantidad { get; set; }

    public decimal PrecioUnitario { get; set; }

    public decimal Subtotal { get; set; }
}

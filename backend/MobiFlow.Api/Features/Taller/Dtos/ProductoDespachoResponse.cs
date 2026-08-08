namespace MobiFlow.Api.Features.Taller.Dtos;

public class ProductoDespachoResponse
{
    public Guid IdDetalleVenta { get; set; }

    public string TipoItem { get; set; } = string.Empty;

    public int Cantidad { get; set; }

    public string? ModeloSilla { get; set; }

    public string? CategoriaLibre { get; set; }

    public string? ModeloNombreLibre { get; set; }

    public string? Medidas { get; set; }

    public string? Material { get; set; }

    public string? Color { get; set; }

    public string? DetalleAdicional { get; set; }
}

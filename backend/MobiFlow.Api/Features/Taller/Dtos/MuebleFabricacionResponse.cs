namespace MobiFlow.Api.Features.Taller.Dtos;

public class MuebleFabricacionResponse
{
    public Guid IdDetalleVenta { get; set; }

    public string? NombreMueble { get; set; }

    public int Cantidad { get; set; }

    public string? Especificaciones { get; set; }

    public string? Medidas { get; set; }

    public string? Material { get; set; }

    public string? Color { get; set; }

    public string? DetalleAdicional { get; set; }
}

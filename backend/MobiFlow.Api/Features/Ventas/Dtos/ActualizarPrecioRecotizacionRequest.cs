namespace MobiFlow.Api.Features.Ventas.Dtos;

public class ActualizarPrecioRecotizacionRequest
{
    public Guid IdDetalleCotizacion { get; set; }

    public decimal NuevoPrecioUnitario { get; set; }
}

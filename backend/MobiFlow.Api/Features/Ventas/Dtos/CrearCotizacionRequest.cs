namespace MobiFlow.Api.Features.Ventas.Dtos;

public class CrearCotizacionRequest
{
    public Guid IdCliente { get; set; }

    public Guid? IdVendedor { get; set; }

    public int DiasVigencia { get; set; } = 15;

    public List<CrearDetalleCotizacionRequest> Detalles { get; set; } = new();
}

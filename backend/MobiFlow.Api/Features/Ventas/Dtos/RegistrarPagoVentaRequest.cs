namespace MobiFlow.Api.Features.Ventas.Dtos;

public class RegistrarPagoVentaRequest
{
    public string MetodoPago { get; set; } = string.Empty;

    public decimal Monto { get; set; }

    public decimal? MontoRecibido { get; set; }

    public string? ReferenciaOperacion { get; set; }

    public Guid? IdVendedor { get; set; }
}

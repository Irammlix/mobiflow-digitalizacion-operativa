namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ResumenMetodoPagoResponse
{
    public string MetodoPago { get; set; } = string.Empty;

    public int CantidadPagos { get; set; }

    public decimal MontoTotal { get; set; }

    public decimal VueltoTotal { get; set; }
}

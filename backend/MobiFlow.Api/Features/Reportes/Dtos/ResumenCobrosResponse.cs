namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ResumenCobrosResponse
{
    public decimal TotalCobrado { get; set; }

    public decimal Efectivo { get; set; }

    public decimal YapeQr { get; set; }

    public decimal Pos { get; set; }

    public decimal Transferencia { get; set; }

    public decimal VueltoEntregado { get; set; }
}

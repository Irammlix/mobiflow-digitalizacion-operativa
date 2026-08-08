namespace MobiFlow.Api.Features.Ventas.Dtos;

public class CrearVentaRequest
{
    public Guid IdCliente { get; set; }

    public Guid? IdVendedor { get; set; }

    public string TipoComprobante { get; set; } = string.Empty;

    public string ModalidadEntrega { get; set; } = string.Empty;

    public DateOnly? FechaEntregaComprometida { get; set; }

    public List<CrearDetalleVentaRequest> Detalles { get; set; } = new();

    public RegistrarPagoVentaRequest? PagoInicial { get; set; }
}

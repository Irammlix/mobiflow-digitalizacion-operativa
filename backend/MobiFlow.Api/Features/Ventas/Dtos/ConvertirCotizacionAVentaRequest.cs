namespace MobiFlow.Api.Features.Ventas.Dtos;

public class ConvertirCotizacionAVentaRequest
{
    /// <summary>
    /// Cliente definitivo de la venta. Si se omite, la venta hereda el cliente
    /// de la cotización (permite cambiar a un cliente real cuando la cotización
    /// se registró con "Cliente sin identificar").
    /// </summary>
    public Guid? IdCliente { get; set; }

    public string TipoComprobante { get; set; } = string.Empty;

    public string ModalidadEntrega { get; set; } = string.Empty;

    public DateOnly? FechaEntregaComprometida { get; set; }

    public RegistrarPagoVentaRequest? PagoInicial { get; set; }
}

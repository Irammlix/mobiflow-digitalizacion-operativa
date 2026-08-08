namespace MobiFlow.Api.Features.Ventas.Dtos;

public class PagoVentaDetalleResponse
{
    public Guid IdPagoVenta { get; set; }

    public string MetodoPago { get; set; } = string.Empty;

    public decimal Monto { get; set; }

    public decimal? MontoRecibido { get; set; }

    public decimal? Vuelto { get; set; }

    public string? ReferenciaOperacion { get; set; }

    public DateTimeOffset FechaRegistro { get; set; }

    /// <summary>Número interno de la venta (BO-... / FA-...).</summary>
    public string NumeroInterno { get; set; } = string.Empty;

    public Guid? IdVendedor { get; set; }

    public Guid? IdAdministrador { get; set; }

    /// <summary>Nombre del Vendedor o Administrador que registró el pago.</summary>
    public string NombreResponsable { get; set; } = string.Empty;

    /// <summary>Valores posibles: vendedor, administrador.</summary>
    public string TipoResponsable { get; set; } = string.Empty;
}

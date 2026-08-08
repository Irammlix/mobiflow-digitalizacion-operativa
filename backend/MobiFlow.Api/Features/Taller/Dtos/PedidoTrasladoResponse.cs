namespace MobiFlow.Api.Features.Taller.Dtos;

/// <summary>
/// Pedido del listado de "Traslado de pedidos" (perfil Chofer).
/// DTO "flaco": sin precios, pagos, saldos, comprobantes ni datos SUNAT.
/// </summary>
public sealed class PedidoTrasladoResponse
{
    public Guid IdPedido { get; set; }

    public string NumeroPedido { get; set; } = string.Empty;

    public Guid IdVenta { get; set; }

    public string NombreCliente { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public DateOnly FechaEntregaComprometida { get; set; }

    public string Estado { get; set; } = string.Empty;

    public string? EstadoFabricacion { get; set; }

    /// <summary>true cuando el Chofer puede marcarlo listo (pendiente, con sillas y fabricación lista).</summary>
    public bool PuedePrepararse { get; set; }

    /// <summary>true cuando el pedido contiene al menos un mueble personalizado.</summary>
    public bool TieneMuebles { get; set; }

    public int CantidadSillas { get; set; }

    public int CantidadMuebles { get; set; }

    public List<ResumenProductoTrasladoResponse> ResumenProductos { get; set; } = new();
}

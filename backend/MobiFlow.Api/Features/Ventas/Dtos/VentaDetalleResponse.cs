namespace MobiFlow.Api.Features.Ventas.Dtos;

public class ClienteVentaResponse
{
    public Guid IdCliente { get; set; }

    public string TipoDocumento { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public string Nombre { get; set; } = string.Empty;

    public bool EsGenerico { get; set; }
}

public class VendedorVentaResponse
{
    public Guid IdVendedor { get; set; }

    public string NombreCompleto { get; set; } = string.Empty;
}

public class AdministradorVentaResponse
{
    public Guid IdAdministrador { get; set; }

    public string NombreCompleto { get; set; } = string.Empty;
}

public class PedidoVentaResponse
{
    public Guid IdPedido { get; set; }

    public string Estado { get; set; } = string.Empty;

    public string? EstadoFabricacion { get; set; }

    public DateOnly FechaEntregaComprometida { get; set; }
}

public class VentaDetalleResponse
{
    public Guid IdVenta { get; set; }

    public string TipoComprobante { get; set; } = string.Empty;

    public string EstadoComprobante { get; set; } = string.Empty;

    public string NumeroInterno { get; set; } = string.Empty;

    public string? NumeroComprobanteSunat { get; set; }

    public DateTimeOffset FechaRegistro { get; set; }

    public DateOnly FechaEntregaComprometida { get; set; }

    public string ModalidadEntrega { get; set; } = string.Empty;

    public decimal MontoTotal { get; set; }

    public ClienteVentaResponse Cliente { get; set; } = new();

    public VendedorVentaResponse? Vendedor { get; set; }

    public AdministradorVentaResponse? Administrador { get; set; }

    public PedidoVentaResponse Pedido { get; set; } = new();

    public List<DetalleVentaResponse> Detalles { get; set; } = new();
}

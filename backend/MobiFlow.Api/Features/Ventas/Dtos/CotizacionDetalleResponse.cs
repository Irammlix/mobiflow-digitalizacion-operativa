namespace MobiFlow.Api.Features.Ventas.Dtos;

public class ClienteCotizacionResponse
{
    public Guid IdCliente { get; set; }

    public string TipoDocumento { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public string Nombre { get; set; } = string.Empty;

    public string? Celular { get; set; }

    public string? Correo { get; set; }

    public bool EsGenerico { get; set; }
}

public class VendedorCotizacionResponse
{
    public Guid IdVendedor { get; set; }

    public string NombreCompleto { get; set; } = string.Empty;
}

public class AdministradorCotizacionResponse
{
    public Guid IdAdministrador { get; set; }

    public string NombreCompleto { get; set; } = string.Empty;
}

public class CotizacionDetalleResponse
{
    public Guid IdCotizacion { get; set; }

    public string Codigo { get; set; } = string.Empty;

    public Guid? IdCotizacionOrigen { get; set; }

    public string? CodigoCotizacionOrigen { get; set; }

    public string Estado { get; set; } = string.Empty;

    public DateTimeOffset FechaRegistro { get; set; }

    public DateOnly FechaExpiracion { get; set; }

    public decimal MontoTotal { get; set; }

    public ClienteCotizacionResponse Cliente { get; set; } = new();

    public VendedorCotizacionResponse? Vendedor { get; set; }

    public AdministradorCotizacionResponse? Administrador { get; set; }

    public string NombreResponsable { get; set; } = string.Empty;

    public string TipoResponsable { get; set; } = string.Empty;

    public List<DetalleCotizacionResponse> Detalles { get; set; } = new();
}

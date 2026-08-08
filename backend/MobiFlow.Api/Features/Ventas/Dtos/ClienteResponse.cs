namespace MobiFlow.Api.Features.Ventas.Dtos;

public class ClienteResponse
{
    public Guid IdCliente { get; set; }

    public string TipoDocumento { get; set; } = string.Empty;

    public string? NumeroDocumento { get; set; }

    public string Nombre { get; set; } = string.Empty;

    public string? Celular { get; set; }

    public string? Correo { get; set; }

    public string TipoCliente { get; set; } = "particular";

    public bool EsGenerico { get; set; }
}

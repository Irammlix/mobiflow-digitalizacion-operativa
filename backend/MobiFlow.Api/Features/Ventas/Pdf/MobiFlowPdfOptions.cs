namespace MobiFlow.Api.Features.Ventas.Pdf;

/// <summary>
/// Configuración empresarial de MobiFlow usada por los PDF de cotización y venta.
/// Se carga desde la sección "MobiFlow" de appsettings.json.
/// No contiene contraseñas, tokens ni credenciales bancarias privadas.
/// Las cuentas comerciales visibles provienen únicamente de esta configuración.
/// </summary>
public class MobiFlowPdfOptions
{
    public string NombreComercial { get; set; } = string.Empty;

    public string RazonSocial { get; set; } = string.Empty;

    public string Ruc { get; set; } = string.Empty;

    public string Direccion { get; set; } = string.Empty;

    public string Telefono { get; set; } = string.Empty;

    public string Correo { get; set; } = string.Empty;

    public List<string> MetodosDePago { get; set; } = new();

    public List<string> CuentasOPagos { get; set; } = new();

    public List<string> TerminosDeCotizacion { get; set; } = new();

    public string TerminosDeVenta { get; set; } = string.Empty;

    public string MensajeFinalCotizacion { get; set; } = string.Empty;

    public string MensajeFinalVenta { get; set; } = string.Empty;
}

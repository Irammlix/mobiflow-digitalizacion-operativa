using Microsoft.Extensions.Options;
using MobiFlow.Api.Features.Ventas.Dtos;

namespace MobiFlow.Api.Features.Ventas.Pdf;

/// <summary>
/// Genera el PDF de una cotización en memoria, reutilizando la consulta
/// detallada existente (CotizacionRepository.ObtenerPorCodigoAsync).
/// </summary>
public class CotizacionPdfService
{
    private readonly CotizacionRepository _repository;
    private readonly MobiFlowPdfOptions _opciones;

    public CotizacionPdfService(
        CotizacionRepository repository,
        IOptions<MobiFlowPdfOptions> opciones)
    {
        _repository = repository;
        _opciones = opciones.Value;
    }

    public async Task<byte[]?> GenerarAsync(
        string codigo,
        CancellationToken cancellationToken)
    {
        var cotizacion = await _repository.ObtenerPorCodigoAsync(
            codigo,
            cancellationToken);

        if (cotizacion is null)
        {
            return null;
        }

        string? codigoOrigen = null;
        if (cotizacion.IdCotizacionOrigen.HasValue)
        {
            codigoOrigen = await _repository.ObtenerCodigoCotizacionAsync(
                cotizacion.IdCotizacionOrigen.Value,
                cancellationToken);
        }

        var document = MobiFlowPdfStyles.CrearDocumento($"Cotización {cotizacion.Codigo}");
        var section = MobiFlowPdfStyles.CrearSeccion(document);

        MobiFlowPdfStyles.AgregarEncabezado(
            section,
            _opciones,
            "COTIZACIÓN",
            MobiFlowPdfStyles.FormatearFecha(cotizacion.FechaRegistro),
            "N.° DE COTIZACIÓN",
            cotizacion.Codigo);

        bool esGenerico = cotizacion.Cliente.EsGenerico;

        var lineas = new List<(string Etiqueta, string Valor)>
        {
            ("Cliente", esGenerico ? "Cliente sin identificar" : cotizacion.Cliente.Nombre),
            ("Documento", esGenerico ? "—" : MobiFlowPdfStyles.NombreDocumentoCliente(
                cotizacion.Cliente.TipoDocumento,
                cotizacion.Cliente.NumeroDocumento)),
            ("Responsable", string.IsNullOrWhiteSpace(cotizacion.NombreResponsable)
                ? "-"
                : cotizacion.NombreResponsable),
            ("Fecha de emisión", MobiFlowPdfStyles.FormatearFecha(cotizacion.FechaRegistro)),
            ("Fecha de expiración", MobiFlowPdfStyles.FormatearFecha(cotizacion.FechaExpiracion)),
            ("Estado", MobiFlowPdfStyles.NombreEstadoCotizacion(cotizacion.Estado))
        };

        if (!string.IsNullOrWhiteSpace(codigoOrigen))
        {
            lineas.Add(("Cotización de origen", codigoOrigen));
        }

        MobiFlowPdfStyles.AgregarBloqueDatos(section, "Datos del documento", lineas.ToArray());

        var productos = cotizacion.Detalles
            .Select(d => new ProductoPdfFila(
                ConstruirDescripcionDetalle(d),
                d.Cantidad,
                d.PrecioUnitario,
                d.Subtotal))
            .ToList();

        MobiFlowPdfStyles.AgregarTablaProductos(section, productos);
        MobiFlowPdfStyles.AgregarTotales(section, cotizacion.MontoTotal);

        MobiFlowPdfStyles.AgregarParrafo(
            section,
            "Este documento no es un comprobante de pago.",
            tamanio: 9,
            centrado: true,
            spaceBefore: 0.15,
            spaceAfter: 0.1);

        MobiFlowPdfStyles.AgregarPie(
            section,
            _opciones,
            _opciones.MensajeFinalCotizacion,
            _opciones.TerminosDeCotizacion,
            _opciones.MetodosDePago);

        return MobiFlowPdfStyles.Renderizar(document);
    }

    private static string ConstruirDescripcionDetalle(DetalleCotizacionResponse detalle)
    {
        if (detalle.TipoItem == "mueble_personalizado")
        {
            return MobiFlowPdfStyles.ConstruirDescripcionMueble(
                detalle.ModeloNombreLibre,
                detalle.Medidas,
                detalle.Material,
                detalle.Color,
                detalle.Especificaciones,
                detalle.DetalleAdicional);
        }

        return MobiFlowPdfStyles.ConstruirDescripcionSilla(
            detalle.NombreCategoriaSilla ?? detalle.CategoriaLibre,
            detalle.ModeloSilla ?? detalle.ModeloNombreLibre,
            detalle.Color,
            detalle.Especificaciones);
    }
}

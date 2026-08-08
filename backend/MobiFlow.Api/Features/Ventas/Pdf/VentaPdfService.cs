using Microsoft.Extensions.Options;
using MobiFlow.Api.Features.Ventas.Dtos;

namespace MobiFlow.Api.Features.Ventas.Pdf;

public sealed record VentaPdfResult(byte[] Pdf, string NumeroInterno);

/// <summary>
/// Genera el PDF de una venta en memoria, reutilizando el detalle de venta y
/// el resumen de pagos existentes (VentaRepository.ObtenerPorIdAsync y
/// VentaRepository.ObtenerPagosAsync).
/// </summary>
public class VentaPdfService
{
    private readonly VentaRepository _repository;
    private readonly MobiFlowPdfOptions _opciones;

    public VentaPdfService(
        VentaRepository repository,
        IOptions<MobiFlowPdfOptions> opciones)
    {
        _repository = repository;
        _opciones = opciones.Value;
    }

    public async Task<VentaPdfResult?> GenerarAsync(
        Guid idVenta,
        CancellationToken cancellationToken)
    {
        var venta = await _repository.ObtenerPorIdAsync(idVenta, cancellationToken);

        if (venta is null)
        {
            return null;
        }

        var pagos = await _repository.ObtenerPagosAsync(idVenta, cancellationToken);

        string titulo = MobiFlowPdfStyles.NombreTipoComprobante(venta.TipoComprobante)
            .ToUpperInvariant();

        var document = MobiFlowPdfStyles.CrearDocumento($"{titulo} {venta.NumeroInterno}");
        var section = MobiFlowPdfStyles.CrearSeccion(document);

        bool esElectronica = venta.TipoComprobante is "boleta" or "factura";

        string[] lineasNumero;
        if (esElectronica)
        {
            string numeroSunat = string.IsNullOrWhiteSpace(venta.NumeroComprobanteSunat)
                ? "Pendiente de envío"
                : venta.NumeroComprobanteSunat;

            lineasNumero = new[]
            {
                $"Registro MobiFlow: {venta.NumeroInterno}",
                $"Comprobante SUNAT: {numeroSunat}"
            };
        }
        else
        {
            lineasNumero = new[] { $"N.° {venta.NumeroInterno}" };
        }

        MobiFlowPdfStyles.AgregarEncabezado(
            section,
            _opciones,
            titulo,
            MobiFlowPdfStyles.FormatearFecha(venta.FechaRegistro),
            lineasNumero);

        bool esGenerico = venta.Cliente.EsGenerico;

        string responsable = venta.Vendedor?.NombreCompleto
            ?? venta.Administrador?.NombreCompleto
            ?? "-";

        var lineas = new List<(string Etiqueta, string Valor)>
        {
            ("Cliente", esGenerico ? "Cliente sin identificar" : venta.Cliente.Nombre),
            ("Documento", esGenerico ? "—" : MobiFlowPdfStyles.NombreDocumentoCliente(
                venta.Cliente.TipoDocumento,
                venta.Cliente.NumeroDocumento)),
            ("Responsable", responsable),
            ("Modalidad de entrega", MobiFlowPdfStyles.NombreModalidad(venta.ModalidadEntrega))
        };

        if (venta.ModalidadEntrega == "entrega_programada")
        {
            lineas.Add((
                "Fecha comprometida",
                MobiFlowPdfStyles.FormatearFecha(venta.FechaEntregaComprometida)));
        }

        bool hayPedido = !string.IsNullOrWhiteSpace(venta.Pedido.Estado);

        lineas.Add(("Pedido", hayPedido ? "Generado" : "-"));
        lineas.Add(("Estado del pedido", hayPedido
            ? MobiFlowPdfStyles.NombreEstadoPedido(venta.Pedido.Estado)
            : "-"));

        if (esElectronica)
        {
            lineas.Add((
                "Estado SUNAT",
                MobiFlowPdfStyles.EstadoSunatLegible(venta.EstadoComprobante)));
        }

        MobiFlowPdfStyles.AgregarBloqueDatos(section, "Datos de la venta", lineas.ToArray());

        var productos = venta.Detalles
            .Select(d => new ProductoPdfFila(
                ConstruirDescripcionDetalle(d),
                d.Cantidad,
                d.PrecioUnitario,
                d.Subtotal))
            .ToList();

        MobiFlowPdfStyles.AgregarTablaProductos(section, productos);

        decimal totalPagado = pagos?.TotalPagado ?? 0m;
        decimal saldoPendiente = pagos?.SaldoPendiente ?? venta.MontoTotal;

        MobiFlowPdfStyles.AgregarTotales(
            section,
            venta.MontoTotal,
            totalPagado,
            saldoPendiente);

        var metodosUsados = (pagos?.Pagos ?? new List<PagoVentaDetalleResponse>())
            .Select(p => MobiFlowPdfStyles.NombreMetodoPago(p.MetodoPago))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var terminosVenta = new List<string>();
        if (!string.IsNullOrWhiteSpace(_opciones.TerminosDeVenta))
        {
            terminosVenta.Add(_opciones.TerminosDeVenta);
        }

        MobiFlowPdfStyles.AgregarPie(
            section,
            _opciones,
            _opciones.MensajeFinalVenta,
            terminosVenta,
            metodosUsados);

        byte[] pdf = MobiFlowPdfStyles.Renderizar(document);

        return new VentaPdfResult(pdf, venta.NumeroInterno);
    }

    private static string ConstruirDescripcionDetalle(DetalleVentaResponse detalle)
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

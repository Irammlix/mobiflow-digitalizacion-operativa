using ClosedXML.Excel;
using MobiFlow.Api.Features.Reportes.Dtos;

namespace MobiFlow.Api.Features.Reportes;

public class ReporteExcelService
{
    private static readonly XLColor RojoMobiFlow = XLColor.FromHtml("#E30613");
    private static readonly XLColor GrisClaro = XLColor.FromHtml("#F3F4F6");
    private static readonly XLColor ColorBorde = XLColor.FromHtml("#4B5563");

    private const string FormatoMonto = "\"S/ \"#,##0.00";
    private const string FormatoFecha = "dd/MM/yyyy HH:mm";

    public byte[] Generar(ReporteVentasDetalladoResponse reporte)
    {
        var zonaLima = ObtenerZonaHorariaLima();

        using var workbook = new XLWorkbook();

        AgregarResumen(workbook, reporte, zonaLima);
        AgregarVentas(workbook, reporte, zonaLima);
        AgregarPagos(workbook, reporte, zonaLima);

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);

        return stream.ToArray();
    }

    /* ===== Hoja RESUMEN ===== */

    private static void AgregarResumen(
        XLWorkbook workbook,
        ReporteVentasDetalladoResponse reporte,
        TimeZoneInfo zonaLima)
    {
        var ws = workbook.Worksheets.Add("RESUMEN");

        string periodo =
            $"{FormatearFecha(reporte.Periodo.FechaInicio)} - {FormatearFecha(reporte.Periodo.FechaFin)}";

        DateTime generado = TimeZoneInfo.ConvertTime(reporte.FechaGeneracion, zonaLima).DateTime;

        int boletas = reporte.ListaVentas.Count(v => v.TipoComprobante is "boleta" or "comprobante_interno");
        int facturas = reporte.ListaVentas.Count(v => v.TipoComprobante == "factura");

        decimal efectivoNeto = reporte.Cobros.Efectivo - reporte.Cobros.VueltoEntregado;

        var filas = new List<(string Concepto, object Valor, bool EsMonto)>
        {
            ("Período", periodo, false),
            ("Fecha de generación", generado, false),
            ("Cantidad de ventas", reporte.Ventas.CantidadVentas, false),
            ("Monto vendido", reporte.Ventas.MontoTotalVendido, true),
            ("Promedio por venta", reporte.Ventas.PromedioPorVenta, true),
            ("Unidades vendidas", reporte.Ventas.UnidadesVendidas, false),
            ("Total cobrado", reporte.Cobros.TotalCobrado, true),
            ("Saldo pendiente", reporte.SaldoPendienteTotal, true),
            ("Efectivo recibido", reporte.Cobros.Efectivo, true),
            ("Vuelto entregado", reporte.Cobros.VueltoEntregado, true),
            ("Efectivo neto esperado", efectivoNeto, true),
            ("Yape QR", reporte.Cobros.YapeQr, true),
            ("POS", reporte.Cobros.Pos, true),
            ("Transferencia", reporte.Cobros.Transferencia, true),
            ("Boletas", boletas, false),
            ("Facturas", facturas, false)
        };

        ws.Cell(1, 1).Value = "Concepto";
        ws.Cell(1, 2).Value = "Valor";

        for (int i = 0; i < filas.Count; i++)
        {
            int fila = i + 2;

            ws.Cell(fila, 1).Value = filas[i].Concepto;

            var celdaValor = ws.Cell(fila, 2);

            if (filas[i].EsMonto)
            {
                celdaValor.Value = (decimal)filas[i].Valor;
                celdaValor.Style.NumberFormat.Format = FormatoMonto;
            }
            else if (filas[i].Valor is DateTime fecha)
            {
                celdaValor.Value = fecha;
                celdaValor.Style.NumberFormat.Format = FormatoFecha;
            }
            else if (filas[i].Valor is string texto)
            {
                celdaValor.Value = texto;
            }
            else
            {
                celdaValor.Value = (int)filas[i].Valor;
            }
        }

        EstilizarHoja(ws, filas.Count + 1, 2, conFiltros: false);
    }

    /* ===== Hoja VENTAS ===== */

    private static void AgregarVentas(
        XLWorkbook workbook,
        ReporteVentasDetalladoResponse reporte,
        TimeZoneInfo zonaLima)
    {
        var ws = workbook.Worksheets.Add("VENTAS");

        string[] encabezados =
        {
            "Número interno",
            "Fecha",
            "Cliente",
            "Documento",
            "Responsable",
            "Tipo de comprobante",
            "Productos o unidades",
            "Total",
            "Total pagado",
            "Saldo pendiente",
            "Estado de pago",
            "Modalidad de entrega"
        };

        EscribirEncabezados(ws, encabezados);

        int fila = 2;

        foreach (var venta in reporte.ListaVentas)
        {
            DateTime fecha = TimeZoneInfo.ConvertTime(venta.FechaRegistro, zonaLima).DateTime;

            ws.Cell(fila, 1).Value = venta.NumeroInterno;
            ws.Cell(fila, 2).Value = fecha;
            ws.Cell(fila, 2).Style.NumberFormat.Format = FormatoFecha;
            ws.Cell(fila, 3).Value = venta.NombreCliente;
            ws.Cell(fila, 4).Value = venta.NumeroDocumento ?? "";
            ws.Cell(fila, 5).Value = venta.NombreVendedor;
            ws.Cell(fila, 6).Value = NombreLegible(venta.TipoComprobante);
            ws.Cell(fila, 7).Value = venta.Unidades;
            EscribirMonto(ws.Cell(fila, 8), venta.MontoTotal);
            EscribirMonto(ws.Cell(fila, 9), venta.TotalPagado);
            EscribirMonto(ws.Cell(fila, 10), venta.SaldoPendiente);
            ws.Cell(fila, 11).Value = NombreLegible(venta.EstadoPago);
            ws.Cell(fila, 12).Value = NombreLegible(venta.ModalidadEntrega);

            fila++;
        }

        EstilizarHoja(ws, fila - 1, encabezados.Length, conFiltros: true);
    }

    /* ===== Hoja PAGOS ===== */

    private static void AgregarPagos(
        XLWorkbook workbook,
        ReporteVentasDetalladoResponse reporte,
        TimeZoneInfo zonaLima)
    {
        var ws = workbook.Worksheets.Add("PAGOS");

        string[] encabezados =
        {
            "Fecha",
            "Número de venta",
            "Cliente",
            "Método de pago",
            "Monto aplicado",
            "Efectivo recibido",
            "Vuelto",
            "Referencia",
            "Responsable",
            "Tipo de responsable"
        };

        EscribirEncabezados(ws, encabezados);

        int fila = 2;

        foreach (var pago in reporte.ListaPagos)
        {
            DateTime fecha = TimeZoneInfo.ConvertTime(pago.FechaRegistro, zonaLima).DateTime;

            ws.Cell(fila, 1).Value = fecha;
            ws.Cell(fila, 1).Style.NumberFormat.Format = FormatoFecha;
            ws.Cell(fila, 2).Value = pago.NumeroInterno;
            ws.Cell(fila, 3).Value = pago.NombreCliente;
            ws.Cell(fila, 4).Value = NombreLegible(pago.MetodoPago);
            EscribirMonto(ws.Cell(fila, 5), pago.Monto);

            if (pago.MontoRecibido.HasValue)
            {
                EscribirMonto(ws.Cell(fila, 6), pago.MontoRecibido.Value);
            }

            if (pago.Vuelto.HasValue)
            {
                EscribirMonto(ws.Cell(fila, 7), pago.Vuelto.Value);
            }

            ws.Cell(fila, 8).Value = pago.ReferenciaOperacion ?? "";
            ws.Cell(fila, 9).Value = pago.NombreResponsable ?? "";
            ws.Cell(fila, 10).Value = string.IsNullOrWhiteSpace(pago.TipoResponsable)
                ? ""
                : NombreLegible(pago.TipoResponsable);

            fila++;
        }

        EstilizarHoja(ws, fila - 1, encabezados.Length, conFiltros: true);
    }

    /* ===== Estilos y utilidades ===== */

    private static void EscribirEncabezados(IXLWorksheet ws, string[] encabezados)
    {
        for (int c = 0; c < encabezados.Length; c++)
        {
            ws.Cell(1, c + 1).Value = encabezados[c];
        }
    }

    private static void EscribirMonto(IXLCell celda, decimal monto)
    {
        celda.Value = monto;
        celda.Style.NumberFormat.Format = FormatoMonto;
    }

    private static void EstilizarHoja(
        IXLWorksheet ws,
        int ultimaFila,
        int columnas,
        bool conFiltros)
    {
        if (ultimaFila >= 1)
        {
            var rango = ws.Range(1, 1, ultimaFila, columnas);

            rango.Row(1).Style.Fill.BackgroundColor = RojoMobiFlow;
            rango.Row(1).Style.Font.FontColor = XLColor.White;
            rango.Row(1).Style.Font.Bold = true;

            foreach (var celda in rango.Cells())
            {
                celda.Style.Border.TopBorder = XLBorderStyleValues.Thin;
                celda.Style.Border.BottomBorder = XLBorderStyleValues.Thin;
                celda.Style.Border.LeftBorder = XLBorderStyleValues.Thin;
                celda.Style.Border.RightBorder = XLBorderStyleValues.Thin;
                celda.Style.Border.TopBorderColor = ColorBorde;
                celda.Style.Border.BottomBorderColor = ColorBorde;
                celda.Style.Border.LeftBorderColor = ColorBorde;
                celda.Style.Border.RightBorderColor = ColorBorde;
                celda.Style.Alignment.WrapText = true;
                celda.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
            }

            // Filas alternadas blanco / gris claro.
            for (int fila = 2; fila <= ultimaFila; fila++)
            {
                if (fila % 2 == 0)
                {
                    rango.Row(fila).Style.Fill.BackgroundColor = GrisClaro;
                }
            }

            if (conFiltros)
            {
                rango.SetAutoFilter();
            }
        }

        ws.SheetView.FreezeRows(1);

        for (int c = 1; c <= columnas; c++)
        {
            var columna = ws.Column(c);
            columna.AdjustToContents();
            columna.Width = Math.Clamp(columna.Width, 12, 55);
        }
    }

    private static string NombreLegible(string valor)
    {
        return valor switch
        {
            "boleta" => "Boleta electrónica",
            "comprobante_interno" => "Boleta interna",
            "factura" => "Factura electrónica",
            "entrega_programada" => "Entrega programada",
            "retiro_inmediato" => "Retiro inmediato",
            "efectivo" => "Efectivo",
            "yape_qr" => "Yape QR",
            "pos" => "POS",
            "transferencia" => "Transferencia",
            "pago_parcial" => "Pago parcial",
            "pagado" => "Pagado",
            "pendiente" => "Pendiente",
            "vendedor" => "Vendedor",
            "administrador" => "Administrador",
            _ => valor
        };
    }

    private static string FormatearFecha(DateOnly fecha)
    {
        return fecha.ToString("dd/MM/yyyy");
    }

    private static TimeZoneInfo ObtenerZonaHorariaLima()
    {
        foreach (var id in new[] { "America/Lima", "SA Pacific Standard Time" })
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(id);
            }
            catch (TimeZoneNotFoundException)
            {
            }
        }

        return TimeZoneInfo.Utc;
    }
}

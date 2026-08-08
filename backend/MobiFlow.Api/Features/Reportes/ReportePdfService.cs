using System.Globalization;
using MigraDoc.DocumentObjectModel;
using MigraDoc.DocumentObjectModel.Tables;
using MigraDoc.Rendering;
using MobiFlow.Api.Features.Reportes.Dtos;
using PdfSharp.Fonts;

namespace MobiFlow.Api.Features.Reportes;

public sealed class ReporteFontResolver : IFontResolver
{
    private readonly byte[] _fuente;

    public ReporteFontResolver(byte[] fuente)
    {
        _fuente = fuente;
    }

    public FontResolverInfo ResolveTypeface(string familyName, bool isBold, bool isItalic)
    {
        return new FontResolverInfo("ReporteFont", isBold, isItalic);
    }

    public byte[] GetFont(string faceName)
    {
        return _fuente;
    }
}

public class ReportePdfService
{
    private const double PageWidthCm = 29.7;
    private const double PageHeightCm = 21.0;
    private const double MarginCm = 1.0;
    private const double MaxContentWidthCm = 26.5;
    private const double AnchoUtilCm = PageWidthCm - MarginCm - MarginCm; // 27.7

    private static readonly byte[] FuenteEmbebida = CargarFuente();

    private static readonly Color AzulOscuro = Color.FromArgb(255, 31, 78, 120);
    private static readonly Color AzulSecundario = Color.FromArgb(255, 217, 234, 247);
    private static readonly Color GrisClaro = Color.FromArgb(255, 243, 244, 246);
    private static readonly Color GrisMedio = Color.FromArgb(255, 107, 114, 128);
    private static readonly Color TextoOscuro = Color.FromArgb(255, 31, 41, 55);
    private static readonly Color VerdePago = Color.FromArgb(255, 220, 252, 231);
    private static readonly Color AmarilloParcial = Color.FromArgb(255, 254, 243, 199);
    private static readonly Color RojoPendiente = Color.FromArgb(255, 254, 226, 226);

    static ReportePdfService()
    {
        GlobalFontSettings.FontResolver = new ReporteFontResolver(FuenteEmbebida);
    }

    public byte[] Generar(ReporteVentasDetalladoResponse reporte)
    {
        var zonaLima = ObtenerZonaHorariaLima();
        var generado = TimeZoneInfo.ConvertTime(reporte.FechaGeneracion, zonaLima);
        var generadoTexto = generado.ToString("dd/MM/yyyy HH:mm");

        var document = new Document();
        document.Info.Title = "MobiFlow Office - Reporte de ventas";

        var estiloNormal = document.Styles["Normal"];
        if (estiloNormal is not null)
        {
            estiloNormal.Font.Name = "ReporteFont";
            estiloNormal.Font.Size = 9;
        }

        // Configuración real de página: A4 horizontal explícito.
        var section = document.AddSection();
        section.PageSetup = (PageSetup)document.DefaultPageSetup.Clone();
        section.PageSetup.PageFormat = PageFormat.A4;
        section.PageSetup.Orientation = Orientation.Landscape;
        section.PageSetup.LeftMargin = $"{MarginCm}cm";
        section.PageSetup.RightMargin = $"{MarginCm}cm";
        section.PageSetup.TopMargin = $"{MarginCm}cm";
        section.PageSetup.BottomMargin = $"{MarginCm}cm";
        section.PageSetup.PageWidth = Unit.FromCentimeter(PageWidthCm);
        section.PageSetup.PageHeight = Unit.FromCentimeter(PageHeightCm);

        AgregarPieDePagina(section, generado);

        // 1. Franja de encabezado (tabla 1x1 de 26.5 cm, anclada al margen).
        ValidarAnchoTabla("Encabezado", 26.5);

        var banda = section.AddTable();
        banda.Borders.Visible = false;
        AplicarPaddingTabla(banda, 0.30, 0.22);
        banda.AddColumn("26.5cm");

        var celdaBanda = banda.AddRow().Cells[0];
        celdaBanda.Shading.Color = AzulOscuro;
        celdaBanda.VerticalAlignment = VerticalAlignment.Center;

        var tituloBanda = celdaBanda.AddParagraph("MobiFlow");
        tituloBanda.Format.Font.Size = 20;
        tituloBanda.Format.Font.Bold = true;
        tituloBanda.Format.Font.Color = Colors.White;

        var subtituloBanda = celdaBanda.AddParagraph("Reporte de ventas y cobros");
        subtituloBanda.Format.Font.Size = 12;
        subtituloBanda.Format.Font.Color = AzulSecundario;

        section.AddParagraph(
            $"Periodo: {FormatearFecha(reporte.Periodo.FechaInicio)} - {FormatearFecha(reporte.Periodo.FechaFin)} | " +
            $"Generado: {generadoTexto}")
            .Format.Font.Size = 9;

        // 2. Tarjetas de indicadores (2 columnas x 4 filas, 26.5 cm).
        AgregarTituloSeccion(section, "Indicadores");
        ValidarAnchoTabla("Indicadores", 13.25, 13.25);

        var tarjetas = section.AddTable();
        tarjetas.Borders.Visible = false;
        AplicarPaddingTabla(tarjetas, 0.30, 0.22);
        tarjetas.AddColumn("13.25cm");
        tarjetas.AddColumn("13.25cm");

        AgregarFilaTarjeta(tarjetas, "Ventas realizadas", reporte.Ventas.CantidadVentas.ToString(CultureInfo.InvariantCulture),
            "Monto vendido", FormatearMonto(reporte.Ventas.MontoTotalVendido));
        AgregarFilaTarjeta(tarjetas, "Total cobrado", FormatearMonto(reporte.Cobros.TotalCobrado),
            "Saldo pendiente", FormatearMonto(reporte.SaldoPendienteTotal));
        AgregarFilaTarjeta(tarjetas, "Promedio por venta", FormatearMonto(reporte.Ventas.PromedioPorVenta),
            "Unidades vendidas", reporte.Ventas.UnidadesVendidas.ToString(CultureInfo.InvariantCulture));
        AgregarFilaTarjeta(tarjetas, "Vuelto entregado", FormatearMonto(reporte.Cobros.VueltoEntregado),
            "Generado", generadoTexto);

        // 3. Cobros por método de pago (20.0 cm, alineada al margen).
        AgregarTituloSeccion(section, "Cobros por método de pago");
        ValidarAnchoTabla("Cobros por método", 5, 3, 6, 6);

        var tablaMetodos = section.AddTable();
        tablaMetodos.Borders.Width = 0.5;
        tablaMetodos.Borders.Color = AzulOscuro;
        AplicarPaddingTabla(tablaMetodos, 0.16, 0.12);
        tablaMetodos.AddColumn("5cm");
        tablaMetodos.AddColumn("3cm");
        tablaMetodos.AddColumn("6cm");
        tablaMetodos.AddColumn("6cm");

        AgregarEncabezado(tablaMetodos,
            new[] { "Método", "Cantidad", "Monto", "Vuelto" },
            new[] { ParagraphAlignment.Left, ParagraphAlignment.Center, ParagraphAlignment.Right, ParagraphAlignment.Right });

        int indiceMetodo = 1;
        foreach (var metodo in reporte.ResumenMetodosPago)
        {
            AgregarFilaMetodo(tablaMetodos, indiceMetodo++,
                NombreLegible(metodo.MetodoPago),
                metodo.CantidadPagos.ToString(CultureInfo.InvariantCulture),
                FormatearMonto(metodo.MontoTotal),
                FormatearMonto(metodo.VueltoTotal));
        }

        // 4. Tabla de ventas (26.5 cm, 8 columnas) en página nueva.
        AgregarTituloSeccion(section, "Ventas", saltoPagina: true);
        ValidarAnchoTabla("Ventas", 3.0, 3.2, 4.0, 2.5, 3.3, 3.0, 4.0, 3.5);

        var tablaVentas = section.AddTable();
        tablaVentas.Borders.Width = 0.5;
        tablaVentas.Borders.Color = AzulOscuro;
        AplicarPaddingTabla(tablaVentas, 0.16, 0.12);
        tablaVentas.AddColumn("3.0cm");
        tablaVentas.AddColumn("3.2cm");
        tablaVentas.AddColumn("4.0cm");
        tablaVentas.AddColumn("2.5cm");
        tablaVentas.AddColumn("3.3cm");
        tablaVentas.AddColumn("3.0cm");
        tablaVentas.AddColumn("4.0cm");
        tablaVentas.AddColumn("3.5cm");

        AgregarEncabezado(tablaVentas,
            new[] { "Número", "Fecha", "Cliente", "Documento", "Vendedor", "Comprobante", "Total / Pagado", "Estado de pago" },
            new[] { ParagraphAlignment.Left, ParagraphAlignment.Center, ParagraphAlignment.Left, ParagraphAlignment.Left, ParagraphAlignment.Left, ParagraphAlignment.Left, ParagraphAlignment.Right, ParagraphAlignment.Left });

        int indiceVenta = 1;
        foreach (var venta in reporte.ListaVentas)
        {
            var fechaVenta = TimeZoneInfo.ConvertTime(venta.FechaRegistro, zonaLima);

            var filaVenta = AgregarFilaVentas(tablaVentas, indiceVenta++,
                venta.NumeroInterno,
                fechaVenta.ToString("dd/MM/yyyy HH:mm"),
                venta.NombreCliente,
                venta.NumeroDocumento ?? "",
                venta.NombreVendedor,
                NombreLegible(venta.TipoComprobante),
                $"Total: {FormatearMonto(venta.MontoTotal)}",
                $"Pagado: {FormatearMonto(venta.TotalPagado)}",
                NombreLegible(venta.EstadoPago));

            ColorearEstado(filaVenta.Cells[7], venta.EstadoPago);
        }

        // 5. Tabla de pagos (26.5 cm, 6 columnas) en página nueva.
        AgregarTituloSeccion(section, "Pagos recibidos", saltoPagina: true);
        ValidarAnchoTabla("Pagos", 2.8, 3.2, 4.4, 3.0, 4.6, 8.0);

        var tablaPagos = section.AddTable();
        tablaPagos.Borders.Width = 0.5;
        tablaPagos.Borders.Color = AzulOscuro;
        AplicarPaddingTabla(tablaPagos, 0.16, 0.12);
        tablaPagos.AddColumn("2.8cm");
        tablaPagos.AddColumn("3.2cm");
        tablaPagos.AddColumn("4.4cm");
        tablaPagos.AddColumn("3.0cm");
        tablaPagos.AddColumn("4.6cm");
        tablaPagos.AddColumn("8.0cm");

        AgregarEncabezado(tablaPagos,
            new[] { "Fecha", "Número de venta", "Método", "Monto", "Recibido / Vuelto", "Responsable" },
            new[] { ParagraphAlignment.Center, ParagraphAlignment.Left, ParagraphAlignment.Left, ParagraphAlignment.Right, ParagraphAlignment.Right, ParagraphAlignment.Left });

        int indicePago = 1;
        foreach (var pago in reporte.ListaPagos)
        {
            var fechaPago = TimeZoneInfo.ConvertTime(pago.FechaRegistro, zonaLima);

            AgregarFilaPagos(tablaPagos, indicePago++,
                fechaPago.ToString("dd/MM/yyyy HH:mm"),
                pago.NumeroInterno,
                NombreLegible(pago.MetodoPago),
                pago.ReferenciaOperacion,
                FormatearMonto(pago.Monto),
                $"Recibido: {FormatearMonto(pago.MontoRecibido ?? 0m)}",
                $"Vuelto: {FormatearMonto(pago.Vuelto ?? 0m)}",
                pago.NombreResponsable ?? "-",
                pago.TipoResponsable is null
                    ? null
                    : pago.TipoResponsable == "vendedor"
                        ? "Vendedor"
                        : "Administrador");
        }

        using var stream = new MemoryStream();

        var renderer = new PdfDocumentRenderer { Document = document };
        renderer.RenderDocument();
        renderer.Save(stream, false);

        return stream.ToArray();
    }

    private static void ValidarAnchoTabla(string nombre, params double[] anchosCm)
    {
        double total = anchosCm.Sum();

        if (total > MaxContentWidthCm)
        {
            throw new InvalidOperationException(
                $"La tabla '{nombre}' supera el ancho máximo de {MaxContentWidthCm:0.##} cm (total {total:0.##} cm).");
        }
    }

    private static void AplicarPaddingTabla(Table tabla, double izquierdaDerecha, double superiorInferior)
    {
        tabla.LeftPadding = Unit.FromCentimeter(izquierdaDerecha);
        tabla.RightPadding = Unit.FromCentimeter(izquierdaDerecha);
        tabla.TopPadding = Unit.FromCentimeter(superiorInferior);
        tabla.BottomPadding = Unit.FromCentimeter(superiorInferior);
    }

    private static void AgregarTituloSeccion(Section section, string texto, bool saltoPagina = false)
    {
        var parrafo = section.AddParagraph(texto);
        parrafo.Format.Font.Size = 12;
        parrafo.Format.Font.Bold = true;
        parrafo.Format.Font.Color = TextoOscuro;
        parrafo.Format.Shading.Color = AzulSecundario;
        parrafo.Format.RightIndent = Unit.FromCentimeter(AnchoUtilCm - MaxContentWidthCm);
        parrafo.Format.SpaceBefore = Unit.FromCentimeter(0.35);
        parrafo.Format.SpaceAfter = Unit.FromCentimeter(0.15);
        parrafo.Format.KeepWithNext = true;

        if (saltoPagina)
        {
            parrafo.Format.PageBreakBefore = true;
        }
    }

    private static void AgregarFilaTarjeta(
        Table tabla,
        string etiqueta1, string valor1,
        string etiqueta2, string valor2)
    {
        var fila = tabla.AddRow();
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(1.25);

        AgregarTarjeta(fila.Cells[0], etiqueta1, valor1);
        AgregarTarjeta(fila.Cells[1], etiqueta2, valor2);
    }

    private static void AgregarTarjeta(Cell celda, string etiqueta, string valor)
    {
        celda.Shading.Color = GrisClaro;
        celda.VerticalAlignment = VerticalAlignment.Center;
        celda.Borders.Color = Colors.White;
        celda.Borders.Width = 0.075;

        var pEtiqueta = celda.AddParagraph(etiqueta);
        pEtiqueta.Format.Font.Size = 8;
        pEtiqueta.Format.Font.Color = TextoOscuro;

        var pValor = celda.AddParagraph(valor);
        pValor.Format.Font.Size = 13;
        pValor.Format.Font.Bold = true;
        pValor.Format.Font.Color = AzulOscuro;
    }

    private static void AgregarEncabezado(Table tabla, string[] celdas, ParagraphAlignment[] alineaciones)
    {
        var fila = tabla.AddRow();
        fila.HeadingFormat = true;
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.65);

        for (int i = 0; i < celdas.Length; i++)
        {
            ConfigurarCelda(fila.Cells[i], true, false, alineaciones[i], (celdas[i], 7.5, null));
        }
    }

    private static void AgregarFilaMetodo(
        Table tabla,
        int indiceFila,
        string metodo,
        string cantidad,
        string monto,
        string vuelto)
    {
        var fila = tabla.AddRow();
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.58);

        bool alterna = indiceFila % 2 == 0;

        ConfigurarCelda(fila.Cells[0], false, alterna, ParagraphAlignment.Left, (metodo, 7.2, null));
        ConfigurarCelda(fila.Cells[1], false, alterna, ParagraphAlignment.Center, (cantidad, 7.2, null));
        ConfigurarCelda(fila.Cells[2], false, alterna, ParagraphAlignment.Right, (monto, 7.2, null));
        ConfigurarCelda(fila.Cells[3], false, alterna, ParagraphAlignment.Right, (vuelto, 7.2, null));
    }

    private static Row AgregarFilaVentas(
        Table tabla,
        int indiceFila,
        string numero,
        string fecha,
        string cliente,
        string documento,
        string vendedor,
        string comprobante,
        string total,
        string pagado,
        string estadoPago)
    {
        var fila = tabla.AddRow();
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.58);

        bool alterna = indiceFila % 2 == 0;

        ConfigurarCelda(fila.Cells[0], false, alterna, ParagraphAlignment.Left, (numero, 7.2, null));
        ConfigurarCelda(fila.Cells[1], false, alterna, ParagraphAlignment.Center, (fecha, 7.2, null));
        ConfigurarCelda(fila.Cells[2], false, alterna, ParagraphAlignment.Left, (cliente, 7.2, null));
        ConfigurarCelda(fila.Cells[3], false, alterna, ParagraphAlignment.Left, (documento, 7.2, null));
        ConfigurarCelda(fila.Cells[4], false, alterna, ParagraphAlignment.Left, (vendedor, 7.2, null));
        ConfigurarCelda(fila.Cells[5], false, alterna, ParagraphAlignment.Left, (comprobante, 7.2, null));
        ConfigurarCelda(fila.Cells[6], false, alterna, ParagraphAlignment.Right, (total, 7.2, null), (pagado, 7.2, null));
        ConfigurarCelda(fila.Cells[7], false, alterna, ParagraphAlignment.Left, (estadoPago, 7.2, null));

        return fila;
    }

    private static void AgregarFilaPagos(
        Table tabla,
        int indiceFila,
        string fecha,
        string numeroVenta,
        string metodo,
        string? referencia,
        string monto,
        string recibido,
        string vuelto,
        string responsableNombre,
        string? responsableTipo)
    {
        var fila = tabla.AddRow();
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.58);

        bool alterna = indiceFila % 2 == 0;

        ConfigurarCelda(fila.Cells[0], false, alterna, ParagraphAlignment.Center, (fecha, 7.2, null));
        ConfigurarCelda(fila.Cells[1], false, alterna, ParagraphAlignment.Left, (numeroVenta, 7.2, null));

        var lineasMetodo = new List<(string Texto, double Tamanio, Color? Color)> { (metodo, 7.2, null) };
        if (!string.IsNullOrWhiteSpace(referencia))
        {
            lineasMetodo.Add(($"Ref: {referencia}", 6.5, GrisMedio));
        }
        ConfigurarCelda(fila.Cells[2], false, alterna, ParagraphAlignment.Left, lineasMetodo.ToArray());

        ConfigurarCelda(fila.Cells[3], false, alterna, ParagraphAlignment.Right, (monto, 7.2, null));
        ConfigurarCelda(fila.Cells[4], false, alterna, ParagraphAlignment.Right, (recibido, 7.2, null), (vuelto, 7.2, null));

        var lineasResponsable = new List<(string Texto, double Tamanio, Color? Color)> { (responsableNombre, 7.2, null) };
        if (!string.IsNullOrWhiteSpace(responsableTipo))
        {
            lineasResponsable.Add((responsableTipo, 6.5, GrisMedio));
        }
        ConfigurarCelda(fila.Cells[5], false, alterna, ParagraphAlignment.Left, lineasResponsable.ToArray());
    }

    private static void ConfigurarCelda(
        Cell celda,
        bool encabezado,
        bool alterna,
        ParagraphAlignment alineacion,
        params (string Texto, double Tamanio, Color? Color)[] lineas)
    {
        celda.VerticalAlignment = VerticalAlignment.Center;
        celda.Shading.Color = encabezado ? AzulOscuro : (alterna ? GrisClaro : Colors.White);

        foreach (var linea in lineas)
        {
            var parrafo = celda.AddParagraph(linea.Texto);
            parrafo.Format.Alignment = alineacion;
            parrafo.Format.Font.Size = encabezado ? 7.5 : linea.Tamanio;
            parrafo.Format.Font.Color = encabezado ? Colors.White : (linea.Color ?? TextoOscuro);

            if (encabezado)
            {
                parrafo.Format.Font.Bold = true;
            }
        }
    }

    private static void ColorearEstado(Cell celda, string estado)
    {
        var color = estado switch
        {
            "pagado" => VerdePago,
            "pago_parcial" => AmarilloParcial,
            "pendiente" => RojoPendiente,
            "pendiente_envio_sunat" => RojoPendiente,
            "rechazado" => RojoPendiente,
            _ => (Color?)null
        };

        if (color.HasValue)
        {
            celda.Shading.Color = color.Value;
        }
    }

    private static void AgregarPieDePagina(Section section, DateTimeOffset generado)
    {
        var footer = section.Footers.Primary;

        var p1 = footer.AddParagraph("MobiFlow Office");
        p1.Format.Font.Size = 7;
        p1.Format.Font.Color = TextoOscuro;
        p1.Format.Borders.Top.Width = 0.5;
        p1.Format.Borders.Top.Color = GrisMedio;

        var p2 = footer.AddParagraph();
        p2.Format.Alignment = ParagraphAlignment.Right;
        p2.Format.Font.Size = 7;
        p2.Format.Font.Color = TextoOscuro;
        p2.AddText("Página ");
        p2.AddPageField();
        p2.AddText(" de ");
        p2.AddNumPagesField();
        p2.AddText($"  |  Generado: {generado:dd/MM/yyyy HH:mm}");
    }

    private static string NombreLegible(string valor)
    {
        return valor switch
        {
            "comprobante_interno" => "Interno",
            "pendiente_envio_sunat" => "Pendiente SUNAT",
            "pago_parcial" => "Pago parcial",
            "yape_qr" => "Yape QR",
            "pos" => "POS",
            "transferencia" => "Transferencia",
            "efectivo" => "Efectivo",
            _ => valor
        };
    }

    private static string FormatearMonto(decimal monto)
    {
        return $"S/ {monto.ToString("N2", CultureInfo.InvariantCulture)}";
    }

    private static string FormatearFecha(DateOnly fecha)
    {
        return fecha.ToString("dd/MM/yyyy");
    }

    private static byte[] CargarFuente()
    {
        var assembly = typeof(ReportePdfService).Assembly;

        using var stream = assembly.GetManifestResourceStream("ReporteFont.ttf")
            ?? throw new InvalidOperationException("No se encontró la fuente embebida ReporteFont.ttf.");

        using var memoria = new MemoryStream();
        stream.CopyTo(memoria);
        return memoria.ToArray();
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

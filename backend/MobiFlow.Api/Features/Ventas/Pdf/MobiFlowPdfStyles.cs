using System.Globalization;
using MigraDoc.DocumentObjectModel;
using MigraDoc.DocumentObjectModel.Tables;
using MigraDoc.Rendering;
using PdfSharp.Fonts;

namespace MobiFlow.Api.Features.Ventas.Pdf;

/// <summary>
/// Resolutor de fuente que sirve la DejaVu Sans embebida (ReporteFont.ttf)
/// para cualquier familia solicitada.
/// </summary>
public sealed class MobiFlowFontResolver : IFontResolver
{
    private readonly byte[] _fuente;

    public MobiFlowFontResolver(byte[] fuente)
    {
        _fuente = fuente;
    }

    public FontResolverInfo ResolveTypeface(string familyName, bool isBold, bool isItalic)
    {
        return new FontResolverInfo(MobiFlowPdfStyles.FuenteInterna, isBold, isItalic);
    }

    public byte[] GetFont(string faceName)
    {
        return _fuente;
    }
}

public sealed record ProductoPdfFila(
    string Descripcion,
    int Cantidad,
    decimal PrecioUnitario,
    decimal Importe);

public sealed record TotalesPdf(decimal Subtotal, decimal Igv, decimal Total);

/// <summary>
/// Plantilla común para los PDF de cotización y venta de MobiFlow:
/// A4 vertical, franjas rojas, encabezado con datos del local, tabla de
/// productos (mínimo 10 filas), totales, bloque de términos y métodos de
/// pago de dos columnas y pie con mensaje final.
/// </summary>
public static class MobiFlowPdfStyles
{
    public const string FuenteNombre = "DejaVu Sans";

    internal const string FuenteInterna = "MobiFlowSans";

    private const double AnchoContenidoCm = 18.6; // A4 (21 cm) - márgenes de 1.2 cm.

    private static readonly byte[] FuenteEmbebida = CargarFuente();

    public static readonly Color RojoMobiFlow = Color.FromArgb(255, 227, 6, 19);

    public static readonly Color Negro = Color.FromArgb(255, 17, 17, 17);

    public static readonly Color Blanco = Colors.White;

    public static readonly Color GrisMuyClaro = Color.FromArgb(255, 245, 245, 245);

    public static readonly Color PlomoClaro = Color.FromArgb(255, 240, 240, 240);

    public static readonly Color GrisMedio = Color.FromArgb(255, 107, 114, 128);

    static MobiFlowPdfStyles()
    {
        GlobalFontSettings.FontResolver = new MobiFlowFontResolver(FuenteEmbebida);
    }

    public static Document CrearDocumento(string titulo)
    {
        var document = new Document();
        document.Info.Title = titulo;

        var normal = document.Styles["Normal"];
        if (normal is not null)
        {
            normal.Font.Name = FuenteNombre;
            normal.Font.Size = 9;
            normal.Font.Color = Negro;
        }

        return document;
    }

    public static Section CrearSeccion(Document document)
    {
        var section = document.AddSection();
        section.PageSetup = (PageSetup)document.DefaultPageSetup.Clone();
        section.PageSetup.PageFormat = PageFormat.A4;
        section.PageSetup.Orientation = Orientation.Portrait;
        section.PageSetup.LeftMargin = Unit.FromCentimeter(1.2);
        section.PageSetup.RightMargin = Unit.FromCentimeter(1.2);
        section.PageSetup.TopMargin = Unit.FromCentimeter(1.0);
        section.PageSetup.BottomMargin = Unit.FromCentimeter(6.0);

        return section;
    }

    public static byte[] Renderizar(Document document)
    {
        using var stream = new MemoryStream();

        var renderer = new PdfDocumentRenderer { Document = document };
        renderer.RenderDocument();
        renderer.Save(stream, false);

        return stream.ToArray();
    }

    public static void AgregarBandaSuperior(Section section)
    {
        var banda = section.AddTable();
        banda.Borders.Visible = false;
        banda.AddColumn(Unit.FromCentimeter(AnchoContenidoCm));

        var fila = banda.AddRow();
        fila.HeightRule = RowHeightRule.Exactly;
        fila.Height = Unit.FromCentimeter(0.5);
        fila.Cells[0].Shading.Color = RojoMobiFlow;
    }

    public static void AgregarEncabezado(
        Section section,
        MobiFlowPdfOptions opciones,
        string titulo,
        string fechaTexto,
        params string[] lineasNumero)
    {
        AgregarBandaSuperior(section);

        var tabla = section.AddTable();
        tabla.Borders.Visible = false;
        tabla.LeftPadding = Unit.FromCentimeter(0.15);
        tabla.RightPadding = Unit.FromCentimeter(0.15);
        tabla.TopPadding = Unit.FromCentimeter(0.1);
        tabla.BottomPadding = Unit.FromCentimeter(0.1);
        tabla.AddColumn(Unit.FromCentimeter(11.4));
        tabla.AddColumn(Unit.FromCentimeter(7.2));

        var fila = tabla.AddRow();
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(2.5);

        // Columna izquierda: marca y datos del local.
        var celdaIzq = fila.Cells[0];
        celdaIzq.VerticalAlignment = VerticalAlignment.Center;

        var nombre = celdaIzq.AddParagraph(opciones.NombreComercial);
        nombre.Format.Font.Size = 20;
        nombre.Format.Font.Bold = true;
        nombre.Format.Font.Color = RojoMobiFlow;
        nombre.Format.SpaceAfter = Unit.FromPoint(2);

        var razon = celdaIzq.AddParagraph(opciones.RazonSocial);
        razon.Format.Font.Size = 9;
        razon.Format.Font.Color = GrisMedio;

        var ruc = celdaIzq.AddParagraph($"RUC: {opciones.Ruc}");
        ruc.Format.Font.Size = 9;
        ruc.Format.Font.Bold = true;

        if (!string.IsNullOrWhiteSpace(opciones.Direccion))
        {
            var direccion = celdaIzq.AddParagraph(opciones.Direccion);
            direccion.Format.Font.Size = 8;
            direccion.Format.Font.Color = GrisMedio;
        }

        string datosLocal = string.Join(
            "  |  ",
            new[] { opciones.Telefono, opciones.Correo }.Where(x => !string.IsNullOrWhiteSpace(x)));

        if (datosLocal.Length > 0)
        {
            var local = celdaIzq.AddParagraph(datosLocal);
            local.Format.Font.Size = 8;
            local.Format.Font.Color = GrisMedio;
        }

        // Columna derecha: cuadro con el título, número(s) del documento y fecha.
        var celdaDer = fila.Cells[1];
        celdaDer.Shading.Color = GrisMuyClaro;
        celdaDer.Borders.Width = 0.75;
        celdaDer.Borders.Color = Negro;
        celdaDer.VerticalAlignment = VerticalAlignment.Center;

        var pTitulo = celdaDer.AddParagraph(titulo);
        pTitulo.Format.Alignment = ParagraphAlignment.Center;
        pTitulo.Format.Font.Size = 13;
        pTitulo.Format.Font.Bold = true;
        pTitulo.Format.Font.Color = RojoMobiFlow;
        pTitulo.Format.SpaceAfter = Unit.FromPoint(6);

        foreach (string lineaNumero in lineasNumero.Where(x => !string.IsNullOrWhiteSpace(x)))
        {
            var pNumero = celdaDer.AddParagraph(lineaNumero);
            pNumero.Format.Alignment = ParagraphAlignment.Center;
            pNumero.Format.Font.Size = 9;
            pNumero.Format.Font.Bold = true;
            pNumero.Format.SpaceAfter = Unit.FromPoint(2);
        }

        var pFecha = celdaDer.AddParagraph($"Fecha: {fechaTexto}");
        pFecha.Format.Alignment = ParagraphAlignment.Center;
        pFecha.Format.Font.Size = 8;
        pFecha.Format.Font.Color = GrisMedio;
    }

    public static void AgregarBloqueDatos(
        Section section,
        string titulo,
        params (string Etiqueta, string Valor)[] lineas)
    {
        AgregarTitulo(section, titulo);

        var tabla = section.AddTable();
        tabla.Borders.Width = 0.5;
        tabla.Borders.Color = Negro;
        tabla.LeftPadding = Unit.FromCentimeter(0.15);
        tabla.RightPadding = Unit.FromCentimeter(0.15);
        tabla.TopPadding = Unit.FromCentimeter(0.08);
        tabla.BottomPadding = Unit.FromCentimeter(0.08);
        tabla.AddColumn(Unit.FromCentimeter(4.5));
        tabla.AddColumn(Unit.FromCentimeter(14.1));

        foreach (var linea in lineas)
        {
            var fila = tabla.AddRow();
            fila.HeightRule = RowHeightRule.AtLeast;
            fila.Height = Unit.FromCentimeter(0.5);

            var celdaEtiqueta = fila.Cells[0];
            celdaEtiqueta.Shading.Color = GrisMuyClaro;
            celdaEtiqueta.VerticalAlignment = VerticalAlignment.Center;
            var pEtiqueta = celdaEtiqueta.AddParagraph(linea.Etiqueta);
            pEtiqueta.Format.Font.Size = 8;
            pEtiqueta.Format.Font.Bold = true;

            var celdaValor = fila.Cells[1];
            celdaValor.VerticalAlignment = VerticalAlignment.Center;
            var pValor = celdaValor.AddParagraph(linea.Valor);
            pValor.Format.Font.Size = 9;
        }
    }

    public static void AgregarTablaProductos(Section section, IReadOnlyList<ProductoPdfFila> productos)
    {
        AgregarTitulo(section, "Detalle de productos");

        var tabla = section.AddTable();
        tabla.Borders.Width = 0.5;
        tabla.Borders.Color = Negro;
        tabla.LeftPadding = Unit.FromCentimeter(0.15);
        tabla.RightPadding = Unit.FromCentimeter(0.15);
        tabla.TopPadding = Unit.FromCentimeter(0.1);
        tabla.BottomPadding = Unit.FromCentimeter(0.1);
        tabla.AddColumn(Unit.FromCentimeter(2.2));  // Cantidad.
        tabla.AddColumn(Unit.FromCentimeter(9.8));  // Descripción.
        tabla.AddColumn(Unit.FromCentimeter(3.2));  // Precio unitario.
        tabla.AddColumn(Unit.FromCentimeter(3.4));  // Importe.

        AgregarEncabezadoTabla(
            tabla,
            new[] { "CANT.", "DESCRIPCIÓN", "P. UNITARIO", "IMPORTE" },
            new[]
            {
                ParagraphAlignment.Center,
                ParagraphAlignment.Left,
                ParagraphAlignment.Right,
                ParagraphAlignment.Right
            });

        foreach (var producto in productos)
        {
            var fila = tabla.AddRow();
            fila.HeightRule = RowHeightRule.AtLeast;
            fila.Height = Unit.FromCentimeter(0.55);

            var celdaCantidad = fila.Cells[0];
            celdaCantidad.Shading.Color = PlomoClaro;
            celdaCantidad.VerticalAlignment = VerticalAlignment.Center;
            var pCantidad = celdaCantidad.AddParagraph(
                producto.Cantidad.ToString(CultureInfo.InvariantCulture));
            pCantidad.Format.Alignment = ParagraphAlignment.Center;
            pCantidad.Format.Font.Size = 9;

            var celdaDescripcion = fila.Cells[1];
            celdaDescripcion.Shading.Color = PlomoClaro;
            celdaDescripcion.VerticalAlignment = VerticalAlignment.Top;
            AgregarLineasDescripcion(celdaDescripcion, producto.Descripcion);

            var celdaPrecio = fila.Cells[2];
            celdaPrecio.Shading.Color = PlomoClaro;
            celdaPrecio.VerticalAlignment = VerticalAlignment.Center;
            var pPrecio = celdaPrecio.AddParagraph(FormatearMonto(producto.PrecioUnitario));
            pPrecio.Format.Alignment = ParagraphAlignment.Right;
            pPrecio.Format.Font.Size = 9;

            var celdaImporte = fila.Cells[3];
            celdaImporte.Shading.Color = PlomoClaro;
            celdaImporte.VerticalAlignment = VerticalAlignment.Center;
            var pImporte = celdaImporte.AddParagraph(FormatearMonto(producto.Importe));
            pImporte.Format.Alignment = ParagraphAlignment.Right;
            pImporte.Format.Font.Size = 9;
            pImporte.Format.Font.Bold = true;
        }

        // Mínimo 10 filas con apariencia de comprobante físico.
        int filasVaciadas = Math.Max(0, 10 - productos.Count);

        for (int i = 0; i < filasVaciadas; i++)
        {
            var fila = tabla.AddRow();
            fila.HeightRule = RowHeightRule.Exactly;
            fila.Height = Unit.FromCentimeter(0.55);

            for (int c = 0; c < 4; c++)
            {
                fila.Cells[c].Shading.Color = PlomoClaro;
            }
        }
    }

    public static void AgregarTotales(
        Section section,
        decimal total,
        decimal? totalPagado = null,
        decimal? saldoPendiente = null)
    {
        var calculados = CalcularTotales(total);

        // Contenedor de ancho completo. La parte visible (2 columnas: etiquetas
        // e importes) queda a la derecha, con el MISMO ancho y alineación que las
        // columnas "P. unitario" (3.2 cm) e "Importe" (3.4 cm) de la tabla de
        // productos: empiezan en x=12.0 cm (2.2 + 9.8) y terminan en el borde derecho.
        var tabla = section.AddTable();
        tabla.Borders.Visible = false;
        tabla.LeftPadding = Unit.FromCentimeter(0.15);
        tabla.RightPadding = Unit.FromCentimeter(0.15);
        tabla.TopPadding = Unit.FromCentimeter(0.06);
        tabla.BottomPadding = Unit.FromCentimeter(0.06);
        tabla.AddColumn(Unit.FromCentimeter(12.0));
        tabla.AddColumn(Unit.FromCentimeter(3.2));
        tabla.AddColumn(Unit.FromCentimeter(3.4));

        AgregarFilaTotal(tabla, "Subtotal", FormatearMonto(calculados.Subtotal));
        AgregarFilaTotal(tabla, "IGV (18%)", FormatearMonto(calculados.Igv));
        AgregarFilaTotal(tabla, "TOTAL", FormatearMonto(calculados.Total), destacado: true);

        if (totalPagado.HasValue)
        {
            AgregarFilaTotal(tabla, "Total pagado", FormatearMonto(totalPagado.Value));
        }

        if (saldoPendiente.HasValue)
        {
            AgregarFilaTotal(tabla, "Saldo pendiente", FormatearMonto(saldoPendiente.Value));
        }

        var nota = section.AddParagraph("Los precios incluyen IGV.");
        nota.Format.Font.Size = 7.5;
        nota.Format.Font.Color = GrisMedio;
        nota.Format.LeftIndent = Unit.FromCentimeter(12.0);
        nota.Format.SpaceBefore = Unit.FromPoint(2);
        nota.Format.SpaceAfter = Unit.FromCentimeter(0.15);
    }

    private static void AgregarBloqueEnFooter(
        HeaderFooter footer,
        MobiFlowPdfOptions opciones,
        IReadOnlyList<string> terminos,
        IReadOnlyList<string> metodosMostrar)
    {
        var tabla = footer.AddTable();
        tabla.Borders.Width = 0.5;
        tabla.Borders.Color = Negro;
        tabla.LeftPadding = Unit.FromCentimeter(0.18);
        tabla.RightPadding = Unit.FromCentimeter(0.18);
        tabla.TopPadding = Unit.FromCentimeter(0.12);
        tabla.BottomPadding = Unit.FromCentimeter(0.12);
        tabla.AddColumn(Unit.FromCentimeter(9.3));
        tabla.AddColumn(Unit.FromCentimeter(9.3));
        tabla.Format.KeepTogether = true;

        var fila = tabla.AddRow();

        // Columna izquierda: términos y condiciones.
        var celdaIzq = fila.Cells[0];
        celdaIzq.VerticalAlignment = VerticalAlignment.Top;
        AgregarEncabezadoColumna(celdaIzq, "TÉRMINOS Y CONDICIONES");
        foreach (string termino in terminos)
        {
            AgregarLineaBloque(celdaIzq, termino);
        }

        // Columna derecha: métodos de pago y cuentas.
        var celdaDer = fila.Cells[1];
        celdaDer.VerticalAlignment = VerticalAlignment.Top;
        AgregarEncabezadoColumna(celdaDer, "MÉTODO DE PAGO USADO");
        if (metodosMostrar.Count > 0)
        {
            foreach (string metodo in metodosMostrar)
            {
                AgregarLineaBloque(celdaDer, metodo);
            }
        }
        else
        {
            AgregarLineaBloque(celdaDer, "—");
        }

        AgregarEncabezadoColumna(celdaDer, "CUENTAS O REFERENCIAS");
        foreach (string cuenta in opciones.CuentasOPagos)
        {
            AgregarLineaBloque(celdaDer, cuenta);
        }
    }

    public static void AgregarPie(
        Section section,
        MobiFlowPdfOptions opciones,
        string mensaje,
        IReadOnlyList<string> terminos,
        IReadOnlyList<string> metodosMostrar)
    {
        var footer = section.Footers.Primary;

        // Bloque de términos, métodos de pago y cuentas, anclado al pie de la
        // página (queda abajo de todo incluso si el documento ocupa 2 páginas).
        AgregarBloqueEnFooter(footer, opciones, terminos, metodosMostrar);

        if (!string.IsNullOrWhiteSpace(mensaje))
        {
            var pMensaje = footer.AddParagraph(mensaje);
            pMensaje.Format.Alignment = ParagraphAlignment.Center;
            pMensaje.Format.Font.Size = 8;
            pMensaje.Format.Font.Color = GrisMedio;
            pMensaje.Format.SpaceAfter = Unit.FromPoint(2);
        }

        var pNumero = footer.AddParagraph();
        pNumero.Format.Alignment = ParagraphAlignment.Center;
        pNumero.Format.Font.Size = 7;
        pNumero.Format.Font.Color = GrisMedio;
        pNumero.Format.SpaceAfter = Unit.FromPoint(1);
        pNumero.AddText("Página ");
        pNumero.AddPageField();
        pNumero.AddText(" de ");
        pNumero.AddNumPagesField();

        var banda = footer.AddTable();
        banda.Borders.Visible = false;
        banda.AddColumn(Unit.FromCentimeter(AnchoContenidoCm));

        var fila = banda.AddRow();
        fila.HeightRule = RowHeightRule.Exactly;
        fila.Height = Unit.FromCentimeter(0.5);
        fila.Cells[0].Shading.Color = RojoMobiFlow;
    }

    public static void AgregarTitulo(Section section, string texto)
    {
        var parrafo = section.AddParagraph(texto);
        parrafo.Format.Font.Size = 10;
        parrafo.Format.Font.Bold = true;
        parrafo.Format.Font.Color = Negro;
        parrafo.Format.SpaceBefore = Unit.FromCentimeter(0.25);
        parrafo.Format.SpaceAfter = Unit.FromCentimeter(0.1);
    }

    public static void AgregarParrafo(
        Section section,
        string texto,
        double tamanio = 9,
        Color? color = null,
        bool centrado = false,
        double spaceBefore = 0.15,
        double spaceAfter = 0.15)
    {
        var parrafo = section.AddParagraph(texto);
        parrafo.Format.Font.Size = tamanio;
        parrafo.Format.Font.Color = color ?? Negro;
        parrafo.Format.Alignment = centrado ? ParagraphAlignment.Center : ParagraphAlignment.Left;
        parrafo.Format.SpaceBefore = Unit.FromCentimeter(spaceBefore);
        parrafo.Format.SpaceAfter = Unit.FromCentimeter(spaceAfter);
    }

    public static string FormatearMonto(decimal monto)
    {
        return $"S/ {monto.ToString("N2", CultureInfo.InvariantCulture)}";
    }

    public static string FormatearFecha(DateOnly fecha)
    {
        return fecha.ToString("dd/MM/yyyy");
    }

    public static string FormatearFecha(DateTimeOffset fecha)
    {
        var enLima = TimeZoneInfo.ConvertTime(fecha, ObtenerZonaHorariaLima());
        return FormatearFecha(DateOnly.FromDateTime(enLima.DateTime));
    }

    /// <summary>
    /// Devuelve el número de documento sin prefijo (DNI/CE/RUC).
    /// </summary>
    public static string NombreDocumentoCliente(string tipo, string? numero)
    {
        if (tipo == "sin_documento")
        {
            return "Sin documento";
        }

        if (string.IsNullOrWhiteSpace(numero))
        {
            return "—";
        }

        return numero.Trim();
    }

    public static string NombreMetodoPago(string metodo)
    {
        return metodo switch
        {
            "efectivo" => "Efectivo",
            "yape_qr" => "Yape / QR",
            "pos" => "POS",
            "transferencia" => "Transferencia",
            _ => metodo
        };
    }

    public static string NombreEstadoCotizacion(string estado)
    {
        return estado switch
        {
            "vigente" => "Vigente",
            "expirada" => "Expirada",
            "pendiente_autorizacion" => "Pendiente de autorización",
            "convertida_venta" => "Convertida en venta",
            _ => estado
        };
    }

    public static string EstadoSunatLegible(string estado)
    {
        return estado switch
        {
            "pendiente_envio_sunat" => "Pendiente de envío a SUNAT",
            "emitido" => "Emitido",
            "rechazado" => "Rechazado por SUNAT",
            _ => estado
        };
    }

    public static string NombreTipoComprobante(string tipo)
    {
        return tipo switch
        {
            "comprobante_interno" => "Boleta interna",
            "boleta" => "Boleta electrónica",
            "factura" => "Factura electrónica",
            _ => tipo
        };
    }

    public static string NombreModalidad(string modalidad)
    {
        return modalidad switch
        {
            "retiro_inmediato" => "Retiro inmediato",
            "entrega_programada" => "Entrega programada",
            _ => modalidad
        };
    }

    public static string NombreEstadoPedido(string estado)
    {
        return estado switch
        {
            "pendiente" => "Pendiente",
            "en_fabricacion" => "En fabricación",
            "listo" => "Listo",
            "despachado" => "Despachado",
            "entregado" => "Entregado",
            _ => estado
        };
    }

    public static TotalesPdf CalcularTotales(decimal montoTotal)
    {
        // Los precios almacenados ya incluyen IGV: no se suma IGV sobre el total.
        decimal total = Math.Round(montoTotal, 2, MidpointRounding.AwayFromZero);
        decimal subtotal = Math.Round(total / 1.18m, 2, MidpointRounding.AwayFromZero);
        decimal igv = Math.Round(total - subtotal, 2, MidpointRounding.AwayFromZero);

        return new TotalesPdf(subtotal, igv, total);
    }

    public static string ConstruirDescripcionSilla(
        string? categoria,
        string? modelo,
        string? color,
        string? especificaciones)
    {
        var lineas = new List<string>();
        if (!string.IsNullOrWhiteSpace(categoria)) lineas.Add(categoria.Trim());
        if (!string.IsNullOrWhiteSpace(modelo)) lineas.Add(modelo.Trim());
        if (!string.IsNullOrWhiteSpace(color)) lineas.Add($"Color: {color.Trim()}");
        if (!string.IsNullOrWhiteSpace(especificaciones)) lineas.Add(especificaciones.Trim());
        return string.Join("\n", lineas);
    }

    public static string ConstruirDescripcionMueble(
        string? nombre,
        string? medidas,
        string? material,
        string? color,
        string? especificaciones,
        string? detalleAdicional)
    {
        var lineas = new List<string>();
        if (!string.IsNullOrWhiteSpace(nombre)) lineas.Add(nombre.Trim());
        if (!string.IsNullOrWhiteSpace(medidas)) lineas.Add($"Medidas: {medidas.Trim()}");
        if (!string.IsNullOrWhiteSpace(material)) lineas.Add($"Material: {material.Trim()}");
        if (!string.IsNullOrWhiteSpace(color)) lineas.Add($"Color: {color.Trim()}");
        if (!string.IsNullOrWhiteSpace(especificaciones)) lineas.Add(especificaciones.Trim());
        if (!string.IsNullOrWhiteSpace(detalleAdicional))
        {
            lineas.Add($"Detalle adicional: {detalleAdicional.Trim()}");
        }
        return string.Join("\n", lineas);
    }

    public static TimeZoneInfo ObtenerZonaHorariaLima()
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

    private static void AgregarEncabezadoTabla(
        Table tabla,
        string[] celdas,
        ParagraphAlignment[] alineaciones)
    {
        var fila = tabla.AddRow();
        fila.HeadingFormat = true;
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.6);

        for (int i = 0; i < celdas.Length; i++)
        {
            var celda = fila.Cells[i];
            celda.Shading.Color = RojoMobiFlow;
            celda.VerticalAlignment = VerticalAlignment.Center;

            var parrafo = celda.AddParagraph(celdas[i]);
            parrafo.Format.Alignment = alineaciones[i];
            parrafo.Format.Font.Size = 8.5;
            parrafo.Format.Font.Bold = true;
            parrafo.Format.Font.Color = Blanco;
        }
    }

    private static void AgregarLineasDescripcion(Cell celda, string descripcion)
    {
        string[] lineas = descripcion.Split(
            '\n',
            StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        if (lineas.Length == 0)
        {
            return;
        }

        for (int i = 0; i < lineas.Length; i++)
        {
            var parrafo = celda.AddParagraph(lineas[i]);
            parrafo.Format.Font.Size = 8.5;
            parrafo.Format.SpaceAfter = i == lineas.Length - 1 ? Unit.FromPoint(0) : Unit.FromPoint(1);
        }
    }

    private static void AgregarFilaTotal(
        Table tabla,
        string etiqueta,
        string valor,
        bool destacado = false)
    {
        var fila = tabla.AddRow();
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.5);

        // Espaciador izquierdo transparente (sin borde ni fondo).
        var celdaVacia = fila.Cells[0];
        celdaVacia.Borders.Visible = false;
        celdaVacia.Shading.Color = Blanco;

        var celdaEtiqueta = fila.Cells[1];
        celdaEtiqueta.Borders.Visible = true;
        celdaEtiqueta.Borders.Width = 0.5;
        celdaEtiqueta.Borders.Color = Negro;
        celdaEtiqueta.VerticalAlignment = VerticalAlignment.Center;
        celdaEtiqueta.Shading.Color = destacado ? RojoMobiFlow : Blanco;
        var pEtiqueta = celdaEtiqueta.AddParagraph(etiqueta);
        pEtiqueta.Format.Alignment = ParagraphAlignment.Right;
        pEtiqueta.Format.Font.Size = 8;
        pEtiqueta.Format.Font.Bold = destacado;
        pEtiqueta.Format.Font.Color = destacado ? Blanco : Negro;

        var celdaValor = fila.Cells[2];
        celdaValor.Borders.Visible = true;
        celdaValor.Borders.Width = 0.5;
        celdaValor.Borders.Color = Negro;
        celdaValor.VerticalAlignment = VerticalAlignment.Center;
        celdaValor.Shading.Color = destacado ? RojoMobiFlow : Blanco;
        var pValor = celdaValor.AddParagraph(valor);
        pValor.Format.Alignment = ParagraphAlignment.Right;
        pValor.Format.Font.Size = 8;
        pValor.Format.Font.Bold = destacado;
        pValor.Format.Font.Color = destacado ? Blanco : Negro;
    }

    private static void AgregarEncabezadoColumna(Cell celda, string texto)
    {
        var parrafo = celda.AddParagraph(texto);
        parrafo.Format.Alignment = ParagraphAlignment.Center;
        parrafo.Format.Font.Size = 8.5;
        parrafo.Format.Font.Bold = true;
        parrafo.Format.Font.Color = Blanco;
        parrafo.Format.Shading.Color = RojoMobiFlow;
        parrafo.Format.SpaceBefore = Unit.FromPoint(4);
        parrafo.Format.SpaceAfter = Unit.FromPoint(2);
    }

    private static void AgregarLineaBloque(Cell celda, string texto)
    {
        var parrafo = celda.AddParagraph($"•  {texto}");
        parrafo.Format.Font.Size = 8;
        parrafo.Format.Font.Color = Negro;
        parrafo.Format.SpaceAfter = Unit.FromPoint(2);
    }

    private static byte[] CargarFuente()
    {
        var assembly = typeof(MobiFlowPdfStyles).Assembly;

        using var stream = assembly.GetManifestResourceStream("ReporteFont.ttf")
            ?? throw new InvalidOperationException(
                "No se encontró la fuente embebida DejaVu Sans (ReporteFont.ttf).");

        using var memoria = new MemoryStream();
        stream.CopyTo(memoria);
        return memoria.ToArray();
    }
}

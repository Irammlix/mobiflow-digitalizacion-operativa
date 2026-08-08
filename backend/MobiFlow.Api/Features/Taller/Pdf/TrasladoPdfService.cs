using System.Globalization;
using MigraDoc.DocumentObjectModel;
using MigraDoc.DocumentObjectModel.Tables;
using MobiFlow.Api.Features.Taller.Dtos;
using MobiFlow.Api.Features.Ventas.Pdf;

namespace MobiFlow.Api.Features.Taller.Pdf;

/// <summary>
/// Genera el "Listado de traslado" para el perfil Chofer.
/// Se construye en memoria (PDFsharp-MigraDoc) y nunca toca PostgreSQL.
/// Contiene solo datos de traslado: N.° de pedido, cliente, fecha de entrega,
/// cantidad de sillas/muebles y productos con modelo/nombre, color y
/// especificaciones. No incluye precios, pagos, documentos, comprobantes
/// ni datos SUNAT.
/// </summary>
public sealed class TrasladoPdfService
{
    private const double MarginCm = 1.0;
    private const double MaxContentWidthCm = 19.0; // A4 vertical (21 cm) - márgenes de 1 cm.

    // Suma de las cinco columnas = 18.5 cm, dentro del ancho útil (19.0 cm).
    // Sin anchos mínimos: ninguna columna sale del margen.
    private const double AnchoCantidadCm = 2.0;         // pequeña.
    private const double AnchoTipoCm = 2.0;             // pequeña.
    private const double AnchoProductoCm = 4.9;         // mediana.
    private const double AnchoColorCm = 2.2;            // pequeña.
    private const double AnchoEspecificacionesCm = 7.4; // la más ancha.

    // Tabla de datos del listado: total 18.5 cm.
    private const double AnchoEtiquetaCm = 4.0;
    private const double AnchoValorCm = 14.5;

    private static readonly Color AzulEncabezado = Color.FromArgb(255, 30, 58, 95);     // #1E3A5F
    private static readonly Color AzulBorde = Color.FromArgb(255, 23, 43, 70);          // #172B46
    private static readonly Color GrisMuyClaro = Color.FromArgb(255, 243, 244, 246);    // #F3F4F6
    private static readonly Color TextoOscuro = Color.FromArgb(255, 24, 24, 27);        // #18181B
    private static readonly Color RojoMobiFlow = Color.FromArgb(255, 227, 6, 19);        // #E30613

    public byte[] Generar(List<PedidoTrasladoDetalleResponse> pedidos, string nombreChofer)
    {
        var document = MobiFlowPdfStyles.CrearDocumento("MobiFlow Office - Listado de traslado");

        var section = document.AddSection();
        section.PageSetup = (PageSetup)document.DefaultPageSetup.Clone();
        section.PageSetup.PageFormat = PageFormat.A4;
        section.PageSetup.Orientation = Orientation.Portrait;
        section.PageSetup.LeftMargin = Unit.FromCentimeter(MarginCm);
        section.PageSetup.RightMargin = Unit.FromCentimeter(MarginCm);
        section.PageSetup.TopMargin = Unit.FromCentimeter(MarginCm);
        section.PageSetup.BottomMargin = Unit.FromCentimeter(1.2);

        AgregarEncabezadoRepetido(section);
        AgregarPieDePagina(section);

        // 1. Banda oscura de encabezado: MobiFlow + LISTADO DE TRASLADO.
        var banda = section.AddTable();
        banda.Borders.Visible = false;
        banda.LeftPadding = Unit.FromCentimeter(0.3);
        banda.RightPadding = Unit.FromCentimeter(0.3);
        banda.TopPadding = Unit.FromCentimeter(0.25);
        banda.BottomPadding = Unit.FromCentimeter(0.25);
        banda.AddColumn(Unit.FromCentimeter(MaxContentWidthCm));

        var celdaBanda = banda.AddRow().Cells[0];
        celdaBanda.Shading.Color = AzulEncabezado;
        celdaBanda.VerticalAlignment = VerticalAlignment.Center;

        var tituloBanda = celdaBanda.AddParagraph("MobiFlow");
        tituloBanda.Format.Font.Size = 20;
        tituloBanda.Format.Font.Bold = true;
        tituloBanda.Format.Font.Color = Colors.White;

        var subtituloBanda = celdaBanda.AddParagraph("LISTADO DE TRASLADO");
        subtituloBanda.Format.Font.Size = 12;
        subtituloBanda.Format.Font.Color = Colors.White;

        section.AddParagraph().Format.SpaceAfter = Unit.FromCentimeter(0.2);

        // 2. Bloque de datos del listado.
        TimeZoneInfo zonaLima = MobiFlowPdfStyles.ObtenerZonaHorariaLima();
        DateTime ahoraLima = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, zonaLima);

        var tablaInfo = section.AddTable();
        tablaInfo.Borders.Width = 0.5;
        tablaInfo.Borders.Color = TextoOscuro;
        tablaInfo.LeftPadding = Unit.FromCentimeter(0.2);
        tablaInfo.RightPadding = Unit.FromCentimeter(0.2);
        tablaInfo.TopPadding = Unit.FromCentimeter(0.14);
        tablaInfo.BottomPadding = Unit.FromCentimeter(0.14);
        tablaInfo.AddColumn(Unit.FromCentimeter(AnchoEtiquetaCm));
        tablaInfo.AddColumn(Unit.FromCentimeter(AnchoValorCm));

        AgregarFilaInfo(tablaInfo, "Fecha de generación", ahoraLima.ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture));
        AgregarFilaInfo(tablaInfo, "Nombre del chofer", string.IsNullOrWhiteSpace(nombreChofer) ? "—" : nombreChofer);
        AgregarFilaInfo(tablaInfo, "Cantidad de pedidos", pedidos.Count.ToString(CultureInfo.InvariantCulture));

        // 3. Pedidos en forma continua. Cada pedido es un bloque con un
        //    espacio de 0.3 cm antes y después; si el bloque siguiente no cabe
        //    en lo que resta de página, se mueve entero a la siguiente. Un
        //    pedido demasiado grande continúa en la página siguiente sin cortar
        //    contenido (los encabezados se repiten).
        for (int i = 0; i < pedidos.Count; i++)
        {
            AgregarEspaciador(section);
            AgregarBloquePedido(section, pedidos[i]);
        }

        return MobiFlowPdfStyles.Renderizar(document);
    }

    private static void AgregarEncabezadoRepetido(Section section)
    {
        var encabezado = section.Headers.Primary;
        var p = encabezado.AddParagraph();
        p.Format.Alignment = ParagraphAlignment.Right;
        p.Format.Font.Size = 8;
        p.Format.Font.Color = AzulEncabezado;
        p.Format.Borders.Bottom.Width = 0.5;
        p.Format.Borders.Bottom.Color = AzulEncabezado;
        p.Format.SpaceAfter = Unit.FromPoint(2);
        p.AddText("MobiFlow — LISTADO DE TRASLADO");
    }

    private static void AgregarPieDePagina(Section section)
    {
        var footer = section.Footers.Primary;

        var p = footer.AddParagraph();
        p.Format.Alignment = ParagraphAlignment.Right;
        p.Format.Font.Size = 7.5;
        p.Format.Font.Color = AzulEncabezado;
        p.Format.SpaceBefore = Unit.FromPoint(2);
        p.AddText("Página ");
        p.AddPageField();
        p.AddText(" de ");
        p.AddNumPagesField();
    }

    private static void AgregarFilaInfo(Table tabla, string etiqueta, string valor)
    {
        var fila = tabla.AddRow();
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.5);

        var celdaEtiqueta = fila.Cells[0];
        celdaEtiqueta.Shading.Color = AzulEncabezado;
        celdaEtiqueta.VerticalAlignment = VerticalAlignment.Center;
        var pEtiqueta = celdaEtiqueta.AddParagraph(etiqueta);
        pEtiqueta.Format.Font.Size = 9;
        pEtiqueta.Format.Font.Bold = true;
        pEtiqueta.Format.Font.Color = Colors.White;

        var celdaValor = fila.Cells[1];
        celdaValor.VerticalAlignment = VerticalAlignment.Center;
        var pValor = celdaValor.AddParagraph(valor);
        pValor.Format.Font.Size = 9.5;
        pValor.Format.Font.Color = TextoOscuro;
    }

    /// <summary>
    /// Espacio de 0.3 cm después de cada pedido. Se coloca antes de cada
    /// bloque salvo el primero; si el bloque siguiente se desplaza a la otra
    /// página, este párrafo queda como un simple espacio en blanco.
    /// </summary>
    private static void AgregarEspaciador(Section section)
    {
        var espaciador = section.AddParagraph();
        espaciador.Format.Font.Size = 2;
        espaciador.Format.SpaceAfter = Unit.FromCentimeter(0.3);
    }

    private static void AgregarBloquePedido(Section section, PedidoTrasladoDetalleResponse pedido)
    {
        int cantidadSillas = pedido.Productos
            .Where(p => p.TipoItem == "catalogo")
            .Sum(p => p.Cantidad);
        int cantidadMuebles = pedido.Productos
            .Where(p => p.TipoItem == "mueble_personalizado")
            .Sum(p => p.Cantidad);

        var tabla = section.AddTable();
        tabla.Borders.Width = 0.5;
        tabla.Borders.Color = TextoOscuro;
        tabla.LeftPadding = Unit.FromCentimeter(0.2);
        tabla.RightPadding = Unit.FromCentimeter(0.2);
        tabla.TopPadding = Unit.FromCentimeter(0.14);
        tabla.BottomPadding = Unit.FromCentimeter(0.14);

        // Anchos fijos cuya suma (27.5 cm) es menor o igual al ancho útil.
        // Cantidad y Tipo pequeños; Producto mediano; Color pequeño;
        // Especificaciones la más ancha (evita la columna cortada).
        tabla.AddColumn(Unit.FromCentimeter(AnchoCantidadCm));
        tabla.AddColumn(Unit.FromCentimeter(AnchoTipoCm));
        tabla.AddColumn(Unit.FromCentimeter(AnchoProductoCm));
        tabla.AddColumn(Unit.FromCentimeter(AnchoColorCm));
        tabla.AddColumn(Unit.FromCentimeter(AnchoEspecificacionesCm));

        AgregarFilaCabeceraPedido(tabla, pedido, cantidadSillas, cantidadMuebles);
        AgregarEncabezadoColumnas(tabla);
        AgregarFilasProductos(tabla, pedido);
    }

    /// <summary>
    /// Cabecera del pedido como primera fila de la tabla (fusiona todas las
    /// columnas). Con HeadingFormat se repite si el pedido continúa en otra
    /// página; con KeepWith mantiene la cabecera junto a sus encabezados y
    /// primeras filas de productos para que, si no cabe en lo que resta de
    /// página, el bloque se mueva completo a la siguiente. El límite (5 filas)
    /// permite que un pedido muy grande continúe en la página siguiente.
    /// </summary>
    private static void AgregarFilaCabeceraPedido(
        Table tabla,
        PedidoTrasladoDetalleResponse pedido,
        int cantidadSillas,
        int cantidadMuebles)
    {
        var fila = tabla.AddRow();
        fila.HeadingFormat = true;
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.5);
        fila.Shading.Color = AzulEncabezado;
        fila.TopPadding = Unit.FromCentimeter(0.18);
        fila.BottomPadding = Unit.FromCentimeter(0.18);
        fila.KeepWith = Math.Min(1 + pedido.Productos.Count, 5);

        var celda = fila.Cells[0];
        celda.MergeRight = 4;
        celda.VerticalAlignment = VerticalAlignment.Center;

        var p = celda.AddParagraph();
        p.Format.Font.Color = Colors.White;

        var runNumero = p.AddFormattedText("PEDIDO ");
        runNumero.Bold = true;
        runNumero.Size = 10;

        var runValor = p.AddFormattedText(
            string.IsNullOrWhiteSpace(pedido.NumeroPedido) ? pedido.IdPedido.ToString() : pedido.NumeroPedido);
        runValor.Bold = true;
        runValor.Size = 10;

        var runDetalle = p.AddFormattedText(
            $"  |  Cliente: {pedido.NombreCliente}  |  Fecha de entrega: {pedido.FechaEntregaComprometida:dd/MM/yyyy}" +
            $"  |  Sillas: {cantidadSillas}  |  Muebles: {cantidadMuebles}");
        runDetalle.Size = 9;
        runDetalle.Color = Colors.White;
    }

    private static void AgregarEncabezadoColumnas(Table tabla)
    {
        var fila = tabla.AddRow();
        fila.HeadingFormat = true; // Repite el encabezado de columnas en cada página.
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.6);

        var celdas = new[] { "CANTIDAD", "TIPO", "PRODUCTO", "COLOR", "ESPECIFICACIONES" };

        for (int i = 0; i < celdas.Length; i++)
        {
            var celda = fila.Cells[i];
            celda.Shading.Color = AzulEncabezado;
            celda.VerticalAlignment = VerticalAlignment.Center;

            var parrafo = celda.AddParagraph(celdas[i]);
            parrafo.Format.Alignment = ParagraphAlignment.Left;
            parrafo.Format.Font.Size = 9;
            parrafo.Format.Font.Bold = true;
            parrafo.Format.Font.Color = Colors.White;
        }
    }

    private static void AgregarFilasProductos(Table tabla, PedidoTrasladoDetalleResponse pedido)
    {
        if (pedido.Productos.Count == 0)
        {
            var filaVacia = tabla.AddRow();
            filaVacia.HeightRule = RowHeightRule.AtLeast;
            filaVacia.Height = Unit.FromCentimeter(0.5);

            var celda = filaVacia.Cells[0];
            celda.MergeRight = 4;
            celda.VerticalAlignment = VerticalAlignment.Top;
            celda.Shading.Color = Colors.White;

            var p = celda.AddParagraph("Sin productos registrados");
            p.Format.Font.Size = 9;
            p.Format.Font.Bold = true;
            p.Format.Font.Color = RojoMobiFlow;
            return;
        }

        for (int i = 0; i < pedido.Productos.Count; i++)
        {
            var producto = pedido.Productos[i];
            bool alterna = i % 2 == 0;

            // Altura flexible (AtLeast) y alineación superior: si una celda
            // tiene texto largo, la fila crece automáticamente, todas las
            // celdas mantienen la misma altura y el texto se ajusta dentro de
            // la celda (sin truncar ni salirse del margen).
            var fila = tabla.AddRow();
            fila.HeightRule = RowHeightRule.AtLeast;
            fila.Height = Unit.FromCentimeter(0.5);

            string tipo = producto.TipoItem == "mueble_personalizado" ? "Mueble" : "Silla";
            string? modelo = producto.TipoItem == "mueble_personalizado"
                ? producto.NombreMueble
                : producto.ModeloSilla;

            ConfigurarCelda(fila.Cells[0], alterna,
                (producto.Cantidad.ToString(CultureInfo.InvariantCulture), 9));
            ConfigurarCelda(fila.Cells[1], alterna, (tipo, 9));
            ConfigurarCelda(fila.Cells[2], alterna, (TextoOColocacion(modelo), 9));
            ConfigurarCelda(fila.Cells[3], alterna, (TextoOColocacion(producto.Color), 9));
            ConfigurarCelda(fila.Cells[4], alterna, (TextoOColocacion(producto.Especificaciones), 9));
        }
    }

    private static void ConfigurarCelda(
        Cell celda,
        bool alterna,
        (string Texto, double Tamanio) linea)
    {
        celda.VerticalAlignment = VerticalAlignment.Top;
        celda.Shading.Color = alterna ? GrisMuyClaro : Colors.White;

        var parrafo = celda.AddParagraph(linea.Texto);
        parrafo.Format.Alignment = ParagraphAlignment.Left;
        parrafo.Format.Font.Size = linea.Tamanio;
        parrafo.Format.Font.Color = TextoOscuro;
    }

    private static string TextoOColocacion(string? valor)
    {
        return string.IsNullOrWhiteSpace(valor) ? "—" : valor;
    }
}

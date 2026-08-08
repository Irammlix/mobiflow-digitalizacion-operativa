using System.Globalization;
using MigraDoc.DocumentObjectModel;
using MigraDoc.DocumentObjectModel.Tables;
using MobiFlow.Api.Features.Taller.Dtos;
using MobiFlow.Api.Features.Ventas.Pdf;

namespace MobiFlow.Api.Features.Taller.Pdf;

/// <summary>
/// Genera el "Listado de fabricación" para el perfil Fabricador.
/// Se construye en memoria (PDFsharp-MigraDoc) y nunca toca PostgreSQL.
/// Contiene solo datos de fabricación: N.° de pedido, cliente, fecha de
/// entrega y los muebles con sus especificaciones. No incluye precios,
/// pagos, saldos, comprobantes ni datos SUNAT.
/// </summary>
public sealed class FabricacionPdfService
{
    private const double MarginCm = 1.0;
    private const double MaxContentWidthCm = 19.0; // A4 vertical (21 cm) - márgenes de 1 cm.

    // Suma de las siete columnas = 18.8 cm, dentro del ancho útil (19.0 cm).
    // Sin anchos mínimos: ninguna columna sale del margen.
    private const double AnchoNombreCm = 3.0;          // mediana.
    private const double AnchoCantidadCm = 2.0;        // pequeña.
    private const double AnchoMedidasCm = 2.5;         // pequeña.
    private const double AnchoMaterialCm = 2.5;        // pequeña.
    private const double AnchoColorCm = 1.8;           // pequeña.
    private const double AnchoEspecificacionesCm = 3.5; // ancha.
    private const double AnchoDetalleCm = 3.5;          // ancha.

    // Tabla de datos del listado: total 18.8 cm.
    private const double AnchoEtiquetaCm = 4.0;
    private const double AnchoValorCm = 14.8;

    private static readonly Color CelesteClaro = Color.FromArgb(255, 189, 224, 244); // #BDE0F4
    private static readonly Color AzulOscuroTexto = Color.FromArgb(255, 30, 58, 95); // #1E3A5F
    private static readonly Color GrisClaro = Color.FromArgb(255, 243, 244, 246);
    private static readonly Color TextoOscuro = Color.FromArgb(255, 31, 41, 55);

    public byte[] Generar(List<PedidoFabricacionResponse> pedidos, string nombreFabricador)
    {
        var document = MobiFlowPdfStyles.CrearDocumento("MobiFlow Office - Listado de fabricación");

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

        // 1. Banda oscura de encabezado: MobiFlow + LISTADO DE FABRICACIÓN.
        var banda = section.AddTable();
        banda.Borders.Visible = false;
        banda.LeftPadding = Unit.FromCentimeter(0.3);
        banda.RightPadding = Unit.FromCentimeter(0.3);
        banda.TopPadding = Unit.FromCentimeter(0.25);
        banda.BottomPadding = Unit.FromCentimeter(0.25);
        banda.AddColumn(Unit.FromCentimeter(MaxContentWidthCm));

        var celdaBanda = banda.AddRow().Cells[0];
        celdaBanda.Shading.Color = CelesteClaro;
        celdaBanda.VerticalAlignment = VerticalAlignment.Center;

        var tituloBanda = celdaBanda.AddParagraph("MobiFlow");
        tituloBanda.Format.Font.Size = 20;
        tituloBanda.Format.Font.Bold = true;
        tituloBanda.Format.Font.Color = AzulOscuroTexto;

        var subtituloBanda = celdaBanda.AddParagraph("LISTADO DE FABRICACIÓN");
        subtituloBanda.Format.Font.Size = 12;
        subtituloBanda.Format.Font.Color = AzulOscuroTexto;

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
        AgregarFilaInfo(tablaInfo, "Nombre del fabricador", string.IsNullOrWhiteSpace(nombreFabricador) ? "—" : nombreFabricador);
        AgregarFilaInfo(tablaInfo, "Cantidad de pedidos", pedidos.Count.ToString(CultureInfo.InvariantCulture));

        // 3. Pedidos en forma continua, sin saltos de página manuales entre ellos.
        //    Se deja un espacio antes de cada bloque (incluido el primero, para
        //    separarlo de la tabla de datos). Si el bloque completo no cabe en lo
        //    que resta de página, MigraDoc lo mueve entero a la siguiente (fila de
        //    cabecera con KeepWith).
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
        p.Format.Font.Color = AzulOscuroTexto;
        p.Format.Borders.Bottom.Width = 0.5;
        p.Format.Borders.Bottom.Color = CelesteClaro;
        p.Format.SpaceAfter = Unit.FromPoint(2);
        p.AddText("MobiFlow — LISTADO DE FABRICACIÓN");
    }

    private static void AgregarPieDePagina(Section section)
    {
        var footer = section.Footers.Primary;

        var p = footer.AddParagraph();
        p.Format.Alignment = ParagraphAlignment.Right;
        p.Format.Font.Size = 7.5;
        p.Format.Font.Color = TextoOscuro;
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
        celdaEtiqueta.Shading.Color = CelesteClaro;
        celdaEtiqueta.VerticalAlignment = VerticalAlignment.Center;
        var pEtiqueta = celdaEtiqueta.AddParagraph(etiqueta);
        pEtiqueta.Format.Font.Size = 8;
        pEtiqueta.Format.Font.Bold = true;
        pEtiqueta.Format.Font.Color = AzulOscuroTexto;

        var celdaValor = fila.Cells[1];
        celdaValor.VerticalAlignment = VerticalAlignment.Center;
        var pValor = celdaValor.AddParagraph(valor);
        pValor.Format.Font.Size = 8.5;
    }

    /// <summary>
    /// Espacio pequeño entre pedidos. Se coloca antes de cada bloque salvo el
    /// primero; si el bloque siguiente se desplaza a la otra página, este
    /// párrafo queda como un simple espacio en blanco.
    /// </summary>
    private static void AgregarEspaciador(Section section)
    {
        var espaciador = section.AddParagraph();
        espaciador.Format.Font.Size = 2;
        espaciador.Format.SpaceAfter = Unit.FromCentimeter(0.3);
    }

    private static void AgregarBloquePedido(Section section, PedidoFabricacionResponse pedido)
    {
        var tabla = section.AddTable();
        tabla.Borders.Width = 0.5;
        tabla.Borders.Color = TextoOscuro;
        tabla.LeftPadding = Unit.FromCentimeter(0.2);
        tabla.RightPadding = Unit.FromCentimeter(0.2);
        tabla.TopPadding = Unit.FromCentimeter(0.14);
        tabla.BottomPadding = Unit.FromCentimeter(0.14);

        // Anchos fijos y proporcionales: el total (18.8 cm) es menor o igual al
        // ancho útil de la hoja A4 vertical (19.0 cm), de modo que la tabla
        // nunca supera los márgenes de la página.
        tabla.AddColumn(Unit.FromCentimeter(AnchoNombreCm));           // Nombre.
        tabla.AddColumn(Unit.FromCentimeter(AnchoCantidadCm));         // Cantidad.
        tabla.AddColumn(Unit.FromCentimeter(AnchoMedidasCm));          // Medidas.
        tabla.AddColumn(Unit.FromCentimeter(AnchoMaterialCm));         // Material.
        tabla.AddColumn(Unit.FromCentimeter(AnchoColorCm));            // Color.
        tabla.AddColumn(Unit.FromCentimeter(AnchoEspecificacionesCm)); // Especificaciones.
        tabla.AddColumn(Unit.FromCentimeter(AnchoDetalleCm));          // Detalle adicional.

        AgregarFilaCabeceraPedido(tabla, pedido);
        AgregarEncabezadoColumnas(tabla);
        AgregarFilasMuebles(tabla, pedido);
    }

    /// <summary>
    /// Cabecera del pedido como primera fila de la tabla (fusiona todas las
    /// columnas). Con HeadingFormat se repite si el pedido continúa en otra
    /// página; con KeepWith mantiene el pedido junto a sus encabezados y
    /// muebles para que, si no cabe en lo que resta de página, se mueva
    /// completo a la siguiente.
    /// </summary>
    private static void AgregarFilaCabeceraPedido(Table tabla, PedidoFabricacionResponse pedido)
    {
        var fila = tabla.AddRow();
        fila.HeadingFormat = true;
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.5);
        fila.Shading.Color = CelesteClaro;
        fila.TopPadding = Unit.FromCentimeter(0.18);
        fila.BottomPadding = Unit.FromCentimeter(0.18);
        fila.KeepWith = Math.Min(1 + pedido.Muebles.Count, 5);

        var celda = fila.Cells[0];
        celda.MergeRight = 6;
        celda.VerticalAlignment = VerticalAlignment.Center;

        var p = celda.AddParagraph();
        p.Format.Font.Color = AzulOscuroTexto;

        var runNumero = p.AddFormattedText("PEDIDO ");
        runNumero.Bold = true;
        runNumero.Size = 10;

        var runValor = p.AddFormattedText(
            string.IsNullOrWhiteSpace(pedido.NumeroPedido) ? pedido.IdPedido.ToString() : pedido.NumeroPedido);
        runValor.Bold = true;
        runValor.Size = 10;

        var runDetalle = p.AddFormattedText(
            $"  |  Cliente: {pedido.NombreCliente}  |  Fecha de entrega: {pedido.FechaEntregaComprometida:dd/MM/yyyy}");
        runDetalle.Size = 8.5;
        runDetalle.Color = AzulOscuroTexto;
    }

    private static void AgregarEncabezadoColumnas(Table tabla)
    {
        var fila = tabla.AddRow();
        fila.HeadingFormat = true; // Repite el encabezado de columnas en cada página.
        fila.HeightRule = RowHeightRule.AtLeast;
        fila.Height = Unit.FromCentimeter(0.6);

        var celdas = new[] { "NOMBRE", "CANTIDAD", "MEDIDAS", "MATERIAL", "COLOR", "ESPECIFICACIONES", "DETALLE ADICIONAL" };
        var alineaciones = new[]
        {
            ParagraphAlignment.Left,
            ParagraphAlignment.Center,
            ParagraphAlignment.Left,
            ParagraphAlignment.Left,
            ParagraphAlignment.Left,
            ParagraphAlignment.Left,
            ParagraphAlignment.Left
        };

        for (int i = 0; i < celdas.Length; i++)
        {
            var celda = fila.Cells[i];
            celda.Shading.Color = CelesteClaro;
            celda.VerticalAlignment = VerticalAlignment.Center;

            var parrafo = celda.AddParagraph(celdas[i]);
            parrafo.Format.Alignment = alineaciones[i];
            parrafo.Format.Font.Size = 8;
            parrafo.Format.Font.Bold = true;
            parrafo.Format.Font.Color = AzulOscuroTexto;
        }
    }

    private static void AgregarFilasMuebles(Table tabla, PedidoFabricacionResponse pedido)
    {
        if (pedido.Muebles.Count == 0)
        {
            var filaVacia = tabla.AddRow();
            filaVacia.HeightRule = RowHeightRule.AtLeast;
            filaVacia.Height = Unit.FromCentimeter(0.5);
            ConfigurarCelda(filaVacia.Cells[0], true, ParagraphAlignment.Left, ("Sin muebles registrados", 8));
            for (int c = 1; c < 7; c++)
            {
                filaVacia.Cells[c].Borders.Visible = true;
            }
            return;
        }

        for (int i = 0; i < pedido.Muebles.Count; i++)
        {
            var mueble = pedido.Muebles[i];
            bool alterna = i % 2 == 0;

            // Altura flexible (AtLeast): si una celda tiene texto largo, la fila
            // crece automáticamente y el texto se ajusta dentro de la celda.
            var fila = tabla.AddRow();
            fila.HeightRule = RowHeightRule.AtLeast;
            fila.Height = Unit.FromCentimeter(0.5);

            ConfigurarCelda(fila.Cells[0], alterna, ParagraphAlignment.Left,
                (string.IsNullOrWhiteSpace(mueble.NombreMueble) ? "Mueble personalizado" : mueble.NombreMueble, 8));
            ConfigurarCelda(fila.Cells[1], alterna, ParagraphAlignment.Center,
                (mueble.Cantidad.ToString(CultureInfo.InvariantCulture), 8));
            ConfigurarCelda(fila.Cells[2], alterna, ParagraphAlignment.Left,
                (TextoOColocacion(mueble.Medidas), 8));
            ConfigurarCelda(fila.Cells[3], alterna, ParagraphAlignment.Left,
                (TextoOColocacion(mueble.Material), 8));
            ConfigurarCelda(fila.Cells[4], alterna, ParagraphAlignment.Left,
                (TextoOColocacion(mueble.Color), 8));
            ConfigurarCelda(fila.Cells[5], alterna, ParagraphAlignment.Left,
                (TextoOColocacion(mueble.Especificaciones), 8));
            ConfigurarCelda(fila.Cells[6], alterna, ParagraphAlignment.Left,
                (TextoOColocacion(mueble.DetalleAdicional), 8));
        }
    }

    private static void ConfigurarCelda(
        Cell celda,
        bool alterna,
        ParagraphAlignment alineacion,
        (string Texto, double Tamanio) linea)
    {
        celda.VerticalAlignment = VerticalAlignment.Top;
        celda.Shading.Color = alterna ? GrisClaro : Colors.White;

        var parrafo = celda.AddParagraph(linea.Texto);
        parrafo.Format.Alignment = alineacion;
        parrafo.Format.Font.Size = linea.Tamanio;
        parrafo.Format.Font.Color = TextoOscuro;
    }

    private static string TextoOColocacion(string? valor)
    {
        return string.IsNullOrWhiteSpace(valor) ? "—" : valor;
    }
}

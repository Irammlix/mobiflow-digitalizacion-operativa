using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Ventas;

public enum ResultadoCrearVenta
{
    Valida,
    IdClienteInvalido,
    IdVendedorInvalido,
    TipoComprobanteInvalido,
    ModalidadInvalida,
    FechaEntregaInvalida,
    SinDetalles,
    DetalleInvalido
}

public sealed record DetalleVentaPreparado(
    string TipoItem,
    Guid? IdSilla,
    string? CategoriaLibre,
    string? ModeloNombreLibre,
    string? Especificaciones,
    string? Medidas,
    string? Material,
    string? Color,
    string? DetalleAdicional,
    int Cantidad,
    decimal PrecioUnitario,
    decimal Subtotal);

public sealed record VentaPreparada(
    Guid IdCliente,
    Guid? IdVendedor,
    string TipoComprobante,
    string ModalidadEntrega,
    DateOnly FechaEntregaComprometida,
    List<DetalleVentaPreparado> Detalles,
    decimal MontoTotal);

public sealed record ResultadoCreacionVenta(
    ResultadoCrearVenta Estado,
    string? Mensaje = null,
    VentaPreparada? Venta = null);

public enum ResultadoRegistrarVenta
{
    Creada,
    ValidacionInvalida,
    ClienteNoExiste,
    VendedorNoExiste,
    TipoComprobanteIncompatible,
    SillaNoExiste,
    CodigoVacio,
    CotizacionNoEncontrada,
    CotizacionNoDisponible
}

public sealed record ResultadoCreacionVentaDirecta(
    ResultadoRegistrarVenta Estado,
    string? Mensaje = null,
    VentaCreadaResponse? Respuesta = null);

public enum ResultadoObtenerVenta
{
    Encontrada,
    NoEncontrada
}

public sealed record ResultadoObtencionVenta(
    ResultadoObtenerVenta Estado,
    VentaDetalleResponse? Venta = null);

public enum ResultadoListarVentas
{
    Correcto,
    TipoComprobanteInvalido,
    EstadoPagoInvalido,
    FechasInvalidas
}

public sealed record ResultadoListaVentas(
    ResultadoListarVentas Estado,
    VentasPaginadasResponse? Resultado = null);

public enum ResultadoRegistrarPago
{
    Pagado,
    DatosInvalidos,
    VendedorObligatorio,
    VentaNoEncontrada,
    VendedorNoExiste,
    MontoExcedeSaldo,
    ConflictoConcurrente
}

public sealed record ResultadoRegistroPago(
    ResultadoRegistrarPago Estado,
    PagoVentaResponse? Respuesta = null);

public enum ResultadoObtenerPagos
{
    Encontrada,
    NoEncontrada
}

public sealed record ResultadoObtencionPagos(
    ResultadoObtenerPagos Estado,
    ResumenPagosVentaResponse? Resumen = null);

public class VentaService
{
    private readonly VentaRepository _repository;
    private readonly CotizacionRepository _cotizacionRepository;

    public VentaService(VentaRepository repository, CotizacionRepository cotizacionRepository)
    {
        _repository = repository;
        _cotizacionRepository = cotizacionRepository;
    }

    public async Task<ResultadoCreacionVentaDirecta> RegistrarVentaDirectaAsync(
        CrearVentaRequest request,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        var preparacion = Preparar(request, tipoAcceso, requerirVendedor: true);

        if (preparacion.Estado != ResultadoCrearVenta.Valida)
        {
            return new ResultadoCreacionVentaDirecta(
                ResultadoRegistrarVenta.ValidacionInvalida,
                preparacion.Mensaje);
        }

        var preparada = preparacion.Venta!;

        var (pagoInicial, error) = PrepararPagoInicial(
            preparada,
            request.PagoInicial,
            tipoAcceso,
            idUsuario);

        if (error is not null)
        {
            return new ResultadoCreacionVentaDirecta(
                ResultadoRegistrarVenta.ValidacionInvalida,
                error);
        }

        Guid? idVendedor = null;
        Guid? idAdministrador = null;

        if (tipoAcceso == "tienda")
        {
            idVendedor = preparada.IdVendedor;
        }
        else
        {
            idAdministrador = idUsuario;
        }

        return await ConstruirYGuardarVentaAsync(
            preparada,
            idCotizacionOrigen: null,
            pagoInicial,
            idVendedor,
            idAdministrador,
            cancellationToken);
    }

    public async Task<ResultadoCreacionVentaDirecta> ConvertirAVentaAsync(
        string? codigo,
        ConvertirCotizacionAVentaRequest request,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        string codigoNormalizado = codigo?.Trim() ?? string.Empty;

        if (codigoNormalizado.Length == 0)
        {
            return new ResultadoCreacionVentaDirecta(
                ResultadoRegistrarVenta.CodigoVacio,
                "El código es obligatorio.");
        }

        var cotizacion = await _cotizacionRepository.ObtenerConDetallesPorCodigoAsync(
            codigoNormalizado,
            cancellationToken);

        if (cotizacion is null)
        {
            return new ResultadoCreacionVentaDirecta(
                ResultadoRegistrarVenta.CotizacionNoEncontrada);
        }

        if (cotizacion.Cotizacion.Estado != "vigente")
        {
            return new ResultadoCreacionVentaDirecta(
                ResultadoRegistrarVenta.CotizacionNoDisponible);
        }

        // La venta queda vinculada al cliente indicado en la conversión; si no
        // se indica, hereda el cliente de la cotización (p. ej. "Cliente sin
        // identificar"). Esto permite cambiar a un cliente real al convertir.
        Guid idClienteVenta = request.IdCliente is null ||
                              request.IdCliente.Value == Guid.Empty
            ? cotizacion.Cotizacion.IdCliente
            : request.IdCliente.Value;

        var requestVenta = new CrearVentaRequest
        {
            IdCliente = idClienteVenta,
            IdVendedor = cotizacion.Cotizacion.IdVendedor,
            TipoComprobante = request.TipoComprobante,
            ModalidadEntrega = request.ModalidadEntrega,
            FechaEntregaComprometida = request.FechaEntregaComprometida,
            Detalles = cotizacion.Detalles
                .Select(d => new CrearDetalleVentaRequest
                {
                    TipoItem = d.TipoItem,
                    IdSilla = d.IdSilla,
                    CategoriaLibre = d.CategoriaLibre,
                    ModeloNombreLibre = d.ModeloNombreLibre,
                    Especificaciones = d.Especificaciones,
                    Medidas = d.Medidas,
                    Material = d.Material,
                    Color = d.Color,
                    DetalleAdicional = d.DetalleAdicional,
                    Cantidad = d.Cantidad,
                    PrecioUnitario = d.PrecioUnitario
                })
                .ToList(),
            PagoInicial = request.PagoInicial
        };

        var preparacion = Preparar(requestVenta, tipoAcceso, requerirVendedor: false);

        if (preparacion.Estado != ResultadoCrearVenta.Valida)
        {
            return new ResultadoCreacionVentaDirecta(
                ResultadoRegistrarVenta.ValidacionInvalida,
                preparacion.Mensaje);
        }

        var preparada = preparacion.Venta!;

        var (pagoInicial, error) = PrepararPagoInicial(
            preparada,
            request.PagoInicial,
            tipoAcceso,
            idUsuario);

        if (error is not null)
        {
            return new ResultadoCreacionVentaDirecta(
                ResultadoRegistrarVenta.ValidacionInvalida,
                error);
        }

        // La venta hereda el responsable de la cotización: vendedor si la creó
        // una tienda, o el administrador que la registró. Nunca se asigna un
        // vendedor ficticio.
        Guid? idVendedor = null;
        Guid? idAdministrador = null;

        if (cotizacion.Cotizacion.IdVendedor.HasValue)
        {
            idVendedor = cotizacion.Cotizacion.IdVendedor;
        }
        else
        {
            idAdministrador = cotizacion.Cotizacion.IdAdministradorRegistra;
        }

        return await ConstruirYGuardarVentaAsync(
            preparada,
            cotizacion.Cotizacion.IdCotizacion,
            pagoInicial,
            idVendedor,
            idAdministrador,
            cancellationToken);
    }

    private async Task<ResultadoCreacionVentaDirecta> ConstruirYGuardarVentaAsync(
        VentaPreparada preparada,
        Guid? idCotizacionOrigen,
        PagoVenta? pagoInicial,
        Guid? idVendedor,
        Guid? idAdministrador,
        CancellationToken cancellationToken)
    {
        var cliente = await _repository.ObtenerClienteAsync(preparada.IdCliente, cancellationToken);

        if (cliente is null)
        {
            return new ResultadoCreacionVentaDirecta(ResultadoRegistrarVenta.ClienteNoExiste);
        }

        if (!EsTipoComprobanteCompatible(preparada.TipoComprobante, cliente))
        {
            return new ResultadoCreacionVentaDirecta(
                ResultadoRegistrarVenta.TipoComprobanteIncompatible);
        }

        if (preparada.IdVendedor.HasValue &&
            !await _repository.ExisteVendedorActivoAsync(
                preparada.IdVendedor.Value,
                cancellationToken))
        {
            return new ResultadoCreacionVentaDirecta(ResultadoRegistrarVenta.VendedorNoExiste);
        }

        foreach (var detalle in preparada.Detalles.Where(d => d.TipoItem == "catalogo"))
        {
            if (detalle.IdSilla is null ||
                !await _repository.ExisteSillaActivaAsync(detalle.IdSilla.Value, cancellationToken))
            {
                return new ResultadoCreacionVentaDirecta(ResultadoRegistrarVenta.SillaNoExiste);
            }
        }

        // El catálogo solo sirve de referencia: se copia el estado actual de la silla
        // al DetalleVenta como snapshot, de modo que la venta quede autocontenida.
        var idsSillasCatalogo = preparada.Detalles
            .Where(d => d.TipoItem == "catalogo" && d.IdSilla.HasValue)
            .Select(d => d.IdSilla!.Value)
            .Distinct()
            .ToList();

        var sillasCatalogo = idsSillasCatalogo.Count == 0
            ? new List<SillaSnapshot>()
            : await _repository.ObtenerSillasParaSnapshotAsync(
                idsSillasCatalogo,
                cancellationToken);

        var sillaPorId = sillasCatalogo.ToDictionary(s => s.IdSilla);

        var idVenta = Guid.NewGuid();
        var ahoraUtc = DateTimeOffset.UtcNow;
        bool retiroInmediato = preparada.ModalidadEntrega == "retiro_inmediato";
        bool tieneMueblePersonalizado = preparada.Detalles
            .Any(d => d.TipoItem == "mueble_personalizado");

        string estadoComprobante = preparada.TipoComprobante == "comprobante_interno"
            ? "emitido"
            : "pendiente_envio_sunat";

        var venta = new Venta
        {
            IdVenta = idVenta,
            IdCliente = preparada.IdCliente,
            IdVendedor = preparada.IdVendedor,
            IdAdministradorRegistra = idAdministrador,
            IdCotizacionOrigen = idCotizacionOrigen,
            TipoComprobante = preparada.TipoComprobante,
            EstadoComprobante = estadoComprobante,
            NumeroComprobanteSunat = null,
            FechaRegistro = ahoraUtc,
            FechaEntregaComprometida = preparada.FechaEntregaComprometida,
            ModalidadEntrega = preparada.ModalidadEntrega,
            MontoTotal = preparada.MontoTotal
        };

        var detalles = preparada.Detalles
            .Select(d =>
            {
                var detalle = new DetalleVenta
                {
                    IdDetalleVenta = Guid.NewGuid(),
                    IdVenta = idVenta,
                    TipoItem = d.TipoItem,
                    IdSilla = d.IdSilla,
                    CategoriaLibre = d.CategoriaLibre,
                    ModeloNombreLibre = d.ModeloNombreLibre,
                    Especificaciones = d.Especificaciones,
                    Medidas = d.Medidas,
                    Material = d.Material,
                    Color = d.Color,
                    DetalleAdicional = d.DetalleAdicional,
                    Cantidad = d.Cantidad,
                    PrecioUnitario = d.PrecioUnitario,
                    Subtotal = d.Subtotal
                };

                if (d.TipoItem == "catalogo" &&
                    d.IdSilla.HasValue &&
                    sillaPorId.TryGetValue(d.IdSilla.Value, out var silla))
                {
                    detalle.ModeloNombreLibre = silla.Modelo;
                    detalle.Color = silla.Color;
                    detalle.Especificaciones = silla.Especificaciones;
                    detalle.CategoriaLibre = silla.NombreCategoria;
                }

                return detalle;
            })
            .ToList();

        PedidoHistorial? historial = null;

        var pedido = new Pedido
        {
            IdPedido = Guid.NewGuid(),
            IdVenta = idVenta,
            Estado = retiroInmediato ? "entregado" : "pendiente",
            EstadoFabricacion = retiroInmediato
                ? null
                : (tieneMueblePersonalizado ? "pendiente" : null),
            FechaEntregaComprometida = preparada.FechaEntregaComprometida,
            FechaDespacho = null,
            FechaEntregaReal = retiroInmediato ? ahoraUtc : null,
            TieneDomicilioEspecial = false,
            DireccionEntrega = null
        };

        if (retiroInmediato)
        {
            historial = new PedidoHistorial
            {
                IdPedidoHistorial = Guid.NewGuid(),
                IdPedido = pedido.IdPedido,
                EstadoAnterior = "pendiente",
                EstadoNuevo = "entregado",
                IdVendedor = idVendedor,
                IdAdministrador = idAdministrador,
                FechaCambio = ahoraUtc
            };
        }

        var guardado = await _repository.GuardarVentaAsync(
            venta,
            detalles,
            pedido,
            cancellationToken,
            idCotizacionOrigen,
            pagoInicial,
            historial);

        if (guardado.CotizacionNoDisponible)
        {
            return new ResultadoCreacionVentaDirecta(
                ResultadoRegistrarVenta.CotizacionNoDisponible);
        }

        decimal totalPagado = pagoInicial?.Monto ?? 0;

        return new ResultadoCreacionVentaDirecta(
            ResultadoRegistrarVenta.Creada,
            Respuesta: new VentaCreadaResponse
            {
                IdVenta = venta.IdVenta,
                TipoComprobante = venta.TipoComprobante,
                EstadoComprobante = venta.EstadoComprobante,
                NumeroInterno = venta.NumeroInterno,
                NumeroComprobanteSunat = venta.NumeroComprobanteSunat,
                FechaRegistro = venta.FechaRegistro,
                FechaEntregaComprometida = venta.FechaEntregaComprometida,
                ModalidadEntrega = venta.ModalidadEntrega,
                MontoTotal = venta.MontoTotal,
                TotalPagado = totalPagado,
                SaldoPendiente = venta.MontoTotal - totalPagado,
                PedidoEstado = pedido.Estado,
                IdPedido = pedido.IdPedido
            });
    }

    public async Task<ResultadoObtencionVenta> ObtenerPorIdAsync(
        Guid idVenta,
        CancellationToken cancellationToken)
    {
        var venta = await _repository.ObtenerPorIdAsync(idVenta, cancellationToken);

        if (venta is null)
        {
            return new ResultadoObtencionVenta(ResultadoObtenerVenta.NoEncontrada);
        }

        return new ResultadoObtencionVenta(ResultadoObtenerVenta.Encontrada, venta);
    }

    public async Task<ResultadoListaVentas> ListarAsync(
        string? tipoComprobante,
        string? estadoPago,
        string? buscar,
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        int pagina,
        int tamanoPagina,
        CancellationToken cancellationToken)
    {
        List<string>? tiposNormalizados = null;

        if (!string.IsNullOrWhiteSpace(tipoComprobante))
        {
            // Admite uno o varios tipos separados por coma, p. ej.
            // "comprobante_interno,boleta" para Boletas / Todas.
            var partes = tipoComprobante
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(p => p.ToLowerInvariant())
                .Distinct()
                .ToList();

            if (partes.Count == 0 ||
                partes.Any(t => t is not ("boleta" or "factura" or "comprobante_interno")))
            {
                return new ResultadoListaVentas(ResultadoListarVentas.TipoComprobanteInvalido);
            }

            tiposNormalizados = partes;
        }

        string? estadoPagoNormalizado = null;

        if (!string.IsNullOrWhiteSpace(estadoPago))
        {
            estadoPagoNormalizado = estadoPago.Trim().ToLowerInvariant();

            if (estadoPagoNormalizado is not ("pago_parcial" or "pagado"))
            {
                return new ResultadoListaVentas(ResultadoListarVentas.EstadoPagoInvalido);
            }
        }

        DateTimeOffset? inicioUtc = null;
        DateTimeOffset? finUtc = null;

        if (fechaInicio.HasValue || fechaFin.HasValue)
        {
            if (!fechaInicio.HasValue || !fechaFin.HasValue ||
                fechaInicio.Value > fechaFin.Value)
            {
                return new ResultadoListaVentas(ResultadoListarVentas.FechasInvalidas);
            }

            // Las fechas se interpretan en America/Lima y se convierten a UTC
            // para filtrar FechaRegistro (almacenada en UTC).
            var zonaLima = ObtenerZonaHorariaLima();
            var inicioLima = fechaInicio.Value.ToDateTime(TimeOnly.MinValue);
            var finLima = fechaFin.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);

            inicioUtc = TimeZoneInfo.ConvertTimeToUtc(inicioLima, zonaLima);
            finUtc = TimeZoneInfo.ConvertTimeToUtc(finLima, zonaLima);
        }

        var resultado = await _repository.ListarAsync(
            tiposNormalizados,
            buscar,
            estadoPagoNormalizado,
            inicioUtc,
            finUtc,
            pagina,
            tamanoPagina,
            cancellationToken);

        return new ResultadoListaVentas(ResultadoListarVentas.Correcto, resultado);
    }

    public async Task<ResultadoRegistroPago> RegistrarPagoAsync(
        Guid idVenta,
        RegistrarPagoVentaRequest request,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        Guid? idVendedor = null;
        Guid? idAdministrador = null;

        if (tipoAcceso == "tienda")
        {
            if (request.IdVendedor is null || request.IdVendedor.Value == Guid.Empty)
            {
                return new ResultadoRegistroPago(ResultadoRegistrarPago.VendedorObligatorio);
            }

            if (!await _repository.ExisteVendedorActivoAsync(
                    request.IdVendedor.Value,
                    cancellationToken))
            {
                return new ResultadoRegistroPago(ResultadoRegistrarPago.VendedorNoExiste);
            }

            idVendedor = request.IdVendedor.Value;
        }
        else
        {
            idAdministrador = idUsuario;
        }

        var preparado = PrepararPago(request, idVenta, idVendedor, idAdministrador);

        if (!preparado.EsValido)
        {
            return new ResultadoRegistroPago(ResultadoRegistrarPago.DatosInvalidos);
        }

        var resultado = await _repository.RegistrarPagoAsync(
            idVenta,
            preparado.Pago!,
            cancellationToken);

        if (resultado.VentaNoEncontrada)
        {
            return new ResultadoRegistroPago(ResultadoRegistrarPago.VentaNoEncontrada);
        }

        if (resultado.MontoExcedeSaldo)
        {
            return new ResultadoRegistroPago(ResultadoRegistrarPago.MontoExcedeSaldo);
        }

        if (resultado.ConflictoConcurrente)
        {
            return new ResultadoRegistroPago(ResultadoRegistrarPago.ConflictoConcurrente);
        }

        decimal saldoPendiente = resultado.TotalVenta - resultado.TotalPagado;

        string estadoPago = resultado.TotalPagado == 0
            ? "pendiente"
            : resultado.TotalPagado < resultado.TotalVenta
                ? "pago_parcial"
                : "pagado";

        return new ResultadoRegistroPago(
            ResultadoRegistrarPago.Pagado,
            new PagoVentaResponse
            {
                IdPagoVenta = resultado.Pago!.IdPagoVenta,
                IdVenta = resultado.Pago.IdVenta,
                MetodoPago = resultado.Pago.MetodoPago,
                Monto = resultado.Pago.Monto,
                MontoRecibido = resultado.Pago.MontoRecibido,
                Vuelto = resultado.Pago.Vuelto,
                ReferenciaOperacion = resultado.Pago.ReferenciaOperacion,
                FechaRegistro = resultado.Pago.FechaRegistro,
                TotalVenta = resultado.TotalVenta,
                TotalPagado = resultado.TotalPagado,
                SaldoPendiente = saldoPendiente,
                EstadoPago = estadoPago
            });
    }

    public async Task<ResultadoObtencionPagos> ObtenerPagosAsync(
        Guid idVenta,
        CancellationToken cancellationToken)
    {
        var resumen = await _repository.ObtenerPagosAsync(idVenta, cancellationToken);

        if (resumen is null)
        {
            return new ResultadoObtencionPagos(ResultadoObtenerPagos.NoEncontrada);
        }

        return new ResultadoObtencionPagos(ResultadoObtenerPagos.Encontrada, resumen);
    }

    public ResultadoCreacionVenta Preparar(
        CrearVentaRequest request,
        string tipoAcceso,
        bool requerirVendedor)
    {
        if (request.IdCliente == Guid.Empty)
        {
            return new ResultadoCreacionVenta(
                ResultadoCrearVenta.IdClienteInvalido,
                "El cliente es obligatorio.");
        }

        if (requerirVendedor &&
            tipoAcceso == "tienda" &&
            (request.IdVendedor is null || request.IdVendedor.Value == Guid.Empty))
        {
            return new ResultadoCreacionVenta(
                ResultadoCrearVenta.IdVendedorInvalido,
                "El vendedor es obligatorio.");
        }

        string tipoComprobante = request.TipoComprobante.Trim().ToLowerInvariant();

        bool tipoValido = tipoComprobante is "boleta" or "factura" or "comprobante_interno";

        if (!tipoValido)
        {
            return new ResultadoCreacionVenta(
                ResultadoCrearVenta.TipoComprobanteInvalido,
                "Tipo de comprobante inválido.");
        }

        string modalidad = request.ModalidadEntrega.Trim().ToLowerInvariant();

        if (modalidad is not ("retiro_inmediato" or "entrega_programada"))
        {
            return new ResultadoCreacionVenta(
                ResultadoCrearVenta.ModalidadInvalida,
                "Modalidad de entrega inválida.");
        }

        var fechaActualLima = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(DateTime.UtcNow, ObtenerZonaHorariaLima()));

        DateOnly fechaEntrega;

        if (modalidad == "entrega_programada")
        {
            if (request.FechaEntregaComprometida is null)
            {
                return new ResultadoCreacionVenta(
                    ResultadoCrearVenta.FechaEntregaInvalida,
                    "La fecha de entrega es obligatoria para entrega programada.");
            }

            fechaEntrega = request.FechaEntregaComprometida.Value;

            if (fechaEntrega < fechaActualLima)
            {
                return new ResultadoCreacionVenta(
                    ResultadoCrearVenta.FechaEntregaInvalida,
                    "La fecha de entrega no puede ser anterior a la fecha actual.");
            }
        }
        else
        {
            fechaEntrega = fechaActualLima;
        }

        if (request.Detalles is null || request.Detalles.Count == 0)
        {
            return new ResultadoCreacionVenta(
                ResultadoCrearVenta.SinDetalles,
                "Debe existir al menos un detalle.");
        }

        var detalles = new List<DetalleVentaPreparado>();

        foreach (var detalle in request.Detalles)
        {
            if (!TryPrepararDetalle(detalle, out var preparado))
            {
                return new ResultadoCreacionVenta(
                    ResultadoCrearVenta.DetalleInvalido,
                    "Detalle de venta inválido.");
            }

            detalles.Add(preparado);
        }

        if (modalidad == "retiro_inmediato" &&
            detalles.Any(d => d.TipoItem == "mueble_personalizado"))
        {
            return new ResultadoCreacionVenta(
                ResultadoCrearVenta.DetalleInvalido,
                "El retiro inmediato no admite muebles.");
        }

        decimal montoTotal = detalles.Sum(d => d.Subtotal);

        return new ResultadoCreacionVenta(
            ResultadoCrearVenta.Valida,
            Venta: new VentaPreparada(
                request.IdCliente,
                request.IdVendedor,
                tipoComprobante,
                modalidad,
                fechaEntrega,
                detalles,
                montoTotal));
    }

    private static bool TryPrepararDetalle(
        CrearDetalleVentaRequest detalle,
        out DetalleVentaPreparado preparado)
    {
        string tipoItem = detalle.TipoItem.Trim().ToLowerInvariant();

        bool tipoValido = tipoItem is "catalogo" or "manual" or "mueble_personalizado";

        if (!tipoValido || detalle.Cantidad <= 0 || detalle.PrecioUnitario < 0)
        {
            preparado = null!;
            return false;
        }

        switch (tipoItem)
        {
            case "catalogo":
                if (!detalle.IdSilla.HasValue || detalle.IdSilla.Value == Guid.Empty)
                {
                    preparado = null!;
                    return false;
                }
                break;

            case "manual":
                if (string.IsNullOrWhiteSpace(detalle.CategoriaLibre) ||
                    string.IsNullOrWhiteSpace(detalle.ModeloNombreLibre) ||
                    string.IsNullOrWhiteSpace(detalle.Color) ||
                    string.IsNullOrWhiteSpace(detalle.Especificaciones))
                {
                    preparado = null!;
                    return false;
                }
                break;

            case "mueble_personalizado":
                if (string.IsNullOrWhiteSpace(detalle.ModeloNombreLibre) ||
                    string.IsNullOrWhiteSpace(detalle.Medidas) ||
                    string.IsNullOrWhiteSpace(detalle.Material) ||
                    string.IsNullOrWhiteSpace(detalle.Color) ||
                    string.IsNullOrWhiteSpace(detalle.Especificaciones))
                {
                    preparado = null!;
                    return false;
                }
                break;
        }

        decimal subtotal = detalle.Cantidad * detalle.PrecioUnitario;

        preparado = new DetalleVentaPreparado(
            tipoItem,
            detalle.IdSilla,
            NormalizarOpcional(detalle.CategoriaLibre),
            NormalizarOpcional(detalle.ModeloNombreLibre),
            NormalizarOpcional(detalle.Especificaciones),
            NormalizarOpcional(detalle.Medidas),
            NormalizarOpcional(detalle.Material),
            NormalizarOpcional(detalle.Color),
            NormalizarOpcional(detalle.DetalleAdicional),
            detalle.Cantidad,
            detalle.PrecioUnitario,
            subtotal);

        return true;
    }

    private static string? NormalizarOpcional(string? texto)
    {
        return string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();
    }

    private static bool EsTipoComprobanteCompatible(string tipoComprobante, Cliente cliente)
    {
        return tipoComprobante switch
        {
            "factura" => cliente.TipoDocumento == "ruc",
            "boleta" => cliente.TipoDocumento is "dni" or "ce",
            "comprobante_interno" => cliente.EsGenerico ||
                                     cliente.TipoDocumento is "dni" or "ce" or "sin_documento",
            _ => false
        };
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

    private static (PagoVenta? Pago, string? Error) PrepararPagoInicial(
        VentaPreparada preparada,
        RegistrarPagoVentaRequest? pagoRequest,
        string tipoAcceso,
        Guid idUsuario)
    {
        bool retiroInmediato = preparada.ModalidadEntrega == "retiro_inmediato";

        if (retiroInmediato)
        {
            if (pagoRequest is null || pagoRequest.Monto != preparada.MontoTotal)
            {
                return (null, "El retiro inmediato exige el pago total de la venta.");
            }
        }
        else if (pagoRequest is not null && pagoRequest.Monto > preparada.MontoTotal)
        {
            return (null, "El pago inicial supera el total de la venta.");
        }

        if (pagoRequest is null)
        {
            return (null, null);
        }

        Guid? idVendedor = null;
        Guid? idAdministrador = null;

        if (tipoAcceso == "tienda")
        {
            idVendedor = preparada.IdVendedor;
        }
        else
        {
            idAdministrador = idUsuario;
        }

        var preparado = PrepararPago(
            pagoRequest,
            idVenta: Guid.Empty,
            idVendedor,
            idAdministrador);

        if (!preparado.EsValido)
        {
            return (null, "El pago inicial es inválido.");
        }

        return (preparado.Pago, null);
    }

    private sealed record PagoPreparado(bool EsValido, PagoVenta? Pago);

    private static PagoPreparado PrepararPago(
        RegistrarPagoVentaRequest request,
        Guid idVenta,
        Guid? idVendedor,
        Guid? idAdministrador)
    {
        string metodoPago = request.MetodoPago.Trim().ToLowerInvariant();

        bool metodoValido = metodoPago is "efectivo" or "yape_qr" or "pos" or "transferencia";

        if (!metodoValido || request.Monto <= 0)
        {
            return new PagoPreparado(false, null);
        }

        string? referencia = string.IsNullOrWhiteSpace(request.ReferenciaOperacion)
            ? null
            : request.ReferenciaOperacion.Trim();

        decimal? montoRecibido = null;
        decimal? vuelto = null;

        if (metodoPago == "efectivo")
        {
            if (request.MontoRecibido is null || request.MontoRecibido.Value < request.Monto)
            {
                return new PagoPreparado(false, null);
            }

            montoRecibido = request.MontoRecibido.Value;
            vuelto = request.MontoRecibido.Value - request.Monto;
        }

        var pago = new PagoVenta
        {
            IdPagoVenta = Guid.NewGuid(),
            IdVenta = idVenta,
            MetodoPago = metodoPago,
            Monto = request.Monto,
            MontoRecibido = montoRecibido,
            Vuelto = vuelto,
            ReferenciaOperacion = referencia,
            FechaRegistro = DateTimeOffset.UtcNow,
            IdVendedor = idVendedor,
            IdAdministrador = idAdministrador
        };

        return new PagoPreparado(true, pago);
    }
}

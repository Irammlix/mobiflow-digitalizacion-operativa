using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Ventas;

public enum ResultadoCrearCotizacion
{
    Valida,
    IdClienteInvalido,
    IdVendedorInvalido,
    SinDetalles,
    DetalleInvalido,
    VigenciaInvalida,
    ClienteNoExiste,
    VendedorNoExiste,
    SillaNoExiste
}

public sealed record DetalleCotizacionPreparado(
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

public sealed record CotizacionPreparada(
    Guid IdCliente,
    Guid? IdVendedor,
    Guid? IdAdministradorRegistra,
    int DiasVigencia,
    List<DetalleCotizacionPreparado> Detalles,
    decimal MontoTotal);

public sealed record ResultadoCreacionCotizacion(
    ResultadoCrearCotizacion Estado,
    string? Mensaje = null,
    CotizacionPreparada? Cotizacion = null,
    CotizacionCreadaResponse? Respuesta = null);

public enum ResultadoObtenerCotizacion
{
    Encontrada,
    CodigoVacio,
    NoEncontrada
}

public sealed record ResultadoObtencionCotizacion(
    ResultadoObtenerCotizacion Estado,
    CotizacionDetalleResponse? Cotizacion = null);

public sealed record ResultadoExpirarCotizaciones(
    int CantidadExpiradas,
    DateOnly FechaProceso);

public enum ResultadoSolicitarRecotizacion
{
    Creada,
    CodigoVacio,
    NoExpirada,
    NoEncontrada,
    Duplicada
}

public sealed record ResultadoRecotizacionSolicitada(
    ResultadoSolicitarRecotizacion Estado,
    CotizacionCreadaResponse? Respuesta = null);

public enum ResultadoAutorizarRecotizacion
{
    Autorizada,
    CodigoVacio,
    NoEncontrada,
    NoPendiente,
    PrecioNegativo,
    DetallesDuplicados,
    DetalleNoPertenece
}

public sealed record AutorizacionRecotizacionResultado(
    Guid IdCotizacion,
    string Codigo,
    string Estado,
    DateTimeOffset FechaAutorizacion,
    DateOnly FechaExpiracion,
    decimal MontoAnterior,
    decimal MontoNuevo);

public sealed record ResultadoAutorizacionRecotizacion(
    ResultadoAutorizarRecotizacion Estado,
    AutorizacionRecotizacionResultado? Respuesta = null);

public enum ResultadoRechazarRecotizacion
{
    Rechazada,
    CodigoVacio,
    NoEncontrada,
    NoPendiente
}

public sealed record ResultadoRechazoRecotizacion(
    ResultadoRechazarRecotizacion Estado,
    string? Codigo = null);

public enum ResultadoListarCotizaciones
{
    Correcto,
    EstadoInvalido,
    FechasInvalidas
}

public sealed record ResultadoListaCotizaciones(
    ResultadoListarCotizaciones Estado,
    CotizacionesPaginadasResponse? Resultado = null);

public class CotizacionService
{
    private readonly CotizacionRepository _repository;

    public CotizacionService(CotizacionRepository repository)
    {
        _repository = repository;
    }

    public async Task<ResultadoObtencionCotizacion> ObtenerPorCodigoAsync(
        string? codigo,
        CancellationToken cancellationToken)
    {
        string codigoNormalizado = codigo?.Trim() ?? string.Empty;

        if (codigoNormalizado.Length == 0)
        {
            return new ResultadoObtencionCotizacion(ResultadoObtenerCotizacion.CodigoVacio);
        }

        var cotizacion = await _repository.ObtenerPorCodigoAsync(
            codigoNormalizado,
            cancellationToken);

        if (cotizacion is null)
        {
            return new ResultadoObtencionCotizacion(ResultadoObtenerCotizacion.NoEncontrada);
        }

        return new ResultadoObtencionCotizacion(
            ResultadoObtenerCotizacion.Encontrada,
            cotizacion);
    }

    public async Task<ResultadoExpirarCotizaciones> ExpirarVencidasAsync(
        CancellationToken cancellationToken)
    {
        var fechaProceso = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(DateTime.UtcNow, ObtenerZonaHorariaLima()));

        int cantidadExpiradas = await _repository.ExpirarVencidasAsync(
            fechaProceso,
            cancellationToken);

        return new ResultadoExpirarCotizaciones(cantidadExpiradas, fechaProceso);
    }

    public async Task<ResultadoRecotizacionSolicitada> SolicitarRecotizacionAsync(
        string? codigo,
        CancellationToken cancellationToken)
    {
        string codigoNormalizado = codigo?.Trim() ?? string.Empty;

        if (codigoNormalizado.Length == 0)
        {
            return new ResultadoRecotizacionSolicitada(
                ResultadoSolicitarRecotizacion.CodigoVacio);
        }

        var original = await _repository.ObtenerConDetallesPorCodigoAsync(
            codigoNormalizado,
            cancellationToken);

        if (original is null)
        {
            return new ResultadoRecotizacionSolicitada(
                ResultadoSolicitarRecotizacion.NoEncontrada);
        }

        if (original.Cotizacion.Estado != "expirada")
        {
            return new ResultadoRecotizacionSolicitada(
                ResultadoSolicitarRecotizacion.NoExpirada);
        }

        if (await _repository.ExisteRecotizacionPendienteAsync(
                original.Cotizacion.IdCotizacion,
                cancellationToken))
        {
            return new ResultadoRecotizacionSolicitada(
                ResultadoSolicitarRecotizacion.Duplicada);
        }

        var idCotizacion = Guid.NewGuid();
        var ahoraLima = TimeZoneInfo.ConvertTime(DateTime.UtcNow, ObtenerZonaHorariaLima());

        var nuevaCotizacion = new Cotizacion
        {
            IdCotizacion = idCotizacion,
            IdCliente = original.Cotizacion.IdCliente,
            IdVendedor = original.Cotizacion.IdVendedor,
            Codigo = $"COT-{ahoraLima:yyyyMMdd}-{idCotizacion.ToString("N")[..6].ToUpperInvariant()}",
            IdCotizacionOrigen = original.Cotizacion.IdCotizacion,
            IdAdministradorAutoriza = null,
            Estado = "pendiente_autorizacion",
            FechaRegistro = DateTimeOffset.UtcNow,
            FechaExpiracion = DateOnly.FromDateTime(ahoraLima),
            FechaAutorizacion = null,
            MontoAnteriorAutorizacion = null,
            MontoNuevoAutorizacion = null,
            MontoTotal = original.Cotizacion.MontoTotal
        };

        var detalles = original.Detalles
            .Select(d => new DetalleCotizacion
            {
                IdDetalleCotizacion = Guid.NewGuid(),
                IdCotizacion = idCotizacion,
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
            })
            .ToList();

        await _repository.CrearAsync(nuevaCotizacion, detalles, cancellationToken);

        return new ResultadoRecotizacionSolicitada(
            ResultadoSolicitarRecotizacion.Creada,
            new CotizacionCreadaResponse
            {
                IdCotizacion = nuevaCotizacion.IdCotizacion,
                Codigo = nuevaCotizacion.Codigo,
                Estado = nuevaCotizacion.Estado,
                FechaRegistro = nuevaCotizacion.FechaRegistro,
                FechaExpiracion = nuevaCotizacion.FechaExpiracion,
                MontoTotal = nuevaCotizacion.MontoTotal
            });
    }

    public async Task<ResultadoAutorizacionRecotizacion> AutorizarRecotizacionAsync(
        string? codigo,
        Guid idAdministrador,
        AutorizarRecotizacionRequest request,
        CancellationToken cancellationToken)
    {
        string codigoNormalizado = codigo?.Trim() ?? string.Empty;

        if (codigoNormalizado.Length == 0)
        {
            return new ResultadoAutorizacionRecotizacion(
                ResultadoAutorizarRecotizacion.CodigoVacio);
        }

        var cotizacion = await _repository.ObtenerPorCodigoParaActualizarAsync(
            codigoNormalizado,
            cancellationToken);

        if (cotizacion is null)
        {
            return new ResultadoAutorizacionRecotizacion(
                ResultadoAutorizarRecotizacion.NoEncontrada);
        }

        if (cotizacion.Estado != "pendiente_autorizacion")
        {
            return new ResultadoAutorizacionRecotizacion(
                ResultadoAutorizarRecotizacion.NoPendiente);
        }

        decimal montoAnterior = cotizacion.MontoTotal;
        decimal montoNuevo = cotizacion.MontoTotal;

        if (request.CambiosPrecio is { Count: > 0 })
        {
            bool hayDuplicados = request.CambiosPrecio
                .GroupBy(c => c.IdDetalleCotizacion)
                .Any(g => g.Count() > 1);

            if (hayDuplicados)
            {
                return new ResultadoAutorizacionRecotizacion(
                    ResultadoAutorizarRecotizacion.DetallesDuplicados);
            }

            if (request.CambiosPrecio.Any(c => c.NuevoPrecioUnitario < 0))
            {
                return new ResultadoAutorizacionRecotizacion(
                    ResultadoAutorizarRecotizacion.PrecioNegativo);
            }

            var detalles = await _repository.ObtenerDetallesParaActualizarAsync(
                cotizacion.IdCotizacion,
                cancellationToken);

            var idsValidos = detalles.Select(d => d.IdDetalleCotizacion).ToHashSet();

            if (request.CambiosPrecio.Any(c => !idsValidos.Contains(c.IdDetalleCotizacion)))
            {
                return new ResultadoAutorizacionRecotizacion(
                    ResultadoAutorizarRecotizacion.DetalleNoPertenece);
            }

            var porId = detalles.ToDictionary(d => d.IdDetalleCotizacion);

            foreach (var cambio in request.CambiosPrecio)
            {
                var detalle = porId[cambio.IdDetalleCotizacion];
                detalle.PrecioUnitario = cambio.NuevoPrecioUnitario;
                detalle.Subtotal = detalle.Cantidad * cambio.NuevoPrecioUnitario;
            }

            montoNuevo = detalles.Sum(d => d.Subtotal);
        }

        var fechaAutorizacion = DateTimeOffset.UtcNow;
        var fechaExpiracion = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(DateTime.UtcNow, ObtenerZonaHorariaLima()).AddDays(15));

        cotizacion.Estado = "vigente";
        cotizacion.IdAdministradorAutoriza = idAdministrador;
        cotizacion.FechaAutorizacion = fechaAutorizacion;
        cotizacion.FechaExpiracion = fechaExpiracion;
        cotizacion.MontoAnteriorAutorizacion = montoAnterior;
        cotizacion.MontoNuevoAutorizacion = montoNuevo;
        cotizacion.MontoTotal = montoNuevo;

        await _repository.GuardarAsync(cancellationToken);

        return new ResultadoAutorizacionRecotizacion(
            ResultadoAutorizarRecotizacion.Autorizada,
            new AutorizacionRecotizacionResultado(
                cotizacion.IdCotizacion,
                cotizacion.Codigo,
                cotizacion.Estado,
                fechaAutorizacion,
                fechaExpiracion,
                montoAnterior,
                montoNuevo));
    }

    public async Task<ResultadoRechazoRecotizacion> RechazarRecotizacionAsync(
        string? codigo,
        CancellationToken cancellationToken)
    {
        string codigoNormalizado = codigo?.Trim() ?? string.Empty;

        if (codigoNormalizado.Length == 0)
        {
            return new ResultadoRechazoRecotizacion(
                ResultadoRechazarRecotizacion.CodigoVacio);
        }

        var cotizacion = await _repository.ObtenerPorCodigoParaActualizarAsync(
            codigoNormalizado,
            cancellationToken);

        if (cotizacion is null)
        {
            return new ResultadoRechazoRecotizacion(
                ResultadoRechazarRecotizacion.NoEncontrada);
        }

        if (cotizacion.Estado != "pendiente_autorizacion")
        {
            return new ResultadoRechazoRecotizacion(
                ResultadoRechazarRecotizacion.NoPendiente);
        }

        cotizacion.Estado = "expirada";

        await _repository.GuardarAsync(cancellationToken);

        return new ResultadoRechazoRecotizacion(
            ResultadoRechazarRecotizacion.Rechazada,
            cotizacion.Codigo);
    }

    public async Task<ResultadoListaCotizaciones> ListarAsync(
        string? estado,
        string? buscar,
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        int pagina,
        int tamanoPagina,
        CancellationToken cancellationToken)
    {
        string? estadoNormalizado = null;

        if (!string.IsNullOrWhiteSpace(estado))
        {
            estadoNormalizado = estado.Trim().ToLowerInvariant();

            bool estadoValido = estadoNormalizado is "vigente" or "expirada" or
                "pendiente_autorizacion" or "convertida_venta";

            if (!estadoValido)
            {
                return new ResultadoListaCotizaciones(ResultadoListarCotizaciones.EstadoInvalido);
            }
        }

        DateTimeOffset? inicioUtc = null;
        DateTimeOffset? finUtc = null;

        if (fechaInicio.HasValue || fechaFin.HasValue)
        {
            if (!fechaInicio.HasValue || !fechaFin.HasValue ||
                fechaInicio.Value > fechaFin.Value)
            {
                return new ResultadoListaCotizaciones(
                    ResultadoListarCotizaciones.FechasInvalidas);
            }

            var zonaLima = ObtenerZonaHorariaLima();
            var inicioLima = fechaInicio.Value.ToDateTime(TimeOnly.MinValue);
            var finLima = fechaFin.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);

            inicioUtc = TimeZoneInfo.ConvertTimeToUtc(inicioLima, zonaLima);
            finUtc = TimeZoneInfo.ConvertTimeToUtc(finLima, zonaLima);
        }

        var cotizaciones = await _repository.ListarAsync(
            estadoNormalizado,
            buscar,
            inicioUtc,
            finUtc,
            pagina,
            tamanoPagina,
            cancellationToken);

        return new ResultadoListaCotizaciones(
            ResultadoListarCotizaciones.Correcto,
            cotizaciones);
    }

    public async Task<ResultadoCreacionCotizacion> CrearAsync(
        CrearCotizacionRequest request,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        var preparacion = Preparar(request, tipoAcceso, idUsuario);

        if (preparacion.Estado != ResultadoCrearCotizacion.Valida)
        {
            return preparacion;
        }

        var preparada = preparacion.Cotizacion!;

        if (!await _repository.ExisteClienteAsync(preparada.IdCliente, cancellationToken))
        {
            return new ResultadoCreacionCotizacion(
                ResultadoCrearCotizacion.ClienteNoExiste,
                "El cliente no existe.");
        }

        if (preparada.IdVendedor.HasValue &&
            !await _repository.ExisteVendedorActivoAsync(
                preparada.IdVendedor.Value,
                cancellationToken))
        {
            return new ResultadoCreacionCotizacion(
                ResultadoCrearCotizacion.VendedorNoExiste,
                "El vendedor no existe o está inactivo.");
        }

        foreach (var detalle in preparada.Detalles.Where(d => d.TipoItem == "catalogo"))
        {
            if (detalle.IdSilla is null ||
                !await _repository.ExisteSillaActivaAsync(detalle.IdSilla.Value, cancellationToken))
            {
                return new ResultadoCreacionCotizacion(
                    ResultadoCrearCotizacion.SillaNoExiste,
                    "Una de las sillas no existe o está inactiva.");
            }
        }

        var idCotizacion = Guid.NewGuid();
        var ahoraLima = TimeZoneInfo.ConvertTime(DateTime.UtcNow, ObtenerZonaHorariaLima());

        var cotizacion = new Cotizacion
        {
            IdCotizacion = idCotizacion,
            IdCliente = preparada.IdCliente,
            IdVendedor = preparada.IdVendedor,
            IdAdministradorRegistra = preparada.IdAdministradorRegistra,
            Codigo = $"COT-{ahoraLima:yyyyMMdd}-{idCotizacion.ToString("N")[..6].ToUpperInvariant()}",
            Estado = "vigente",
            FechaRegistro = DateTimeOffset.UtcNow,
            FechaExpiracion = DateOnly.FromDateTime(
                ahoraLima.AddDays(preparada.DiasVigencia)),
            MontoTotal = preparada.MontoTotal
        };

        var detalles = preparada.Detalles
            .Select(d => new DetalleCotizacion
            {
                IdDetalleCotizacion = Guid.NewGuid(),
                IdCotizacion = idCotizacion,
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
            })
            .ToList();

        await _repository.CrearAsync(cotizacion, detalles, cancellationToken);

        string nombreResponsable;
        string tipoResponsable;

        if (preparada.IdVendedor.HasValue)
        {
            nombreResponsable = await _repository.ObtenerNombreVendedorAsync(
                preparada.IdVendedor.Value,
                cancellationToken) ?? string.Empty;
            tipoResponsable = "vendedor";
        }
        else
        {
            nombreResponsable = await _repository.ObtenerNombreAdministradorAsync(
                preparada.IdAdministradorRegistra!.Value,
                cancellationToken) ?? string.Empty;
            tipoResponsable = "administrador";
        }

        return new ResultadoCreacionCotizacion(
            ResultadoCrearCotizacion.Valida,
            Respuesta: new CotizacionCreadaResponse
            {
                IdCotizacion = cotizacion.IdCotizacion,
                Codigo = cotizacion.Codigo,
                Estado = cotizacion.Estado,
                FechaRegistro = cotizacion.FechaRegistro,
                FechaExpiracion = cotizacion.FechaExpiracion,
                MontoTotal = cotizacion.MontoTotal,
                NombreResponsable = nombreResponsable,
                TipoResponsable = tipoResponsable
            });
    }

    public ResultadoCreacionCotizacion Preparar(
        CrearCotizacionRequest request,
        string tipoAcceso,
        Guid idUsuario)
    {
        if (request.IdCliente == Guid.Empty)
        {
            return new ResultadoCreacionCotizacion(
                ResultadoCrearCotizacion.IdClienteInvalido,
                "El cliente es obligatorio.");
        }

        if (tipoAcceso == "tienda" &&
            (request.IdVendedor is null || request.IdVendedor.Value == Guid.Empty))
        {
            return new ResultadoCreacionCotizacion(
                ResultadoCrearCotizacion.IdVendedorInvalido,
                "El vendedor es obligatorio.");
        }

        if (request.Detalles is null || request.Detalles.Count == 0)
        {
            return new ResultadoCreacionCotizacion(
                ResultadoCrearCotizacion.SinDetalles,
                "Debe existir al menos un detalle.");
        }

        if (request.DiasVigencia <= 0)
        {
            return new ResultadoCreacionCotizacion(
                ResultadoCrearCotizacion.VigenciaInvalida,
                "La vigencia debe ser un número de días mayor que cero.");
        }

        var detalles = new List<DetalleCotizacionPreparado>();

        foreach (var detalle in request.Detalles)
        {
            if (!TryPrepararDetalle(detalle, out var preparado))
            {
                return new ResultadoCreacionCotizacion(
                    ResultadoCrearCotizacion.DetalleInvalido,
                    "Detalle de cotización inválido.");
            }

            detalles.Add(preparado);
        }

        decimal montoTotal = detalles.Sum(d => d.Subtotal);

        Guid? idVendedor = null;
        Guid? idAdministradorRegistra = null;

        if (tipoAcceso == "tienda")
        {
            idVendedor = request.IdVendedor;
        }
        else
        {
            idAdministradorRegistra = idUsuario;
        }

        return new ResultadoCreacionCotizacion(
            ResultadoCrearCotizacion.Valida,
            Cotizacion: new CotizacionPreparada(
                request.IdCliente,
                idVendedor,
                idAdministradorRegistra,
                request.DiasVigencia,
                detalles,
                montoTotal));
    }

    private static bool TryPrepararDetalle(
        CrearDetalleCotizacionRequest detalle,
        out DetalleCotizacionPreparado preparado)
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
                    string.IsNullOrWhiteSpace(detalle.ModeloNombreLibre))
                {
                    preparado = null!;
                    return false;
                }
                break;

            case "mueble_personalizado":
                if (string.IsNullOrWhiteSpace(detalle.Medidas) ||
                    string.IsNullOrWhiteSpace(detalle.Material))
                {
                    preparado = null!;
                    return false;
                }
                break;
        }

        decimal subtotal = detalle.Cantidad * detalle.PrecioUnitario;

        preparado = new DetalleCotizacionPreparado(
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

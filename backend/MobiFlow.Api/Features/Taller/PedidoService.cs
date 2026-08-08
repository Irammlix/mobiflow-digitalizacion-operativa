using MobiFlow.Api.Features.Taller.Dtos;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Taller;

public enum ResultadoListarPedidos
{
    Correcto,
    GrupoEstadoInvalido,
    EstadoPagoInvalido,
    FechasInvalidas
}

public sealed record ResultadoListaPedidos(
    ResultadoListarPedidos Estado,
    PedidosPaginadosResponse? Resultado = null);

public sealed record ResultadoListaPedidosTienda(
    ResultadoListarPedidos Estado,
    List<PedidoListaResponse>? Pedidos = null);

public enum ResultadoObtenerPedido
{
    Encontrado,
    NoEncontrado
}

public sealed record ResultadoObtencionPedido(
    ResultadoObtenerPedido Estado,
    PedidoDetalleResponse? Pedido = null);

public enum ResultadoActualizarEstadoFabricacion
{
    Actualizado,
    EstadoInvalido,
    TransicionNoPermitida,
    PedidoNoEncontrado,
    PedidoSinMuebles
}

public sealed record ResultadoActualizacionFabricacion(
    ResultadoActualizarEstadoFabricacion Estado,
    EstadoFabricacionResponse? Respuesta = null);

public enum ResultadoObtenerDespacho
{
    Correcto,
    FechaInvalida
}

public sealed record ResultadoDespacho(
    ResultadoObtenerDespacho Estado,
    List<PedidoDespachoResponse>? Pedidos = null);

public enum ResultadoDespachar
{
    Despachado,
    FechaInvalida,
    ConflictoConcurrente
}

public sealed record ResultadoDespachoMasivo(
    ResultadoDespachar Estado,
    int CantidadDespachada = 0,
    DateOnly FechaFiltro = default);

public enum ResultadoEntregarPedido
{
    Entregado,
    TransicionInvalida,
    VendedorObligatorio,
    PedidoNoEncontrado,
    VendedorNoExiste
}

public sealed record ResultadoEntregaPedido(
    ResultadoEntregarPedido Estado,
    PedidoEntregadoResponse? Respuesta = null);

public enum ResultadoObtenerTraslado
{
    Correcto,
    EstadoInvalido,
    FechasInvalidas
}

public sealed record ResultadoTraslado(
    ResultadoObtenerTraslado Estado,
    List<PedidoTrasladoResponse>? Pedidos = null);

public enum ResultadoActualizarTraslado
{
    Correcto,
    EstadoInvalido,
    SeleccionVacia,
    ConflictoConcurrente
}

public sealed record ResultadoActualizacionTraslado(
    ResultadoActualizarTraslado Estado,
    ActualizarEstadoTrasladoResponse? Respuesta = null);

public class PedidoService
{
    private readonly PedidoRepository _repository;

    public PedidoService(PedidoRepository repository)
    {
        _repository = repository;
    }

    public async Task<List<PedidoFabricacionResponse>> ObtenerFabricacionAsync(
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        string? estadoFabricacion,
        CancellationToken cancellationToken)
    {
        string? estadoNormalizado = null;

        if (!string.IsNullOrWhiteSpace(estadoFabricacion))
        {
            estadoNormalizado = estadoFabricacion.Trim().ToLowerInvariant();
        }

        return await _repository.ObtenerFabricacionAsync(
            fechaInicio, fechaFin, estadoNormalizado, cancellationToken);
    }

    public async Task<PedidoFabricacionResponse?> ObtenerFabricacionPorIdAsync(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        return await _repository.ObtenerFabricacionPorIdAsync(idPedido, cancellationToken);
    }

    public async Task<List<PedidoFabricacionResponse>> ObtenerPedidosParaPdfAsync(
        List<Guid> idPedidos,
        CancellationToken cancellationToken)
    {
        return await _repository.ObtenerFabricacionPorIdsAsync(idPedidos, cancellationToken);
    }

    public async Task<string> ObtenerNombreFabricadorAsync(
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        if (tipoAcceso != "fabricador")
        {
            return "Administrador";
        }

        string? nombre = await _repository.ObtenerNombrePersonalTallerAsync(
            idUsuario, cancellationToken);

        return string.IsNullOrWhiteSpace(nombre) ? "—" : nombre;
    }

    public async Task<ResultadoListaPedidos> ListarAsync(
        string? grupoEstado,
        string? estadoPago,
        string? buscar,
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        int pagina,
        int tamanoPagina,
        CancellationToken cancellationToken)
    {
        string? grupoNormalizado = null;

        if (!string.IsNullOrWhiteSpace(grupoEstado))
        {
            grupoNormalizado = grupoEstado.Trim().ToLowerInvariant();

            if (grupoNormalizado is not ("pendientes" or "en_proceso" or "finalizados"))
            {
                return new ResultadoListaPedidos(ResultadoListarPedidos.GrupoEstadoInvalido);
            }
        }

        string? estadoPagoNormalizado = null;

        if (!string.IsNullOrWhiteSpace(estadoPago))
        {
            estadoPagoNormalizado = estadoPago.Trim().ToLowerInvariant();

            if (estadoPagoNormalizado is not ("pago_parcial" or "pagado"))
            {
                return new ResultadoListaPedidos(ResultadoListarPedidos.EstadoPagoInvalido);
            }
        }

        DateTimeOffset? inicioUtc = null;
        DateTimeOffset? finUtc = null;

        if (fechaInicio.HasValue || fechaFin.HasValue)
        {
            if (!fechaInicio.HasValue || !fechaFin.HasValue ||
                fechaInicio.Value > fechaFin.Value)
            {
                return new ResultadoListaPedidos(ResultadoListarPedidos.FechasInvalidas);
            }

            // Las fechas se interpretan en America/Lima y se convierten a UTC
            // para filtrar la fecha de registro de la venta (almacenada en UTC).
            var zonaLima = ObtenerZonaHorariaLima();
            var inicioLima = fechaInicio.Value.ToDateTime(TimeOnly.MinValue);
            var finLima = fechaFin.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);

            inicioUtc = TimeZoneInfo.ConvertTimeToUtc(inicioLima, zonaLima);
            finUtc = TimeZoneInfo.ConvertTimeToUtc(finLima, zonaLima);
        }

        var resultado = await _repository.ListarAsync(
            grupoNormalizado,
            estadoPagoNormalizado,
            buscar,
            inicioUtc,
            finUtc,
            pagina,
            tamanoPagina,
            cancellationToken);

        return new ResultadoListaPedidos(ResultadoListarPedidos.Correcto, resultado);
    }

    public async Task<ResultadoObtencionPedido> ObtenerDetalleAsync(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        var pedido = await _repository.ObtenerDetalleAsync(idPedido, cancellationToken);

        if (pedido is null)
        {
            return new ResultadoObtencionPedido(ResultadoObtenerPedido.NoEncontrado);
        }

        return new ResultadoObtencionPedido(ResultadoObtenerPedido.Encontrado, pedido);
    }

    public async Task<ResultadoListaPedidosTienda> ListarParaTiendaAsync(
        string? modoFecha,
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        string? estadoPago,
        CancellationToken cancellationToken)
    {
        string? modoNormalizado;

        if (string.IsNullOrWhiteSpace(modoFecha))
        {
            modoNormalizado = "hoy";
        }
        else
        {
            modoNormalizado = modoFecha.Trim().ToLowerInvariant();

            if (modoNormalizado is not ("hoy" or "rango"))
            {
                return new ResultadoListaPedidosTienda(ResultadoListarPedidos.FechasInvalidas);
            }
        }

        string? estadoPagoNormalizado = null;

        if (!string.IsNullOrWhiteSpace(estadoPago))
        {
            estadoPagoNormalizado = estadoPago.Trim().ToLowerInvariant();

            if (estadoPagoNormalizado is not ("pago_parcial" or "pagado"))
            {
                return new ResultadoListaPedidosTienda(ResultadoListarPedidos.EstadoPagoInvalido);
            }
        }

        DateOnly? inicio = fechaInicio;
        DateOnly? fin = fechaFin;

        if (modoNormalizado == "rango")
        {
            if (!inicio.HasValue || (fin.HasValue && fin.Value < inicio.Value))
            {
                return new ResultadoListaPedidosTienda(ResultadoListarPedidos.FechasInvalidas);
            }
        }
        else
        {
            // En modo "hoy" no se usan fechas del query.
            inicio = null;
            fin = null;
        }

        var pedidos = await _repository.ListarParaTiendaAsync(
            modoNormalizado,
            inicio,
            fin,
            estadoPagoNormalizado,
            cancellationToken);

        return new ResultadoListaPedidosTienda(ResultadoListarPedidos.Correcto, pedidos);
    }

    public async Task<PedidoDetalleResponse?> ObtenerDetalleParaTiendaAsync(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        return await _repository.ObtenerDetalleAsync(idPedido, cancellationToken);
    }

    public async Task<ResultadoActualizacionFabricacion> ActualizarEstadoFabricacionAsync(
        Guid idPedido,
        ActualizarEstadoFabricacionRequest request,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        string nuevoEstado = request.NuevoEstado.Trim().ToLowerInvariant();

        bool estadoValido = nuevoEstado is "en_proceso" or "terminado";

        if (!estadoValido)
        {
            return new ResultadoActualizacionFabricacion(
                ResultadoActualizarEstadoFabricacion.EstadoInvalido);
        }

        var pedido = await _repository.ObtenerPedidoParaActualizarAsync(
            idPedido,
            cancellationToken);

        if (pedido is null)
        {
            return new ResultadoActualizacionFabricacion(
                ResultadoActualizarEstadoFabricacion.PedidoNoEncontrado);
        }

        if (!await _repository.TieneMueblePersonalizadoAsync(
                pedido.IdVenta,
                cancellationToken))
        {
            return new ResultadoActualizacionFabricacion(
                ResultadoActualizarEstadoFabricacion.PedidoSinMuebles);
        }

        string estadoFabricacionActual = pedido.EstadoFabricacion ?? string.Empty;

        string? nuevoEstadoFabricacion = null;
        string? nuevoEstadoGeneral = null;

        switch (nuevoEstado)
        {
            case "en_proceso":
                if (estadoFabricacionActual != "pendiente")
                {
                    return new ResultadoActualizacionFabricacion(
                        ResultadoActualizarEstadoFabricacion.TransicionNoPermitida);
                }

                nuevoEstadoFabricacion = "en_proceso";
                nuevoEstadoGeneral = "en_fabricacion";
                break;

            case "terminado":
                if (estadoFabricacionActual != "en_proceso")
                {
                    return new ResultadoActualizacionFabricacion(
                        ResultadoActualizarEstadoFabricacion.TransicionNoPermitida);
                }

                nuevoEstadoFabricacion = "terminado";
                nuevoEstadoGeneral = "listo";
                break;
        }

        if (nuevoEstadoFabricacion is null || nuevoEstadoGeneral is null)
        {
            return new ResultadoActualizacionFabricacion(
                ResultadoActualizarEstadoFabricacion.TransicionNoPermitida);
        }

        var fechaCambio = DateTimeOffset.UtcNow;

        var historial = new PedidoHistorial
        {
            IdPedidoHistorial = Guid.NewGuid(),
            IdPedido = pedido.IdPedido,
            EstadoAnterior = estadoFabricacionActual,
            EstadoNuevo = nuevoEstadoFabricacion,
            IdVendedor = null,
            IdPersonalTaller = tipoAcceso == "fabricador" ? idUsuario : null,
            IdAdministrador = tipoAcceso == "administrador" ? idUsuario : null,
            FechaCambio = fechaCambio
        };

        pedido.EstadoFabricacion = nuevoEstadoFabricacion;
        pedido.Estado = nuevoEstadoGeneral;

        await _repository.GuardarCambioAsync(pedido, historial, cancellationToken);

        return new ResultadoActualizacionFabricacion(
            ResultadoActualizarEstadoFabricacion.Actualizado,
            new EstadoFabricacionResponse
            {
                IdPedido = pedido.IdPedido,
                Estado = pedido.Estado,
                EstadoFabricacion = nuevoEstadoFabricacion,
                FechaCambio = fechaCambio
            });
    }

    public async Task<ResultadoDespacho> ObtenerDespachoAsync(
        string? fecha,
        CancellationToken cancellationToken)
    {
        var fechaResuelta = ResolverFecha(fecha);

        if (fechaResuelta is null)
        {
            return new ResultadoDespacho(ResultadoObtenerDespacho.FechaInvalida);
        }

        var pedidos = await _repository.ObtenerDespachoAsync(fechaResuelta.Value, cancellationToken);

        return new ResultadoDespacho(ResultadoObtenerDespacho.Correcto, pedidos);
    }

    public async Task<ResultadoDespachoMasivo> DespacharAsync(
        string? fecha,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        var fechaResuelta = ResolverFecha(fecha);

        if (fechaResuelta is null)
        {
            return new ResultadoDespachoMasivo(ResultadoDespachar.FechaInvalida);
        }

        var resultado = await _repository.DespacharAsync(
            fechaResuelta.Value,
            tipoAcceso,
            idUsuario,
            cancellationToken);

        return new ResultadoDespachoMasivo(
            resultado.ConflictoConcurrente
                ? ResultadoDespachar.ConflictoConcurrente
                : ResultadoDespachar.Despachado,
            resultado.CantidadDespachada,
            fechaResuelta.Value);
    }

    public async Task<ResultadoEntregaPedido> EntregarAsync(
        Guid idPedido,
        EntregarPedidoRequest request,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        var pedido = await _repository.ObtenerPedidoParaActualizarAsync(
            idPedido,
            cancellationToken);

        if (pedido is null)
        {
            return new ResultadoEntregaPedido(ResultadoEntregarPedido.PedidoNoEncontrado);
        }

        string estadoAnterior;

        if (request.EsDeliveryExterno)
        {
            if (pedido.Estado != "listo")
            {
                return new ResultadoEntregaPedido(ResultadoEntregarPedido.TransicionInvalida);
            }

            estadoAnterior = "listo";
            pedido.TieneDomicilioEspecial = true;
        }
        else
        {
            if (pedido.Estado != "despachado")
            {
                return new ResultadoEntregaPedido(ResultadoEntregarPedido.TransicionInvalida);
            }

            estadoAnterior = "despachado";
        }

        Guid? idVendedor = null;
        Guid? idAdministrador = null;

        if (tipoAcceso == "tienda")
        {
            if (request.IdVendedor is null || request.IdVendedor.Value == Guid.Empty)
            {
                return new ResultadoEntregaPedido(ResultadoEntregarPedido.VendedorObligatorio);
            }

            if (!await _repository.ExisteVendedorActivoAsync(
                    request.IdVendedor.Value,
                    cancellationToken))
            {
                return new ResultadoEntregaPedido(ResultadoEntregarPedido.VendedorNoExiste);
            }

            idVendedor = request.IdVendedor.Value;
        }
        else
        {
            idAdministrador = idUsuario;
        }

        var fechaEntregaReal = DateTimeOffset.UtcNow;

        var historial = new PedidoHistorial
        {
            IdPedidoHistorial = Guid.NewGuid(),
            IdPedido = pedido.IdPedido,
            EstadoAnterior = estadoAnterior,
            EstadoNuevo = "entregado",
            IdVendedor = idVendedor,
            IdPersonalTaller = null,
            IdAdministrador = idAdministrador,
            FechaCambio = fechaEntregaReal
        };

        pedido.Estado = "entregado";
        pedido.FechaEntregaReal = fechaEntregaReal;

        await _repository.GuardarCambioAsync(pedido, historial, cancellationToken);

        return new ResultadoEntregaPedido(
            ResultadoEntregarPedido.Entregado,
            new PedidoEntregadoResponse
            {
                IdPedido = pedido.IdPedido,
                Estado = pedido.Estado,
                FechaEntregaReal = pedido.FechaEntregaReal
            });
    }

    public async Task<ResultadoTraslado> ObtenerTrasladoAsync(
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        string? estado,
        string? buscar,
        CancellationToken cancellationToken)
    {
        string? estadoNormalizado = null;

        if (!string.IsNullOrWhiteSpace(estado))
        {
            estadoNormalizado = estado.Trim().ToLowerInvariant();

            if (estadoNormalizado is not ("pendiente" or "listo" or "despachado"))
            {
                return new ResultadoTraslado(ResultadoObtenerTraslado.EstadoInvalido);
            }
        }

        if (fechaInicio.HasValue && fechaFin.HasValue && fechaInicio.Value > fechaFin.Value)
        {
            return new ResultadoTraslado(ResultadoObtenerTraslado.FechasInvalidas);
        }

        var pedidos = await _repository.ObtenerTrasladoAsync(
            fechaInicio, fechaFin, estadoNormalizado, buscar, cancellationToken);

        return new ResultadoTraslado(ResultadoObtenerTraslado.Correcto, pedidos);
    }

    public async Task<PedidoTrasladoDetalleResponse?> ObtenerTrasladoPorIdAsync(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        return await _repository.ObtenerTrasladoPorIdAsync(idPedido, cancellationToken);
    }

    public async Task<List<PedidoTrasladoDetalleResponse>> ObtenerTrasladoPorIdsAsync(
        List<Guid> idPedidos,
        CancellationToken cancellationToken)
    {
        return await _repository.ObtenerTrasladoPorIdsAsync(idPedidos, cancellationToken);
    }

    public async Task<string> ObtenerNombreChoferAsync(
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        if (tipoAcceso != "chofer")
        {
            return "Administrador";
        }

        string? nombre = await _repository.ObtenerNombrePersonalTallerAsync(
            idUsuario, cancellationToken);

        return string.IsNullOrWhiteSpace(nombre) ? "—" : nombre;
    }

    public async Task<ResultadoActualizacionTraslado> ActualizarEstadoTrasladoAsync(
        List<Guid> idPedidos,
        string estadoDestino,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        string destino = estadoDestino?.Trim().ToLowerInvariant() ?? string.Empty;

        if (destino is not ("listo" or "despachado"))
        {
            return new ResultadoActualizacionTraslado(
                ResultadoActualizarTraslado.EstadoInvalido);
        }

        if (idPedidos is null || idPedidos.Count == 0)
        {
            return new ResultadoActualizacionTraslado(
                ResultadoActualizarTraslado.SeleccionVacia);
        }

        var respuesta = await _repository.ActualizarEstadoTrasladoAsync(
            idPedidos, destino, tipoAcceso, idUsuario, cancellationToken);

        if (respuesta.ConflictoConcurrente)
        {
            return new ResultadoActualizacionTraslado(
                ResultadoActualizarTraslado.ConflictoConcurrente);
        }

        return new ResultadoActualizacionTraslado(
            ResultadoActualizarTraslado.Correcto, respuesta);
    }

    private static DateOnly? ResolverFecha(string? fecha)
    {
        string filtro = fecha?.Trim().ToLowerInvariant() ?? string.Empty;

        var ahoraLima = TimeZoneInfo.ConvertTime(DateTime.UtcNow, ObtenerZonaHorariaLima());

        return filtro switch
        {
            "hoy" => DateOnly.FromDateTime(ahoraLima),
            "manana" => DateOnly.FromDateTime(ahoraLima.AddDays(1)),
            _ => null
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
}

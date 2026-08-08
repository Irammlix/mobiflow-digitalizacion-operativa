using System.Data;
using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Features.Taller.Dtos;
using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Shared;
using MobiFlow.Api.Shared.Models;
using Npgsql;

namespace MobiFlow.Api.Features.Taller;

public sealed record ResultadoDespachoDb(
    bool ConflictoConcurrente,
    int CantidadDespachada = 0);

public class PedidoRepository
{
    private readonly AppDbContext _context;

    public PedidoRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<PedidoFabricacionResponse>> ObtenerFabricacionAsync(
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        string? estadoFabricacion,
        CancellationToken cancellationToken)
    {
        bool soloPendientes = estadoFabricacion == "pendiente";
        string? estadoExacto = estadoFabricacion is null or "pendiente" ? null : estadoFabricacion;

        var pedidos = await (
            from p in _context.Pedidos.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            where p.Estado != "entregado" &&
                  (fechaInicio == null || p.FechaEntregaComprometida >= fechaInicio.Value) &&
                  (fechaFin == null || p.FechaEntregaComprometida <= fechaFin.Value) &&
                  (!soloPendientes || p.EstadoFabricacion == null || p.EstadoFabricacion == "pendiente") &&
                  (estadoExacto == null || p.EstadoFabricacion == estadoExacto) &&
                  _context.DetallesVenta.Any(d =>
                      d.IdVenta == v.IdVenta &&
                      d.TipoItem == "mueble_personalizado")
            orderby p.FechaEntregaComprometida, v.FechaRegistro
            select new PedidoFabricacionResponse
            {
                IdPedido = p.IdPedido,
                NumeroPedido = "PED-" + p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
                IdVenta = v.IdVenta,
                NombreCliente = cl.Nombre,
                NumeroDocumento = cl.NumeroDocumento,
                FechaEntregaComprometida = p.FechaEntregaComprometida,
                Estado = p.Estado,
                EstadoFabricacion = p.EstadoFabricacion,
                EsCorporativo = cl.TipoCliente == "corporativo"
            })
            .ToListAsync(cancellationToken);

        await RellenarMueblesAsync(pedidos, cancellationToken);

        return pedidos;
    }

    public async Task<PedidoFabricacionResponse?> ObtenerFabricacionPorIdAsync(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        var pedido = await (
            from p in _context.Pedidos.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            where p.IdPedido == idPedido &&
                  p.Estado != "entregado" &&
                  _context.DetallesVenta.Any(d =>
                      d.IdVenta == v.IdVenta &&
                      d.TipoItem == "mueble_personalizado")
            select new PedidoFabricacionResponse
            {
                IdPedido = p.IdPedido,
                NumeroPedido = "PED-" + p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
                IdVenta = v.IdVenta,
                NombreCliente = cl.Nombre,
                NumeroDocumento = cl.NumeroDocumento,
                FechaEntregaComprometida = p.FechaEntregaComprometida,
                Estado = p.Estado,
                EstadoFabricacion = p.EstadoFabricacion,
                EsCorporativo = cl.TipoCliente == "corporativo"
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (pedido is null)
        {
            return null;
        }

        var unSolo = new List<PedidoFabricacionResponse> { pedido };
        await RellenarMueblesAsync(unSolo, cancellationToken);

        return pedido;
    }

    public async Task<List<PedidoFabricacionResponse>> ObtenerFabricacionPorIdsAsync(
        List<Guid> idPedidos,
        CancellationToken cancellationToken)
    {
        if (idPedidos.Count == 0)
        {
            return new List<PedidoFabricacionResponse>();
        }

        var pedidos = await (
            from p in _context.Pedidos.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            where idPedidos.Contains(p.IdPedido) &&
                  p.Estado != "entregado" &&
                  _context.DetallesVenta.Any(d =>
                      d.IdVenta == v.IdVenta &&
                      d.TipoItem == "mueble_personalizado")
            orderby p.FechaEntregaComprometida
            select new PedidoFabricacionResponse
            {
                IdPedido = p.IdPedido,
                NumeroPedido = "PED-" + p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
                IdVenta = v.IdVenta,
                NombreCliente = cl.Nombre,
                NumeroDocumento = cl.NumeroDocumento,
                FechaEntregaComprometida = p.FechaEntregaComprometida,
                Estado = p.Estado,
                EstadoFabricacion = p.EstadoFabricacion,
                EsCorporativo = cl.TipoCliente == "corporativo"
            })
            .ToListAsync(cancellationToken);

        await RellenarMueblesAsync(pedidos, cancellationToken);

        return pedidos;
    }

    public async Task<string?> ObtenerNombrePersonalTallerAsync(
        Guid idPersonalTaller,
        CancellationToken cancellationToken)
    {
        var persona = await _context.PersonalTaller
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.IdPersonalTaller == idPersonalTaller, cancellationToken);

        if (persona is null)
        {
            return null;
        }

        return $"{persona.Nombres} {persona.Apellidos}".Trim();
    }

    private async Task RellenarMueblesAsync(
        List<PedidoFabricacionResponse> pedidos,
        CancellationToken cancellationToken)
    {
        if (pedidos.Count == 0)
        {
            return;
        }

        var idsVentas = pedidos.Select(p => p.IdVenta).ToList();

        var mueblesPorVenta = await (
            from d in _context.DetallesVenta.AsNoTracking()
            where d.TipoItem == "mueble_personalizado" &&
                  idsVentas.Contains(d.IdVenta)
            select new
            {
                d.IdVenta,
                d.IdDetalleVenta,
                d.ModeloNombreLibre,
                d.Cantidad,
                d.Especificaciones,
                d.Medidas,
                d.Material,
                d.Color,
                d.DetalleAdicional
            })
            .ToListAsync(cancellationToken);

        var grupos = mueblesPorVenta
            .GroupBy(m => m.IdVenta)
            .ToDictionary(
                g => g.Key,
                g => g
                    .Select(m => new MuebleFabricacionResponse
                    {
                        IdDetalleVenta = m.IdDetalleVenta,
                        NombreMueble = m.ModeloNombreLibre ?? "Mueble personalizado",
                        Cantidad = m.Cantidad,
                        Especificaciones = m.Especificaciones,
                        Medidas = m.Medidas,
                        Material = m.Material,
                        Color = m.Color,
                        DetalleAdicional = m.DetalleAdicional
                    })
                    .ToList());

        foreach (var pedido in pedidos)
        {
            if (grupos.TryGetValue(pedido.IdVenta, out var muebles))
            {
                pedido.Muebles = muebles;
            }
        }
    }

    public async Task<List<PedidoTrasladoResponse>> ObtenerTrasladoAsync(
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        string? estado,
        string? buscar,
        CancellationToken cancellationToken)
    {
        string? termino = string.IsNullOrWhiteSpace(buscar) ? null : buscar.Trim();
        DateOnly hoy = ObtenerHoyLima();

        var estadosVisibles = new[] { "pendiente", "listo", "despachado" };

        var proyeccion =
            from p in _context.Pedidos.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            where estadosVisibles.Contains(p.Estado) &&
                  (estado == null || p.Estado == estado) &&
                  (fechaInicio == null || p.FechaEntregaComprometida >= fechaInicio.Value) &&
                  (fechaFin == null || p.FechaEntregaComprometida <= fechaFin.Value) &&
                  (termino == null ||
                   EF.Functions.ILike(v.NumeroInterno, $"%{termino}%") ||
                   EF.Functions.ILike(cl.Nombre, $"%{termino}%") ||
                   EF.Functions.ILike(cl.NumeroDocumento ?? "", $"%{termino}%") ||
                   EF.Functions.ILike(
                       "PED-" + p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
                       $"%{termino.ToUpperInvariant()}%"))
            select new PedidoTrasladoResponse
            {
                IdPedido = p.IdPedido,
                NumeroPedido = "PED-" + p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
                IdVenta = v.IdVenta,
                NombreCliente = cl.Nombre,
                NumeroDocumento = cl.NumeroDocumento,
                FechaEntregaComprometida = p.FechaEntregaComprometida,
                Estado = p.Estado,
                EstadoFabricacion = p.EstadoFabricacion,
                TieneMuebles = _context.DetallesVenta
                    .Any(d => d.IdVenta == v.IdVenta && d.TipoItem == "mueble_personalizado"),
                PuedePrepararse = p.Estado == "pendiente" &&
                    _context.DetallesVenta.Any(d => d.IdVenta == v.IdVenta && d.TipoItem == "catalogo") &&
                    (!_context.DetallesVenta.Any(d =>
                        d.IdVenta == v.IdVenta && d.TipoItem == "mueble_personalizado") ||
                     p.EstadoFabricacion == "terminado")
            };

        // Orden: 1) atrasados (fecha < hoy), 2) entrega más cercana, 3) más lejana.
        var pedidos = await proyeccion
            .OrderBy(x => x.FechaEntregaComprometida >= hoy)
            .ThenBy(x => x.FechaEntregaComprometida)
            .ToListAsync(cancellationToken);

        await RellenarResumenProductosAsync(pedidos, cancellationToken);

        return pedidos;
    }

    public async Task<PedidoTrasladoDetalleResponse?> ObtenerTrasladoPorIdAsync(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        var pedidos = await ObtenerTrasladoPorIdsAsync(
            new List<Guid> { idPedido },
            cancellationToken);

        return pedidos.FirstOrDefault(p => p.IdPedido == idPedido);
    }

    public async Task<List<PedidoTrasladoDetalleResponse>> ObtenerTrasladoPorIdsAsync(
        List<Guid> idPedidos,
        CancellationToken cancellationToken)
    {
        if (idPedidos.Count == 0)
        {
            return new List<PedidoTrasladoDetalleResponse>();
        }

        var pedidos = await (
            from p in _context.Pedidos.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            where idPedidos.Contains(p.IdPedido) &&
                  p.Estado != "entregado"
            select new PedidoTrasladoDetalleResponse
            {
                IdPedido = p.IdPedido,
                NumeroPedido = "PED-" + p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
                IdVenta = v.IdVenta,
                NombreCliente = cl.Nombre,
                NumeroDocumento = cl.NumeroDocumento,
                Celular = cl.Celular,
                FechaEntregaComprometida = p.FechaEntregaComprometida,
                Estado = p.Estado,
                EstadoFabricacion = p.EstadoFabricacion,
                TieneMuebles = _context.DetallesVenta
                    .Any(d => d.IdVenta == v.IdVenta && d.TipoItem == "mueble_personalizado"),
                PuedePrepararse = p.Estado == "pendiente" &&
                    _context.DetallesVenta.Any(d => d.IdVenta == v.IdVenta && d.TipoItem == "catalogo") &&
                    (!_context.DetallesVenta.Any(d =>
                        d.IdVenta == v.IdVenta && d.TipoItem == "mueble_personalizado") ||
                     p.EstadoFabricacion == "terminado")
            })
            .ToListAsync(cancellationToken);

        if (pedidos.Count == 0)
        {
            return pedidos;
        }

        await RellenarProductosTrasladoAsync(pedidos, cancellationToken);

        return pedidos;
    }

    private async Task RellenarResumenProductosAsync(
        List<PedidoTrasladoResponse> pedidos,
        CancellationToken cancellationToken)
    {
        if (pedidos.Count == 0)
        {
            return;
        }

        var idsVentas = pedidos.Select(p => p.IdVenta).ToList();

        var productos = await (
            from d in _context.DetallesVenta.AsNoTracking()
            join s in _context.Sillas.AsNoTracking() on d.IdSilla equals (Guid?)s.IdSilla into sillaJoin
            from s in sillaJoin.DefaultIfEmpty()
            where idsVentas.Contains(d.IdVenta)
            select new
            {
                d.IdVenta,
                d.TipoItem,
                d.Cantidad,
                ModeloONombre = d.TipoItem == "mueble_personalizado"
                    ? d.ModeloNombreLibre
                    : s.Modelo,
                d.Color
            })
            .ToListAsync(cancellationToken);

        var grupos = productos
            .GroupBy(x => x.IdVenta)
            .ToDictionary(g => g.Key, g => g.ToList());

        foreach (var pedido in pedidos)
        {
            if (!grupos.TryGetValue(pedido.IdVenta, out var lista))
            {
                continue;
            }

            pedido.CantidadSillas = lista
                .Where(x => x.TipoItem == "catalogo")
                .Sum(x => x.Cantidad);
            pedido.CantidadMuebles = lista
                .Where(x => x.TipoItem == "mueble_personalizado")
                .Sum(x => x.Cantidad);
            pedido.ResumenProductos = lista
                .Select(x => new ResumenProductoTrasladoResponse
                {
                    TipoItem = x.TipoItem,
                    Cantidad = x.Cantidad,
                    ModeloONombre = x.ModeloONombre,
                    Color = x.Color
                })
                .ToList();
        }
    }

    private async Task RellenarProductosTrasladoAsync(
        List<PedidoTrasladoDetalleResponse> pedidos,
        CancellationToken cancellationToken)
    {
        if (pedidos.Count == 0)
        {
            return;
        }

        var idsVentas = pedidos.Select(p => p.IdVenta).ToList();

        var productos = await (
            from d in _context.DetallesVenta.AsNoTracking()
            join s in _context.Sillas.AsNoTracking() on d.IdSilla equals (Guid?)s.IdSilla into sillaJoin
            from s in sillaJoin.DefaultIfEmpty()
            where idsVentas.Contains(d.IdVenta)
            select new
            {
                d.IdVenta,
                d.IdDetalleVenta,
                d.TipoItem,
                d.Cantidad,
                ModeloSilla = s.Modelo,
                d.CategoriaLibre,
                d.ModeloNombreLibre,
                d.Especificaciones,
                d.Medidas,
                d.Material,
                d.Color,
                d.DetalleAdicional
            })
            .ToListAsync(cancellationToken);

        var grupos = productos
            .GroupBy(x => x.IdVenta)
            .ToDictionary(
                g => g.Key,
                g => g
                    .Select(x => new ProductoTrasladoResponse
                    {
                        IdDetalleVenta = x.IdDetalleVenta,
                        TipoItem = x.TipoItem,
                        Cantidad = x.Cantidad,
                        ModeloSilla = x.ModeloSilla,
                        CategoriaLibre = x.CategoriaLibre,
                        NombreMueble = x.ModeloNombreLibre,
                        Especificaciones = x.Especificaciones,
                        Medidas = x.Medidas,
                        Material = x.Material,
                        Color = x.Color,
                        DetalleAdicional = x.DetalleAdicional
                    })
                    .ToList());

        foreach (var pedido in pedidos)
        {
            if (grupos.TryGetValue(pedido.IdVenta, out var prods))
            {
                pedido.Productos = prods;
            }
        }
    }

    public async Task<ActualizarEstadoTrasladoResponse> ActualizarEstadoTrasladoAsync(
        List<Guid> idPedidos,
        string estadoDestino,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        var respuesta = new ActualizarEstadoTrasladoResponse();
        var idsUnicos = idPedidos.Distinct().ToList();

        if (idsUnicos.Count == 0)
        {
            return respuesta;
        }

        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable,
            cancellationToken);

        try
        {
            var pedidos = await _context.Pedidos
                .Where(p => idsUnicos.Contains(p.IdPedido))
                .ToListAsync(cancellationToken);

            var idsVentas = pedidos.Select(p => p.IdVenta).ToList();

            var detallesPorVenta = (await _context.DetallesVenta
                    .AsNoTracking()
                    .Where(d => idsVentas.Contains(d.IdVenta))
                    .Select(d => new { d.IdVenta, d.TipoItem })
                    .ToListAsync(cancellationToken))
                .GroupBy(d => d.IdVenta)
                .ToDictionary(g => g.Key, g => g.Select(x => x.TipoItem).ToList());

            var fechaCambio = DateTimeOffset.UtcNow;

            foreach (var id in idsUnicos)
            {
                var pedido = pedidos.FirstOrDefault(p => p.IdPedido == id);

                if (pedido is null)
                {
                    respuesta.Omitidos.Add(new PedidoTrasladoOmitidoResponse
                    {
                        IdPedido = id,
                        Motivo = "no_encontrado"
                    });
                    continue;
                }

                if (estadoDestino == "listo")
                {
                    if (pedido.Estado == "listo")
                    {
                        respuesta.Omitidos.Add(new PedidoTrasladoOmitidoResponse
                        {
                            IdPedido = id,
                            Motivo = "ya_listo"
                        });
                        continue;
                    }

                    if (pedido.Estado != "pendiente")
                    {
                        respuesta.Omitidos.Add(new PedidoTrasladoOmitidoResponse
                        {
                            IdPedido = id,
                            Motivo = "transicion_no_permitida"
                        });
                        continue;
                    }

                    detallesPorVenta.TryGetValue(pedido.IdVenta, out var tipos);
                    bool tieneSillas = tipos?.Contains("catalogo") == true;
                    bool tieneMuebles = tipos?.Contains("mueble_personalizado") == true;

                    if (!tieneSillas)
                    {
                        respuesta.Omitidos.Add(new PedidoTrasladoOmitidoResponse
                        {
                            IdPedido = id,
                            Motivo = "sin_sillas"
                        });
                        continue;
                    }

                    if (tieneMuebles && pedido.EstadoFabricacion != "terminado")
                    {
                        respuesta.Omitidos.Add(new PedidoTrasladoOmitidoResponse
                        {
                            IdPedido = id,
                            Motivo = "fabricacion_pendiente"
                        });
                        continue;
                    }

                    pedido.Estado = "listo";

                    _context.PedidosHistorial.Add(new PedidoHistorial
                    {
                        IdPedidoHistorial = Guid.NewGuid(),
                        IdPedido = pedido.IdPedido,
                        EstadoAnterior = "pendiente",
                        EstadoNuevo = "listo",
                        IdVendedor = null,
                        IdPersonalTaller = tipoAcceso == "chofer" ? idUsuario : null,
                        IdAdministrador = tipoAcceso == "administrador" ? idUsuario : null,
                        FechaCambio = fechaCambio
                    });

                    respuesta.Actualizados.Add(new PedidoTrasladoActualizadoResponse
                    {
                        IdPedido = id,
                        Estado = "listo"
                    });
                }
                else
                {
                    if (pedido.Estado == "despachado")
                    {
                        respuesta.Omitidos.Add(new PedidoTrasladoOmitidoResponse
                        {
                            IdPedido = id,
                            Motivo = "ya_despachado"
                        });
                        continue;
                    }

                    if (pedido.Estado != "listo")
                    {
                        respuesta.Omitidos.Add(new PedidoTrasladoOmitidoResponse
                        {
                            IdPedido = id,
                            Motivo = "solo_desde_listo"
                        });
                        continue;
                    }

                    pedido.Estado = "despachado";
                    pedido.FechaDespacho = fechaCambio;

                    _context.PedidosHistorial.Add(new PedidoHistorial
                    {
                        IdPedidoHistorial = Guid.NewGuid(),
                        IdPedido = pedido.IdPedido,
                        EstadoAnterior = "listo",
                        EstadoNuevo = "despachado",
                        IdVendedor = null,
                        IdPersonalTaller = tipoAcceso == "chofer" ? idUsuario : null,
                        IdAdministrador = tipoAcceso == "administrador" ? idUsuario : null,
                        FechaCambio = fechaCambio
                    });

                    respuesta.Actualizados.Add(new PedidoTrasladoActualizadoResponse
                    {
                        IdPedido = id,
                        Estado = "despachado"
                    });
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            return respuesta;
        }
        catch (PostgresException ex) when (ex.SqlState is "40001" or "40P01")
        {
            await transaction.RollbackAsync(cancellationToken);
            respuesta.ConflictoConcurrente = true;
            return respuesta;
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private static DateOnly ObtenerHoyLima()
    {
        TimeZoneInfo zonaLima;
        try
        {
            zonaLima = TimeZoneInfo.FindSystemTimeZoneById("America/Lima");
        }
        catch (TimeZoneNotFoundException)
        {
            zonaLima = TimeZoneInfo.FindSystemTimeZoneById("SA Pacific Standard Time");
        }

        return DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, zonaLima));
    }

    public async Task<Pedido?> ObtenerPedidoParaActualizarAsync(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        return await _context.Pedidos
            .FirstOrDefaultAsync(p => p.IdPedido == idPedido, cancellationToken);
    }

    public async Task<PedidosPaginadosResponse> ListarAsync(
        string? grupoEstado,
        string? estadoPago,
        string? buscar,
        DateTimeOffset? inicioUtc,
        DateTimeOffset? finUtc,
        int pagina,
        int tamanoPagina,
        CancellationToken cancellationToken)
    {
        string? termino = string.IsNullOrWhiteSpace(buscar) ? null : buscar.Trim();

        var query =
            from p in _context.Pedidos.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            select new { p, v, cl };

        // Grupos de estado: pendientes agrupa todo lo aún no entregado;
        // en_proceso los que están activos; finalizados los ya entregados.
        if (grupoEstado == "finalizados")
        {
            query = query.Where(x => x.p.Estado == "entregado");
        }
        else if (grupoEstado == "en_proceso")
        {
            query = query.Where(x =>
                x.p.Estado == "en_fabricacion" ||
                x.p.Estado == "listo" ||
                x.p.Estado == "despachado");
        }
        else if (grupoEstado == "pendientes")
        {
            query = query.Where(x => x.p.Estado != "entregado");
        }

        if (inicioUtc.HasValue && finUtc.HasValue)
        {
            query = query.Where(x =>
                x.v.FechaRegistro >= inicioUtc.Value &&
                x.v.FechaRegistro < finUtc.Value);
        }

        // Estado de pago derivado de los pagos acumulados de la venta.
        // Una venta sin pagos (SUM nulo) cae en pago_parcial.
        if (estadoPago == "pago_parcial")
        {
            query = query.Where(x =>
                (_context.PagosVenta
                    .Where(pg => pg.IdVenta == x.v.IdVenta)
                    .Sum(pg => (decimal?)pg.Monto) ?? 0m) < x.v.MontoTotal);
        }
        else if (estadoPago == "pagado")
        {
            query = query.Where(x =>
                (_context.PagosVenta
                    .Where(pg => pg.IdVenta == x.v.IdVenta)
                    .Sum(pg => (decimal?)pg.Monto) ?? 0m) >= x.v.MontoTotal);
        }

        if (termino is not null)
        {
            query = query.Where(x =>
                EF.Functions.ILike(x.v.NumeroInterno, $"%{termino}%") ||
                EF.Functions.ILike(x.cl.Nombre, $"%{termino}%") ||
                EF.Functions.ILike(x.cl.NumeroDocumento ?? "", $"%{termino}%") ||
                EF.Functions.ILike(
                    "PED-" + x.p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
                    $"%{termino.ToUpperInvariant()}%"));
        }

        int totalRegistros = await query.CountAsync(cancellationToken);

        int totalPaginas = tamanoPagina > 0
            ? (int)Math.Ceiling(totalRegistros / (double)tamanoPagina)
            : 0;

        // La proyección al DTO es una traducción pura de columnas; se ordena
        // después sobre propiedades que mapean a columnas reales.
        var proyeccion = query.Select(x => new PedidoListaResponse
        {
            IdPedido = x.p.IdPedido,
            NumeroPedido = "PED-" + x.p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
            IdVenta = x.v.IdVenta,
            NumeroInterno = x.v.NumeroInterno,
            NombreCliente = x.cl.Nombre,
            NumeroDocumento = x.cl.NumeroDocumento,
            EsClienteGenerico = x.cl.EsGenerico,
            FechaEntregaComprometida = x.p.FechaEntregaComprometida,
            FechaEntregaReal = x.p.FechaEntregaReal,
            Estado = x.p.Estado,
            EstadoFabricacion = x.p.EstadoFabricacion,
            MontoTotal = x.v.MontoTotal,
            TotalPagado = _context.PagosVenta
                .Where(pg => pg.IdVenta == x.v.IdVenta)
                .Sum(pg => (decimal?)pg.Monto) ?? 0m
        });

        // Pedidos no entregados: fecha comprometida ascendente.
        // Finalizados: fecha de entrega real descendente.
        IQueryable<PedidoListaResponse> ordenada = grupoEstado == "finalizados"
            ? proyeccion.OrderByDescending(x => x.FechaEntregaReal)
            : proyeccion.OrderBy(x => x.FechaEntregaComprometida);

        var pedidos = await ordenada
            .Skip((pagina - 1) * tamanoPagina)
            .Take(tamanoPagina)
            .ToListAsync(cancellationToken);

        foreach (var pedido in pedidos)
        {
            pedido.SaldoPendiente = Math.Max(0m, pedido.MontoTotal - pedido.TotalPagado);
            pedido.EstadoPago = pedido.TotalPagado >= pedido.MontoTotal
                ? "pagado"
                : "pago_parcial";
        }

        return new PedidosPaginadosResponse
        {
            Pagina = pagina,
            TamanoPagina = tamanoPagina,
            TotalRegistros = totalRegistros,
            TotalPaginas = totalPaginas,
            Pedidos = pedidos
        };
    }

    /// <summary>
    /// Listado para el perfil Tienda: filtra por fecha de entrega comprometida
    /// (no por fecha de registro como el listado del admin). En modo "hoy"
    /// incluye los atrasados aún no entregados y las entregas de hoy. Los
    /// atrasados se ordenan primero, luego la fecha de entrega más cercana.
    /// </summary>
    public async Task<List<PedidoListaResponse>> ListarParaTiendaAsync(
        string? modoFecha,
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        string? estadoPago,
        CancellationToken cancellationToken)
    {
        DateOnly hoy = ObtenerHoyLima();

        var query =
            from p in _context.Pedidos.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            select new { p, v, cl };

        if (modoFecha == "rango")
        {
            if (fechaFin.HasValue)
            {
                query = query.Where(x =>
                    x.p.FechaEntregaComprometida >= fechaInicio!.Value &&
                    x.p.FechaEntregaComprometida <= fechaFin.Value);
            }
            else
            {
                // Solo Desde: se consulta un único día.
                query = query.Where(x => x.p.FechaEntregaComprometida == fechaInicio!.Value);
            }
        }
        else
        {
            // "hoy": atrasados no entregados + fecha de hoy.
            query = query.Where(x =>
                (x.p.FechaEntregaComprometida < hoy && x.p.Estado != "entregado") ||
                x.p.FechaEntregaComprometida == hoy);
        }

        // Estado de pago derivado de los pagos acumulados de la venta.
        if (estadoPago == "pago_parcial")
        {
            query = query.Where(x =>
                (_context.PagosVenta
                    .Where(pg => pg.IdVenta == x.v.IdVenta)
                    .Sum(pg => (decimal?)pg.Monto) ?? 0m) < x.v.MontoTotal);
        }
        else if (estadoPago == "pagado")
        {
            query = query.Where(x =>
                (_context.PagosVenta
                    .Where(pg => pg.IdVenta == x.v.IdVenta)
                    .Sum(pg => (decimal?)pg.Monto) ?? 0m) >= x.v.MontoTotal);
        }

        var proyeccion = query.Select(x => new PedidoListaResponse
        {
            IdPedido = x.p.IdPedido,
            NumeroPedido = "PED-" + x.p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
            IdVenta = x.v.IdVenta,
            NumeroInterno = x.v.NumeroInterno,
            NombreCliente = x.cl.Nombre,
            NumeroDocumento = x.cl.NumeroDocumento,
            EsClienteGenerico = x.cl.EsGenerico,
            FechaEntregaComprometida = x.p.FechaEntregaComprometida,
            FechaEntregaReal = x.p.FechaEntregaReal,
            Estado = x.p.Estado,
            EstadoFabricacion = x.p.EstadoFabricacion,
            MontoTotal = x.v.MontoTotal,
            TotalPagado = _context.PagosVenta
                .Where(pg => pg.IdVenta == x.v.IdVenta)
                .Sum(pg => (decimal?)pg.Monto) ?? 0m
        });

        // Atrasados primero, luego la fecha de entrega más cercana.
        var ordenada = proyeccion
            .OrderBy(x => (x.FechaEntregaComprometida < hoy && x.Estado != "entregado") ? 0 : 1)
            .ThenBy(x => x.FechaEntregaComprometida);

        var pedidos = await ordenada.ToListAsync(cancellationToken);

        foreach (var pedido in pedidos)
        {
            pedido.SaldoPendiente = Math.Max(0m, pedido.MontoTotal - pedido.TotalPagado);
            pedido.EstadoPago = pedido.TotalPagado >= pedido.MontoTotal
                ? "pagado"
                : "pago_parcial";
        }

        return pedidos;
    }

    public async Task<PedidoDetalleResponse?> ObtenerDetalleAsync(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        var pedido = await (
            from p in _context.Pedidos.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            join vend in _context.Vendedores.AsNoTracking() on v.IdVendedor equals (Guid?)vend.IdVendedor into vendJoin
            from vend in vendJoin.DefaultIfEmpty()
            join adm in _context.Administradores.AsNoTracking() on v.IdAdministradorRegistra equals (Guid?)adm.IdAdministrador into admJoin
            from adm in admJoin.DefaultIfEmpty()
            where p.IdPedido == idPedido
            select new PedidoDetalleResponse
            {
                IdPedido = p.IdPedido,
                NumeroPedido = "PED-" + p.IdPedido.ToString()!.Substring(0, 8).ToUpper(),
                IdVenta = v.IdVenta,
                NumeroInterno = v.NumeroInterno,
                TipoComprobante = v.TipoComprobante,
                FechaRegistro = v.FechaRegistro,
                ModalidadEntrega = v.ModalidadEntrega,
                FechaEntregaComprometida = p.FechaEntregaComprometida,
                FechaEntregaReal = p.FechaEntregaReal,
                Estado = p.Estado,
                EstadoFabricacion = p.EstadoFabricacion,
                MontoTotal = v.MontoTotal,
                Cliente = new ClientePedidoDetalleResponse
                {
                    TipoDocumento = cl.TipoDocumento,
                    Nombre = cl.Nombre,
                    NumeroDocumento = cl.NumeroDocumento,
                    Celular = cl.Celular,
                    Correo = cl.Correo,
                    EsGenerico = cl.EsGenerico
                },
                Responsable = vend != null
                    ? new ResponsablePedidoDetalleResponse
                    {
                        NombreCompleto = vend.Nombres + " " + vend.Apellidos,
                        Tipo = "vendedor"
                    }
                    : adm != null
                        ? new ResponsablePedidoDetalleResponse
                        {
                            NombreCompleto = adm.Nombres + " " + adm.Apellidos,
                            Tipo = "administrador"
                        }
                        : null
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (pedido is null)
        {
            return null;
        }

        pedido.Detalles = await (
            from d in _context.DetallesVenta.AsNoTracking()
            join s in _context.Sillas.AsNoTracking() on d.IdSilla equals (Guid?)s.IdSilla into sillaJoin
            from s in sillaJoin.DefaultIfEmpty()
            join cat in _context.CategoriasSilla.AsNoTracking()
                on s.IdCategoriaSilla equals cat.IdCategoriaSilla into catJoin
            from cat in catJoin.DefaultIfEmpty()
            where d.IdVenta == pedido.IdVenta
            select new DetalleVentaResponse
            {
                IdDetalleVenta = d.IdDetalleVenta,
                TipoItem = d.TipoItem,
                IdSilla = d.IdSilla,
                ModeloSilla = s.Modelo,
                NombreCategoriaSilla = cat.Nombre,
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
            .ToListAsync(cancellationToken);

        pedido.Pagos = await (
            from pg in _context.PagosVenta.AsNoTracking()
            join vend in _context.Vendedores.AsNoTracking() on pg.IdVendedor equals (Guid?)vend.IdVendedor into vendJoin
            from vend in vendJoin.DefaultIfEmpty()
            join adm in _context.Administradores.AsNoTracking() on pg.IdAdministrador equals (Guid?)adm.IdAdministrador into admJoin
            from adm in admJoin.DefaultIfEmpty()
            where pg.IdVenta == pedido.IdVenta
            orderby pg.FechaRegistro
            select new PagoVentaDetalleResponse
            {
                IdPagoVenta = pg.IdPagoVenta,
                MetodoPago = pg.MetodoPago,
                Monto = pg.Monto,
                MontoRecibido = pg.MontoRecibido,
                Vuelto = pg.Vuelto,
                ReferenciaOperacion = pg.ReferenciaOperacion,
                FechaRegistro = pg.FechaRegistro,
                IdVendedor = pg.IdVendedor,
                IdAdministrador = pg.IdAdministrador,
                NombreResponsable = vend != null
                    ? vend.Nombres + " " + vend.Apellidos
                    : adm != null
                        ? adm.Nombres + " " + adm.Apellidos
                        : string.Empty,
                TipoResponsable = vend != null ? "vendedor" : "administrador"
            })
            .ToListAsync(cancellationToken);

        decimal totalPagado = pedido.Pagos.Sum(p => p.Monto);

        pedido.TotalPagado = totalPagado;
        pedido.SaldoPendiente = Math.Max(0m, pedido.MontoTotal - totalPagado);
        pedido.EstadoPago = pedido.TotalPagado >= pedido.MontoTotal
            ? "pagado"
            : "pago_parcial";

        pedido.Historial = await (
            from h in _context.PedidosHistorial.AsNoTracking()
            join vend in _context.Vendedores.AsNoTracking() on h.IdVendedor equals (Guid?)vend.IdVendedor into vendJoin
            from vend in vendJoin.DefaultIfEmpty()
            join pt in _context.PersonalTaller.AsNoTracking() on h.IdPersonalTaller equals (Guid?)pt.IdPersonalTaller into ptJoin
            from pt in ptJoin.DefaultIfEmpty()
            join adm in _context.Administradores.AsNoTracking() on h.IdAdministrador equals (Guid?)adm.IdAdministrador into admJoin
            from adm in admJoin.DefaultIfEmpty()
            where h.IdPedido == pedido.IdPedido
            orderby h.FechaCambio
            select new PedidoHistorialResponse
            {
                FechaCambio = h.FechaCambio,
                EstadoAnterior = h.EstadoAnterior,
                EstadoNuevo = h.EstadoNuevo,
                NombreResponsable = vend != null
                    ? vend.Nombres + " " + vend.Apellidos
                    : pt != null
                        ? pt.Nombres + " " + pt.Apellidos
                        : adm != null
                            ? adm.Nombres + " " + adm.Apellidos
                            : string.Empty,
                TipoResponsable = vend != null
                    ? "vendedor"
                    : pt != null
                        ? "personal_taller"
                        : "administrador"
            })
            .ToListAsync(cancellationToken);

        foreach (var historial in pedido.Historial)
        {
            historial.TipoCambio = historial.EstadoNuevo is "en_proceso" or "terminado"
                ? "fabricacion"
                : "estado";
        }

        return pedido;
    }

    public async Task<bool> TieneMueblePersonalizadoAsync(
        Guid idVenta,
        CancellationToken cancellationToken)
    {
        return await _context.DetallesVenta
            .AsNoTracking()
            .AnyAsync(d => d.IdVenta == idVenta &&
                           d.TipoItem == "mueble_personalizado", cancellationToken);
    }

    public async Task GuardarCambioAsync(
        Pedido pedido,
        PedidoHistorial historial,
        CancellationToken cancellationToken)
    {
        await using var transaction =
            await _context.Database.BeginTransactionAsync(cancellationToken);

        try
        {
            _context.PedidosHistorial.Add(historial);
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<bool> ExisteVendedorActivoAsync(
        Guid idVendedor,
        CancellationToken cancellationToken)
    {
        return await _context.Vendedores
            .AsNoTracking()
            .AnyAsync(v => v.IdVendedor == idVendedor && v.EsActivo, cancellationToken);
    }

    public async Task<List<PedidoDespachoResponse>> ObtenerDespachoAsync(
        DateOnly fecha,
        CancellationToken cancellationToken)
    {
        var pedidos = await (
            from p in _context.Pedidos.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            where p.Estado == "listo" && p.FechaEntregaComprometida == fecha
            orderby cl.Nombre
            select new PedidoDespachoResponse
            {
                IdPedido = p.IdPedido,
                IdVenta = v.IdVenta,
                NombreCliente = cl.Nombre,
                NumeroDocumento = cl.NumeroDocumento,
                FechaEntregaComprometida = p.FechaEntregaComprometida,
                Estado = p.Estado,
                TieneDomicilioEspecial = p.TieneDomicilioEspecial
            })
            .ToListAsync(cancellationToken);

        if (pedidos.Count == 0)
        {
            return pedidos;
        }

        var idsVentas = pedidos.Select(p => p.IdVenta).ToList();

        var productosPorVenta = await (
            from d in _context.DetallesVenta.AsNoTracking()
            join s in _context.Sillas.AsNoTracking() on d.IdSilla equals (Guid?)s.IdSilla into sillaJoin
            from s in sillaJoin.DefaultIfEmpty()
            where idsVentas.Contains(d.IdVenta)
            select new
            {
                d.IdVenta,
                d.IdDetalleVenta,
                d.TipoItem,
                d.Cantidad,
                ModeloSilla = s.Modelo,
                d.CategoriaLibre,
                d.ModeloNombreLibre,
                d.Medidas,
                d.Material,
                d.Color,
                d.DetalleAdicional
            })
            .ToListAsync(cancellationToken);

        var grupos = productosPorVenta
            .GroupBy(x => x.IdVenta)
            .ToDictionary(
                g => g.Key,
                g => g
                    .Select(x => new ProductoDespachoResponse
                    {
                        IdDetalleVenta = x.IdDetalleVenta,
                        TipoItem = x.TipoItem,
                        Cantidad = x.Cantidad,
                        ModeloSilla = x.ModeloSilla,
                        CategoriaLibre = x.CategoriaLibre,
                        ModeloNombreLibre = x.ModeloNombreLibre,
                        Medidas = x.Medidas,
                        Material = x.Material,
                        Color = x.Color,
                        DetalleAdicional = x.DetalleAdicional
                    })
                    .ToList());

        foreach (var pedido in pedidos)
        {
            if (grupos.TryGetValue(pedido.IdVenta, out var productos))
            {
                pedido.Productos = productos;
            }
        }

        return pedidos;
    }

    public async Task<ResultadoDespachoDb> DespacharAsync(
        DateOnly fecha,
        string tipoAcceso,
        Guid idUsuario,
        CancellationToken cancellationToken)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable,
            cancellationToken);

        try
        {
            var pedidos = await _context.Pedidos
                .Where(p => p.Estado == "listo" && p.FechaEntregaComprometida == fecha)
                .ToListAsync(cancellationToken);

            if (pedidos.Count == 0)
            {
                await transaction.CommitAsync(cancellationToken);
                return new ResultadoDespachoDb(ConflictoConcurrente: false, 0);
            }

            var fechaDespacho = DateTimeOffset.UtcNow;

            foreach (var pedido in pedidos)
            {
                pedido.Estado = "despachado";
                pedido.FechaDespacho = fechaDespacho;

                _context.PedidosHistorial.Add(new PedidoHistorial
                {
                    IdPedidoHistorial = Guid.NewGuid(),
                    IdPedido = pedido.IdPedido,
                    EstadoAnterior = "listo",
                    EstadoNuevo = "despachado",
                    IdVendedor = null,
                    IdPersonalTaller = tipoAcceso == "chofer" ? idUsuario : null,
                    IdAdministrador = tipoAcceso == "administrador" ? idUsuario : null,
                    FechaCambio = fechaDespacho
                });
            }

            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            return new ResultadoDespachoDb(ConflictoConcurrente: false, pedidos.Count);
        }
        catch (PostgresException ex) when (ex.SqlState is "40001" or "40P01")
        {
            await transaction.RollbackAsync(cancellationToken);
            return new ResultadoDespachoDb(ConflictoConcurrente: true, 0);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }
}

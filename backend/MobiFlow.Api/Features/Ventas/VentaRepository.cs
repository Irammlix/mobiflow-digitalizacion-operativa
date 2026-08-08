using System.Data;
using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Shared;
using MobiFlow.Api.Shared.Models;
using Npgsql;

namespace MobiFlow.Api.Features.Ventas;

public sealed record ResultadoGuardarVenta(bool CotizacionNoDisponible = false);

public sealed record SillaSnapshot(
    Guid IdSilla,
    string Modelo,
    string Color,
    string Especificaciones,
    string NombreCategoria);

public sealed record ResultadoRegistroPagoDb(
    bool VentaNoEncontrada = false,
    bool MontoExcedeSaldo = false,
    bool ConflictoConcurrente = false,
    PagoVenta? Pago = null,
    decimal TotalVenta = 0,
    decimal TotalPagado = 0);

public class VentaRepository
{
    private readonly AppDbContext _context;

    public VentaRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<Cliente?> ObtenerClienteAsync(
        Guid idCliente,
        CancellationToken cancellationToken)
    {
        return await _context.Clientes
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.IdCliente == idCliente, cancellationToken);
    }

    public async Task<bool> ExisteVendedorActivoAsync(
        Guid idVendedor,
        CancellationToken cancellationToken)
    {
        return await _context.Vendedores
            .AsNoTracking()
            .AnyAsync(v => v.IdVendedor == idVendedor && v.EsActivo, cancellationToken);
    }

    public async Task<bool> ExisteSillaActivaAsync(
        Guid idSilla,
        CancellationToken cancellationToken)
    {
        return await _context.Sillas
            .AsNoTracking()
            .AnyAsync(s => s.IdSilla == idSilla && s.EsActivo, cancellationToken);
    }

    public async Task<List<SillaSnapshot>> ObtenerSillasParaSnapshotAsync(
        List<Guid> idsSilla,
        CancellationToken cancellationToken)
    {
        if (idsSilla.Count == 0)
        {
            return new List<SillaSnapshot>();
        }

        return await (
            from s in _context.Sillas.AsNoTracking()
            join c in _context.CategoriasSilla.AsNoTracking()
                on s.IdCategoriaSilla equals c.IdCategoriaSilla
            where idsSilla.Contains(s.IdSilla)
            select new SillaSnapshot(
                s.IdSilla,
                s.Modelo,
                s.Color,
                s.Especificaciones,
                c.Nombre))
            .ToListAsync(cancellationToken);
    }

    public async Task<ResultadoGuardarVenta> GuardarVentaAsync(
        Venta venta,
        List<DetalleVenta> detalles,
        Pedido pedido,
        CancellationToken cancellationToken,
        Guid? idCotizacionOrigen = null,
        PagoVenta? pagoInicial = null,
        PedidoHistorial? historial = null)
    {
        await using var transaction =
            await _context.Database.BeginTransactionAsync(cancellationToken);

        try
        {
            if (idCotizacionOrigen.HasValue)
            {
                int filasReclamadas = await _context.Cotizaciones
                    .Where(c => c.IdCotizacion == idCotizacionOrigen.Value &&
                                c.Estado == "vigente")
                    .ExecuteUpdateAsync(
                        setters => setters.SetProperty(c => c.Estado, "convertida_venta"),
                        cancellationToken);

                if (filasReclamadas == 0)
                {
                    return new ResultadoGuardarVenta(CotizacionNoDisponible: true);
                }
            }

            // Numeración interna MobiFlow, generada de forma segura dentro de la
            // transacción mediante secuencias PostgreSQL (sin duplicados concurrentes).
            venta.NumeroInterno = await ObtenerNumeroInternoAsync(
                venta.TipoComprobante,
                cancellationToken);

            // Guardar la venta primero para que el id exista en la base.
            _context.Ventas.Add(venta);
            await _context.SaveChangesAsync(cancellationToken);

            // Asignar IdVenta al pago inicial y agregarlo si existe.
            if (pagoInicial is not null)
            {
                pagoInicial.IdVenta = venta.IdVenta;
                _context.PagosVenta.Add(pagoInicial);
            }

            // Guardar los detalles, el pedido y el historial una vez que la venta ya existe.
            _context.DetallesVenta.AddRange(detalles);
            _context.Pedidos.Add(pedido);
            if (historial is not null)
            {
                _context.PedidosHistorial.Add(historial);
            }
            await _context.SaveChangesAsync(cancellationToken);

            // Guardar el pago inicial dentro de la misma transacción.
            if (pagoInicial is not null)
            {
                await _context.SaveChangesAsync(cancellationToken);
            }

            await transaction.CommitAsync(cancellationToken);

            return new ResultadoGuardarVenta();
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private async Task<string> ObtenerNumeroInternoAsync(
        string tipoComprobante,
        CancellationToken cancellationToken)
    {
        bool esFactura = tipoComprobante == "factura";

        // EF Core envuelve la consulta como SELECT t."Value" FROM (…) AS t;
        // por eso la columna debe llamarse "Value".
        string sql = esFactura
            ? "SELECT nextval('venta_factura_numero_seq') AS \"Value\""
            : "SELECT nextval('venta_boleta_numero_seq') AS \"Value\"";

        long valor = await _context.Database
            .SqlQueryRaw<long>(sql)
            .SingleAsync(cancellationToken);

        string prefijo = esFactura ? "FA" : "BO";

        return $"{prefijo}-{valor:D6}";
    }

    public async Task<VentaDetalleResponse?> ObtenerPorIdAsync(
        Guid idVenta,
        CancellationToken cancellationToken)
    {
        var venta = await (
            from v in _context.Ventas.AsNoTracking()
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            join vend in _context.Vendedores.AsNoTracking() on v.IdVendedor equals (Guid?)vend.IdVendedor into vendJoin
            from vend in vendJoin.DefaultIfEmpty()
            join adm in _context.Administradores.AsNoTracking() on v.IdAdministradorRegistra equals (Guid?)adm.IdAdministrador into admJoin
            from adm in admJoin.DefaultIfEmpty()
            join p in _context.Pedidos.AsNoTracking() on v.IdVenta equals p.IdVenta into pedidoJoin
            from p in pedidoJoin.DefaultIfEmpty()
            where v.IdVenta == idVenta
            select new VentaDetalleResponse
            {
                IdVenta = v.IdVenta,
                TipoComprobante = v.TipoComprobante,
                EstadoComprobante = v.EstadoComprobante,
                NumeroInterno = v.NumeroInterno,
                NumeroComprobanteSunat = v.NumeroComprobanteSunat,
                FechaRegistro = v.FechaRegistro,
                FechaEntregaComprometida = v.FechaEntregaComprometida,
                ModalidadEntrega = v.ModalidadEntrega,
                MontoTotal = v.MontoTotal,
                Cliente = new ClienteVentaResponse
                {
                    IdCliente = cl.IdCliente,
                    TipoDocumento = cl.TipoDocumento,
                    NumeroDocumento = cl.NumeroDocumento,
                    Nombre = cl.Nombre,
                    EsGenerico = cl.EsGenerico
                },
                Vendedor = vend == null
                    ? null
                    : new VendedorVentaResponse
                    {
                        IdVendedor = vend.IdVendedor,
                        NombreCompleto = vend.Nombres + " " + vend.Apellidos
                    },
                Administrador = adm == null
                    ? null
                    : new AdministradorVentaResponse
                    {
                        IdAdministrador = adm.IdAdministrador,
                        NombreCompleto = adm.Nombres + " " + adm.Apellidos
                    },
                Pedido = p == null
                    ? new PedidoVentaResponse()
                    : new PedidoVentaResponse
                    {
                        IdPedido = p.IdPedido,
                        Estado = p.Estado,
                        EstadoFabricacion = p.EstadoFabricacion,
                        FechaEntregaComprometida = p.FechaEntregaComprometida
                    }
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (venta is null)
        {
            return null;
        }

        venta.Detalles = await (
            from d in _context.DetallesVenta.AsNoTracking()
            join s in _context.Sillas.AsNoTracking() on d.IdSilla equals (Guid?)s.IdSilla into sillaJoin
            from s in sillaJoin.DefaultIfEmpty()
            join cat in _context.CategoriasSilla.AsNoTracking()
                on s.IdCategoriaSilla equals cat.IdCategoriaSilla into catJoin
            from cat in catJoin.DefaultIfEmpty()
            where d.IdVenta == venta.IdVenta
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

        return venta;
    }

    public async Task<VentasPaginadasResponse> ListarAsync(
        List<string>? tiposComprobante,
        string? buscar,
        string? estadoPago,
        DateTimeOffset? inicioUtc,
        DateTimeOffset? finUtc,
        int pagina,
        int tamanoPagina,
        CancellationToken cancellationToken)
    {
        string? termino = string.IsNullOrWhiteSpace(buscar) ? null : buscar.Trim();

        var query =
            from v in _context.Ventas.AsNoTracking()
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            join vend in _context.Vendedores.AsNoTracking() on v.IdVendedor equals (Guid?)vend.IdVendedor into vendJoin
            from vend in vendJoin.DefaultIfEmpty()
            join adm in _context.Administradores.AsNoTracking() on v.IdAdministradorRegistra equals (Guid?)adm.IdAdministrador into admJoin
            from adm in admJoin.DefaultIfEmpty()
            join p in _context.Pedidos.AsNoTracking() on v.IdVenta equals p.IdVenta into pedidoJoin
            from p in pedidoJoin.DefaultIfEmpty()
            select new { v, cl, vend, adm, p };

        // "Boletas / Todas" se representa con más de un tipo de comprobante
        // (comprobante_interno, boleta); el resto usa un único valor.
        if (tiposComprobante is { Count: > 0 })
        {
            query = query.Where(x => tiposComprobante.Contains(x.v.TipoComprobante));
        }

        if (termino is not null)
        {
            query = query.Where(x =>
                EF.Functions.ILike(x.v.NumeroInterno, $"%{termino}%") ||
                EF.Functions.ILike(x.cl.Nombre, $"%{termino}%") ||
                EF.Functions.ILike(x.cl.NumeroDocumento ?? "", $"%{termino}%"));
        }

        if (inicioUtc.HasValue && finUtc.HasValue)
        {
            query = query.Where(x =>
                x.v.FechaRegistro >= inicioUtc.Value &&
                x.v.FechaRegistro < finUtc.Value);
        }

        // Reglas de estado de pago: totalPagado < montoTotal => pago_parcial;
        // totalPagado >= montoTotal => pagado. No se expone "pendiente" como
        // filtro, por lo que una venta sin pagos (SUM nulo) cae en pago_parcial.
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

        int totalRegistros = await query.CountAsync(cancellationToken);

        int totalPaginas = tamanoPagina > 0
            ? (int)Math.Ceiling(totalRegistros / (double)tamanoPagina)
            : 0;

        var ventas = await query
            .OrderByDescending(x => x.v.FechaRegistro)
            .Select(x => new VentaListaResponse
            {
                IdVenta = x.v.IdVenta,
                TipoComprobante = x.v.TipoComprobante,
                EstadoComprobante = x.v.EstadoComprobante,
                NumeroInterno = x.v.NumeroInterno,
                NumeroComprobanteSunat = x.v.NumeroComprobanteSunat,
                FechaRegistro = x.v.FechaRegistro,
                FechaEntregaComprometida = x.v.FechaEntregaComprometida,
                ModalidadEntrega = x.v.ModalidadEntrega,
                MontoTotal = x.v.MontoTotal,
                TotalPagado = _context.PagosVenta
                    .Where(pg => pg.IdVenta == x.v.IdVenta)
                    .Sum(pg => (decimal?)pg.Monto) ?? 0m,
                NombreCliente = x.cl.Nombre,
                NumeroDocumento = x.cl.NumeroDocumento,
                EsClienteGenerico = x.cl.EsGenerico,
                NombreVendedor = x.vend != null
                    ? x.vend.Nombres + " " + x.vend.Apellidos
                    : x.adm != null
                        ? x.adm.Nombres + " " + x.adm.Apellidos
                        : "",
                IdPedido = x.p == null ? null : x.p.IdPedido,
                EstadoPedido = x.p == null ? null : x.p.Estado
            })
            .Skip((pagina - 1) * tamanoPagina)
            .Take(tamanoPagina)
            .ToListAsync(cancellationToken);

        foreach (var venta in ventas)
        {
            venta.SaldoPendiente = Math.Max(0m, venta.MontoTotal - venta.TotalPagado);
            venta.EstadoPago = venta.TotalPagado >= venta.MontoTotal
                ? "pagado"
                : "pago_parcial";
        }

        return new VentasPaginadasResponse
        {
            Pagina = pagina,
            TamanoPagina = tamanoPagina,
            TotalRegistros = totalRegistros,
            TotalPaginas = totalPaginas,
            Ventas = ventas
        };
    }

    public async Task<ResultadoRegistroPagoDb> RegistrarPagoAsync(
        Guid idVenta,
        PagoVenta pago,
        CancellationToken cancellationToken)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable,
            cancellationToken);

        try
        {
            var totalVenta = await _context.Ventas
                .AsNoTracking()
                .Where(v => v.IdVenta == idVenta)
                .Select(v => (decimal?)v.MontoTotal)
                .SingleOrDefaultAsync(cancellationToken);

            if (totalVenta is null)
            {
                return new ResultadoRegistroPagoDb(VentaNoEncontrada: true);
            }

            decimal totalPagadoPrevio = await _context.PagosVenta
                .AsNoTracking()
                .Where(p => p.IdVenta == idVenta)
                .SumAsync(p => (decimal?)p.Monto, cancellationToken) ?? 0m;

            decimal saldoPendiente = totalVenta.Value - totalPagadoPrevio;

            if (pago.Monto > saldoPendiente)
            {
                return new ResultadoRegistroPagoDb(MontoExcedeSaldo: true);
            }

            _context.PagosVenta.Add(pago);
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            return new ResultadoRegistroPagoDb(
                VentaNoEncontrada: false,
                MontoExcedeSaldo: false,
                ConflictoConcurrente: false,
                Pago: pago,
                TotalVenta: totalVenta.Value,
                TotalPagado: totalPagadoPrevio + pago.Monto);
        }
        catch (PostgresException ex) when (ex.SqlState is "40001" or "40P01")
        {
            await transaction.RollbackAsync(cancellationToken);
            return new ResultadoRegistroPagoDb(ConflictoConcurrente: true);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<ResumenPagosVentaResponse?> ObtenerPagosAsync(
        Guid idVenta,
        CancellationToken cancellationToken)
    {
        var totalVenta = await _context.Ventas
            .AsNoTracking()
            .Where(v => v.IdVenta == idVenta)
            .Select(v => (decimal?)v.MontoTotal)
            .SingleOrDefaultAsync(cancellationToken);

        if (totalVenta is null)
        {
            return null;
        }

        var pagos = await (
            from p in _context.PagosVenta.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join vend in _context.Vendedores.AsNoTracking() on p.IdVendedor equals (Guid?)vend.IdVendedor into vendJoin
            from vend in vendJoin.DefaultIfEmpty()
            join adm in _context.Administradores.AsNoTracking() on p.IdAdministrador equals (Guid?)adm.IdAdministrador into admJoin
            from adm in admJoin.DefaultIfEmpty()
            where p.IdVenta == idVenta
            orderby p.FechaRegistro
            select new PagoVentaDetalleResponse
            {
                IdPagoVenta = p.IdPagoVenta,
                MetodoPago = p.MetodoPago,
                Monto = p.Monto,
                MontoRecibido = p.MontoRecibido,
                Vuelto = p.Vuelto,
                ReferenciaOperacion = p.ReferenciaOperacion,
                FechaRegistro = p.FechaRegistro,
                NumeroInterno = v.NumeroInterno,
                IdVendedor = p.IdVendedor,
                IdAdministrador = p.IdAdministrador,
                NombreResponsable = vend != null
                    ? vend.Nombres + " " + vend.Apellidos
                    : adm != null
                        ? adm.Nombres + " " + adm.Apellidos
                        : string.Empty,
                TipoResponsable = vend != null ? "vendedor" : "administrador"
            })
            .ToListAsync(cancellationToken);

        decimal totalPagado = pagos.Sum(p => p.Monto);

        decimal saldoPendiente = totalPagado >= totalVenta.Value
            ? 0m
            : totalVenta.Value - totalPagado;

        string estadoPago = totalPagado == 0
            ? "pendiente"
            : saldoPendiente > 0
                ? "pago_parcial"
                : "pagado";

        return new ResumenPagosVentaResponse
        {
            IdVenta = idVenta,
            TotalVenta = totalVenta.Value,
            TotalPagado = totalPagado,
            SaldoPendiente = saldoPendiente,
            EstadoPago = estadoPago,
            Pagos = pagos
        };
    }
}

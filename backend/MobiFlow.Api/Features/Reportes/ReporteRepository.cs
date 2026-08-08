using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Features.Reportes.Dtos;
using MobiFlow.Api.Shared;

namespace MobiFlow.Api.Features.Reportes;

public sealed record ResumenReporteVentasDb(
    ResumenVentasResponse Ventas,
    ResumenCobrosResponse Cobros,
    decimal SaldoPendienteTotal);

public sealed record ResumenOperativoDb(
    ResumenCotizacionesResponse Cotizaciones,
    ResumenPedidosResponse Pedidos,
    ResumenInventarioResponse Inventario,
    ResumenComprobantesResponse Comprobantes);

public sealed record ReporteVentasDetalladoDb(
    ResumenVentasResponse Ventas,
    ResumenCobrosResponse Cobros,
    decimal SaldoPendienteTotal,
    List<VentaReporteResponse> ListaVentas,
    List<PagoReporteResponse> ListaPagos,
    List<ResumenMetodoPagoResponse> ResumenMetodosPago);

public class ReporteRepository
{
    private readonly AppDbContext _context;

    public ReporteRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<ResumenReporteVentasDb> ObtenerResumenAsync(
        DateTimeOffset inicioUtc,
        DateTimeOffset finUtc,
        CancellationToken cancellationToken)
    {
        var ventas = await (
            from v in _context.Ventas.AsNoTracking()
            where v.FechaRegistro >= inicioUtc && v.FechaRegistro < finUtc
            group v by 1 into g
            select new ResumenVentasResponse
            {
                CantidadVentas = g.Count(),
                MontoTotalVendido = g.Sum(v => v.MontoTotal)
            })
            .SingleOrDefaultAsync(cancellationToken)
            ?? new ResumenVentasResponse();

        if (ventas.CantidadVentas > 0)
        {
            ventas.PromedioPorVenta = ventas.MontoTotalVendido / ventas.CantidadVentas;
        }

        ventas.UnidadesVendidas = await (
            from v in _context.Ventas.AsNoTracking()
            join d in _context.DetallesVenta.AsNoTracking() on v.IdVenta equals d.IdVenta
            where v.FechaRegistro >= inicioUtc && v.FechaRegistro < finUtc
            select (int?)d.Cantidad)
            .SumAsync(c => c, cancellationToken) ?? 0;

        var cobros = await (
            from p in _context.PagosVenta.AsNoTracking()
            where p.FechaRegistro >= inicioUtc && p.FechaRegistro < finUtc
            group p by 1 into g
            select new ResumenCobrosResponse
            {
                TotalCobrado = g.Sum(p => p.Monto),
                Efectivo = g.Where(p => p.MetodoPago == "efectivo").Sum(p => p.Monto),
                YapeQr = g.Where(p => p.MetodoPago == "yape_qr").Sum(p => p.Monto),
                Pos = g.Where(p => p.MetodoPago == "pos").Sum(p => p.Monto),
                Transferencia = g.Where(p => p.MetodoPago == "transferencia").Sum(p => p.Monto),
                VueltoEntregado = g.Sum(p => p.Vuelto ?? 0m)
            })
            .SingleOrDefaultAsync(cancellationToken)
            ?? new ResumenCobrosResponse();

        decimal saldoPendienteTotal = await (
            from v in _context.Ventas.AsNoTracking()
            where v.FechaRegistro >= inicioUtc && v.FechaRegistro < finUtc
            select v.MontoTotal - (
                _context.PagosVenta
                    .Where(p => p.IdVenta == v.IdVenta)
                    .Select(p => (decimal?)p.Monto)
                    .Sum() ?? 0m))
            .SumAsync(s => s > 0 ? s : 0m, cancellationToken);

        return new ResumenReporteVentasDb(ventas, cobros, saldoPendienteTotal);
    }

    public async Task<List<DesempenoVendedorResponse>> ObtenerDesempenoVendedoresAsync(
        DateTimeOffset inicioUtc,
        DateTimeOffset finUtc,
        CancellationToken cancellationToken)
    {
        var agregado = await (
            from v in _context.Ventas.AsNoTracking()
            join vend in _context.Vendedores.AsNoTracking() on v.IdVendedor equals (Guid?)vend.IdVendedor
            where v.FechaRegistro >= inicioUtc && v.FechaRegistro < finUtc
            group v by new { vend.IdVendedor, vend.Nombres, vend.Apellidos } into g
            select new
            {
                g.Key.IdVendedor,
                NombreCompleto = g.Key.Nombres + " " + g.Key.Apellidos,
                CantidadVentas = g.Count(),
                MontoTotalVendido = g.Sum(x => x.MontoTotal)
            })
            .ToListAsync(cancellationToken);

        if (agregado.Count == 0)
        {
            return new List<DesempenoVendedorResponse>();
        }

        var idsVendedores = agregado.Select(a => (Guid?)a.IdVendedor).ToList();

        var unidadesPorVendedor = await (
            from v in _context.Ventas.AsNoTracking()
            join d in _context.DetallesVenta.AsNoTracking() on v.IdVenta equals d.IdVenta
            where v.FechaRegistro >= inicioUtc && v.FechaRegistro < finUtc &&
                  idsVendedores.Contains(v.IdVendedor)
            group d by v.IdVendedor into g
            select new
            {
                IdVendedor = g.Key,
                Unidades = g.Sum(d => d.Cantidad)
            })
            .ToListAsync(cancellationToken);

        var unidadesPorId = unidadesPorVendedor.ToDictionary(
            x => x.IdVendedor!.Value,
            x => x.Unidades);

        return agregado
            .OrderByDescending(a => a.MontoTotalVendido)
            .ThenBy(a => a.NombreCompleto, StringComparer.OrdinalIgnoreCase)
            .Select((a, indice) => new DesempenoVendedorResponse
            {
                Posicion = indice + 1,
                IdVendedor = a.IdVendedor,
                NombreCompleto = a.NombreCompleto,
                CantidadVentas = a.CantidadVentas,
                MontoTotalVendido = a.MontoTotalVendido,
                PromedioPorVenta = a.CantidadVentas > 0
                    ? a.MontoTotalVendido / a.CantidadVentas
                    : 0m,
                UnidadesVendidas = unidadesPorId.TryGetValue(a.IdVendedor, out var u) ? u : 0
            })
            .ToList();
    }

    public async Task<ResumenOperativoDb> ObtenerResumenOperativoAsync(
        CancellationToken cancellationToken)
    {
        var cotizaciones = await _context.Cotizaciones
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new ResumenCotizacionesResponse
            {
                Vigente = g.Count(c => c.Estado == "vigente"),
                Expirada = g.Count(c => c.Estado == "expirada"),
                PendienteAutorizacion = g.Count(c => c.Estado == "pendiente_autorizacion"),
                ConvertidaVenta = g.Count(c => c.Estado == "convertida_venta")
            })
            .SingleOrDefaultAsync(cancellationToken)
            ?? new ResumenCotizacionesResponse();

        var pedidos = await _context.Pedidos
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new ResumenPedidosResponse
            {
                Pendiente = g.Count(p => p.Estado == "pendiente"),
                EnFabricacion = g.Count(p => p.Estado == "en_fabricacion"),
                Listo = g.Count(p => p.Estado == "listo"),
                Despachado = g.Count(p => p.Estado == "despachado"),
                Entregado = g.Count(p => p.Estado == "entregado")
            })
            .SingleOrDefaultAsync(cancellationToken)
            ?? new ResumenPedidosResponse();

        var inventarioBase = await _context.Sillas
            .AsNoTracking()
            .Where(s => s.EsActivo)
            .GroupBy(_ => 1)
            .Select(g => new
            {
                SillasActivas = g.Count(),
                StockBajo = g.Count(s => s.StockDisponible > 0 &&
                                         s.StockDisponible <= s.UmbralAlertaStock),
                Agotadas = g.Count(s => s.StockDisponible == 0)
            })
            .SingleOrDefaultAsync(cancellationToken);

        var productos = await _context.Sillas
            .AsNoTracking()
            .Where(s => s.EsActivo &&
                        (s.StockDisponible == 0 ||
                         (s.StockDisponible > 0 && s.StockDisponible <= s.UmbralAlertaStock)))
            .OrderBy(s => s.StockDisponible)
            .Take(10)
            .Select(s => new ProductoStockBajoResponse
            {
                IdSilla = s.IdSilla,
                Modelo = s.Modelo,
                StockDisponible = s.StockDisponible,
                UmbralAlertaStock = s.UmbralAlertaStock,
                EstaAgotada = s.StockDisponible == 0
            })
            .ToListAsync(cancellationToken);

        var inventario = new ResumenInventarioResponse
        {
            SillasActivas = inventarioBase?.SillasActivas ?? 0,
            StockBajo = inventarioBase?.StockBajo ?? 0,
            Agotadas = inventarioBase?.Agotadas ?? 0,
            Productos = productos
        };

        var comprobantes = await _context.Ventas
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new ResumenComprobantesResponse
            {
                PendienteEnvioSunat = g.Count(v => v.EstadoComprobante == "pendiente_envio_sunat"),
                Rechazado = g.Count(v => v.EstadoComprobante == "rechazado"),
                Emitido = g.Count(v => v.EstadoComprobante == "emitido")
            })
            .SingleOrDefaultAsync(cancellationToken)
            ?? new ResumenComprobantesResponse();

        return new ResumenOperativoDb(cotizaciones, pedidos, inventario, comprobantes);
    }

    public async Task<ReporteVentasDetalladoDb> ObtenerVentasDetalladoAsync(
        DateTimeOffset inicioUtc,
        DateTimeOffset finUtc,
        CancellationToken cancellationToken)
    {
        var resumen = await ObtenerResumenAsync(inicioUtc, finUtc, cancellationToken);

        var listaVentas = await (
            from v in _context.Ventas.AsNoTracking()
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            join vend in _context.Vendedores.AsNoTracking() on v.IdVendedor equals (Guid?)vend.IdVendedor into vendJoin
            from vend in vendJoin.DefaultIfEmpty()
            join adm in _context.Administradores.AsNoTracking() on v.IdAdministradorRegistra equals (Guid?)adm.IdAdministrador into admJoin
            from adm in admJoin.DefaultIfEmpty()
            where v.FechaRegistro >= inicioUtc && v.FechaRegistro < finUtc
            orderby v.FechaRegistro descending
            select new VentaReporteResponse
            {
                IdVenta = v.IdVenta,
                NumeroInterno = v.NumeroInterno,
                FechaRegistro = v.FechaRegistro,
                NombreCliente = cl.Nombre,
                NumeroDocumento = cl.NumeroDocumento,
                NombreVendedor = vend != null
                    ? vend.Nombres + " " + vend.Apellidos
                    : adm != null
                        ? adm.Nombres + " " + adm.Apellidos
                        : "",
                TipoComprobante = v.TipoComprobante,
                EstadoComprobante = v.EstadoComprobante,
                ModalidadEntrega = v.ModalidadEntrega,
                Unidades = _context.DetallesVenta
                    .Where(d => d.IdVenta == v.IdVenta)
                    .Sum(d => d.Cantidad),
                MontoTotal = v.MontoTotal,
                TotalPagado = _context.PagosVenta
                    .Where(p => p.IdVenta == v.IdVenta)
                    .Select(p => (decimal?)p.Monto)
                    .Sum() ?? 0m
            })
            .ToListAsync(cancellationToken);

        foreach (var venta in listaVentas)
        {
            venta.SaldoPendiente = venta.TotalPagado >= venta.MontoTotal
                ? 0m
                : venta.MontoTotal - venta.TotalPagado;

            venta.EstadoPago = venta.TotalPagado == 0
                ? "pendiente"
                : venta.SaldoPendiente > 0
                    ? "pago_parcial"
                    : "pagado";
        }

        var listaPagos = await (
            from p in _context.PagosVenta.AsNoTracking()
            join v in _context.Ventas.AsNoTracking() on p.IdVenta equals v.IdVenta
            join cl in _context.Clientes.AsNoTracking() on v.IdCliente equals cl.IdCliente
            join vend in _context.Vendedores.AsNoTracking() on p.IdVendedor equals vend.IdVendedor into vendJoin
            from vend in vendJoin.DefaultIfEmpty()
            join adm in _context.Administradores.AsNoTracking() on p.IdAdministrador equals adm.IdAdministrador into admJoin
            from adm in admJoin.DefaultIfEmpty()
            where p.FechaRegistro >= inicioUtc && p.FechaRegistro < finUtc
            orderby p.FechaRegistro descending
            select new PagoReporteResponse
            {
                IdPagoVenta = p.IdPagoVenta,
                IdVenta = p.IdVenta,
                NumeroInterno = v.NumeroInterno,
                NombreCliente = cl.Nombre,
                FechaRegistro = p.FechaRegistro,
                MetodoPago = p.MetodoPago,
                Monto = p.Monto,
                MontoRecibido = p.MontoRecibido,
                Vuelto = p.Vuelto,
                ReferenciaOperacion = p.ReferenciaOperacion,
                NombreResponsable = p.IdVendedor.HasValue
                    ? vend.Nombres + " " + vend.Apellidos
                    : adm.Nombres + " " + adm.Apellidos,
                TipoResponsable = p.IdVendedor.HasValue ? "vendedor" : "administrador"
            })
            .ToListAsync(cancellationToken);

        var resumenMetodos = await (
            from p in _context.PagosVenta.AsNoTracking()
            where p.FechaRegistro >= inicioUtc && p.FechaRegistro < finUtc
            group p by p.MetodoPago into g
            select new ResumenMetodoPagoResponse
            {
                MetodoPago = g.Key,
                CantidadPagos = g.Count(),
                MontoTotal = g.Sum(p => p.Monto),
                VueltoTotal = g.Sum(p => p.Vuelto ?? 0m)
            })
            .ToListAsync(cancellationToken);

        var resumenMetodosOrdenado = new List<ResumenMetodoPagoResponse>();

        foreach (var nombre in new[] { "efectivo", "yape_qr", "pos", "transferencia" })
        {
            var item = resumenMetodos.FirstOrDefault(m => m.MetodoPago == nombre);

            if (item is not null)
            {
                resumenMetodosOrdenado.Add(item);
            }
        }

        return new ReporteVentasDetalladoDb(
            resumen.Ventas,
            resumen.Cobros,
            resumen.SaldoPendienteTotal,
            listaVentas,
            listaPagos,
            resumenMetodosOrdenado);
    }
}

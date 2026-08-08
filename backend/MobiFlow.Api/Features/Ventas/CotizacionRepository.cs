using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Shared;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Ventas;

public sealed record CotizacionConDetalles(
    Cotizacion Cotizacion,
    List<DetalleCotizacion> Detalles);

public class CotizacionRepository
{
    private readonly AppDbContext _context;

    public CotizacionRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<bool> ExisteClienteAsync(
        Guid idCliente,
        CancellationToken cancellationToken)
    {
        return await _context.Clientes
            .AsNoTracking()
            .AnyAsync(c => c.IdCliente == idCliente, cancellationToken);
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

    public async Task CrearAsync(
        Cotizacion cotizacion,
        List<DetalleCotizacion> detalles,
        CancellationToken cancellationToken)
    {
        _context.Cotizaciones.Add(cotizacion);
        _context.DetallesCotizacion.AddRange(detalles);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<CotizacionDetalleResponse?> ObtenerPorCodigoAsync(
        string codigo,
        CancellationToken cancellationToken)
    {
        var cotizacion = await (
            from c in _context.Cotizaciones.AsNoTracking()
            join cl in _context.Clientes.AsNoTracking() on c.IdCliente equals cl.IdCliente
            join v in _context.Vendedores.AsNoTracking() on c.IdVendedor equals (Guid?)v.IdVendedor into vj
            from v in vj.DefaultIfEmpty()
            join a in _context.Administradores.AsNoTracking() on c.IdAdministradorRegistra equals (Guid?)a.IdAdministrador into aj
            from a in aj.DefaultIfEmpty()
            where c.Codigo.ToLower() == codigo.ToLower()
            select new CotizacionDetalleResponse
            {
                IdCotizacion = c.IdCotizacion,
                Codigo = c.Codigo,
                IdCotizacionOrigen = c.IdCotizacionOrigen,
                Estado = c.Estado,
                FechaRegistro = c.FechaRegistro,
                FechaExpiracion = c.FechaExpiracion,
                MontoTotal = c.MontoTotal,
                Cliente = new ClienteCotizacionResponse
                {
                    IdCliente = cl.IdCliente,
                    TipoDocumento = cl.TipoDocumento,
                    NumeroDocumento = cl.NumeroDocumento,
                    Nombre = cl.Nombre,
                    Celular = cl.Celular,
                    Correo = cl.Correo,
                    EsGenerico = cl.EsGenerico
                },
                Vendedor = v == null
                    ? null
                    : new VendedorCotizacionResponse
                    {
                        IdVendedor = v.IdVendedor,
                        NombreCompleto = v.Nombres + " " + v.Apellidos
                    },
                Administrador = a == null
                    ? null
                    : new AdministradorCotizacionResponse
                    {
                        IdAdministrador = a.IdAdministrador,
                        NombreCompleto = a.Nombres + " " + a.Apellidos
                    },
                NombreResponsable = v != null
                    ? v.Nombres + " " + v.Apellidos
                    : a != null
                        ? a.Nombres + " " + a.Apellidos
                        : string.Empty,
                TipoResponsable = v != null ? "vendedor" : "administrador"
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (cotizacion is null)
        {
            return null;
        }

        if (cotizacion.IdCotizacionOrigen.HasValue)
        {
            cotizacion.CodigoCotizacionOrigen = await ObtenerCodigoCotizacionAsync(
                cotizacion.IdCotizacionOrigen.Value,
                cancellationToken);
        }

        cotizacion.Detalles = await (
            from d in _context.DetallesCotizacion.AsNoTracking()
            join s in _context.Sillas.AsNoTracking() on d.IdSilla equals (Guid?)s.IdSilla into sillaJoin
            from s in sillaJoin.DefaultIfEmpty()
            join cat in _context.CategoriasSilla.AsNoTracking()
                on s.IdCategoriaSilla equals cat.IdCategoriaSilla into catJoin
            from cat in catJoin.DefaultIfEmpty()
            where d.IdCotizacion == cotizacion.IdCotizacion
            select new DetalleCotizacionResponse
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
                PrecioUnitario = d.PrecioUnitario,
                Subtotal = d.Subtotal,
                ModeloSilla = s.Modelo,
                NombreCategoriaSilla = cat.Nombre
            })
            .ToListAsync(cancellationToken);

        return cotizacion;
    }

    public async Task<int> ExpirarVencidasAsync(
        DateOnly fechaProceso,
        CancellationToken cancellationToken)
    {
        return await _context.Cotizaciones
            .Where(c => c.Estado == "vigente" && c.FechaExpiracion < fechaProceso)
            .ExecuteUpdateAsync(
                setters => setters.SetProperty(c => c.Estado, "expirada"),
                cancellationToken);
    }

    public async Task<string?> ObtenerCodigoCotizacionAsync(
        Guid idCotizacion,
        CancellationToken cancellationToken)
    {
        return await _context.Cotizaciones
            .AsNoTracking()
            .Where(c => c.IdCotizacion == idCotizacion)
            .Select(c => (string?)c.Codigo)
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<CotizacionConDetalles?> ObtenerConDetallesPorCodigoAsync(
        string codigo,
        CancellationToken cancellationToken)
    {
        var cotizacion = await _context.Cotizaciones
            .AsNoTracking()
            .SingleOrDefaultAsync(c => c.Codigo.ToLower() == codigo.ToLower(), cancellationToken);

        if (cotizacion is null)
        {
            return null;
        }

        var detalles = await _context.DetallesCotizacion
            .AsNoTracking()
            .Where(d => d.IdCotizacion == cotizacion.IdCotizacion)
            .ToListAsync(cancellationToken);

        return new CotizacionConDetalles(cotizacion, detalles);
    }

    public async Task<bool> ExisteRecotizacionPendienteAsync(
        Guid idCotizacionOrigen,
        CancellationToken cancellationToken)
    {
        return await _context.Cotizaciones
            .AsNoTracking()
            .AnyAsync(c => c.IdCotizacionOrigen == idCotizacionOrigen &&
                           c.Estado == "pendiente_autorizacion", cancellationToken);
    }

    public async Task<Cotizacion?> ObtenerPorCodigoParaActualizarAsync(
        string codigo,
        CancellationToken cancellationToken)
    {
        return await _context.Cotizaciones
            .FirstOrDefaultAsync(c => c.Codigo.ToLower() == codigo.ToLower(), cancellationToken);
    }

    public async Task<Administrador?> ObtenerAdministradorPorIdAsync(
        Guid idAdministrador,
        CancellationToken cancellationToken)
    {
        return await _context.Administradores
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.IdAdministrador == idAdministrador, cancellationToken);
    }

    public async Task<string?> ObtenerNombreVendedorAsync(
        Guid idVendedor,
        CancellationToken cancellationToken)
    {
        return await _context.Vendedores
            .AsNoTracking()
            .Where(v => v.IdVendedor == idVendedor)
            .Select(v => v.Nombres + " " + v.Apellidos)
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<string?> ObtenerNombreAdministradorAsync(
        Guid idAdministrador,
        CancellationToken cancellationToken)
    {
        return await _context.Administradores
            .AsNoTracking()
            .Where(a => a.IdAdministrador == idAdministrador)
            .Select(a => a.Nombres + " " + a.Apellidos)
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task GuardarAsync(CancellationToken cancellationToken)
    {
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<List<DetalleCotizacion>> ObtenerDetallesParaActualizarAsync(
        Guid idCotizacion,
        CancellationToken cancellationToken)
    {
        return await _context.DetallesCotizacion
            .Where(d => d.IdCotizacion == idCotizacion)
            .ToListAsync(cancellationToken);
    }

    public async Task<CotizacionesPaginadasResponse> ListarAsync(
        string? estado,
        string? buscar,
        DateTimeOffset? inicioUtc,
        DateTimeOffset? finUtc,
        int pagina,
        int tamanoPagina,
        CancellationToken cancellationToken)
    {
        string? termino = string.IsNullOrWhiteSpace(buscar) ? null : buscar.Trim();

        var query =
            from c in _context.Cotizaciones.AsNoTracking()
            join cl in _context.Clientes.AsNoTracking() on c.IdCliente equals cl.IdCliente
            join v in _context.Vendedores.AsNoTracking() on c.IdVendedor equals (Guid?)v.IdVendedor into vj
            from v in vj.DefaultIfEmpty()
            join a in _context.Administradores.AsNoTracking() on c.IdAdministradorRegistra equals (Guid?)a.IdAdministrador into aj
            from a in aj.DefaultIfEmpty()
            select new { c, cl, v, a };

        if (estado is not null)
        {
            query = query.Where(x => x.c.Estado == estado);
        }

        if (termino is not null)
        {
            query = query.Where(x =>
                EF.Functions.ILike(x.c.Codigo, $"%{termino}%") ||
                EF.Functions.ILike(x.cl.Nombre, $"%{termino}%") ||
                EF.Functions.ILike(x.cl.NumeroDocumento ?? "", $"%{termino}%"));
        }

        if (inicioUtc.HasValue && finUtc.HasValue)
        {
            query = query.Where(x =>
                x.c.FechaRegistro >= inicioUtc.Value &&
                x.c.FechaRegistro < finUtc.Value);
        }

        int totalRegistros = await query.CountAsync(cancellationToken);

        int totalPaginas = tamanoPagina > 0
            ? (int)Math.Ceiling(totalRegistros / (double)tamanoPagina)
            : 0;

        var cotizaciones = await query
            .OrderByDescending(x => x.c.FechaRegistro)
            .Select(x => new CotizacionListaResponse
            {
                IdCotizacion = x.c.IdCotizacion,
                Codigo = x.c.Codigo,
                Estado = x.c.Estado,
                FechaRegistro = x.c.FechaRegistro,
                FechaExpiracion = x.c.FechaExpiracion,
                MontoTotal = x.c.MontoTotal,
                NombreCliente = x.cl.Nombre,
                NumeroDocumento = x.cl.NumeroDocumento,
                NombreResponsable = x.v != null
                    ? x.v.Nombres + " " + x.v.Apellidos
                    : x.a != null
                        ? x.a.Nombres + " " + x.a.Apellidos
                        : string.Empty,
                TipoResponsable = x.v != null ? "vendedor" : "administrador"
            })
            .Skip((pagina - 1) * tamanoPagina)
            .Take(tamanoPagina)
            .ToListAsync(cancellationToken);

        return new CotizacionesPaginadasResponse
        {
            Pagina = pagina,
            TamanoPagina = tamanoPagina,
            TotalRegistros = totalRegistros,
            TotalPaginas = totalPaginas,
            Cotizaciones = cotizaciones
        };
    }
}

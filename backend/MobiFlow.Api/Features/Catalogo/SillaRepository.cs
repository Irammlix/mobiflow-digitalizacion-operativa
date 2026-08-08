using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Features.Catalogo.Dtos;
using MobiFlow.Api.Shared;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Catalogo;

public sealed record ResultadoIngresoStock(
    int CantidadAnterior,
    int CantidadIngresada,
    int CantidadNueva);

public class SillaRepository
{
    private readonly AppDbContext _context;

    public SillaRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<bool> ExisteCategoriaAsync(
        Guid idCategoriaSilla,
        CancellationToken cancellationToken)
    {
        return await _context.CategoriasSilla
            .AsNoTracking()
            .AnyAsync(c => c.IdCategoriaSilla == idCategoriaSilla, cancellationToken);
    }

    public async Task<bool> ExisteSillaEnCategoriaModeloColorAsync(
        Guid idCategoriaSilla,
        string modelo,
        string color,
        CancellationToken cancellationToken)
    {
        string modeloNormalizado = modelo.ToLowerInvariant();
        string colorNormalizado = color.ToLowerInvariant();

        return await _context.Sillas
            .AsNoTracking()
            .AnyAsync(s => s.IdCategoriaSilla == idCategoriaSilla &&
                           s.Modelo.ToLower() == modeloNormalizado &&
                           s.Color.ToLower() == colorNormalizado, cancellationToken);
    }

    public async Task<Silla> CrearAsync(Silla silla, CancellationToken cancellationToken)
    {
        _context.Sillas.Add(silla);
        await _context.SaveChangesAsync(cancellationToken);
        return silla;
    }

    public async Task<List<SillaBusquedaResponse>> BuscarAsync(
        string termino,
        CancellationToken cancellationToken)
    {
        return await (
            from s in _context.Sillas.AsNoTracking()
            join c in _context.CategoriasSilla.AsNoTracking()
                on s.IdCategoriaSilla equals c.IdCategoriaSilla
            where s.EsActivo &&
                  (EF.Functions.ILike(s.Modelo, $"%{termino}%") ||
                   EF.Functions.ILike(c.Nombre, $"%{termino}%") ||
                   EF.Functions.ILike(s.Color, $"%{termino}%"))
            orderby s.Modelo
            select new SillaBusquedaResponse
            {
                IdSilla = s.IdSilla,
                Modelo = s.Modelo,
                Color = s.Color,
                NombreCategoria = c.Nombre,
                FotoUrl = s.FotoUrl,
                Especificaciones = s.Especificaciones,
                PrecioReferencial = s.PrecioReferencial,
                StockDisponible = s.StockDisponible,
                EstaAgotada = s.StockDisponible == 0
            })
            .Take(10)
            .ToListAsync(cancellationToken);
    }

    public async Task<ResultadoIngresoStock?> IngresarStockAsync(
        Guid idSilla,
        int cantidad,
        string origen,
        Guid idAdministrador,
        CancellationToken cancellationToken)
    {
        var silla = await _context.Sillas
            .FirstOrDefaultAsync(
                s => s.IdSilla == idSilla && s.EsActivo,
                cancellationToken);

        if (silla is null)
        {
            return null;
        }

        int cantidadAnterior = silla.StockDisponible;
        int cantidadNueva = cantidadAnterior + cantidad;

        silla.StockDisponible = cantidadNueva;

        _context.MovimientosStock.Add(new MovimientoStock
        {
            IdMovimientoStock = Guid.NewGuid(),
            IdSilla = silla.IdSilla,
            TipoMovimiento = "ingreso",
            Cantidad = cantidad,
            Origen = origen,
            CantidadAnterior = cantidadAnterior,
            CantidadNueva = cantidadNueva,
            IdAdministrador = idAdministrador,
            FechaRegistro = DateTimeOffset.UtcNow
        });

        await _context.SaveChangesAsync(cancellationToken);

        return new ResultadoIngresoStock(cantidadAnterior, cantidad, cantidadNueva);
    }
}

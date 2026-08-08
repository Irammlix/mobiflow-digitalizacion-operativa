using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Shared;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Catalogo;

public class CategoriaSillaRepository
{
    private readonly AppDbContext _context;

    public CategoriaSillaRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<bool> ExistePorNombreAsync(
        string nombre,
        CancellationToken cancellationToken)
    {
        string nombreNormalizado = nombre.ToLowerInvariant();

        return await _context.CategoriasSilla
            .AsNoTracking()
            .AnyAsync(c => c.Nombre.ToLower() == nombreNormalizado, cancellationToken);
    }

    public async Task<CategoriaSilla> CrearAsync(
        CategoriaSilla categoria,
        CancellationToken cancellationToken)
    {
        _context.CategoriasSilla.Add(categoria);
        await _context.SaveChangesAsync(cancellationToken);
        return categoria;
    }
}

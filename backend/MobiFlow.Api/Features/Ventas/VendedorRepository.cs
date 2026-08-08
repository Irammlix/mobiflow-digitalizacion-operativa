using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Shared;

namespace MobiFlow.Api.Features.Ventas;

public class VendedorRepository
{
    private readonly AppDbContext _context;

    public VendedorRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<VendedorActivoResponse>> ObtenerActivosAsync(
        CancellationToken cancellationToken)
    {
        return await _context.Vendedores
            .AsNoTracking()
            .Where(v => v.EsActivo)
            .OrderBy(v => v.Apellidos)
            .ThenBy(v => v.Nombres)
            .Select(v => new VendedorActivoResponse
            {
                IdVendedor = v.IdVendedor,
                Nombres = v.Nombres,
                Apellidos = v.Apellidos,
                NombreCompleto = v.Nombres + " " + v.Apellidos
            })
            .ToListAsync(cancellationToken);
    }
}

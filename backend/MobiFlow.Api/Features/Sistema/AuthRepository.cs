using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Shared;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Sistema;

public sealed record CredencialIndividual(
    string Tipo,
    string PasswordHash,
    string? RolTaller = null,
    bool EsActivo = true,
    Guid? IdUsuario = null,
    string NombreCompleto = "");

public class AuthRepository
{
    private readonly AppDbContext _context;

    public AuthRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<ConfiguracionSistema?> ObtenerConfiguracionAsync(
        CancellationToken cancellationToken)
    {
        return await _context.ConfiguracionesSistema
            .AsNoTracking()
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<CredencialIndividual?> BuscarCredencialAsync(
        string usuario,
        CancellationToken cancellationToken)
    {
        var administrador = await _context.Administradores
            .AsNoTracking()
            .Where(a => a.Usuario == usuario)
            .Select(a => new CredencialIndividual(
                "administrador",
                a.PasswordHash,
                null,
                true,
                a.IdAdministrador,
                a.Nombres + " " + a.Apellidos))
            .SingleOrDefaultAsync(cancellationToken);

        if (administrador is not null)
        {
            return administrador;
        }

        return await _context.PersonalTaller
            .AsNoTracking()
            .Where(p => p.Usuario == usuario)
            .Select(p => new CredencialIndividual(
                "personal_taller",
                p.PasswordHash,
                p.RolTaller,
                p.EsActivo,
                p.IdPersonalTaller,
                p.Nombres + " " + p.Apellidos))
            .SingleOrDefaultAsync(cancellationToken);
    }
}

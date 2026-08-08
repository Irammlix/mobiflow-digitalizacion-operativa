using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Shared;

namespace MobiFlow.Api.Features.Sistema;

public class HorarioService
{
    private readonly AppDbContext _context;

    public HorarioService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<bool> EsHorarioDeAtencionAsync(CancellationToken cancellationToken)
    {
        var configuracion = await _context.ConfiguracionesSistema
            .AsNoTracking()
            .SingleOrDefaultAsync(cancellationToken);

        if (configuracion is null)
        {
            return false;
        }

        var horaActual = TimeOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(DateTime.UtcNow, ObtenerZonaHorariaLima()));

        return horaActual >= configuracion.HoraApertura &&
               horaActual < configuracion.HoraCierre;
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

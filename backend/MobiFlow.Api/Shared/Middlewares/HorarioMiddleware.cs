using System.Security.Claims;
using MobiFlow.Api.Features.Sistema;

namespace MobiFlow.Api.Shared.Middlewares;

public class HorarioMiddleware
{
    private readonly RequestDelegate _next;

    public HorarioMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context, HorarioService horarioService)
    {
        if (context.User.Identity?.IsAuthenticated == true &&
            !EsRutaExcluida(context.Request.Path))
        {
            string? tipoAcceso = context.User.FindFirstValue("tipoAcceso");

            if (tipoAcceso is not null &&
                !string.Equals(tipoAcceso, "administrador", StringComparison.Ordinal) &&
                !await horarioService.EsHorarioDeAtencionAsync(context.RequestAborted))
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json; charset=utf-8";
                await context.Response.WriteAsync(
                    """{"mensaje":"Plataforma disponible en horario de atención (9:00 a. m. - 8:00 p. m.)"}""");
                return;
            }
        }

        await _next(context);
    }

    private static bool EsRutaExcluida(PathString path)
    {
        if (path.StartsWithSegments("/swagger") ||
            path.StartsWithSegments("/api/diagnostico"))
        {
            return true;
        }

        return path == "/api/auth/login-tienda" ||
               path == "/api/auth/login-individual";
    }
}

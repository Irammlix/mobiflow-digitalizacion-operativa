using Microsoft.AspNetCore.Mvc;
using MobiFlow.Api.Shared;
using Microsoft.EntityFrameworkCore;

namespace MobiFlow.Api.Controllers;

/// <summary>
/// Utilidades de diagnóstico para desarrollo. Solo responden cuando el entorno
/// es Development; en cualquier otro entorno devuelven 404 para no exponer
/// información de la aplicación en producción.
/// </summary>
[ApiController]
[Route("api/diagnostico")]
public class DiagnosticoController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IWebHostEnvironment _environment;

    public DiagnosticoController(
        AppDbContext context,
        IWebHostEnvironment environment)
    {
        _context = context;
        _environment = environment;
    }

    [HttpGet("base-datos")]
    public async Task<IActionResult> ProbarBaseDatos()
    {
        if (!_environment.IsDevelopment())
        {
            return NotFound();
        }

        bool puedeConectarse = await _context.Database.CanConnectAsync();

        if (!puedeConectarse)
        {
            return StatusCode(
                503,
                new { mensaje = "No se pudo conectar con la base de datos." }
            );
        }

        return Ok(
            new { mensaje = "Conexión con la base de datos exitosa." }
        );
    }

    [HttpGet("configuracion")]
    public async Task<IActionResult> ObtenerConfiguracion()
    {
        if (!_environment.IsDevelopment())
        {
            return NotFound();
        }

        var configuracion = await _context.ConfiguracionesSistema
            .AsNoTracking()
            .Select(c => new
            {
                c.HoraApertura,
                c.HoraCierre,
                c.UmbralStockBajoDefault
            })
            .SingleOrDefaultAsync();

        if (configuracion is null)
        {
            return NotFound(new
            {
                mensaje = "No existe una configuración del sistema."
            });
        }

        return Ok(configuracion);
    }
}

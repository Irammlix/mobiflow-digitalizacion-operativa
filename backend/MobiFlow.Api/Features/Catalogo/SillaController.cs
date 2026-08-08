using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MobiFlow.Api.Features.Catalogo.Dtos;

namespace MobiFlow.Api.Features.Catalogo;

[ApiController]
[Route("api/sillas")]
public class SillaController : ControllerBase
{
    private readonly SillaService _service;

    public SillaController(SillaService service)
    {
        _service = service;
    }

    [Authorize(Policy = "Administrador")]
    [HttpPost]
    public async Task<IActionResult> Crear(
        [FromBody] CrearSillaRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Datos inválidos." });
        }

        var resultado = await _service.CrearAsync(request, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoCrearSilla.Creada => StatusCode(201, resultado.Silla!),
            ResultadoCrearSilla.CategoriaNoExiste => NotFound(new
            {
                mensaje = "La categoría no existe."
            }),
            ResultadoCrearSilla.ModeloDuplicado => Conflict(new
            {
                mensaje = "El modelo ya existe en esta categoría."
            }),
            _ => BadRequest(new { mensaje = "Datos inválidos." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet]
    public async Task<IActionResult> Buscar(
        [FromQuery] string? buscar,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.BuscarAsync(buscar, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoBuscarSilla.Correcto => Ok(
                resultado.Sillas ?? new List<SillaBusquedaResponse>()),
            _ => BadRequest(new
            {
                mensaje = "El texto de búsqueda debe tener al menos 2 caracteres."
            })
        };
    }

    [Authorize(Policy = "Administrador")]
    [HttpPost("{idSilla:guid}/ingresos-stock")]
    public async Task<IActionResult> IngresarStock(
        Guid idSilla,
        [FromBody] IngresoStockRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Datos inválidos." });
        }

        string? idUsuarioClaim = User.FindFirstValue("idUsuario");

        if (!Guid.TryParse(idUsuarioClaim, out Guid idAdministrador))
        {
            return BadRequest(new { mensaje = "Usuario no identificado." });
        }

        var resultado = await _service.IngresarStockAsync(
            idSilla,
            request,
            idAdministrador,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoIngresarStock.Ingresado => Ok(resultado.Ingreso!),
            ResultadoIngresarStock.SillaNoEncontrada => NotFound(new
            {
                mensaje = "La silla no existe o no está activa."
            }),
            _ => BadRequest(new { mensaje = "Datos inválidos." })
        };
    }
}

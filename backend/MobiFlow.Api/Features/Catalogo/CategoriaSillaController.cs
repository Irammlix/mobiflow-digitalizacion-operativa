using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MobiFlow.Api.Features.Catalogo.Dtos;

namespace MobiFlow.Api.Features.Catalogo;

[ApiController]
[Route("api/categorias-silla")]
public class CategoriaSillaController : ControllerBase
{
    private readonly CategoriaSillaService _service;

    public CategoriaSillaController(CategoriaSillaService service)
    {
        _service = service;
    }

    [Authorize(Policy = "Administrador")]
    [HttpPost]
    public async Task<IActionResult> Crear(
        [FromBody] CrearCategoriaSillaRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "El nombre es obligatorio." });
        }

        var resultado = await _service.CrearAsync(request, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoCrearCategoria.Creada => StatusCode(201, new CategoriaSillaResponse
            {
                IdCategoriaSilla = resultado.Categoria!.IdCategoriaSilla,
                Nombre = resultado.Categoria.Nombre
            }),
            ResultadoCrearCategoria.Duplicada => Conflict(new
            {
                mensaje = "La categoría ya existe."
            }),
            _ => BadRequest(new { mensaje = "El nombre es obligatorio." })
        };
    }
}

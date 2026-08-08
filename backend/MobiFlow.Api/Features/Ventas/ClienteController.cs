using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MobiFlow.Api.Features.Ventas.Dtos;

namespace MobiFlow.Api.Features.Ventas;

[ApiController]
[Route("api/clientes")]
public class ClienteController : ControllerBase
{
    private readonly ClienteService _service;

    public ClienteController(ClienteService service)
    {
        _service = service;
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? buscar,
        [FromQuery] string? tipoDocumento,
        [FromQuery] int? pagina,
        [FromQuery] int? tamanoPagina,
        CancellationToken cancellationToken)
    {
        int paginaNormalizada = (pagina ?? 1) < 1 ? 1 : (pagina ?? 1);
        int tamanoNormalizado = (tamanoPagina ?? 20) < 1 ? 20 : (tamanoPagina ?? 20);

        var resultado = await _service.ListarAsync(
            buscar,
            tipoDocumento,
            paginaNormalizada,
            tamanoNormalizado,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoListarClientes.Correcto => Ok(resultado.Resultado!),
            _ => BadRequest(new { mensaje = "Tipo de documento inválido." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("buscar")]
    public async Task<IActionResult> Buscar(
        [FromQuery] string? tipoDocumento,
        [FromQuery] string? numeroDocumento,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.BuscarPorDocumentoAsync(
            tipoDocumento,
            numeroDocumento,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoBuscarCliente.Encontrado => Ok(resultado.Cliente!),
            ResultadoBuscarCliente.NoRegistrado => NotFound(new
            {
                mensaje = "Cliente no registrado"
            }),
            _ => BadRequest(new { mensaje = "Formato de documento inválido." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("{idCliente:guid}")]
    public async Task<IActionResult> ObtenerPorId(
        Guid idCliente,
        CancellationToken cancellationToken)
    {
        var cliente = await _service.ObtenerPorIdAsync(idCliente, cancellationToken);

        if (cliente is null)
        {
            return NotFound(new { mensaje = "El cliente no existe." });
        }

        return Ok(cliente);
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("generico")]
    public async Task<IActionResult> ObtenerGenerico(CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerGenericoAsync(cancellationToken);

        return resultado.Estado switch
        {
            ResultadoBuscarCliente.Encontrado => Ok(resultado.Cliente!),
            _ => NotFound(new { mensaje = "El cliente genérico no existe." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpPost]
    public async Task<IActionResult> Crear(
        [FromBody] CrearClienteRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Datos inválidos." });
        }

        var resultado = await _service.CrearAsync(request, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoCrearCliente.Creado => StatusCode(201, resultado.Cliente!),
            ResultadoCrearCliente.Duplicado => Conflict(new
            {
                mensaje = "El documento ya está registrado."
            }),
            _ => BadRequest(new { mensaje = "Datos inválidos." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("posibles-coincidencias")]
    public async Task<IActionResult> PosiblesCoincidencias(
        [FromQuery] string? celular,
        [FromQuery] string? correo,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.BuscarCoincidenciasAsync(
            celular,
            correo,
            cancellationToken);

        if (resultado.Estado == ResultadoBuscarCoincidencias.SinCriterios)
        {
            return BadRequest(new { mensaje = "Indica un celular o un correo." });
        }

        return Ok(resultado.Coincidencias ?? new List<ClienteCoincidenciaResponse>());
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpPatch("{idCliente:guid}/completar-documento")]
    public async Task<IActionResult> CompletarDocumento(
        Guid idCliente,
        [FromBody] CompletarDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Datos inválidos." });
        }

        var resultado = await _service.CompletarDocumentoAsync(
            idCliente,
            request,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoCompletarDocumento.Completado => Ok(resultado.Cliente!),
            ResultadoCompletarDocumento.NoEncontrado => NotFound(new
            {
                mensaje = "El cliente no existe."
            }),
            ResultadoCompletarDocumento.DocumentoOcupado => Conflict(new
            {
                mensaje = "El documento ya pertenece a otro cliente."
            }),
            _ => BadRequest(new { mensaje = resultado.Mensaje ?? "Datos inválidos." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpPatch("{idCliente:guid}/contacto")]
    public async Task<IActionResult> ActualizarContacto(
        Guid idCliente,
        [FromBody] ActualizarContactoClienteRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Datos inválidos." });
        }

        var resultado = await _service.ActualizarContactoAsync(
            idCliente,
            request,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoActualizarContacto.Actualizado => Ok(resultado.Cliente!),
            ResultadoActualizarContacto.NoEncontrado => NotFound(new
            {
                mensaje = "El cliente no existe."
            }),
            _ => BadRequest(new { mensaje = resultado.Mensaje ?? "Datos inválidos." })
        };
    }
}

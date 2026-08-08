using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MobiFlow.Api.Features.Taller.Dtos;
using MobiFlow.Api.Features.Taller.Pdf;
using MobiFlow.Api.Features.Ventas.Pdf;

namespace MobiFlow.Api.Features.Taller;

[ApiController]
[Route("api/pedidos")]
public class PedidoController : ControllerBase
{
    private readonly PedidoService _service;
    private readonly FabricacionPdfService _pdfService;
    private readonly TrasladoPdfService _pdfTrasladoService;

    public PedidoController(
        PedidoService service,
        FabricacionPdfService pdfService,
        TrasladoPdfService pdfTrasladoService)
    {
        _service = service;
        _pdfService = pdfService;
        _pdfTrasladoService = pdfTrasladoService;
    }

    [Authorize(Policy = "FabricadorOAdministrador")]
    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? grupoEstado,
        [FromQuery] string? estadoPago,
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        [FromQuery] string? buscar,
        [FromQuery] int? pagina,
        [FromQuery] int? tamanoPagina,
        CancellationToken cancellationToken)
    {
        int paginaNormalizada = (pagina ?? 1) < 1 ? 1 : (pagina ?? 1);
        int tamanoNormalizado = (tamanoPagina ?? 20) < 1 ? 20 : (tamanoPagina ?? 20);

        var resultado = await _service.ListarAsync(
            grupoEstado,
            estadoPago,
            buscar,
            fechaInicio,
            fechaFin,
            paginaNormalizada,
            tamanoNormalizado,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoListarPedidos.Correcto => Ok(resultado.Resultado!),
            ResultadoListarPedidos.GrupoEstadoInvalido => BadRequest(new
            {
                mensaje = "Grupo de estado inválido."
            }),
            ResultadoListarPedidos.EstadoPagoInvalido => BadRequest(new
            {
                mensaje = "Estado de pago inválido."
            }),
            _ => BadRequest(new
            {
                mensaje = "Fechas inválidas o el inicio es posterior al fin."
            })
        };
    }

    [Authorize(Policy = "FabricadorOAdministrador")]
    [HttpGet("{idPedido:guid}")]
    public async Task<IActionResult> ObtenerDetalle(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerDetalleAsync(idPedido, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoObtenerPedido.Encontrado => Ok(resultado.Pedido!),
            _ => NotFound(new { mensaje = "El pedido no existe." })
        };
    }

    [Authorize(Policy = "FabricadorOAdministrador")]
    [HttpGet("fabricacion")]
    public async Task<IActionResult> ObtenerFabricacion(
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        [FromQuery] string? estadoFabricacion,
        CancellationToken cancellationToken)
    {
        var pedidos = await _service.ObtenerFabricacionAsync(
            fechaInicio, fechaFin, estadoFabricacion, cancellationToken);

        return Ok(pedidos);
    }

    [Authorize(Policy = "ChoferOAdministrador")]
    [HttpGet("despacho")]
    public async Task<IActionResult> ObtenerDespacho(
        [FromQuery] string? fecha,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerDespachoAsync(fecha, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoObtenerDespacho.Correcto => Ok(
                resultado.Pedidos ?? new List<PedidoDespachoResponse>()),
            _ => BadRequest(new
            {
                mensaje = "El filtro fecha debe ser 'hoy' o 'manana'."
            })
        };
    }

    [Authorize(Policy = "ChoferOAdministrador")]
    [HttpPost("despachar")]
    public async Task<IActionResult> Despachar(
        [FromQuery] string? fecha,
        CancellationToken cancellationToken)
    {
        string? tipoAcceso = User.FindFirstValue("tipoAcceso");
        string? idUsuarioClaim = User.FindFirstValue("idUsuario");

        if (string.IsNullOrWhiteSpace(tipoAcceso) ||
            !Guid.TryParse(idUsuarioClaim, out Guid idUsuario))
        {
            return Unauthorized(new { mensaje = "Usuario no identificado." });
        }

        var resultado = await _service.DespacharAsync(
            fecha,
            tipoAcceso,
            idUsuario,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoDespachar.Despachado => Ok(new
            {
                mensaje = "Despacho completado",
                cantidadDespachada = resultado.CantidadDespachada,
                fechaFiltro = resultado.FechaFiltro
            }),
            ResultadoDespachar.ConflictoConcurrente => Conflict(new
            {
                mensaje = "Conflicto concurrente al despachar. Intente nuevamente."
            }),
            _ => BadRequest(new
            {
                mensaje = "El filtro fecha debe ser 'hoy' o 'manana'."
            })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpPatch("{idPedido:guid}/entregar")]
    public async Task<IActionResult> Entregar(
        Guid idPedido,
        [FromBody] EntregarPedidoRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Datos inválidos." });
        }

        string? tipoAcceso = User.FindFirstValue("tipoAcceso");
        string? idUsuarioClaim = User.FindFirstValue("idUsuario");

        if (string.IsNullOrWhiteSpace(tipoAcceso))
        {
            return Unauthorized(new { mensaje = "Usuario no identificado." });
        }

        Guid idUsuario = Guid.Empty;

        if (tipoAcceso == "administrador" &&
            !Guid.TryParse(idUsuarioClaim, out idUsuario))
        {
            return Unauthorized(new { mensaje = "Usuario no identificado." });
        }

        var resultado = await _service.EntregarAsync(
            idPedido,
            request,
            tipoAcceso,
            idUsuario,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoEntregarPedido.Entregado => Ok(resultado.Respuesta!),
            ResultadoEntregarPedido.PedidoNoEncontrado => NotFound(new
            {
                mensaje = "El pedido no existe."
            }),
            ResultadoEntregarPedido.VendedorNoExiste => NotFound(new
            {
                mensaje = "El vendedor no existe o está inactivo."
            }),
            ResultadoEntregarPedido.VendedorObligatorio => BadRequest(new
            {
                mensaje = "El vendedor es obligatorio para entregar como tienda."
            }),
            _ => BadRequest(new
            {
                mensaje = "Transición de estado no permitida."
            })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("tienda")]
    public async Task<IActionResult> ListarParaTienda(
        [FromQuery] string? modoFecha,
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        [FromQuery] string? estadoPago,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ListarParaTiendaAsync(
            modoFecha,
            fechaInicio,
            fechaFin,
            estadoPago,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoListarPedidos.Correcto => Ok(
                resultado.Pedidos ?? new List<PedidoListaResponse>()),
            ResultadoListarPedidos.EstadoPagoInvalido => BadRequest(new
            {
                mensaje = "Estado de pago inválido."
            }),
            _ => BadRequest(new
            {
                mensaje = "Filtros de fecha inválidos."
            })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("tienda/{idPedido:guid}")]
    public async Task<IActionResult> ObtenerDetalleParaTienda(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        var pedido = await _service.ObtenerDetalleParaTiendaAsync(
            idPedido,
            cancellationToken);

        if (pedido is null)
        {
            return NotFound(new { mensaje = "El pedido no existe." });
        }

        return Ok(pedido);
    }

    [Authorize(Policy = "ChoferOAdministrador")]
    [HttpGet("traslado")]
    public async Task<IActionResult> ObtenerTraslado(
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        [FromQuery] string? estado,
        [FromQuery] string? buscar,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerTrasladoAsync(
            fechaInicio, fechaFin, estado, buscar, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoObtenerTraslado.Correcto => Ok(
                resultado.Pedidos ?? new List<PedidoTrasladoResponse>()),
            ResultadoObtenerTraslado.EstadoInvalido => BadRequest(new
            {
                mensaje = "Estado inválido."
            }),
            _ => BadRequest(new
            {
                mensaje = "Fechas inválidas o el inicio es posterior al fin."
            })
        };
    }

    [Authorize(Policy = "ChoferOAdministrador")]
    [HttpGet("traslado/{idPedido:guid}")]
    public async Task<IActionResult> ObtenerDetalleTraslado(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        var pedido = await _service.ObtenerTrasladoPorIdAsync(idPedido, cancellationToken);

        if (pedido is null)
        {
            return NotFound(new { mensaje = "El pedido no existe." });
        }

        return Ok(pedido);
    }

    [Authorize(Policy = "ChoferOAdministrador")]
    [HttpPost("traslado")]
    public async Task<IActionResult> ActualizarEstadoTraslado(
        [FromBody] ActualizarEstadoTrasladoRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Datos inválidos." });
        }

        string? tipoAcceso = User.FindFirstValue("tipoAcceso");
        string? idUsuarioClaim = User.FindFirstValue("idUsuario");

        if (string.IsNullOrWhiteSpace(tipoAcceso) ||
            !Guid.TryParse(idUsuarioClaim, out Guid idUsuario))
        {
            return Unauthorized(new { mensaje = "Usuario no identificado." });
        }

        var resultado = await _service.ActualizarEstadoTrasladoAsync(
            request.IdPedidos,
            request.EstadoDestino,
            tipoAcceso,
            idUsuario,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoActualizarTraslado.Correcto => Ok(resultado.Respuesta!),
            ResultadoActualizarTraslado.EstadoInvalido => BadRequest(new
            {
                mensaje = "Estado destino inválido."
            }),
            ResultadoActualizarTraslado.SeleccionVacia => BadRequest(new
            {
                mensaje = "Seleccione al menos un pedido."
            }),
            ResultadoActualizarTraslado.ConflictoConcurrente => Conflict(new
            {
                mensaje = "Conflicto concurrente al actualizar los pedidos. Intente nuevamente."
            }),
            _ => BadRequest(new
            {
                mensaje = "Transición de estado no permitida."
            })
        };
    }

    [Authorize(Policy = "ChoferOAdministrador")]
    [HttpPost("traslado-pdf")]
    public async Task<IActionResult> ObtenerPdfTraslado(
        [FromBody] FabricacionPdfRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null ||
            request.IdPedidos is null ||
            request.IdPedidos.Count == 0)
        {
            return BadRequest(new { mensaje = "Seleccione al menos un pedido." });
        }

        if (request.IdPedidos.Count > 500)
        {
            return BadRequest(new { mensaje = "La selección supera el máximo permitido (500 pedidos)." });
        }

        string? tipoAcceso = User.FindFirstValue("tipoAcceso");
        string? idUsuarioClaim = User.FindFirstValue("idUsuario");

        if (string.IsNullOrWhiteSpace(tipoAcceso) ||
            !Guid.TryParse(idUsuarioClaim, out Guid idUsuario))
        {
            return Unauthorized(new { mensaje = "Usuario no identificado." });
        }

        var pedidos = await _service.ObtenerTrasladoPorIdsAsync(
            request.IdPedidos, cancellationToken);

        if (pedidos.Count == 0)
        {
            return NotFound(new { mensaje = "Ninguno de los pedidos seleccionados es válido." });
        }

        string nombreChofer = await _service.ObtenerNombreChoferAsync(
            tipoAcceso, idUsuario, cancellationToken);

        byte[] pdf = _pdfTrasladoService.Generar(pedidos, nombreChofer);

        TimeZoneInfo zonaLima = MobiFlowPdfStyles.ObtenerZonaHorariaLima();
        DateTime ahoraLima = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, zonaLima);

        string nombre = $"listado-traslado-{ahoraLima:yyyy-MM-dd}.pdf";

        return File(pdf, "application/pdf", nombre);
    }

    [Authorize(Policy = "FabricadorOAdministrador")]
    [HttpPatch("{idPedido:guid}/estado-fabricacion")]
    public async Task<IActionResult> ActualizarEstadoFabricacion(
        Guid idPedido,
        [FromBody] ActualizarEstadoFabricacionRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Datos inválidos." });
        }

        string? tipoAcceso = User.FindFirstValue("tipoAcceso");
        string? idUsuarioClaim = User.FindFirstValue("idUsuario");

        if (string.IsNullOrWhiteSpace(tipoAcceso) ||
            !Guid.TryParse(idUsuarioClaim, out Guid idUsuario))
        {
            return Unauthorized(new { mensaje = "Usuario no identificado." });
        }

        var resultado = await _service.ActualizarEstadoFabricacionAsync(
            idPedido,
            request,
            tipoAcceso,
            idUsuario,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoActualizarEstadoFabricacion.Actualizado => Ok(resultado.Respuesta!),
            ResultadoActualizarEstadoFabricacion.PedidoNoEncontrado => NotFound(new
            {
                mensaje = "El pedido no existe."
            }),
            ResultadoActualizarEstadoFabricacion.PedidoSinMuebles => NotFound(new
            {
                mensaje = "El pedido no contiene muebles personalizados."
            }),
            ResultadoActualizarEstadoFabricacion.EstadoInvalido => BadRequest(new
            {
                mensaje = "Estado de fabricación inválido."
            }),
            _ => BadRequest(new
            {
                mensaje = "Transición de estado no permitida."
            })
        };
    }

    [Authorize(Policy = "FabricadorOAdministrador")]
    [HttpGet("fabricacion/{idPedido:guid}")]
    public async Task<IActionResult> ObtenerDetalleFabricacion(
        Guid idPedido,
        CancellationToken cancellationToken)
    {
        var pedido = await _service.ObtenerFabricacionPorIdAsync(idPedido, cancellationToken);

        if (pedido is null)
        {
            return NotFound(new { mensaje = "El pedido no existe o no contiene muebles." });
        }

        return Ok(pedido);
    }

    [Authorize(Policy = "FabricadorOAdministrador")]
    [HttpPost("fabricacion-pdf")]
    public async Task<IActionResult> ObtenerPdfFabricacion(
        [FromBody] FabricacionPdfRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null ||
            request.IdPedidos is null ||
            request.IdPedidos.Count == 0)
        {
            return BadRequest(new { mensaje = "Seleccione al menos un pedido." });
        }

        if (request.IdPedidos.Count > 500)
        {
            return BadRequest(new { mensaje = "La selección supera el máximo permitido (500 pedidos)." });
        }

        string? tipoAcceso = User.FindFirstValue("tipoAcceso");
        string? idUsuarioClaim = User.FindFirstValue("idUsuario");

        if (string.IsNullOrWhiteSpace(tipoAcceso) ||
            !Guid.TryParse(idUsuarioClaim, out Guid idUsuario))
        {
            return Unauthorized(new { mensaje = "Usuario no identificado." });
        }

        var pedidos = await _service.ObtenerPedidosParaPdfAsync(request.IdPedidos, cancellationToken);

        if (pedidos.Count == 0)
        {
            return NotFound(new { mensaje = "Ninguno de los pedidos seleccionados es válido." });
        }

        string nombreFabricador = await _service.ObtenerNombreFabricadorAsync(
            tipoAcceso, idUsuario, cancellationToken);

        byte[] pdf = _pdfService.Generar(pedidos, nombreFabricador);

        TimeZoneInfo zonaLima = MobiFlowPdfStyles.ObtenerZonaHorariaLima();
        DateTime ahoraLima = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, zonaLima);

        string nombre = $"listado-fabricacion-{ahoraLima:yyyy-MM-dd}.pdf";

        return File(pdf, "application/pdf", nombre);
    }
}

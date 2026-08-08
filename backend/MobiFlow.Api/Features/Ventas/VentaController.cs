using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Features.Ventas.Pdf;

namespace MobiFlow.Api.Features.Ventas;

[ApiController]
[Route("api/ventas")]
public class VentaController : ControllerBase
{
    private readonly VentaService _service;
    private readonly VentaPdfService _pdfService;

    public VentaController(VentaService service, VentaPdfService pdfService)
    {
        _service = service;
        _pdfService = pdfService;
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? tipoComprobante,
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        [FromQuery] string? buscar,
        [FromQuery] string? estadoPago,
        [FromQuery] int? pagina,
        [FromQuery] int? tamanoPagina,
        CancellationToken cancellationToken)
    {
        int paginaNormalizada = (pagina ?? 1) < 1 ? 1 : (pagina ?? 1);
        int tamanoNormalizado = (tamanoPagina ?? 20) < 1 ? 20 : (tamanoPagina ?? 20);

        var resultado = await _service.ListarAsync(
            tipoComprobante,
            estadoPago,
            buscar,
            fechaInicio,
            fechaFin,
            paginaNormalizada,
            tamanoNormalizado,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoListarVentas.Correcto => Ok(resultado.Resultado!),
            ResultadoListarVentas.TipoComprobanteInvalido => BadRequest(new
            {
                mensaje = "Tipo de comprobante inválido."
            }),
            ResultadoListarVentas.EstadoPagoInvalido => BadRequest(new
            {
                mensaje = "Estado de pago inválido."
            }),
            _ => BadRequest(new
            {
                mensaje = "Fechas inválidas o el inicio es posterior al fin."
            })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpPost]
    public async Task<IActionResult> Crear(
        [FromBody] CrearVentaRequest request,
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

        var resultado = await _service.RegistrarVentaDirectaAsync(
            request,
            tipoAcceso,
            idUsuario,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoRegistrarVenta.Creada => StatusCode(201, resultado.Respuesta!),
            ResultadoRegistrarVenta.ClienteNoExiste => NotFound(new
            {
                mensaje = "El cliente no existe."
            }),
            ResultadoRegistrarVenta.VendedorNoExiste => NotFound(new
            {
                mensaje = "El vendedor no existe o está inactivo."
            }),
            ResultadoRegistrarVenta.SillaNoExiste => NotFound(new
            {
                mensaje = "Una de las sillas no existe o está inactiva."
            }),
            ResultadoRegistrarVenta.TipoComprobanteIncompatible => BadRequest(new
            {
                mensaje = "El tipo de comprobante no es compatible con el cliente."
            }),
            _ => BadRequest(new { mensaje = resultado.Mensaje ?? "Datos inválidos." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("{idVenta:guid}")]
    public async Task<IActionResult> ObtenerPorId(
        Guid idVenta,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerPorIdAsync(idVenta, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoObtenerVenta.Encontrada => Ok(resultado.Venta!),
            _ => NotFound(new { mensaje = "Venta no encontrada" })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("{idVenta:guid}/pdf")]
    public async Task<IActionResult> ObtenerPdf(
        Guid idVenta,
        CancellationToken cancellationToken)
    {
        var resultado = await _pdfService.GenerarAsync(idVenta, cancellationToken);

        if (resultado is null)
        {
            return NotFound(new { mensaje = "Venta no encontrada" });
        }

        return File(resultado.Pdf, "application/pdf", $"venta-{resultado.NumeroInterno}.pdf");
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpPost("{idVenta:guid}/pagos")]
    public async Task<IActionResult> RegistrarPago(
        Guid idVenta,
        [FromBody] RegistrarPagoVentaRequest request,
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

        var resultado = await _service.RegistrarPagoAsync(
            idVenta,
            request,
            tipoAcceso,
            idUsuario,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoRegistrarPago.Pagado => StatusCode(201, resultado.Respuesta!),
            ResultadoRegistrarPago.VentaNoEncontrada => NotFound(new
            {
                mensaje = "La venta no existe."
            }),
            ResultadoRegistrarPago.VendedorNoExiste => NotFound(new
            {
                mensaje = "El vendedor no existe o está inactivo."
            }),
            ResultadoRegistrarPago.MontoExcedeSaldo => Conflict(new
            {
                mensaje = "El monto supera el saldo pendiente."
            }),
            ResultadoRegistrarPago.ConflictoConcurrente => Conflict(new
            {
                mensaje = "Conflicto concurrente al registrar el pago. Intente nuevamente."
            }),
            ResultadoRegistrarPago.VendedorObligatorio => BadRequest(new
            {
                mensaje = "El vendedor es obligatorio para registrar el pago como tienda."
            }),
            _ => BadRequest(new { mensaje = "Datos inválidos." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("{idVenta:guid}/pagos")]
    public async Task<IActionResult> ObtenerPagos(
        Guid idVenta,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerPagosAsync(idVenta, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoObtenerPagos.Encontrada => Ok(resultado.Resumen!),
            _ => NotFound(new { mensaje = "Venta no encontrada" })
        };
    }
}

using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Features.Ventas.Pdf;

namespace MobiFlow.Api.Features.Ventas;

[ApiController]
[Route("api/cotizaciones")]
public class CotizacionController : ControllerBase
{
    private readonly CotizacionService _service;
    private readonly VentaService _ventaService;
    private readonly CotizacionPdfService _pdfService;

    public CotizacionController(
        CotizacionService service,
        VentaService ventaService,
        CotizacionPdfService pdfService)
    {
        _service = service;
        _ventaService = ventaService;
        _pdfService = pdfService;
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        [FromQuery] string? estado,
        [FromQuery] string? buscar,
        [FromQuery] int? pagina,
        [FromQuery] int? tamanoPagina,
        CancellationToken cancellationToken)
    {
        int paginaNormalizada = (pagina ?? 1) < 1 ? 1 : (pagina ?? 1);
        int tamanoNormalizado = (tamanoPagina ?? 20) < 1 ? 20 : (tamanoPagina ?? 20);

        var resultado = await _service.ListarAsync(
            estado,
            buscar,
            fechaInicio,
            fechaFin,
            paginaNormalizada,
            tamanoNormalizado,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoListarCotizaciones.Correcto => Ok(resultado.Resultado!),
            ResultadoListarCotizaciones.EstadoInvalido => BadRequest(new
            {
                mensaje = "Estado inválido."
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
        [FromBody] CrearCotizacionRequest request,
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

        var resultado = await _service.CrearAsync(
            request,
            tipoAcceso,
            idUsuario,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoCrearCotizacion.Valida => StatusCode(201, resultado.Respuesta!),
            ResultadoCrearCotizacion.ClienteNoExiste => NotFound(new
            {
                mensaje = "El cliente no existe."
            }),
            ResultadoCrearCotizacion.VendedorNoExiste => NotFound(new
            {
                mensaje = "El vendedor no existe o está inactivo."
            }),
            ResultadoCrearCotizacion.SillaNoExiste => NotFound(new
            {
                mensaje = "Una de las sillas no existe o está inactiva."
            }),
            _ => BadRequest(new { mensaje = resultado.Mensaje ?? "Datos inválidos." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("{codigo}")]
    public async Task<IActionResult> ObtenerPorCodigo(
        string codigo,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerPorCodigoAsync(codigo, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoObtenerCotizacion.Encontrada => Ok(resultado.Cotizacion!),
            ResultadoObtenerCotizacion.NoEncontrada => NotFound(new
            {
                mensaje = "Cotización no encontrada"
            }),
            _ => BadRequest(new { mensaje = "El código es obligatorio." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("{codigo}/pdf")]
    public async Task<IActionResult> ObtenerPdf(
        string codigo,
        CancellationToken cancellationToken)
    {
        string codigoNormalizado = codigo?.Trim() ?? string.Empty;

        if (codigoNormalizado.Length == 0)
        {
            return BadRequest(new { mensaje = "El código es obligatorio." });
        }

        byte[]? pdf = await _pdfService.GenerarAsync(codigoNormalizado, cancellationToken);

        if (pdf is null)
        {
            return NotFound(new { mensaje = "Cotización no encontrada" });
        }

        return File(pdf, "application/pdf", $"cotizacion-{codigoNormalizado}.pdf");
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpPost("{codigo}/solicitar-recotizacion")]
    public async Task<IActionResult> SolicitarRecotizacion(
        string codigo,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.SolicitarRecotizacionAsync(codigo, cancellationToken);

        return resultado.Estado switch
        {
            ResultadoSolicitarRecotizacion.Creada => StatusCode(201, resultado.Respuesta!),
            ResultadoSolicitarRecotizacion.NoEncontrada => NotFound(new
            {
                mensaje = "Cotización no encontrada"
            }),
            ResultadoSolicitarRecotizacion.Duplicada => Conflict(new
            {
                mensaje = "Ya existe una recotización pendiente para esta cotización."
            }),
            ResultadoSolicitarRecotizacion.NoExpirada => BadRequest(new
            {
                mensaje = "La cotización no está expirada."
            }),
            _ => BadRequest(new { mensaje = "El código es obligatorio." })
        };
    }

    [Authorize(Policy = "Administrador")]
    [HttpPost("{codigo}/autorizar-recotizacion")]
    public async Task<IActionResult> AutorizarRecotizacion(
        string codigo,
        [FromBody] AutorizarRecotizacionRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Datos inválidos." });
        }

        string? idUsuarioClaim = User.FindFirstValue("idUsuario");

        if (!Guid.TryParse(idUsuarioClaim, out Guid idAdministrador))
        {
            return Unauthorized(new { mensaje = "Usuario no identificado." });
        }

        var resultado = await _service.AutorizarRecotizacionAsync(
            codigo,
            idAdministrador,
            request,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoAutorizarRecotizacion.Autorizada => Ok(resultado.Respuesta!),
            ResultadoAutorizarRecotizacion.NoEncontrada => NotFound(new
            {
                mensaje = "Cotización no encontrada"
            }),
            ResultadoAutorizarRecotizacion.NoPendiente => BadRequest(new
            {
                mensaje = "La cotización no está pendiente de autorización."
            }),
            ResultadoAutorizarRecotizacion.PrecioNegativo => BadRequest(new
            {
                mensaje = "Los precios no pueden ser negativos."
            }),
            ResultadoAutorizarRecotizacion.DetallesDuplicados => BadRequest(new
            {
                mensaje = "Hay detalles duplicados en la solicitud."
            }),
            ResultadoAutorizarRecotizacion.DetalleNoPertenece => BadRequest(new
            {
                mensaje = "Un detalle no pertenece a esta recotización."
            }),
            _ => BadRequest(new { mensaje = "El código es obligatorio." })
        };
    }

    [Authorize(Policy = "Administrador")]
    [HttpPost("{codigo}/rechazar-recotizacion")]
    public async Task<IActionResult> RechazarRecotizacion(
        string codigo,
        CancellationToken cancellationToken)
    {
        string? idUsuarioClaim = User.FindFirstValue("idUsuario");

        if (!Guid.TryParse(idUsuarioClaim, out _))
        {
            return Unauthorized(new { mensaje = "Usuario no identificado." });
        }

        var resultado = await _service.RechazarRecotizacionAsync(
            codigo,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoRechazarRecotizacion.Rechazada => Ok(new
            {
                mensaje = "Recotización rechazada",
                codigo = resultado.Codigo
            }),
            ResultadoRechazarRecotizacion.NoEncontrada => NotFound(new
            {
                mensaje = "Cotización no encontrada"
            }),
            ResultadoRechazarRecotizacion.NoPendiente => BadRequest(new
            {
                mensaje = "La cotización no está pendiente de autorización."
            }),
            _ => BadRequest(new { mensaje = "El código es obligatorio." })
        };
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpPost("{codigo}/convertir-a-venta")]
    public async Task<IActionResult> ConvertirAVenta(
        string codigo,
        [FromBody] ConvertirCotizacionAVentaRequest request,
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

        var resultado = await _ventaService.ConvertirAVentaAsync(
            codigo,
            request,
            tipoAcceso,
            idUsuario,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoRegistrarVenta.Creada => StatusCode(201, resultado.Respuesta!),
            ResultadoRegistrarVenta.CotizacionNoEncontrada => NotFound(new
            {
                mensaje = "Cotización no encontrada"
            }),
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
            ResultadoRegistrarVenta.CotizacionNoDisponible => Conflict(new
            {
                mensaje = "La cotización ya fue convertida o dejó de estar vigente."
            }),
            ResultadoRegistrarVenta.TipoComprobanteIncompatible => BadRequest(new
            {
                mensaje = "El tipo de comprobante no es compatible con el cliente."
            }),
            ResultadoRegistrarVenta.CodigoVacio => BadRequest(new
            {
                mensaje = "El código es obligatorio."
            }),
            _ => BadRequest(new { mensaje = resultado.Mensaje ?? "Datos inválidos." })
        };
    }

    [Authorize(Policy = "Administrador")]
    [HttpPost("expirar-vencidas")]
    public async Task<IActionResult> ExpirarVencidas(CancellationToken cancellationToken)
    {
        var resultado = await _service.ExpirarVencidasAsync(cancellationToken);

        return Ok(new
        {
            mensaje = "Proceso de expiración completado",
            cantidadExpiradas = resultado.CantidadExpiradas,
            fechaProceso = resultado.FechaProceso
        });
    }
}

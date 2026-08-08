using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MobiFlow.Api.Features.Sistema.Dtos;

namespace MobiFlow.Api.Features.Sistema;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AuthService _authService;

    private const string MensajeFueraDeHorario =
        "Plataforma disponible en horario de atención (9:00 a. m. - 8:00 p. m.)";

    public AuthController(AuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("login-tienda")]
    public async Task<IActionResult> LoginTienda(
        [FromBody] LoginTiendaRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Faltan campos obligatorios." });
        }

        var resultado = await _authService.ValidarCredencialesAsync(
            request,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoLogin.Correcto => Ok(new LoginResponse
            {
                Mensaje = "Inicio de sesión correcto",
                TipoAcceso = "tienda",
                Token = resultado.Token ?? string.Empty,
                ExpiraEn = resultado.ExpiraEn,
                NombreCompleto = resultado.NombreCompleto ?? "Tienda"
            }),
            ResultadoLogin.Incorrecto => Unauthorized(new
            {
                mensaje = "Usuario o contraseña incorrectos"
            }),
            ResultadoLogin.FueraDeHorario => StatusCode(403, new
            {
                mensaje = MensajeFueraDeHorario
            }),
            _ => BadRequest(new { mensaje = "Faltan campos obligatorios." })
        };
    }

    [HttpPost("login-individual")]
    public async Task<IActionResult> LoginIndividual(
        [FromBody] LoginIndividualRequest request,
        CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { mensaje = "Faltan campos obligatorios." });
        }

        var resultado = await _authService.ValidarCredencialesIndividualAsync(
            request,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoLogin.Correcto => Ok(new LoginResponse
            {
                Mensaje = "Inicio de sesión correcto",
                TipoAcceso = resultado.TipoAcceso ?? string.Empty,
                Token = resultado.Token ?? string.Empty,
                ExpiraEn = resultado.ExpiraEn,
                NombreCompleto = resultado.NombreCompleto ?? string.Empty
            }),
            ResultadoLogin.Incorrecto => Unauthorized(new
            {
                mensaje = "Usuario o contraseña incorrectos"
            }),
            ResultadoLogin.FueraDeHorario => StatusCode(403, new
            {
                mensaje = MensajeFueraDeHorario
            }),
            _ => BadRequest(new { mensaje = "Faltan campos obligatorios." })
        };
    }

    [Authorize]
    [HttpGet("prueba-protegida")]
    public IActionResult PruebaProtegida()
    {
        return Ok(new { mensaje = "Acceso autorizado." });
    }
}

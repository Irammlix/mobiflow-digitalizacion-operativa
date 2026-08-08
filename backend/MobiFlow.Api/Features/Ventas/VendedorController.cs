using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MobiFlow.Api.Features.Ventas;

[ApiController]
[Route("api/vendedores")]
public class VendedorController : ControllerBase
{
    private readonly VendedorService _service;

    public VendedorController(VendedorService service)
    {
        _service = service;
    }

    [Authorize(Policy = "TiendaOAdministrador")]
    [HttpGet("activos")]
    public async Task<IActionResult> ObtenerActivos(CancellationToken cancellationToken)
    {
        var vendedores = await _service.ObtenerActivosAsync(cancellationToken);

        return Ok(vendedores);
    }
}

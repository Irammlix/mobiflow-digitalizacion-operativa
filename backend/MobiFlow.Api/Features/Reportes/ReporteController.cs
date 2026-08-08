using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MobiFlow.Api.Features.Reportes;

[ApiController]
[Route("api/reportes")]
public class ReporteController : ControllerBase
{
    private readonly ReporteService _service;
    private readonly ReportePdfService _pdfService;
    private readonly ReporteExcelService _excelService;

    public ReporteController(
        ReporteService service,
        ReportePdfService pdfService,
        ReporteExcelService excelService)
    {
        _service = service;
        _pdfService = pdfService;
        _excelService = excelService;
    }

    [Authorize(Policy = "Administrador")]
    [HttpGet("resumen-ventas")]
    public async Task<IActionResult> ObtenerResumen(
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerResumenAsync(
            fechaInicio,
            fechaFin,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoResumenVentas.Correcto => Ok(resultado.Resumen!),
            _ => BadRequest(new
            {
                mensaje = "Fechas inválidas o el inicio es posterior al fin."
            })
        };
    }

    [Authorize(Policy = "Administrador")]
    [HttpGet("vendedores")]
    public async Task<IActionResult> ObtenerVendedores(
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerVendedoresAsync(
            fechaInicio,
            fechaFin,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoObtenerVendedores.Correcto => Ok(resultado.Reporte!),
            _ => BadRequest(new
            {
                mensaje = "Fechas inválidas o el inicio es posterior al fin."
            })
        };
    }

    [Authorize(Policy = "Administrador")]
    [HttpGet("resumen-operativo")]
    public async Task<IActionResult> ObtenerResumenOperativo(CancellationToken cancellationToken)
    {
        var resumen = await _service.ObtenerResumenOperativoAsync(cancellationToken);

        return Ok(resumen);
    }

    [Authorize(Policy = "Administrador")]
    [HttpGet("ventas-detallado")]
    public async Task<IActionResult> ObtenerVentasDetallado(
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerVentasDetalladoAsync(
            fechaInicio,
            fechaFin,
            cancellationToken);

        return resultado.Estado switch
        {
            ResultadoObtenerVentasDetallado.Correcto => Ok(resultado.Reporte!),
            _ => BadRequest(new
            {
                mensaje = "Fechas inválidas o el inicio es posterior al fin."
            })
        };
    }

    [Authorize(Policy = "Administrador")]
    [HttpGet("ventas-pdf")]
    public async Task<IActionResult> ObtenerVentasPdf(
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerVentasDetalladoAsync(
            fechaInicio,
            fechaFin,
            cancellationToken);

        if (resultado.Estado != ResultadoObtenerVentasDetallado.Correcto)
        {
            return BadRequest(new
            {
                mensaje = "Fechas inválidas o el inicio es posterior al fin."
            });
        }

        byte[] pdf = _pdfService.Generar(resultado.Reporte!);

        string nombre = $"reporte-ventas-{fechaInicio:yyyy-MM-dd}-{fechaFin:yyyy-MM-dd}.pdf";

        return File(pdf, "application/pdf", nombre);
    }

    [Authorize(Policy = "Administrador")]
    [HttpGet("ventas-excel")]
    public async Task<IActionResult> ObtenerVentasExcel(
        [FromQuery] DateOnly? fechaInicio,
        [FromQuery] DateOnly? fechaFin,
        CancellationToken cancellationToken)
    {
        var resultado = await _service.ObtenerVentasDetalladoAsync(
            fechaInicio,
            fechaFin,
            cancellationToken);

        if (resultado.Estado != ResultadoObtenerVentasDetallado.Correcto)
        {
            return BadRequest(new
            {
                mensaje = "Fechas inválidas o el inicio es posterior al fin."
            });
        }

        byte[] excel = _excelService.Generar(resultado.Reporte!);

        string nombre = $"reporte-ventas-cobros-{fechaInicio:yyyy-MM-dd}-{fechaFin:yyyy-MM-dd}.xlsx";

        return File(
            excel,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            nombre);
    }
}

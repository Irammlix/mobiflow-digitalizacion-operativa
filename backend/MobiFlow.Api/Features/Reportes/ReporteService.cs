using MobiFlow.Api.Features.Reportes.Dtos;

namespace MobiFlow.Api.Features.Reportes;

public enum ResultadoResumenVentas
{
    Correcto,
    FechasInvalidas
}

public sealed record ResultadoResumenVentasYCobros(
    ResultadoResumenVentas Estado,
    ResumenVentasYCobrosResponse? Resumen = null);

public enum ResultadoObtenerVendedores
{
    Correcto,
    FechasInvalidas
}

public sealed record ResultadoReporteVendedores(
    ResultadoObtenerVendedores Estado,
    ReporteVendedoresResponse? Reporte = null);

public enum ResultadoObtenerVentasDetallado
{
    Correcto,
    FechasInvalidas
}

public sealed record ResultadoReporteVentasDetallado(
    ResultadoObtenerVentasDetallado Estado,
    ReporteVentasDetalladoResponse? Reporte = null);

public class ReporteService
{
    private readonly ReporteRepository _repository;

    public ReporteService(ReporteRepository repository)
    {
        _repository = repository;
    }

    public async Task<ResultadoResumenVentasYCobros> ObtenerResumenAsync(
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        CancellationToken cancellationToken)
    {
        if (fechaInicio is null || fechaFin is null || fechaInicio.Value > fechaFin.Value)
        {
            return new ResultadoResumenVentasYCobros(ResultadoResumenVentas.FechasInvalidas);
        }

        var zonaLima = ObtenerZonaHorariaLima();

        var inicioLima = fechaInicio.Value.ToDateTime(TimeOnly.MinValue);
        var finLima = fechaFin.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);

        var inicioUtc = TimeZoneInfo.ConvertTimeToUtc(inicioLima, zonaLima);
        var finUtc = TimeZoneInfo.ConvertTimeToUtc(finLima, zonaLima);

        var datos = await _repository.ObtenerResumenAsync(
            inicioUtc,
            finUtc,
            cancellationToken);

        return new ResultadoResumenVentasYCobros(
            ResultadoResumenVentas.Correcto,
            new ResumenVentasYCobrosResponse
            {
                Periodo = new PeriodoReporte
                {
                    FechaInicio = fechaInicio.Value,
                    FechaFin = fechaFin.Value
                },
                Ventas = datos.Ventas,
                Cobros = datos.Cobros,
                SaldoPendienteTotal = datos.SaldoPendienteTotal,
                FechaGeneracion = DateTimeOffset.UtcNow
            });
    }

    public async Task<ResultadoReporteVendedores> ObtenerVendedoresAsync(
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        CancellationToken cancellationToken)
    {
        if (fechaInicio is null || fechaFin is null || fechaInicio.Value > fechaFin.Value)
        {
            return new ResultadoReporteVendedores(ResultadoObtenerVendedores.FechasInvalidas);
        }

        var zonaLima = ObtenerZonaHorariaLima();

        var inicioLima = fechaInicio.Value.ToDateTime(TimeOnly.MinValue);
        var finLima = fechaFin.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);

        var inicioUtc = TimeZoneInfo.ConvertTimeToUtc(inicioLima, zonaLima);
        var finUtc = TimeZoneInfo.ConvertTimeToUtc(finLima, zonaLima);

        var vendedores = await _repository.ObtenerDesempenoVendedoresAsync(
            inicioUtc,
            finUtc,
            cancellationToken);

        return new ResultadoReporteVendedores(
            ResultadoObtenerVendedores.Correcto,
            new ReporteVendedoresResponse
            {
                Periodo = new PeriodoReporte
                {
                    FechaInicio = fechaInicio.Value,
                    FechaFin = fechaFin.Value
                },
                FechaGeneracion = DateTimeOffset.UtcNow,
                Vendedores = vendedores
            });
    }

    public async Task<ResumenOperativoResponse> ObtenerResumenOperativoAsync(
        CancellationToken cancellationToken)
    {
        var datos = await _repository.ObtenerResumenOperativoAsync(cancellationToken);

        return new ResumenOperativoResponse
        {
            Cotizaciones = datos.Cotizaciones,
            Pedidos = datos.Pedidos,
            Inventario = datos.Inventario,
            Comprobantes = datos.Comprobantes,
            FechaGeneracion = DateTimeOffset.UtcNow
        };
    }

    public async Task<ResultadoReporteVentasDetallado> ObtenerVentasDetalladoAsync(
        DateOnly? fechaInicio,
        DateOnly? fechaFin,
        CancellationToken cancellationToken)
    {
        if (fechaInicio is null || fechaFin is null || fechaInicio.Value > fechaFin.Value)
        {
            return new ResultadoReporteVentasDetallado(
                ResultadoObtenerVentasDetallado.FechasInvalidas);
        }

        var zonaLima = ObtenerZonaHorariaLima();

        var inicioLima = fechaInicio.Value.ToDateTime(TimeOnly.MinValue);
        var finLima = fechaFin.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);

        var inicioUtc = TimeZoneInfo.ConvertTimeToUtc(inicioLima, zonaLima);
        var finUtc = TimeZoneInfo.ConvertTimeToUtc(finLima, zonaLima);

        var datos = await _repository.ObtenerVentasDetalladoAsync(
            inicioUtc,
            finUtc,
            cancellationToken);

        return new ResultadoReporteVentasDetallado(
            ResultadoObtenerVentasDetallado.Correcto,
            new ReporteVentasDetalladoResponse
            {
                Periodo = new PeriodoReporte
                {
                    FechaInicio = fechaInicio.Value,
                    FechaFin = fechaFin.Value
                },
                FechaGeneracion = DateTimeOffset.UtcNow,
                Ventas = datos.Ventas,
                Cobros = datos.Cobros,
                SaldoPendienteTotal = datos.SaldoPendienteTotal,
                ListaVentas = datos.ListaVentas,
                ListaPagos = datos.ListaPagos,
                ResumenMetodosPago = datos.ResumenMetodosPago
            });
    }

    private static TimeZoneInfo ObtenerZonaHorariaLima()
    {
        foreach (var id in new[] { "America/Lima", "SA Pacific Standard Time" })
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(id);
            }
            catch (TimeZoneNotFoundException)
            {
            }
        }

        return TimeZoneInfo.Utc;
    }
}

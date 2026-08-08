using MobiFlow.Api.Features.Catalogo.Dtos;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Catalogo;

public enum ResultadoBuscarSilla
{
    Correcto,
    TextoMuyCorto
}

public sealed record ResultadoBusquedaSillas(
    ResultadoBuscarSilla Estado,
    List<SillaBusquedaResponse>? Sillas = null);

public enum ResultadoIngresarStock
{
    Ingresado,
    DatosInvalidos,
    SillaNoEncontrada
}

public sealed record ResultadoIngresarStockSilla(
    ResultadoIngresarStock Estado,
    IngresoStockResponse? Ingreso = null);

public enum ResultadoCrearSilla
{
    Creada,
    DatosInvalidos,
    CategoriaNoExiste,
    ModeloDuplicado
}

public sealed record ResultadoCreacionSilla(
    ResultadoCrearSilla Estado,
    SillaResponse? Silla = null);

public class SillaService
{
    private readonly SillaRepository _repository;

    public SillaService(SillaRepository repository)
    {
        _repository = repository;
    }

    public async Task<ResultadoCreacionSilla> CrearAsync(
        CrearSillaRequest request,
        CancellationToken cancellationToken)
    {
        string modelo = request.Modelo.Trim();
        string color = request.Color.Trim();

        if (string.IsNullOrWhiteSpace(modelo) ||
            string.IsNullOrWhiteSpace(color) ||
            color.Length > 50 ||
            string.IsNullOrWhiteSpace(request.Especificaciones) ||
            request.PrecioReferencial < 0 ||
            request.StockInicial < 0 ||
            (request.UmbralAlertaStock.HasValue && request.UmbralAlertaStock.Value < 0))
        {
            return new ResultadoCreacionSilla(ResultadoCrearSilla.DatosInvalidos);
        }

        if (!await _repository.ExisteCategoriaAsync(request.IdCategoriaSilla, cancellationToken))
        {
            return new ResultadoCreacionSilla(ResultadoCrearSilla.CategoriaNoExiste);
        }

        if (await _repository.ExisteSillaEnCategoriaModeloColorAsync(
                request.IdCategoriaSilla,
                modelo,
                color,
                cancellationToken))
        {
            return new ResultadoCreacionSilla(ResultadoCrearSilla.ModeloDuplicado);
        }

        var silla = new Silla
        {
            IdSilla = Guid.NewGuid(),
            IdCategoriaSilla = request.IdCategoriaSilla,
            Modelo = modelo,
            Color = color,
            FotoUrl = string.IsNullOrWhiteSpace(request.FotoUrl) ? null : request.FotoUrl,
            Especificaciones = request.Especificaciones.Trim(),
            PrecioReferencial = request.PrecioReferencial,
            StockDisponible = request.StockInicial,
            UmbralAlertaStock = request.UmbralAlertaStock ?? 3,
            EstadoCatalogacion = "catalogado",
            EsActivo = true,
            FechaRegistro = DateTimeOffset.UtcNow
        };

        await _repository.CrearAsync(silla, cancellationToken);

        return new ResultadoCreacionSilla(
            ResultadoCrearSilla.Creada,
            new SillaResponse
            {
                IdSilla = silla.IdSilla,
                IdCategoriaSilla = silla.IdCategoriaSilla,
                Modelo = silla.Modelo,
                Color = silla.Color,
                FotoUrl = silla.FotoUrl,
                Especificaciones = silla.Especificaciones,
                PrecioReferencial = silla.PrecioReferencial,
                StockDisponible = silla.StockDisponible,
                UmbralAlertaStock = silla.UmbralAlertaStock,
                EstadoCatalogacion = silla.EstadoCatalogacion,
                EsActivo = silla.EsActivo,
                FechaRegistro = silla.FechaRegistro
            });
    }

    public async Task<ResultadoBusquedaSillas> BuscarAsync(
        string? buscar,
        CancellationToken cancellationToken)
    {
        string termino = buscar?.Trim() ?? string.Empty;

        if (termino.Length < 2)
        {
            return new ResultadoBusquedaSillas(ResultadoBuscarSilla.TextoMuyCorto);
        }

        var sillas = await _repository.BuscarAsync(termino, cancellationToken);

        return new ResultadoBusquedaSillas(ResultadoBuscarSilla.Correcto, sillas);
    }

    public async Task<ResultadoIngresarStockSilla> IngresarStockAsync(
        Guid idSilla,
        IngresoStockRequest request,
        Guid idAdministrador,
        CancellationToken cancellationToken)
    {
        string origen = request.Origen.Trim();

        bool origenValido = origen == "proveedor_nacional" || origen == "importacion";

        if (request.Cantidad <= 0 || !origenValido)
        {
            return new ResultadoIngresarStockSilla(ResultadoIngresarStock.DatosInvalidos);
        }

        var resultado = await _repository.IngresarStockAsync(
            idSilla,
            request.Cantidad,
            origen,
            idAdministrador,
            cancellationToken);

        if (resultado is null)
        {
            return new ResultadoIngresarStockSilla(ResultadoIngresarStock.SillaNoEncontrada);
        }

        return new ResultadoIngresarStockSilla(
            ResultadoIngresarStock.Ingresado,
            new IngresoStockResponse
            {
                CantidadAnterior = resultado.CantidadAnterior,
                CantidadIngresada = resultado.CantidadIngresada,
                CantidadNueva = resultado.CantidadNueva
            });
    }
}

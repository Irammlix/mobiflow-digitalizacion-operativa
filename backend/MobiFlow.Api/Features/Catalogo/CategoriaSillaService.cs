using MobiFlow.Api.Features.Catalogo.Dtos;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Catalogo;

public enum ResultadoCrearCategoria
{
    Creada,
    NombreVacio,
    Duplicada
}

public sealed record ResultadoCrearCategoriaSilla(
    ResultadoCrearCategoria Estado,
    CategoriaSillaResponse? Categoria = null);

public class CategoriaSillaService
{
    private readonly CategoriaSillaRepository _repository;

    public CategoriaSillaService(CategoriaSillaRepository repository)
    {
        _repository = repository;
    }

    public async Task<ResultadoCrearCategoriaSilla> CrearAsync(
        CrearCategoriaSillaRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Nombre))
        {
            return new ResultadoCrearCategoriaSilla(ResultadoCrearCategoria.NombreVacio);
        }

        string nombre = request.Nombre.Trim();

        if (await _repository.ExistePorNombreAsync(nombre, cancellationToken))
        {
            return new ResultadoCrearCategoriaSilla(ResultadoCrearCategoria.Duplicada);
        }

        var categoria = new CategoriaSilla
        {
            IdCategoriaSilla = Guid.NewGuid(),
            Nombre = nombre
        };

        await _repository.CrearAsync(categoria, cancellationToken);

        return new ResultadoCrearCategoriaSilla(
            ResultadoCrearCategoria.Creada,
            new CategoriaSillaResponse
            {
                IdCategoriaSilla = categoria.IdCategoriaSilla,
                Nombre = categoria.Nombre
            });
    }
}

using MobiFlow.Api.Features.Ventas.Dtos;

namespace MobiFlow.Api.Features.Ventas;

public class VendedorService
{
    private readonly VendedorRepository _repository;

    public VendedorService(VendedorRepository repository)
    {
        _repository = repository;
    }

    public async Task<List<VendedorActivoResponse>> ObtenerActivosAsync(
        CancellationToken cancellationToken)
    {
        return await _repository.ObtenerActivosAsync(cancellationToken);
    }
}

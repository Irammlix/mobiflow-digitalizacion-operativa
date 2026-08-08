namespace MobiFlow.Api.Features.Taller.Dtos;

public class FabricacionPdfRequest
{
    public List<Guid> IdPedidos { get; set; } = new();
}

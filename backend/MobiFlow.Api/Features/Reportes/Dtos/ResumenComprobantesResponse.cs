namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ResumenComprobantesResponse
{
    public int PendienteEnvioSunat { get; set; }

    public int Rechazado { get; set; }

    public int Emitido { get; set; }
}

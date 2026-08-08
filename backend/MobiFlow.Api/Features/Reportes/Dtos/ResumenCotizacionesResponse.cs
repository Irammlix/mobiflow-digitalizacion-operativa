namespace MobiFlow.Api.Features.Reportes.Dtos;

public class ResumenCotizacionesResponse
{
    public int Vigente { get; set; }

    public int Expirada { get; set; }

    public int PendienteAutorizacion { get; set; }

    public int ConvertidaVenta { get; set; }
}

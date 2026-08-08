namespace MobiFlow.Api.Features.Sistema.Dtos;

public class LoginResponse
{
    public string Mensaje { get; set; } = string.Empty;

    public string TipoAcceso { get; set; } = "tienda";

    public string Token { get; set; } = string.Empty;

    public DateTime ExpiraEn { get; set; }

    public string NombreCompleto { get; set; } = string.Empty;
}

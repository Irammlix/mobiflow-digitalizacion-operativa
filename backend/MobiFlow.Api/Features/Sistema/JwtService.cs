using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace MobiFlow.Api.Features.Sistema;

public sealed record TokenAcceso(string Token, DateTime ExpiraEn);

public class JwtService
{
    private const int DuracionHoras = 8;

    private readonly string _secret;

    public JwtService(IConfiguration configuration)
    {
        _secret = configuration["JWT_SECRET"]
            ?? throw new InvalidOperationException(
                "No se encontró la configuración JWT_SECRET.");
    }

    public TokenAcceso GenerarToken(string tipoAcceso, Guid? idUsuario = null)
    {
        var now = DateTime.UtcNow;
        var expiraEn = now.AddHours(DuracionHoras);

        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
            new Claim("tipoAcceso", tipoAcceso)
        };

        if (idUsuario.HasValue)
        {
            claims.Add(new Claim("idUsuario", idUsuario.Value.ToString()));
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_secret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            claims: claims,
            notBefore: now,
            expires: expiraEn,
            signingCredentials: credentials);

        var tokenSerializado = new JwtSecurityTokenHandler().WriteToken(token);

        return new TokenAcceso(tokenSerializado, expiraEn);
    }

    public TokenAcceso GenerarTokenTienda()
    {
        return GenerarToken("tienda");
    }
}

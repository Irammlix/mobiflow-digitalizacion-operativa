using MobiFlow.Api.Features.Sistema.Dtos;

namespace MobiFlow.Api.Features.Sistema;

public enum ResultadoLogin
{
    Correcto,
    Incorrecto,
    FaltanCampos,
    FueraDeHorario
}

public sealed record ResultadoLoginTienda(
    ResultadoLogin Estado,
    string? Token = null,
    DateTime ExpiraEn = default,
    string? TipoAcceso = null,
    string? NombreCompleto = null);

public class AuthService
{
    private readonly AuthRepository _repository;
    private readonly JwtService _jwtService;
    private readonly HorarioService _horarioService;

    public AuthService(
        AuthRepository repository,
        JwtService jwtService,
        HorarioService horarioService)
    {
        _repository = repository;
        _jwtService = jwtService;
        _horarioService = horarioService;
    }

    public async Task<ResultadoLoginTienda> ValidarCredencialesAsync(
        LoginTiendaRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Usuario) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            return new ResultadoLoginTienda(ResultadoLogin.FaltanCampos);
        }

        var configuracion = await _repository.ObtenerConfiguracionAsync(cancellationToken);

        if (configuracion is null)
        {
            return new ResultadoLoginTienda(ResultadoLogin.Incorrecto);
        }

        bool usuarioCorrecto = string.Equals(
            request.Usuario,
            configuracion.UsuarioTienda,
            StringComparison.Ordinal);

        bool passwordCorrecta = BCrypt.Net.BCrypt.Verify(
            request.Password,
            configuracion.PasswordTiendaHash);

        if (!usuarioCorrecto || !passwordCorrecta)
        {
            return new ResultadoLoginTienda(ResultadoLogin.Incorrecto);
        }

        if (!await _horarioService.EsHorarioDeAtencionAsync(cancellationToken))
        {
            return new ResultadoLoginTienda(ResultadoLogin.FueraDeHorario);
        }

        var token = _jwtService.GenerarTokenTienda();

        return new ResultadoLoginTienda(
            ResultadoLogin.Correcto,
            token.Token,
            token.ExpiraEn,
            NombreCompleto: "Tienda");
    }

    public async Task<ResultadoLoginTienda> ValidarCredencialesIndividualAsync(
        LoginIndividualRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Usuario) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            return new ResultadoLoginTienda(ResultadoLogin.FaltanCampos);
        }

        var credencial = await _repository.BuscarCredencialAsync(
            request.Usuario,
            cancellationToken);

        if (credencial is null)
        {
            return new ResultadoLoginTienda(ResultadoLogin.Incorrecto);
        }

        if (credencial.Tipo == "personal_taller" && !credencial.EsActivo)
        {
            return new ResultadoLoginTienda(ResultadoLogin.Incorrecto);
        }

        bool passwordCorrecta = BCrypt.Net.BCrypt.Verify(
            request.Password,
            credencial.PasswordHash);

        if (!passwordCorrecta)
        {
            return new ResultadoLoginTienda(ResultadoLogin.Incorrecto);
        }

        string tipoAcceso = credencial.Tipo == "administrador"
            ? "administrador"
            : credencial.RolTaller ?? string.Empty;

        if (tipoAcceso != "administrador" &&
            !await _horarioService.EsHorarioDeAtencionAsync(cancellationToken))
        {
            return new ResultadoLoginTienda(ResultadoLogin.FueraDeHorario);
        }

        var token = _jwtService.GenerarToken(tipoAcceso, credencial.IdUsuario);

        return new ResultadoLoginTienda(
            ResultadoLogin.Correcto,
            token.Token,
            token.ExpiraEn,
            tipoAcceso,
            credencial.NombreCompleto);
    }
}

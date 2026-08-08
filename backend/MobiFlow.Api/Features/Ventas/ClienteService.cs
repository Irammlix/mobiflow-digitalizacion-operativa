using System.Text.RegularExpressions;
using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Ventas;

public enum ResultadoCrearCliente
{
    Creado,
    DatosInvalidos,
    Duplicado
}

public sealed record ResultadoCreacionCliente(
    ResultadoCrearCliente Estado,
    ClienteResponse? Cliente = null);

public enum ResultadoBuscarCliente
{
    Encontrado,
    FormatoInvalido,
    NoRegistrado
}

public sealed record ResultadoBusquedaCliente(
    ResultadoBuscarCliente Estado,
    ClienteResponse? Cliente = null);

public enum ResultadoBuscarCoincidencias
{
    Correcto,
    SinCriterios
}

public sealed record ResultadoBusquedaCoincidencias(
    ResultadoBuscarCoincidencias Estado,
    List<ClienteCoincidenciaResponse>? Coincidencias = null);

public enum ResultadoCompletarDocumento
{
    Completado,
    DatosInvalidos,
    NoEncontrado,
    DocumentoOcupado
}

public sealed record ResultadoCompletarDocumentoCliente(
    ResultadoCompletarDocumento Estado,
    string? Mensaje = null,
    ClienteResponse? Cliente = null);

public enum ResultadoActualizarContacto
{
    Actualizado,
    DatosInvalidos,
    NoEncontrado
}

public enum ResultadoListarClientes
{
    Correcto,
    TipoDocumentoInvalido
}

public sealed record ResultadoListaClientes(
    ResultadoListarClientes Estado,
    ClientesPaginadosResponse? Resultado = null);

public sealed record ResultadoActualizarContactoCliente(
    ResultadoActualizarContacto Estado,
    string? Mensaje = null,
    ClienteResponse? Cliente = null);

public class ClienteService
{
    private readonly ClienteRepository _repository;

    public ClienteService(ClienteRepository repository)
    {
        _repository = repository;
    }

    public async Task<ResultadoListaClientes> ListarAsync(
        string? buscar,
        string? tipoDocumento,
        int pagina,
        int tamanoPagina,
        CancellationToken cancellationToken)
    {
        string? tipoNormalizado = null;

        if (!string.IsNullOrWhiteSpace(tipoDocumento))
        {
            tipoNormalizado = tipoDocumento.Trim().ToLowerInvariant();

            bool tipoValido = tipoNormalizado is "dni" or "ce" or "ruc" or "sin_documento" or "dni_ce";

            if (!tipoValido)
            {
                return new ResultadoListaClientes(ResultadoListarClientes.TipoDocumentoInvalido);
            }
        }

        var resultado = await _repository.ListarAsync(
            buscar,
            tipoNormalizado,
            pagina,
            tamanoPagina,
            cancellationToken);

        return new ResultadoListaClientes(ResultadoListarClientes.Correcto, resultado);
    }

    public async Task<ResultadoBusquedaCliente> BuscarPorDocumentoAsync(
        string? tipoDocumento,
        string? numeroDocumento,
        CancellationToken cancellationToken)
    {
        string tipo = tipoDocumento?.Trim().ToLowerInvariant() ?? string.Empty;
        string numero = numeroDocumento?.Trim() ?? string.Empty;
        if (tipo == "ce") numero = numero.ToUpperInvariant();

        if (!EsFormatoValido(tipo, numero))
        {
            return new ResultadoBusquedaCliente(ResultadoBuscarCliente.FormatoInvalido);
        }

        var cliente = await _repository.BuscarPorDocumentoAsync(
            tipo,
            numero,
            cancellationToken);

        if (cliente is null)
        {
            return new ResultadoBusquedaCliente(ResultadoBuscarCliente.NoRegistrado);
        }

        return new ResultadoBusquedaCliente(ResultadoBuscarCliente.Encontrado, cliente);
    }

    public async Task<ResultadoBusquedaCliente> ObtenerGenericoAsync(
        CancellationToken cancellationToken)
    {
        var generico = await _repository.ObtenerGenericoAsync(cancellationToken);

        if (generico is null)
        {
            return new ResultadoBusquedaCliente(ResultadoBuscarCliente.NoRegistrado);
        }

        return new ResultadoBusquedaCliente(ResultadoBuscarCliente.Encontrado, generico);
    }

    public async Task<ClienteResponse?> ObtenerPorIdAsync(
        Guid idCliente,
        CancellationToken cancellationToken)
    {
        return await _repository.ObtenerPorIdAsync(idCliente, cancellationToken);
    }

    public async Task<ResultadoCreacionCliente> CrearAsync(
        CrearClienteRequest request,
        CancellationToken cancellationToken)
    {
        string tipo = request.TipoDocumento.Trim().ToLowerInvariant();
        string nombre = request.Nombre.Trim().ToUpperInvariant();
        string tipoCliente = request.TipoCliente.Trim().ToLowerInvariant();
        string? celular = NormalizarCelular(request.Celular);
        string? correo = NormalizarCorreo(request.Correo);

        bool tipoDocumentoValido = tipo is "dni" or "ruc" or "ce" or "sin_documento";
        bool tipoClienteValido = tipoCliente == "particular" || tipoCliente == "corporativo";
        bool correoValido = correo is null || EsCorreoValido(correo);

        string? numero = null;

        if (tipo == "sin_documento")
        {
            // Sin documento: el número debe quedar nulo y el cliente nunca es genérico.
            if (!string.IsNullOrWhiteSpace(request.NumeroDocumento))
            {
                return new ResultadoCreacionCliente(ResultadoCrearCliente.DatosInvalidos);
            }

            tipoCliente = "particular";

            // No se permite un cliente totalmente vacío; en ese caso se usa el genérico.
            if (string.IsNullOrWhiteSpace(nombre) &&
                string.IsNullOrWhiteSpace(celular) &&
                string.IsNullOrWhiteSpace(correo))
            {
                return new ResultadoCreacionCliente(ResultadoCrearCliente.DatosInvalidos);
            }
        }
        else
        {
            numero = request.NumeroDocumento?.Trim() ?? string.Empty;
            if (tipo == "ce") numero = numero.ToUpperInvariant();

            if (!EsFormatoValido(tipo, numero))
            {
                return new ResultadoCreacionCliente(ResultadoCrearCliente.DatosInvalidos);
            }
        }

        if (string.IsNullOrWhiteSpace(nombre) ||
            !tipoDocumentoValido ||
            !tipoClienteValido ||
            !correoValido)
        {
            return new ResultadoCreacionCliente(ResultadoCrearCliente.DatosInvalidos);
        }

        if (tipo != "sin_documento" &&
            await _repository.ExistePorDocumentoAsync(tipo, numero!, cancellationToken))
        {
            return new ResultadoCreacionCliente(ResultadoCrearCliente.Duplicado);
        }

        var cliente = new Cliente
        {
            IdCliente = Guid.NewGuid(),
            TipoDocumento = tipo,
            NumeroDocumento = numero,
            Nombre = nombre,
            Celular = celular,
            Correo = correo,
            TipoCliente = tipoCliente,
            EsGenerico = false,
            FechaRegistro = DateTimeOffset.UtcNow
        };

        var creado = await _repository.CrearAsync(cliente, cancellationToken);

        return new ResultadoCreacionCliente(ResultadoCrearCliente.Creado, creado);
    }

    public async Task<ResultadoBusquedaCoincidencias> BuscarCoincidenciasAsync(
        string? celular,
        string? correo,
        CancellationToken cancellationToken)
    {
        string? celularNormalizado = NormalizarCelular(celular);
        string? correoNormalizado = NormalizarCorreo(correo);

        if (string.IsNullOrWhiteSpace(celularNormalizado) &&
            string.IsNullOrWhiteSpace(correoNormalizado))
        {
            return new ResultadoBusquedaCoincidencias(ResultadoBuscarCoincidencias.SinCriterios);
        }

        var coincidencias = await _repository.BuscarCoincidenciasAsync(
            celularNormalizado,
            correoNormalizado,
            cancellationToken);

        return new ResultadoBusquedaCoincidencias(
            ResultadoBuscarCoincidencias.Correcto,
            coincidencias);
    }

    public async Task<ResultadoCompletarDocumentoCliente> CompletarDocumentoAsync(
        Guid idCliente,
        CompletarDocumentoRequest request,
        CancellationToken cancellationToken)
    {
        string tipo = request.TipoDocumento.Trim().ToLowerInvariant();
        string numero = request.NumeroDocumento.Trim();
        if (tipo == "ce") numero = numero.ToUpperInvariant();

        if (tipo is not ("dni" or "ce" or "ruc") || !EsFormatoValido(tipo, numero))
        {
            return new ResultadoCompletarDocumentoCliente(
                ResultadoCompletarDocumento.DatosInvalidos,
                "Documento inválido.");
        }

        var cliente = await _repository.ObtenerEntidadPorIdAsync(idCliente, cancellationToken);

        if (cliente is null)
        {
            return new ResultadoCompletarDocumentoCliente(ResultadoCompletarDocumento.NoEncontrado);
        }

        if (cliente.EsGenerico)
        {
            return new ResultadoCompletarDocumentoCliente(
                ResultadoCompletarDocumento.DatosInvalidos,
                "El cliente genérico no admite documento.");
        }

        if (cliente.TipoDocumento != "sin_documento")
        {
            return new ResultadoCompletarDocumentoCliente(
                ResultadoCompletarDocumento.DatosInvalidos,
                "El cliente ya tiene un documento asignado.");
        }

        if (await _repository.ExisteDocumentoEnOtroClienteAsync(
                idCliente,
                tipo,
                numero,
                cancellationToken))
        {
            return new ResultadoCompletarDocumentoCliente(
                ResultadoCompletarDocumento.DocumentoOcupado);
        }

        cliente.TipoDocumento = tipo;
        cliente.NumeroDocumento = numero;

        var actualizado = await _repository.CompletarDocumentoAsync(cliente, cancellationToken);

        return new ResultadoCompletarDocumentoCliente(
            ResultadoCompletarDocumento.Completado,
            Cliente: actualizado);
    }

    public async Task<ResultadoActualizarContactoCliente> ActualizarContactoAsync(
        Guid idCliente,
        ActualizarContactoClienteRequest request,
        CancellationToken cancellationToken)
    {
        string? nombre = NormalizarNombre(request.Nombre);
        string? celular = NormalizarCelular(request.Celular);
        string? correo = NormalizarCorreo(request.Correo);

        bool hayAlgunDato = nombre is not null ||
                            celular is not null ||
                            correo is not null;

        if (!hayAlgunDato)
        {
            return new ResultadoActualizarContactoCliente(
                ResultadoActualizarContacto.DatosInvalidos,
                "Indica al menos un dato para actualizar.");
        }

        bool celularValido = celular is null || (celular.Length <= 15 && celular.All(char.IsDigit));
        bool correoValido = correo is null || EsCorreoValido(correo);

        if (!celularValido || !correoValido)
        {
            return new ResultadoActualizarContactoCliente(
                ResultadoActualizarContacto.DatosInvalidos,
                "Datos de contacto inválidos.");
        }

        var cliente = await _repository.ObtenerEntidadPorIdAsync(idCliente, cancellationToken);

        if (cliente is null || cliente.EsGenerico)
        {
            return new ResultadoActualizarContactoCliente(ResultadoActualizarContacto.NoEncontrado);
        }

        if (nombre is not null) cliente.Nombre = nombre;
        if (celular is not null) cliente.Celular = celular;
        if (correo is not null) cliente.Correo = correo;

        var actualizado = await _repository.ActualizarContactoAsync(cliente, cancellationToken);

        return new ResultadoActualizarContactoCliente(
            ResultadoActualizarContacto.Actualizado,
            Cliente: actualizado);
    }

    private static bool EsFormatoValido(string tipo, string numero)
    {
        return tipo switch
        {
            "dni" => Regex.IsMatch(numero, @"^\d{8}$"),
            "ruc" => Regex.IsMatch(numero, @"^\d{11}$"),
            "ce" => Regex.IsMatch(numero, @"^[a-zA-Z0-9]{1,11}$"),
            _ => false
        };
    }

    private static string? NormalizarNombre(string? nombre)
    {
        if (string.IsNullOrWhiteSpace(nombre)) return null;
        return nombre.Trim().ToUpperInvariant();
    }

    private static string? NormalizarCelular(string? celular)
    {
        if (string.IsNullOrWhiteSpace(celular)) return null;
        return string.Concat(celular.Where(c => !char.IsWhiteSpace(c)));
    }

    private static string? NormalizarCorreo(string? correo)
    {
        if (string.IsNullOrWhiteSpace(correo)) return null;
        return correo.Trim().ToLowerInvariant();
    }

    private static bool EsCorreoValido(string correo)
    {
        return Regex.IsMatch(correo, @"^[^@\s]+@[^@\s]+\.[^@\s]+$");
    }
}

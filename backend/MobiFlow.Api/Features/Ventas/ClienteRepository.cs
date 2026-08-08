using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Features.Ventas.Dtos;
using MobiFlow.Api.Shared;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Features.Ventas;

public class ClienteRepository
{
    private readonly AppDbContext _context;

    public ClienteRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<ClientesPaginadosResponse> ListarAsync(
        string? buscar,
        string? tipoDocumento,
        int pagina,
        int tamanoPagina,
        CancellationToken cancellationToken)
    {
        string? termino = string.IsNullOrWhiteSpace(buscar) ? null : buscar.Trim();

        var query = _context.Clientes.AsNoTracking();

        // El cliente genérico ("Cliente sin identificar") no aparece en el
        // listado normal; solo se incluye cuando hay una búsqueda explícita.
        if (termino is null)
        {
            query = query.Where(c => !c.EsGenerico);
        }

        if (!string.IsNullOrWhiteSpace(tipoDocumento))
        {
            string tipo = tipoDocumento.Trim().ToLowerInvariant();

            if (tipo == "dni_ce")
            {
                // Segmento DNI/CE: solo particulares con DNI, CE o sin documento.
                query = query.Where(c =>
                    c.TipoDocumento == "dni" ||
                    c.TipoDocumento == "ce" ||
                    c.TipoDocumento == "sin_documento");
            }
            else
            {
                query = query.Where(c => c.TipoDocumento == tipo);
            }
        }

        if (termino is not null)
        {
            query = query.Where(c =>
                EF.Functions.ILike(c.Nombre, $"%{termino}%") ||
                EF.Functions.ILike(c.NumeroDocumento ?? "", $"%{termino}%") ||
                EF.Functions.ILike(c.Celular ?? "", $"%{termino}%"));
        }

        int totalRegistros = await query.CountAsync(cancellationToken);

        int totalPaginas = tamanoPagina > 0
            ? (int)Math.Ceiling(totalRegistros / (double)tamanoPagina)
            : 0;

        var clientes = await query
            .OrderBy(c => c.Nombre)
            .Skip((pagina - 1) * tamanoPagina)
            .Take(tamanoPagina)
            .Select(c => new ClienteResponse
            {
                IdCliente = c.IdCliente,
                TipoDocumento = c.TipoDocumento,
                NumeroDocumento = c.NumeroDocumento,
                Nombre = c.Nombre,
                Celular = c.Celular,
                Correo = c.Correo,
                TipoCliente = c.TipoCliente,
                EsGenerico = c.EsGenerico
            })
            .ToListAsync(cancellationToken);

        return new ClientesPaginadosResponse
        {
            Pagina = pagina,
            TamanoPagina = tamanoPagina,
            TotalRegistros = totalRegistros,
            TotalPaginas = totalPaginas,
            Clientes = clientes
        };
    }

    public async Task<ClienteResponse?> BuscarPorDocumentoAsync(
        string tipoDocumento,
        string numeroDocumento,
        CancellationToken cancellationToken)
    {
        return await _context.Clientes
            .AsNoTracking()
            .Where(c => c.TipoDocumento == tipoDocumento &&
                        c.NumeroDocumento == numeroDocumento)
            .Select(c => new ClienteResponse
            {
                IdCliente = c.IdCliente,
                TipoDocumento = c.TipoDocumento,
                NumeroDocumento = c.NumeroDocumento,
                Nombre = c.Nombre,
                Celular = c.Celular,
                Correo = c.Correo,
                TipoCliente = c.TipoCliente,
                EsGenerico = c.EsGenerico
            })
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<bool> ExistePorDocumentoAsync(
        string tipoDocumento,
        string numeroDocumento,
        CancellationToken cancellationToken)
    {
        return await _context.Clientes
            .AsNoTracking()
            .AnyAsync(c => c.TipoDocumento == tipoDocumento &&
                           c.NumeroDocumento == numeroDocumento, cancellationToken);
    }

    public async Task<ClienteResponse> CrearAsync(
        Cliente cliente,
        CancellationToken cancellationToken)
    {
        _context.Clientes.Add(cliente);
        await _context.SaveChangesAsync(cancellationToken);

        return new ClienteResponse
        {
            IdCliente = cliente.IdCliente,
            TipoDocumento = cliente.TipoDocumento,
            NumeroDocumento = cliente.NumeroDocumento,
            Nombre = cliente.Nombre,
            Celular = cliente.Celular,
            Correo = cliente.Correo,
            TipoCliente = cliente.TipoCliente,
            EsGenerico = cliente.EsGenerico
        };
    }

    public async Task<List<ClienteCoincidenciaResponse>> BuscarCoincidenciasAsync(
        string? celular,
        string? correo,
        CancellationToken cancellationToken)
    {
        bool tieneCelular = !string.IsNullOrWhiteSpace(celular);
        bool tieneCorreo = !string.IsNullOrWhiteSpace(correo);

        var consulta = _context.Clientes
            .AsNoTracking()
            .Where(c => !c.EsGenerico &&
                ((tieneCelular && c.Celular != null &&
                  c.Celular.Replace(" ", "") == celular) ||
                 (tieneCorreo && c.Correo != null &&
                  c.Correo.ToLower() == correo)))
            .OrderBy(c => c.Nombre)
            .Take(5)
            .Select(c => new ClienteCoincidenciaResponse
            {
                IdCliente = c.IdCliente,
                TipoDocumento = c.TipoDocumento,
                NumeroDocumento = c.NumeroDocumento,
                Nombre = c.Nombre,
                Celular = c.Celular,
                Correo = c.Correo
            });

        return await consulta.ToListAsync(cancellationToken);
    }

    public async Task<ClienteResponse?> ObtenerGenericoAsync(
        CancellationToken cancellationToken)
    {
        return await _context.Clientes
            .AsNoTracking()
            .Where(c => c.EsGenerico)
            .OrderBy(c => c.FechaRegistro)
            .Select(c => new ClienteResponse
            {
                IdCliente = c.IdCliente,
                TipoDocumento = c.TipoDocumento,
                NumeroDocumento = c.NumeroDocumento,
                Nombre = c.Nombre,
                Celular = c.Celular,
                Correo = c.Correo,
                TipoCliente = c.TipoCliente,
                EsGenerico = c.EsGenerico
            })
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<Cliente?> ObtenerEntidadPorIdAsync(
        Guid idCliente,
        CancellationToken cancellationToken)
    {
        return await _context.Clientes
            .SingleOrDefaultAsync(c => c.IdCliente == idCliente, cancellationToken);
    }

    public async Task<ClienteResponse?> ObtenerPorIdAsync(
        Guid idCliente,
        CancellationToken cancellationToken)
    {
        return await _context.Clientes
            .AsNoTracking()
            .Where(c => c.IdCliente == idCliente)
            .Select(c => new ClienteResponse
            {
                IdCliente = c.IdCliente,
                TipoDocumento = c.TipoDocumento,
                NumeroDocumento = c.NumeroDocumento,
                Nombre = c.Nombre,
                Celular = c.Celular,
                Correo = c.Correo,
                TipoCliente = c.TipoCliente,
                EsGenerico = c.EsGenerico
            })
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<bool> ExisteDocumentoEnOtroClienteAsync(
        Guid idCliente,
        string tipoDocumento,
        string numeroDocumento,
        CancellationToken cancellationToken)
    {
        return await _context.Clientes
            .AsNoTracking()
            .AnyAsync(c => c.IdCliente != idCliente &&
                           c.TipoDocumento == tipoDocumento &&
                           c.NumeroDocumento == numeroDocumento, cancellationToken);
    }

    public async Task<ClienteResponse> CompletarDocumentoAsync(
        Cliente cliente,
        CancellationToken cancellationToken)
    {
        await _context.SaveChangesAsync(cancellationToken);

        return Mapear(cliente);
    }

    public async Task<ClienteResponse> ActualizarContactoAsync(
        Cliente cliente,
        CancellationToken cancellationToken)
    {
        await _context.SaveChangesAsync(cancellationToken);

        return Mapear(cliente);
    }

    private static ClienteResponse Mapear(Cliente cliente)
    {
        return new ClienteResponse
        {
            IdCliente = cliente.IdCliente,
            TipoDocumento = cliente.TipoDocumento,
            NumeroDocumento = cliente.NumeroDocumento,
            Nombre = cliente.Nombre,
            Celular = cliente.Celular,
            Correo = cliente.Correo,
            TipoCliente = cliente.TipoCliente,
            EsGenerico = cliente.EsGenerico
        };
    }
}

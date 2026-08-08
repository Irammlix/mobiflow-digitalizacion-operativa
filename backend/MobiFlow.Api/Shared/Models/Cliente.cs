using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("cliente")]
public class Cliente
{
    [Key]
    [Column("id_cliente")]
    public Guid IdCliente { get; set; }

    [Column("tipo_documento")]
    public string TipoDocumento { get; set; } = string.Empty;

    [Column("numero_documento")]
    public string? NumeroDocumento { get; set; }

    [Column("nombre")]
    public string Nombre { get; set; } = string.Empty;

    [Column("celular")]
    public string? Celular { get; set; }

    [Column("correo")]
    public string? Correo { get; set; }

    [Column("tipo_cliente")]
    public string TipoCliente { get; set; } = "particular";

    [Column("es_generico")]
    public bool EsGenerico { get; set; }

    [Column("fecha_registro")]
    public DateTimeOffset FechaRegistro { get; set; }
}
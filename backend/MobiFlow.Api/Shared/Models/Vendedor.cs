using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("vendedor")]
public class Vendedor
{
    [Key]
    [Column("id_vendedor")]
    public Guid IdVendedor { get; set; }

    [Column("nombres")]
    public string Nombres { get; set; } = string.Empty;

    [Column("apellidos")]
    public string Apellidos { get; set; } = string.Empty;

    [Column("es_activo")]
    public bool EsActivo { get; set; } = true;
}
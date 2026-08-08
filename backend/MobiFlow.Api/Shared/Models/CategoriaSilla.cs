using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("categoria_silla")]
public class CategoriaSilla
{
    [Key]
    [Column("id_categoria_silla")]
    public Guid IdCategoriaSilla { get; set; }

    [Column("nombre")]
    public string Nombre { get; set; } = string.Empty;
}
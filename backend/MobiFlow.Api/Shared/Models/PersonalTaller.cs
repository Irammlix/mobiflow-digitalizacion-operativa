using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("personal_taller")]
public class PersonalTaller
{
    [Key]
    [Column("id_personal_taller")]
    public Guid IdPersonalTaller { get; set; }

    [Column("nombres")]
    public string Nombres { get; set; } = string.Empty;

    [Column("apellidos")]
    public string Apellidos { get; set; } = string.Empty;

    [Column("rol_taller")]
    public string RolTaller { get; set; } = string.Empty;

    [Column("usuario")]
    public string Usuario { get; set; } = string.Empty;

    [Column("password_hash")]
    public string PasswordHash { get; set; } = string.Empty;

    [Column("es_activo")]
    public bool EsActivo { get; set; } = true;
}
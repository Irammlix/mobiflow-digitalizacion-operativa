using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("administrador")]
public class Administrador
{
    [Key]
    [Column("id_administrador")]
    public Guid IdAdministrador { get; set; }

    [Column("nombres")]
    public string Nombres { get; set; } = string.Empty;

    [Column("apellidos")]
    public string Apellidos { get; set; } = string.Empty;

    [Column("usuario")]
    public string Usuario { get; set; } = string.Empty;

    [Column("password_hash")]
    public string PasswordHash { get; set; } = string.Empty;

    [Column("pin_hash")]
    public string PinHash { get; set; } = string.Empty;
}
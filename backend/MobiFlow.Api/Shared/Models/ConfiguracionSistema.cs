using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("configuracion_sistema")]
public class ConfiguracionSistema
{
    [Key]
    [Column("id_configuracion_sistema")]
    public Guid IdConfiguracionSistema { get; set; }

    [Column("usuario_tienda")]
    public string UsuarioTienda { get; set; } = string.Empty;

    [Column("password_tienda_hash")]
    public string PasswordTiendaHash { get; set; } = string.Empty;

    [Column("fecha_rotacion_tienda")]
    public DateOnly FechaRotacionTienda { get; set; }

    [Column("hora_apertura")]
    public TimeOnly HoraApertura { get; set; }

    [Column("hora_cierre")]
    public TimeOnly HoraCierre { get; set; }

    [Column("umbral_stock_bajo_default")]
    public int UmbralStockBajoDefault { get; set; } = 3;
}
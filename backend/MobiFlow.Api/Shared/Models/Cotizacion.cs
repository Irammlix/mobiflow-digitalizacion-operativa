using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("cotizacion")]
public class Cotizacion
{
    [Key]
    [Column("id_cotizacion")]
    public Guid IdCotizacion { get; set; }

    [Column("id_cliente")]
    public Guid IdCliente { get; set; }

    [Column("id_vendedor")]
    public Guid? IdVendedor { get; set; }

    [Column("id_administrador_registra")]
    public Guid? IdAdministradorRegistra { get; set; }

    [Column("codigo")]
    public string Codigo { get; set; } = string.Empty;

    [Column("id_cotizacion_origen")]
    public Guid? IdCotizacionOrigen { get; set; }

    [Column("id_administrador_autoriza")]
    public Guid? IdAdministradorAutoriza { get; set; }

    [Column("estado")]
    public string Estado { get; set; } = "vigente";

    [Column("fecha_registro")]
    public DateTimeOffset FechaRegistro { get; set; }

    [Column("fecha_expiracion")]
    public DateOnly FechaExpiracion { get; set; }

    [Column("fecha_autorizacion")]
    public DateTimeOffset? FechaAutorizacion { get; set; }

    [Column("monto_anterior_autorizacion")]
    public decimal? MontoAnteriorAutorizacion { get; set; }

    [Column("monto_nuevo_autorizacion")]
    public decimal? MontoNuevoAutorizacion { get; set; }

    [Column("monto_total")]
    public decimal MontoTotal { get; set; }
}
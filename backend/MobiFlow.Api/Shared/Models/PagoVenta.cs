using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("pago_venta")]
public class PagoVenta
{
    [Key]
    [Column("id_pago_venta")]
    public Guid IdPagoVenta { get; set; }

    [Column("id_venta")]
    public Guid IdVenta { get; set; }

    [Column("metodo_pago")]
    public string MetodoPago { get; set; } = string.Empty;

    [Column("monto")]
    public decimal Monto { get; set; }

    [Column("monto_recibido")]
    public decimal? MontoRecibido { get; set; }

    [Column("vuelto")]
    public decimal? Vuelto { get; set; }

    [Column("referencia_operacion")]
    public string? ReferenciaOperacion { get; set; }

    [Column("fecha_registro")]
    public DateTimeOffset FechaRegistro { get; set; }

    [Column("id_vendedor")]
    public Guid? IdVendedor { get; set; }

    [Column("id_administrador")]
    public Guid? IdAdministrador { get; set; }
}

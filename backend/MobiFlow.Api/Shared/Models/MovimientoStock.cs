using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("movimiento_stock")]
public class MovimientoStock
{
    [Key]
    [Column("id_movimiento_stock")]
    public Guid IdMovimientoStock { get; set; }

    [Column("id_silla")]
    public Guid IdSilla { get; set; }

    [Column("tipo_movimiento")]
    public string TipoMovimiento { get; set; } = string.Empty;

    [Column("cantidad")]
    public int Cantidad { get; set; }

    [Column("origen")]
    public string? Origen { get; set; }

    [Column("cantidad_anterior")]
    public int? CantidadAnterior { get; set; }

    [Column("cantidad_nueva")]
    public int? CantidadNueva { get; set; }

    [Column("id_administrador")]
    public Guid? IdAdministrador { get; set; }

    [Column("id_detalle_venta")]
    public Guid? IdDetalleVenta { get; set; }

    [Column("fecha_registro")]
    public DateTimeOffset FechaRegistro { get; set; }
}
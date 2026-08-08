using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("detalle_cotizacion")]
public class DetalleCotizacion
{
    [Key]
    [Column("id_detalle_cotizacion")]
    public Guid IdDetalleCotizacion { get; set; }

    [Column("id_cotizacion")]
    public Guid IdCotizacion { get; set; }

    [Column("tipo_item")]
    public string TipoItem { get; set; } = string.Empty;

    [Column("id_silla")]
    public Guid? IdSilla { get; set; }

    [Column("categoria_libre")]
    public string? CategoriaLibre { get; set; }

    [Column("modelo_nombre_libre")]
    public string? ModeloNombreLibre { get; set; }

    [Column("especificaciones")]
    public string? Especificaciones { get; set; }

    [Column("medidas")]
    public string? Medidas { get; set; }

    [Column("material")]
    public string? Material { get; set; }

    [Column("color")]
    public string? Color { get; set; }

    [Column("detalle_adicional")]
    public string? DetalleAdicional { get; set; }

    [Column("cantidad")]
    public int Cantidad { get; set; }

    [Column("precio_unitario")]
    public decimal PrecioUnitario { get; set; }

    [Column("subtotal")]
    public decimal Subtotal { get; set; }
}
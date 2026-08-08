using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("pedido")]
public class Pedido
{
    [Key]
    [Column("id_pedido")]
    public Guid IdPedido { get; set; }

    [Column("id_venta")]
    public Guid IdVenta { get; set; }

    [Column("estado")]
    public string Estado { get; set; } = "pendiente";

    [Column("estado_fabricacion")]
    public string? EstadoFabricacion { get; set; }

    [Column("fecha_entrega_comprometida")]
    public DateOnly FechaEntregaComprometida { get; set; }

    [Column("fecha_despacho")]
    public DateTimeOffset? FechaDespacho { get; set; }

    [Column("fecha_entrega_real")]
    public DateTimeOffset? FechaEntregaReal { get; set; }

    [Column("tiene_domicilio_especial")]
    public bool TieneDomicilioEspecial { get; set; }

    [Column("direccion_entrega")]
    public string? DireccionEntrega { get; set; }
}
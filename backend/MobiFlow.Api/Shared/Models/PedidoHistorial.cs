using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("pedido_historial")]
public class PedidoHistorial
{
    [Key]
    [Column("id_pedido_historial")]
    public Guid IdPedidoHistorial { get; set; }

    [Column("id_pedido")]
    public Guid IdPedido { get; set; }

    [Column("estado_anterior")]
    public string? EstadoAnterior { get; set; }

    [Column("estado_nuevo")]
    public string EstadoNuevo { get; set; } = string.Empty;

    [Column("id_vendedor")]
    public Guid? IdVendedor { get; set; }

    [Column("id_personal_taller")]
    public Guid? IdPersonalTaller { get; set; }

    [Column("id_administrador")]
    public Guid? IdAdministrador { get; set; }

    [Column("fecha_cambio")]
    public DateTimeOffset FechaCambio { get; set; }
}
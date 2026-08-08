using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("venta")]
public class Venta
{
    [Key]
    [Column("id_venta")]
    public Guid IdVenta { get; set; }

    [Column("id_cliente")]
    public Guid IdCliente { get; set; }

    [Column("id_vendedor")]
    public Guid? IdVendedor { get; set; }

    [Column("id_administrador_registra")]
    public Guid? IdAdministradorRegistra { get; set; }

    [Column("id_cotizacion_origen")]
    public Guid? IdCotizacionOrigen { get; set; }

    [Column("tipo_comprobante")]
    public string TipoComprobante { get; set; } = string.Empty;

    [Column("estado_comprobante")]
    public string EstadoComprobante { get; set; } = "emitido";

    [Column("numero_interno")]
    public string NumeroInterno { get; set; } = string.Empty;

    [Column("numero_comprobante_sunat")]
    public string? NumeroComprobanteSunat { get; set; }

    [Column("fecha_registro")]
    public DateTimeOffset FechaRegistro { get; set; }

    [Column("fecha_entrega_comprometida")]
    public DateOnly FechaEntregaComprometida { get; set; }

    [Column("modalidad_entrega")]
    public string ModalidadEntrega { get; set; } = string.Empty;

    [Column("monto_total")]
    public decimal MontoTotal { get; set; }
}
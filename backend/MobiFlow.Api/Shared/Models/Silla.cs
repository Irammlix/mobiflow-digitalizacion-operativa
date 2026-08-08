using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MobiFlow.Api.Shared.Models;

[Table("silla")]
public class Silla
{
    [Key]
    [Column("id_silla")]
    public Guid IdSilla { get; set; }

    [Column("id_categoria_silla")]
    public Guid IdCategoriaSilla { get; set; }

    [Column("modelo")]
    public string Modelo { get; set; } = string.Empty;

    [Column("color")]
    public string Color { get; set; } = string.Empty;

    [Column("foto_url")]
    public string? FotoUrl { get; set; }

    [Column("especificaciones")]
    public string Especificaciones { get; set; } = string.Empty;

    [Column("precio_referencial")]
    public decimal PrecioReferencial { get; set; }

    [Column("stock_disponible")]
    public int StockDisponible { get; set; }

    [Column("umbral_alerta_stock")]
    public int UmbralAlertaStock { get; set; } = 3;

    [Column("estado_catalogacion")]
    public string EstadoCatalogacion { get; set; } = "catalogado";

    [Column("es_activo")]
    public bool EsActivo { get; set; } = true;

    [Column("fecha_registro")]
    public DateTimeOffset FechaRegistro { get; set; }
}
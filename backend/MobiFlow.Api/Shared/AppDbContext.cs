using Microsoft.EntityFrameworkCore;
using MobiFlow.Api.Shared.Models;

namespace MobiFlow.Api.Shared;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<Cliente> Clientes { get; set; }
    public DbSet<Vendedor> Vendedores { get; set; }
    public DbSet<Administrador> Administradores { get; set; }
    public DbSet<PersonalTaller> PersonalTaller { get; set; }
    public DbSet<ConfiguracionSistema> ConfiguracionesSistema { get; set; }

    public DbSet<CategoriaSilla> CategoriasSilla { get; set; }
    public DbSet<Silla> Sillas { get; set; }
    public DbSet<MovimientoStock> MovimientosStock { get; set; }

    public DbSet<Cotizacion> Cotizaciones { get; set; }
    public DbSet<DetalleCotizacion> DetallesCotizacion { get; set; }

    public DbSet<Venta> Ventas { get; set; }
    public DbSet<DetalleVenta> DetallesVenta { get; set; }

    public DbSet<Pedido> Pedidos { get; set; }
    public DbSet<PedidoHistorial> PedidosHistorial { get; set; }

    public DbSet<PagoVenta> PagosVenta { get; set; }
}
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using MobiFlow.Api.Features.Catalogo;
using MobiFlow.Api.Features.Reportes;
using MobiFlow.Api.Features.Sistema;
using MobiFlow.Api.Features.Taller;
using MobiFlow.Api.Features.Taller.Pdf;
using MobiFlow.Api.Features.Ventas;
using MobiFlow.Api.Features.Ventas.Pdf;
using MobiFlow.Api.Shared;
using MobiFlow.Api.Shared.Middlewares;

var builder = WebApplication.CreateBuilder(args);

var databaseUrl = builder.Configuration["DATABASE_URL"];

if (string.IsNullOrWhiteSpace(databaseUrl))
{
    throw new InvalidOperationException(
        "No se encontró la configuración DATABASE_URL.");
}

var databaseUri = new Uri(databaseUrl);
var userInfo = databaseUri.UserInfo.Split(':', 2);

var connectionString = new NpgsqlConnectionStringBuilder
{
    Host = databaseUri.Host,
    Port = databaseUri.Port,
    Database = databaseUri.AbsolutePath.TrimStart('/'),
    Username = Uri.UnescapeDataString(userInfo[0]),
    Password = Uri.UnescapeDataString(userInfo[1]),
    SslMode = SslMode.Require
}.ConnectionString;

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.AddScoped<AuthRepository>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<JwtService>();
builder.Services.AddScoped<HorarioService>();
builder.Services.AddScoped<CategoriaSillaRepository>();
builder.Services.AddScoped<CategoriaSillaService>();
builder.Services.AddScoped<SillaRepository>();
builder.Services.AddScoped<SillaService>();
builder.Services.AddScoped<ClienteRepository>();
builder.Services.AddScoped<ClienteService>();
builder.Services.AddScoped<VendedorRepository>();
builder.Services.AddScoped<VendedorService>();
builder.Services.AddScoped<CotizacionRepository>();
builder.Services.AddScoped<CotizacionService>();
builder.Services.AddScoped<VentaRepository>();
builder.Services.AddScoped<VentaService>();
builder.Services.AddScoped<PedidoRepository>();
builder.Services.AddScoped<PedidoService>();
builder.Services.AddScoped<FabricacionPdfService>();
builder.Services.AddScoped<TrasladoPdfService>();
builder.Services.AddScoped<ReporteRepository>();
builder.Services.AddScoped<ReporteService>();
builder.Services.AddScoped<ReportePdfService>();
builder.Services.AddScoped<ReporteExcelService>();

builder.Services.Configure<MobiFlowPdfOptions>(
    builder.Configuration.GetSection("MobiFlow"));
builder.Services.AddScoped<CotizacionPdfService>();
builder.Services.AddScoped<VentaPdfService>();

var jwtSecret = builder.Configuration["JWT_SECRET"]
    ?? throw new InvalidOperationException(
        "No se encontró la configuración JWT_SECRET.");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(jwtSecret)),
            ClockSkew = TimeSpan.Zero
        };
    });

// Add services to the container.

// CORS configurable por entorno: lista de orígenes separados por comas.
// Desarrollo usa http://localhost:5173 por defecto; en producción se define
// CORS_ORIGINS (p. ej. https://app.mobiflow.example.com).
var corsOrigins = (builder.Configuration["CORS_ORIGINS"]
        ?? "http://localhost:5173")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
        policy.WithOrigins(corsOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod());
});

builder.Services.AddControllers();
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("Administrador", policy =>
        policy.RequireClaim("tipoAcceso", "administrador"));
    options.AddPolicy("TiendaOAdministrador", policy =>
        policy.RequireClaim("tipoAcceso", "tienda", "administrador"));
    options.AddPolicy("FabricadorOAdministrador", policy =>
        policy.RequireClaim("tipoAcceso", "fabricador", "administrador"));
    options.AddPolicy("ChoferOAdministrador", policy =>
        policy.RequireClaim("tipoAcceso", "chofer", "administrador"));
});
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseCors("Frontend");

app.UseAuthentication();

app.UseMiddleware<HorarioMiddleware>();

app.UseAuthorization();

app.MapControllers();

app.Run();

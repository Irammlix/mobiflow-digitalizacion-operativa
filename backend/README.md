# MobiFlow · Backend

API REST del sistema de gestión **MobiFlow**. Construida con **.NET 8**
(ASP.NET Core Web API) sobre **PostgreSQL**, con EF Core 8 (Npgsql),
autenticación **JWT**, hashing de contraseñas con **BCrypt** y generación de
documentos **PDF** (PDFsharp-MigraDoc) y **Excel** (ClosedXML).

## Requisitos

- [.NET SDK 8](https://dotnet.microsoft.com/download/dotnet/8.0) o superior
  (compatible con net8.0).
- PostgreSQL 13 o superior.
- Opcional: Swagger UI en entorno de desarrollo.

## Configuración de variables de entorno

El backend se configura **exclusivamente mediante variables de entorno** (no
se versionan secretos). La plantilla está en [`backend/.env.example`](.env.example):

| Variable           | Obligatoria | Descripción                                                        | Ejemplo                                                          |
| ------------------ | ----------- | ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `DATABASE_URL`     | Sí          | Cadena de conexión PostgreSQL (formato URI).                       | `postgresql://usuario:password@localhost:5432/mobiflow?sslmode=require` |
| `JWT_SECRET`       | Sí          | Clave para firmar los tokens JWT (mínimo 32 bytes, aleatoria).     | `clave-aleatoria-de-al-menos-32-caracteres`                       |
| `CORS_ORIGINS`     | No          | Orígenes permitidos del frontend, separados por comas.             | `http://localhost:5173`                                           |
| `MobiFlow__*`       | No          | Overrides de datos comerciales mostrados en PDFs (ver plantilla).  | `MobiFlow__Ruc=20000000001`                                        |

> ⚠️ Sin `DATABASE_URL` o `JWT_SECRET` el proceso inicia y termina con una
> excepción intencional (`InvalidOperationException`). No hay valores por defecto.

### Cómo configurar las variables

En desarrollo, crea un archivo `.env` en la raíz del backend y cárgalo desde tu
shell (por ejemplo `set -a; source .env; set +a` en bash) o exporta las
variables directamente. Alternativamente, usa las [User Secrets de .NET](https://learn.microsoft.com/en-us/aspnet/core/security/app-secrets)
(`dotnet user-secrets set DATABASE_URL "..."`).

## Base de datos

El esquema completo y datos de demostración viven en [`database/`](../database/):

| Archivo                         | Contenido                                              |
| ------------------------------- | ------------------------------------------------------ |
| `database/schema.sql`           | Esquema PostgreSQL completo (15 tablas, restricciones). |
| `database/seed.demo.sql`        | Datos de demostración ficticios (en una transacción).  |
| `database/README.md`            | Instrucciones de creación, carga y reseteo.            |

No se usan migraciones de EF Core: el esquema se aplica directamente con
`psql`. Ver [`database/README.md`](../database/README.md) para los comandos
exactos y las credenciales de demostración.

## Ejecutar

```sh
# Con las variables de entorno configuradas:
dotnet run --project MobiFlow.Api
# o, desde la carpeta backend:
dotnet run --project MobiFlow.Api/MobiFlow.Api.csproj
```

Perfiles definidos en `launchSettings.json`:

- `http`  → `http://localhost:5112`
- `https` → `https://localhost:7164;http://localhost:5112`

En **desarrollo** (`ASPNETCORE_ENVIRONMENT=Development`) Swagger UI está
disponible en `/swagger`. **En cualquier otro entorno Swagger está desactivado**
y el controlador de diagnóstico (`/api/diagnostico/*`) responde 404.

## Autenticación y roles

- `POST /api/auth/login-tienda` — tienda (configuración del sistema).
- `POST /api/auth/login-individual` — administrador, vendedores y personal de taller.
- `GET /api/auth/prueba-protegida` — endpoint protegido de verificación.

El token JWT incluye el claim `tipoAcceso` con uno de estos roles:
`tienda`, `administrador`, `fabricador`, `chofer`. Las políticas de autorización
(`Administrador`, `TiendaOAdministrador`, `FabricadorOAdministrador`,
`ChoferOAdministrador`) se registran en `Program.cs`.

Horario de atención: los inicios de sesión que no son de administrador se
restringen al horario configurado en `configuracion_sistema`
(`hora_apertura` / `hora_cierre`, por defecto 09:00–20:00, hora de Lima).

## Estructura

```
MobiFlow.Api/
├── Controllers/               # DiagnosticoController (solo Development)
├── Features/
│   ├── Catalogo/              # Categorías y sillas (catálogo, stock)
│   ├── Reportes/              # Reportes PDF y Excel + fuentes (con licencia)
│   ├── Sistema/               # Auth, JWT, horario de atención
│   ├── Taller/                # Fabricación, traslados y entrega de pedidos
│   └── Ventas/                # Clientes, cotizaciones, ventas y pagos
├── Shared/
│   ├── Middlewares/           # HorarioMiddleware
│   ├── Models/                # Entidades EF Core (15 modelos)
│   └── AppDbContext.cs        # DbContext
├── Program.cs                 # Composición de servicios, JWT, CORS
└── appsettings.json           # Solo configuración no sensible
```

Cada feature agrupa su controlador, servicios, repositorio y DTOs. La
generación de PDF/Excel está en `Features/*/Pdf/` y `Features/Reportes/`.
La fuente usada en los reportes (`ReporteFont.ttf`) es un recurso incrustado
con su licencia en `Features/Reportes/Fonts/LICENSE`.

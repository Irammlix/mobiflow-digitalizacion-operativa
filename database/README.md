# Base de datos

Este directorio contiene el esquema y los datos de demostración de MobiFlow.
Está pensado para **PostgreSQL 14 o superior**.

| Archivo             | Descripción                                                                |
| ------------------- | -------------------------------------------------------------------------- |
| `schema.sql`        | Esquema completo y reproducible: 15 tablas, claves, índices y constraints. |
| `seed.demo.sql`     | Datos 100 % ficticios para probar todos los flujos de la aplicación.       |
| `README.md`         | Este archivo.                                                              |

> No hay conexión ni datos de la base real de producción en este repositorio.
> La aplicación se conecta a la base mediante la variable de entorno `DATABASE_URL`.

## Requisitos

- PostgreSQL 14+ (local, Docker o Supabase).
- Cliente `psql` (o el SQL editor de Supabase).

## Crear la base (desde cero)

```bash
# 1. Crear el esquema (base vacía)
psql "$DATABASE_URL" -f database/schema.sql

# 2. Cargar los datos de demostración
psql "$DATABASE_URL" -f database/seed.demo.sql
```

`DATABASE_URL` tiene el formato de conexión estándar:

```
postgresql://usuario:password@host:puerto/base_de_datos?sslmode=require
```

### Con Docker (opcional)

```bash
docker run --name mobiflow-db -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=mobiflow -p 5432:5432 -d postgres:16

DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mobiflow"

psql "$DATABASE_URL" -f database/schema.sql
psql "$DATABASE_URL" -f database/seed.demo.sql
```

## Reiniciar la base

Si ya existe y quieres dejarla limpia (¡destructivo!):

```bash
psql "$DATABASE_URL" -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
psql "$DATABASE_URL" -f database/schema.sql
psql "$DATABASE_URL" -f database/seed.demo.sql
```

## Credenciales de demostración

Todas las contraseñas son BCrypt (compatibles con `BCrypt.Net-Next 4.2.0`,
usado por el backend en el login):

| Perfil       | Usuario     | Contraseña        | Acceso                                                                 |
| ------------ | ----------- | ----------------- | ---------------------------------------------------------------------- |
| Administrador| `admin`     | `Admin123!`       | Panel completo, reportes, catálogo, clientes.                           |
| Tienda       | `tienda`    | `Tienda123!`      | Consulta de pedidos y entrega en tienda.                                |
| Fabricador   | `fabricador`| `Fabricador123!`  | Plan de fabricación y avance de muebles.                                |
| Chofer       | `chofer`    | `Chofer123!`      | Traslado y entrega de pedidos.                                          |

PIN del administrador: `1234`.

> **Horario de atención.** La plataforma solo acepta el inicio de sesión de
> Tienda, fabricador y chofer dentro del horario de la `configuracion_sistema`
> (09:00–20:00, hora de Lima). El administrador no tiene esta restricción.
> Si pruebas fuera de ese horario, usa la cuenta `admin`.

## Contenido del demo

- **Usuarios**: 1 administrador, 2 vendedores activos + 1 inactivo,
  1 fabricador y 1 chofer.
- **Catálogo**: 3 categorías y 6 sillas con stock.
- **Clientes**: 5 (DNI, RUC, carné de extranjería, consumidor final y particular).
- **Cotizaciones**: vigente, convertida en venta, pendiente de autorización
  (con recotización) y expirada.
- **Ventas**: boleta, factura y comprobante interno, con pagos en distintos
  métodos (efectivo, Yape/QR, transferencia y POS).
- **Pedidos**: en estados `pendiente`, `en_fabricacion`, `despachado` y
  `entregado`, con historial de cambios.

## Notas de reproducibilidad

- `schema.sql` refleja el estado final que esperan los modelos de
  `MobiFlow.Api/Shared/Models` y las consultas del backend.
- Las secuencias `venta_boleta_numero_seq` y `venta_factura_numero_seq` se
  avanzan al final del seed (a 100) para que la siguiente venta no colisione
  con los números internos `BO-xxxxxx` / `FA-xxxxxx` del demo.
- Los datos de personas, empresas, RUC, DNI, correos, teléfonos, direcciones y
  montos del seed son **ficticios**.

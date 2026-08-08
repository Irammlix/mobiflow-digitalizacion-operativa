# MobiFlow · Frontend

Aplicación web del sistema de gestión **MobiFlow** (ventas, cotizaciones,
pedidos, fabricación, traslados, pagos y reportes para tienda de sillas de
oficina). Construida con **React 19 + Vite 8 + TypeScript** y lint con **oxlint**.

## Requisitos

- Node.js 20 o superior (usa Vite 8).
- El backend en ejecución y configurado (ver [`backend/README.md`](../backend/README.md)).

## Configuración

Copia la plantilla y ajusta la URL de la API:

```sh
cp .env.example .env
```

| Variable        | Descripción                              | Ejemplo                 |
| --------------- | ---------------------------------------- | ----------------------- |
| `VITE_API_URL`  | URL base del backend (HTTP API).         | `http://localhost:5112` |

> El archivo `.env` está ignorado por git. No se debe versionar.

## Instalación y ejecución

```sh
npm install          # instala dependencias
npm run dev          # servidor de desarrollo (Vite, por defecto :5173)
npm run build        # compila con TypeScript y genera dist/
npm run preview      # sirve el build de producción localmente
npm run lint         # oxlint (revisión estática del código)
```

El servidor de desarrollo usa el puerto 5173 por defecto, que es el origen
permitido por defecto en la política CORS del backend (`CORS_ORIGINS`).

## Inicio de sesión

La aplicación tiene dos flujos de autenticación contra `/api/auth`:

- **Tienda** — `POST /api/auth/login-tienda` (usuario y contraseña de la tienda).
- **Individual** — `POST /api/auth/login-individual` (usuario y contraseña de
  vendedores, personal de taller [fabricador/chofer] y administrador).

Según el `tipoAcceso` del token JWT se habilitan las secciones de la barra
lateral. Credenciales de demostración en [`database/README.md`](../database/README.md).

## Estructura

```
src/
├── assets/brand/            # Logos e isotipo de MobiFlow
├── components/navigation/   # Header y Sidebar
├── features/
│   ├── auth/                # Login (tienda e individual)
│   ├── dashboard/           # Panel principal: métricas y gráficos
│   ├── home/                # Página de inicio
│   └── operations/          # Módulos operativos:
│       ├── clientes/        #   Gestión de clientes
│       ├── cotizaciones/    #   Cotizaciones registradas
│       ├── fabricacion/     #   Plan de fabricación y en fabricación
│       ├── pedidos/         #   Pedidos (seguimiento)
│       ├── reportes/        #   Reportes PDF y Excel
│       ├── sales/           #   Nueva cotización y nueva venta
│       ├── tienda/          #   Operaciones de tienda
│       ├── traslado/        #   Traslados y entregas (chofer)
│       └── ventas/          #   Ventas registradas
├── layouts/                 # AppLayout (layout autenticado)
└── lib/                     # Utilidades compartidas (descarga de archivos, etc.)
```

Cada módulo agrupa `pages/`, `components/`, `services/` (llamadas HTTP),
`types/` y, cuando aplica, `utils/`.

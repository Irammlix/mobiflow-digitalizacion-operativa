-- =============================================================================
-- MobiFlow · Esquema completo de base de datos PostgreSQL
-- =============================================================================
-- Archivo canónico y reproducible. Recrea el estado final de la base de datos
-- que espera la aplicación (15 tablas + secuencias + índices + constraints).
--
-- Reconstruido a partir de:
--   · AppDbContext y modelos EF Core (Shared/Models)
--   · Consultas y repositorios del backend
--   · Migraciones incrementales que se aplicaron sobre la base real
--
-- Uso (base vacía):
--   psql "$DATABASE_URL" -f database/schema.sql
--   psql "$DATABASE_URL" -f database/seed.demo.sql
--
-- Para reiniciar desde cero (destructivo):
--   DROP SCHEMA public CASCADE; CREATE SCHEMA public;
--   y volver a cargar schema.sql + seed.demo.sql.
-- =============================================================================

-- PostgreSQL admite tipos uuid, timestamptz, date y time de forma nativa.
-- Los identificadores y el dinero usan NUMERIC(12, 2) por convención del dominio.

-- -----------------------------------------------------------------------------
-- Secuencias de numeración interna de comprobantes (venta)
-- -----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS venta_boleta_numero_seq START 1;
CREATE SEQUENCE IF NOT EXISTS venta_factura_numero_seq START 1;

-- -----------------------------------------------------------------------------
-- 1. administrador
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS administrador (
    id_administrador UUID PRIMARY KEY,
    nombres          TEXT NOT NULL,
    apellidos        TEXT NOT NULL,
    usuario          TEXT NOT NULL,
    password_hash    TEXT NOT NULL,
    pin_hash         TEXT NOT NULL,
    CONSTRAINT uq_administrador_usuario UNIQUE (usuario)
);

-- -----------------------------------------------------------------------------
-- 2. vendedor
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vendedor (
    id_vendedor UUID PRIMARY KEY,
    nombres     TEXT NOT NULL,
    apellidos   TEXT NOT NULL,
    es_activo   BOOLEAN NOT NULL DEFAULT TRUE
);

-- -----------------------------------------------------------------------------
-- 3. personal_taller
--    Roles: fabricador (producción) y chofer (traslado/entrega).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS personal_taller (
    id_personal_taller UUID PRIMARY KEY,
    nombres           TEXT NOT NULL,
    apellidos         TEXT NOT NULL,
    rol_taller        TEXT NOT NULL,
    usuario           TEXT NOT NULL,
    password_hash     TEXT NOT NULL,
    es_activo         BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_personal_taller_rol CHECK (rol_taller IN ('fabricador', 'chofer')),
    CONSTRAINT uq_personal_taller_usuario UNIQUE (usuario)
);

-- -----------------------------------------------------------------------------
-- 4. configuracion_sistema
--    Credenciales de la Tienda y horario de atención de la plataforma.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS configuracion_sistema (
    id_configuracion_sistema  UUID PRIMARY KEY,
    usuario_tienda            TEXT NOT NULL,
    password_tienda_hash      TEXT NOT NULL,
    fecha_rotacion_tienda     DATE NOT NULL,
    hora_apertura             TIME NOT NULL,
    hora_cierre               TIME NOT NULL,
    umbral_stock_bajo_default INTEGER NOT NULL DEFAULT 3,
    CONSTRAINT chk_configuracion_horario CHECK (hora_apertura < hora_cierre),
    CONSTRAINT uq_configuracion_usuario_tienda UNIQUE (usuario_tienda)
);

-- -----------------------------------------------------------------------------
-- 5. categoria_silla
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categoria_silla (
    id_categoria_silla UUID PRIMARY KEY,
    nombre             TEXT NOT NULL,
    CONSTRAINT uq_categoria_silla_nombre UNIQUE (nombre)
);

-- -----------------------------------------------------------------------------
-- 6. silla
--    Catálogo de sillones. Un modelo se distingue por categoría + modelo + color.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS silla (
    id_silla              UUID PRIMARY KEY,
    id_categoria_silla    UUID NOT NULL,
    modelo                TEXT NOT NULL,
    color                 VARCHAR(50) NOT NULL DEFAULT '',
    foto_url              TEXT,
    especificaciones      TEXT NOT NULL,
    precio_referencial    NUMERIC(12, 2) NOT NULL DEFAULT 0,
    stock_disponible      INTEGER NOT NULL DEFAULT 0,
    umbral_alerta_stock   INTEGER NOT NULL DEFAULT 3,
    estado_catalogacion   TEXT NOT NULL DEFAULT 'catalogado',
    es_activo             BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_registro        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_silla_categoria
        FOREIGN KEY (id_categoria_silla) REFERENCES categoria_silla (id_categoria_silla),
    CONSTRAINT chk_silla_precio CHECK (precio_referencial >= 0),
    CONSTRAINT chk_silla_stock CHECK (stock_disponible >= 0),
    CONSTRAINT chk_silla_umbral CHECK (umbral_alerta_stock >= 0)
);

-- Unicidad por categoría + modelo + color (migración 003).
CREATE UNIQUE INDEX IF NOT EXISTS uq_silla_categoria_modelo_color
    ON silla (id_categoria_silla, modelo, color);

-- Búsqueda por modelo + color (migración 003).
CREATE INDEX IF NOT EXISTS idx_silla_modelo_color ON silla (modelo, color);

-- -----------------------------------------------------------------------------
-- 7. movimiento_stock
--    Trazabilidad de entradas/salidas de inventario por silla.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS movimiento_stock (
    id_movimiento_stock UUID PRIMARY KEY,
    id_silla            UUID NOT NULL,
    tipo_movimiento     TEXT NOT NULL,
    cantidad            INTEGER NOT NULL,
    origen              TEXT,
    cantidad_anterior   INTEGER,
    cantidad_nueva      INTEGER,
    id_administrador    UUID,
    id_detalle_venta    UUID,
    fecha_registro      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_movimiento_stock_silla
        FOREIGN KEY (id_silla) REFERENCES silla (id_silla),
    CONSTRAINT fk_movimiento_stock_administrador
        FOREIGN KEY (id_administrador) REFERENCES administrador (id_administrador),
    CONSTRAINT fk_movimiento_stock_detalle_venta
        FOREIGN KEY (id_detalle_venta) REFERENCES detalle_venta (id_detalle_venta)
);

CREATE INDEX IF NOT EXISTS idx_movimiento_stock_id_silla ON movimiento_stock (id_silla);
CREATE INDEX IF NOT EXISTS idx_movimiento_stock_fecha_registro ON movimiento_stock (fecha_registro);

-- -----------------------------------------------------------------------------
-- 8. cliente
--    Admite clientes sin documento (tipo_documento = 'sin_documento').
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cliente (
    id_cliente        UUID PRIMARY KEY,
    tipo_documento    VARCHAR(20) NOT NULL,
    numero_documento  TEXT,
    nombre            TEXT NOT NULL,
    celular           TEXT,
    correo            TEXT,
    tipo_cliente      TEXT NOT NULL DEFAULT 'particular',
    es_generico       BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_registro    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT cliente_tipo_documento_check
        CHECK (tipo_documento IN ('dni', 'ce', 'ruc', 'sin_documento')),
    -- Coherencia documento ↔ número (migración 002).
    CONSTRAINT chk_cliente_documento_coherente
        CHECK (
            (tipo_documento = 'sin_documento' AND numero_documento IS NULL)
            OR
            (tipo_documento IN ('dni', 'ce', 'ruc') AND numero_documento IS NOT NULL)
        ),
    CONSTRAINT chk_cliente_tipo_cliente
        CHECK (tipo_cliente IN ('particular', 'corporativo')),
    -- Permite varios clientes con numero_documento NULL; los documentos reales
    -- quedan únicos por tipo + número.
    CONSTRAINT uq_cliente_documento UNIQUE (tipo_documento, numero_documento)
);

CREATE INDEX IF NOT EXISTS idx_cliente_nombre ON cliente (nombre);

-- -----------------------------------------------------------------------------
-- 9. cotizacion
--    Estados: vigente, expirada, pendiente_autorizacion, convertida_venta.
--    Exactamente un responsable: vendedor o administrador registrador.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cotizacion (
    id_cotizacion                UUID PRIMARY KEY,
    id_cliente                   UUID NOT NULL,
    id_vendedor                  UUID,
    id_administrador_registra    UUID,
    codigo                       TEXT NOT NULL,
    id_cotizacion_origen         UUID,
    id_administrador_autoriza    UUID,
    estado                       TEXT NOT NULL DEFAULT 'vigente',
    fecha_registro               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    fecha_expiracion             DATE NOT NULL,
    fecha_autorizacion           TIMESTAMPTZ,
    monto_anterior_autorizacion  NUMERIC(12, 2),
    monto_nuevo_autorizacion     NUMERIC(12, 2),
    monto_total                  NUMERIC(12, 2) NOT NULL DEFAULT 0,
    CONSTRAINT fk_cotizacion_cliente
        FOREIGN KEY (id_cliente) REFERENCES cliente (id_cliente),
    CONSTRAINT fk_cotizacion_vendedor
        FOREIGN KEY (id_vendedor) REFERENCES vendedor (id_vendedor),
    CONSTRAINT fk_cotizacion_administrador_registra
        FOREIGN KEY (id_administrador_registra) REFERENCES administrador (id_administrador),
    CONSTRAINT fk_cotizacion_origen
        FOREIGN KEY (id_cotizacion_origen) REFERENCES cotizacion (id_cotizacion),
    CONSTRAINT fk_cotizacion_administrador_autoriza
        FOREIGN KEY (id_administrador_autoriza) REFERENCES administrador (id_administrador),
    CONSTRAINT chk_cotizacion_estado
        CHECK (estado IN ('vigente', 'expirada', 'pendiente_autorizacion', 'convertida_venta')),
    -- Exactamente un responsable: vendedor o administrador (migración 006).
    CONSTRAINT chk_cotizacion_responsable
        CHECK (
            (id_vendedor IS NOT NULL AND id_administrador_registra IS NULL)
            OR
            (id_vendedor IS NULL AND id_administrador_registra IS NOT NULL)
        ),
    CONSTRAINT uq_cotizacion_codigo UNIQUE (codigo)
);

CREATE INDEX IF NOT EXISTS idx_cotizacion_id_cliente ON cotizacion (id_cliente);
CREATE INDEX IF NOT EXISTS idx_cotizacion_estado ON cotizacion (estado);
CREATE INDEX IF NOT EXISTS idx_cotizacion_fecha_registro ON cotizacion (fecha_registro);

-- -----------------------------------------------------------------------------
-- 10. detalle_cotizacion
--     Tipos de ítem: catalogo, manual, mueble_personalizado.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS detalle_cotizacion (
    id_detalle_cotizacion UUID PRIMARY KEY,
    id_cotizacion         UUID NOT NULL,
    tipo_item             TEXT NOT NULL,
    id_silla              UUID,
    categoria_libre       TEXT,
    modelo_nombre_libre   TEXT,
    especificaciones      TEXT,
    medidas               TEXT,
    material              TEXT,
    color                 TEXT,
    detalle_adicional     TEXT,
    cantidad              INTEGER NOT NULL DEFAULT 1,
    precio_unitario       NUMERIC(12, 2) NOT NULL DEFAULT 0,
    subtotal              NUMERIC(12, 2) NOT NULL DEFAULT 0,
    CONSTRAINT fk_detalle_cotizacion_cotizacion
        FOREIGN KEY (id_cotizacion) REFERENCES cotizacion (id_cotizacion),
    CONSTRAINT fk_detalle_cotizacion_silla
        FOREIGN KEY (id_silla) REFERENCES silla (id_silla),
    CONSTRAINT chk_detalle_cotizacion_tipo_item
        CHECK (tipo_item IN ('catalogo', 'manual', 'mueble_personalizado')),
    CONSTRAINT chk_detalle_cotizacion_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_detalle_cotizacion_precio CHECK (precio_unitario >= 0),
    CONSTRAINT chk_detalle_cotizacion_subtotal CHECK (subtotal >= 0)
);

CREATE INDEX IF NOT EXISTS idx_detalle_cotizacion_id_cotizacion
    ON detalle_cotizacion (id_cotizacion);

-- -----------------------------------------------------------------------------
-- 11. venta
--     Comprobantes: boleta, factura, comprobante_interno.
--     Estados: emitido, pendiente_envio_sunat, rechazado.
--     Exactamente un responsable: vendedor o administrador registrador.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS venta (
    id_venta                    UUID PRIMARY KEY,
    id_cliente                  UUID NOT NULL,
    id_vendedor                 UUID,
    id_administrador_registra   UUID,
    id_cotizacion_origen        UUID,
    tipo_comprobante            TEXT NOT NULL,
    estado_comprobante          TEXT NOT NULL DEFAULT 'emitido',
    numero_interno              TEXT NOT NULL,
    numero_comprobante_sunat    TEXT,
    fecha_registro              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    fecha_entrega_comprometida  DATE NOT NULL,
    modalidad_entrega           VARCHAR(30),
    monto_total                 NUMERIC(12, 2) NOT NULL DEFAULT 0,
    CONSTRAINT fk_venta_cliente
        FOREIGN KEY (id_cliente) REFERENCES cliente (id_cliente),
    CONSTRAINT fk_venta_vendedor
        FOREIGN KEY (id_vendedor) REFERENCES vendedor (id_vendedor),
    CONSTRAINT fk_venta_administrador_registra
        FOREIGN KEY (id_administrador_registra) REFERENCES administrador (id_administrador),
    CONSTRAINT fk_venta_cotizacion_origen
        FOREIGN KEY (id_cotizacion_origen) REFERENCES cotizacion (id_cotizacion),
    CONSTRAINT chk_venta_tipo_comprobante
        CHECK (tipo_comprobante IN ('boleta', 'factura', 'comprobante_interno')),
    CONSTRAINT chk_venta_estado_comprobante
        CHECK (estado_comprobante IN ('emitido', 'pendiente_envio_sunat', 'rechazado')),
    -- Modalidad de entrega (migración 003).
    CONSTRAINT venta_modalidad_entrega_check
        CHECK (modalidad_entrega IN ('retiro_inmediato', 'entrega_programada')),
    -- Exactamente un responsable: vendedor o administrador (migración 004).
    CONSTRAINT chk_venta_responsable
        CHECK (
            (id_vendedor IS NOT NULL AND id_administrador_registra IS NULL)
            OR
            (id_vendedor IS NULL AND id_administrador_registra IS NOT NULL)
        ),
    CONSTRAINT chk_venta_monto_total CHECK (monto_total >= 0)
);

-- Numeración interna única (migración 005).
CREATE UNIQUE INDEX IF NOT EXISTS uq_venta_numero_interno ON venta (numero_interno);

CREATE INDEX IF NOT EXISTS idx_venta_id_cliente ON venta (id_cliente);
CREATE INDEX IF NOT EXISTS idx_venta_fecha_registro ON venta (fecha_registro);
CREATE INDEX IF NOT EXISTS idx_venta_tipo_comprobante ON venta (tipo_comprobante);

-- -----------------------------------------------------------------------------
-- 12. detalle_venta
--     Exige especificaciones para ítems manuales y muebles (migración 003).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS detalle_venta (
    id_detalle_venta    UUID PRIMARY KEY,
    id_venta            UUID NOT NULL,
    tipo_item           TEXT NOT NULL,
    id_silla            UUID,
    categoria_libre     TEXT,
    modelo_nombre_libre TEXT,
    especificaciones    TEXT,
    medidas             TEXT,
    material            TEXT,
    color               TEXT,
    detalle_adicional   TEXT,
    cantidad            INTEGER NOT NULL DEFAULT 1,
    precio_unitario     NUMERIC(12, 2) NOT NULL DEFAULT 0,
    subtotal            NUMERIC(12, 2) NOT NULL DEFAULT 0,
    CONSTRAINT fk_detalle_venta_venta
        FOREIGN KEY (id_venta) REFERENCES venta (id_venta),
    CONSTRAINT fk_detalle_venta_silla
        FOREIGN KEY (id_silla) REFERENCES silla (id_silla),
    CONSTRAINT chk_detalle_venta_tipo_item
        CHECK (tipo_item IN ('catalogo', 'manual', 'mueble_personalizado')),
    -- El ítem manual exige especificaciones (migración 003).
    CONSTRAINT chk_detalle_venta_especificaciones_obligatorias
        CHECK (
            tipo_item <> 'manual' OR (especificaciones IS NOT NULL AND especificaciones <> '')
        ),
    -- El mueble personalizado exige especificaciones (migración 003).
    CONSTRAINT chk_detalle_venta_especificaciones_mueble
        CHECK (
            tipo_item <> 'mueble_personalizado' OR
            (especificaciones IS NOT NULL AND especificaciones <> '')
        ),
    -- El mueble exige nombre, medidas, material, color y especificaciones (migración 003).
    CONSTRAINT chk_detalle_venta_mueble_completo
        CHECK (
            tipo_item <> 'mueble_personalizado' OR
            (modelo_nombre_libre IS NOT NULL AND modelo_nombre_libre <> ''
             AND medidas IS NOT NULL AND medidas <> ''
             AND material IS NOT NULL AND material <> ''
             AND color IS NOT NULL AND color <> ''
             AND especificaciones IS NOT NULL AND especificaciones <> '')
        ),
    CONSTRAINT chk_detalle_venta_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_detalle_venta_precio CHECK (precio_unitario >= 0),
    CONSTRAINT chk_detalle_venta_subtotal CHECK (subtotal >= 0)
);

CREATE INDEX IF NOT EXISTS idx_detalle_venta_id_venta ON detalle_venta (id_venta);

-- -----------------------------------------------------------------------------
-- 13. pago_venta
--     Pagos de ventas. Métodos: efectivo, yape_qr, pos, transferencia.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pago_venta (
    id_pago_venta        UUID PRIMARY KEY,
    id_venta             UUID NOT NULL,
    metodo_pago          TEXT NOT NULL,
    monto                NUMERIC(12, 2) NOT NULL,
    monto_recibido       NUMERIC(12, 2),
    vuelto               NUMERIC(12, 2),
    referencia_operacion TEXT,
    fecha_registro       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    id_vendedor          UUID,
    id_administrador     UUID,

    -- Métodos de pago permitidos (migración 001).
    CONSTRAINT pago_venta_metodo_pago_check
        CHECK (metodo_pago IN ('efectivo', 'yape_qr', 'pos', 'transferencia')),

    -- El monto siempre debe ser positivo (migración 001).
    CONSTRAINT pago_venta_monto_check
        CHECK (monto > 0),

    -- Reglas de monto_recibido y vuelto para efectivo (migración 001).
    CONSTRAINT pago_venta_efectivo_check
        CHECK (
            (metodo_pago = 'efectivo' AND
             monto_recibido IS NOT NULL AND
             monto_recibido >= monto AND
             vuelto = monto_recibido - monto)
            OR
            (metodo_pago <> 'efectivo' AND
             monto_recibido IS NULL AND
             vuelto IS NULL)
        ),

    -- Exactamente un responsable: vendedor o administrador (migración 001).
    CONSTRAINT pago_venta_responsable_check
        CHECK (
            (id_vendedor IS NOT NULL AND id_administrador IS NULL) OR
            (id_vendedor IS NULL AND id_administrador IS NOT NULL)
        ),

    CONSTRAINT fk_pago_venta_venta
        FOREIGN KEY (id_venta) REFERENCES venta (id_venta),
    CONSTRAINT fk_pago_venta_vendedor
        FOREIGN KEY (id_vendedor) REFERENCES vendedor (id_vendedor),
    CONSTRAINT fk_pago_venta_administrador
        FOREIGN KEY (id_administrador) REFERENCES administrador (id_administrador)
);

CREATE INDEX IF NOT EXISTS idx_pago_venta_id_venta ON pago_venta (id_venta);
CREATE INDEX IF NOT EXISTS idx_pago_venta_fecha_registro ON pago_venta (fecha_registro);
CREATE INDEX IF NOT EXISTS idx_pago_venta_metodo_pago ON pago_venta (metodo_pago);

-- -----------------------------------------------------------------------------
-- 14. pedido
--     Estados: pendiente, en_fabricacion, listo, despachado, entregado.
--     Estados de fabricación: pendiente, en_proceso, terminado (solo si el
--     pedido incluye muebles personalizados).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedido (
    id_pedido                   UUID PRIMARY KEY,
    id_venta                    UUID NOT NULL,
    estado                      TEXT NOT NULL DEFAULT 'pendiente',
    estado_fabricacion          TEXT,
    fecha_entrega_comprometida  DATE NOT NULL,
    fecha_despacho              TIMESTAMPTZ,
    fecha_entrega_real          TIMESTAMPTZ,
    tiene_domicilio_especial    BOOLEAN NOT NULL DEFAULT FALSE,
    direccion_entrega           TEXT,
    CONSTRAINT fk_pedido_venta
        FOREIGN KEY (id_venta) REFERENCES venta (id_venta),
    CONSTRAINT chk_pedido_estado
        CHECK (estado IN ('pendiente', 'en_fabricacion', 'listo', 'despachado', 'entregado')),
    CONSTRAINT chk_pedido_estado_fabricacion
        CHECK (estado_fabricacion IS NULL OR
               estado_fabricacion IN ('pendiente', 'en_proceso', 'terminado'))
);

CREATE INDEX IF NOT EXISTS idx_pedido_id_venta ON pedido (id_venta);
CREATE INDEX IF NOT EXISTS idx_pedido_estado ON pedido (estado);
CREATE INDEX IF NOT EXISTS idx_pedido_fecha_entrega_comprometida
    ON pedido (fecha_entrega_comprometida);

-- -----------------------------------------------------------------------------
-- 15. pedido_historial
--     Auditoría de cambios de estado de cada pedido.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedido_historial (
    id_pedido_historial UUID PRIMARY KEY,
    id_pedido           UUID NOT NULL,
    estado_anterior     TEXT,
    estado_nuevo        TEXT NOT NULL,
    id_vendedor         UUID,
    id_personal_taller  UUID,
    id_administrador    UUID,
    fecha_cambio        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_pedido_historial_pedido
        FOREIGN KEY (id_pedido) REFERENCES pedido (id_pedido),
    CONSTRAINT fk_pedido_historial_vendedor
        FOREIGN KEY (id_vendedor) REFERENCES vendedor (id_vendedor),
    CONSTRAINT fk_pedido_historial_personal_taller
        FOREIGN KEY (id_personal_taller) REFERENCES personal_taller (id_personal_taller),
    CONSTRAINT fk_pedido_historial_administrador
        FOREIGN KEY (id_administrador) REFERENCES administrador (id_administrador)
);

CREATE INDEX IF NOT EXISTS idx_pedido_historial_id_pedido ON pedido_historial (id_pedido);
CREATE INDEX IF NOT EXISTS idx_pedido_historial_fecha_cambio ON pedido_historial (fecha_cambio);

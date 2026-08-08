-- =============================================================================
-- MobiFlow · Datos de demostración (100% ficticios)
-- =============================================================================
-- Poblado para probar los flujos completos de la aplicación:
--   Tienda, vendedores, fabricadores, chofer, categorías, productos, clientes,
--   cotizaciones, ventas, pagos y pedidos en distintos estados.
--
-- Uso:
--   psql "$DATABASE_URL" -f database/schema.sql
--   psql "$DATABASE_URL" -f database/seed.demo.sql
--
-- Todas las personas, empresas, documentos, correos, teléfonos, direcciones,
-- números de operación y montos son inventados. No existe relación con datos
-- reales de MobiFlow ni de sus clientes.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- Credenciales de demostración (BCrypt, compatibles con BCrypt.Net-Next 4.2.0)
-- -----------------------------------------------------------------------------
--   Administrador : admin      / Admin123!
--   Tienda        : tienda     / Tienda123!
--   Fabricador    : fabricador / Fabricador123!
--   Chofer        : chofer     / Chofer123!
--   PIN admin     : 1234
-- -----------------------------------------------------------------------------

-- 1. Administradores ----------------------------------------------------------
INSERT INTO administrador (id_administrador, nombres, apellidos, usuario, password_hash, pin_hash)
VALUES (
    'a0000000-0000-4000-8000-000000000001',
    'Ana',
    'Gutiérrez',
    'admin',
    '$2a$11$55TbF/ov2wZTM1E3k/olaO6ordxK7s6BV/t04qzdW42PXNLn2pA06',
    '$2a$11$fOsySqo8J8udU1Ju3ah2XuUCFj.lb350KU5/IjOv/vFfjQASRIygG'
);

-- 2. Vendedores ---------------------------------------------------------------
INSERT INTO vendedor (id_vendedor, nombres, apellidos, es_activo)
VALUES
    ('b0000000-0000-4000-8000-000000000001', 'María', 'Fernández', TRUE),
    ('b0000000-0000-4000-8000-000000000002', 'Luis',   'Ramírez',  TRUE),
    ('b0000000-0000-4000-8000-000000000003', 'Carla',  'Torres',   FALSE);

-- 3. Personal de taller (fabricador y chofer) ---------------------------------
INSERT INTO personal_taller (id_personal_taller, nombres, apellidos, rol_taller, usuario, password_hash, es_activo)
VALUES
    ('c0000000-0000-4000-8000-000000000001', 'Carlos', 'Huamán',  'fabricador', 'fabricador', '$2a$11$gpUgcaJ50xZpba/53fj4JunckLHF4Wh/z0TgOpmJm0/82wzzG9NfG', TRUE),
    ('c0000000-0000-4000-8000-000000000002', 'Diego',  'Paredes', 'chofer',     'chofer',     '$2a$11$7P01Kbp6/5sClZKk5l6w7OhBVGdr8MHU97KPpd6wzyERmFm04bK5u', TRUE);

-- 4. Configuración del sistema (Tienda) ---------------------------------------
INSERT INTO configuracion_sistema (
    id_configuracion_sistema, usuario_tienda, password_tienda_hash,
    fecha_rotacion_tienda, hora_apertura, hora_cierre, umbral_stock_bajo_default
)
VALUES (
    'd0000000-0000-4000-8000-000000000001',
    'tienda',
    '$2a$11$LT7vL6yKshYl3.deS3dUMO3rMWP5k2YdVv5W4s2V.YiTpx7fSgkwO',
    '2026-09-01',
    '09:00',
    '20:00',
    3
);

-- 5. Categorías de sillas -----------------------------------------------------
INSERT INTO categoria_silla (id_categoria_silla, nombre)
VALUES
    ('e0000000-0000-4000-8000-000000000001', 'Ejecutiva'),
    ('e0000000-0000-4000-8000-000000000002', 'Ergonómica'),
    ('e0000000-0000-4000-8000-000000000003', 'Reuniones');

-- 6. Sillas (productos) -------------------------------------------------------
INSERT INTO silla (
    id_silla, id_categoria_silla, modelo, color, especificaciones,
    precio_referencial, stock_disponible, umbral_alerta_stock, es_activo
)
VALUES
    ('f0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001',
     'President Ejecutivo', 'Negro', 'Tapiz de cuero sintético, estructura de acero con base cromada.', 450.00, 8, 3, TRUE),
    ('f0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001',
     'President Ejecutivo', 'Café', 'Tapiz de cuero sintético, estructura de acero con base cromada.', 450.00, 5, 3, TRUE),
    ('f0000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000002',
     'Ergo Plus', 'Negro', 'Respaldo reclinable, soporte lumbar, reposabrazos 3D y pistón neumático.', 620.00, 10, 3, TRUE),
    ('f0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000002',
     'Ergo Plus', 'Azul', 'Respaldo reclinable, soporte lumbar, reposabrazos 3D y pistón neumático.', 620.00, 4, 3, TRUE),
    ('f0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000003',
     'Visita Plegable', 'Negro', 'Plegable y ligera, ideal para salas de espera y capacitaciones.', 120.00, 15, 3, TRUE),
    ('f0000000-0000-4000-8000-000000000006', 'e0000000-0000-4000-8000-000000000003',
     'Sala de Juntas Premium', 'Gris', 'Tapiz de lino, estructura de madera, capacidad 250 kg.', 380.00, 6, 3, TRUE);

-- 7. Clientes -----------------------------------------------------------------
INSERT INTO cliente (
    id_cliente, tipo_documento, numero_documento, nombre,
    celular, correo, tipo_cliente, es_generico
)
VALUES
    ('11111111-0000-4000-8000-000000000001', 'dni', '12345678',
     'Juan Carlos Mendoza', '987654321', 'juan.mendoza@example.com', 'particular', FALSE),
    ('11111111-0000-4000-8000-000000000002', 'ruc', '20123456789',
     'Importaciones Los Andes S.A.C.', '912345678', 'ventas@losandes.example.com', 'corporativo', FALSE),
    ('11111111-0000-4000-8000-000000000003', 'ce', 'A1234567',
     'Chen Wei', '923456789', NULL, 'particular', FALSE),
    ('11111111-0000-4000-8000-000000000004', 'sin_documento', NULL,
     'CONSUMIDOR FINAL', NULL, NULL, 'particular', TRUE),
    ('11111111-0000-4000-8000-000000000005', 'dni', '87654321',
     'Rosa Delgado', '934567890', 'rosa.delgado@example.com', 'particular', FALSE);

-- 8. Cotizaciones -------------------------------------------------------------
INSERT INTO cotizacion (
    id_cotizacion, id_cliente, id_vendedor, id_administrador_registra, codigo,
    id_cotizacion_origen, id_administrador_autoriza, estado,
    fecha_registro, fecha_expiracion, fecha_autorizacion,
    monto_anterior_autorizacion, monto_nuevo_autorizacion, monto_total
)
VALUES
    ('22222222-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001',
     'b0000000-0000-4000-8000-000000000001', NULL,
     'COT-20260801-A1B2C3', NULL, NULL, 'vigente',
     '2026-08-01T15:30:00Z', '2026-08-15', '2026-08-02T10:00:00Z',
     NULL, NULL, 1470.00),
    ('22222222-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000002',
     'b0000000-0000-4000-8000-000000000002', NULL,
     'COT-20260802-D4E5F6', NULL, 'a0000000-0000-4000-8000-000000000001', 'convertida_venta',
     '2026-08-02T17:00:00Z', '2026-08-20', '2026-08-03T09:00:00Z',
     NULL, NULL, 2500.00),
    ('22222222-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000003',
     NULL, 'a0000000-0000-4000-8000-000000000001',
     'COT-20260803-G7H8I9', '22222222-0000-4000-8000-000000000001', NULL, 'pendiente_autorizacion',
     '2026-08-03T11:15:00Z', '2026-08-17', NULL,
     1470.00, 1240.00, 1240.00),
    ('22222222-0000-4000-8000-000000000004', '11111111-0000-4000-8000-000000000005',
     'b0000000-0000-4000-8000-000000000001', NULL,
     'COT-20260720-J0K1L2', NULL, NULL, 'expirada',
     '2026-07-20T14:00:00Z', '2026-08-01', NULL,
     NULL, NULL, 800.00),
    ('22222222-0000-4000-8000-000000000005', '11111111-0000-4000-8000-000000000004',
     NULL, 'a0000000-0000-4000-8000-000000000001',
     'COT-20260725-M3N4O5', NULL, 'a0000000-0000-4000-8000-000000000001', 'convertida_venta',
     '2026-07-25T16:45:00Z', '2026-08-10', '2026-07-26T10:00:00Z',
     NULL, NULL, 450.00);

-- 9. Detalles de cotización ---------------------------------------------------
INSERT INTO detalle_cotizacion (
    id_detalle_cotizacion, id_cotizacion, tipo_item, id_silla,
    categoria_libre, modelo_nombre_libre, especificaciones, medidas, material, color,
    cantidad, precio_unitario, subtotal
)
VALUES
    ('33333333-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'catalogo',
     'f0000000-0000-4000-8000-000000000001', 'Ejecutiva', 'President Ejecutivo',
     'Tapiz de cuero sintético, estructura de acero.', NULL, NULL, 'Negro', 2, 450.00, 900.00),
    ('33333333-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000001', 'catalogo',
     'f0000000-0000-4000-8000-000000000003', 'Ergonómica', 'Ergo Plus',
     'Respaldo reclinable, soporte lumbar.', NULL, NULL, 'Negro', 1, 570.00, 570.00),
    ('33333333-0000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000002', 'mueble_personalizado',
     NULL, 'Ejecutiva', 'Escritorio en L', 'Melamina 18 mm, canto PVC.',
     '160x80x75 cm', 'Melamina', 'Roble oscuro', 1, 2500.00, 2500.00),
    ('33333333-0000-4000-8000-000000000004', '22222222-0000-4000-8000-000000000004', 'catalogo',
     'f0000000-0000-4000-8000-000000000005', 'Reuniones', 'Visita Plegable',
     'Plegable y ligera.', NULL, NULL, 'Negro', 4, 120.00, 480.00),
    ('33333333-0000-4000-8000-000000000005', '22222222-0000-4000-8000-000000000005', 'manual',
     NULL, 'Accesorios', 'Reposapiés ajustable',
     'Ajuste de inclinación y base antideslizante.', NULL, NULL, NULL, 1, 450.00, 450.00);

-- 10. Ventas ------------------------------------------------------------------
INSERT INTO venta (
    id_venta, id_cliente, id_vendedor, id_administrador_registra, id_cotizacion_origen,
    tipo_comprobante, estado_comprobante, numero_interno, numero_comprobante_sunat,
    fecha_registro, fecha_entrega_comprometida, modalidad_entrega, monto_total
)
VALUES
    ('44444444-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001',
     'b0000000-0000-4000-8000-000000000001', NULL, '22222222-0000-4000-8000-000000000001',
     'boleta', 'pendiente_envio_sunat', 'BO-000001', NULL,
     '2026-08-02T10:30:00Z', '2026-08-10', 'entrega_programada', 1470.00),
    ('44444444-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000002',
     'b0000000-0000-4000-8000-000000000002', NULL, '22222222-0000-4000-8000-000000000002',
     'factura', 'emitido', 'FA-000001', NULL,
     '2026-08-03T09:30:00Z', '2026-08-15', 'entrega_programada', 2500.00),
    ('44444444-0000-4000-8000-000000000003', '11111111-0000-4000-8000-000000000004',
     NULL, 'a0000000-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000005',
     'comprobante_interno', 'emitido', 'BO-000002', NULL,
     '2026-07-26T11:00:00Z', '2026-08-01', 'retiro_inmediato', 450.00),
    ('44444444-0000-4000-8000-000000000004', '11111111-0000-4000-8000-000000000005',
     'b0000000-0000-4000-8000-000000000001', NULL, NULL,
     'boleta', 'emitido', 'BO-000003', NULL,
     '2026-08-05T16:20:00Z', '2026-08-12', 'entrega_programada', 880.00);

-- 11. Detalles de venta -------------------------------------------------------
INSERT INTO detalle_venta (
    id_detalle_venta, id_venta, tipo_item, id_silla,
    categoria_libre, modelo_nombre_libre, especificaciones, medidas, material, color,
    cantidad, precio_unitario, subtotal
)
VALUES
    ('55555555-0000-4000-8000-000000000001', '44444444-0000-4000-8000-000000000001', 'catalogo',
     'f0000000-0000-4000-8000-000000000001', 'Ejecutiva', 'President Ejecutivo',
     'Tapiz de cuero sintético, estructura de acero.', NULL, NULL, 'Negro', 2, 450.00, 900.00),
    ('55555555-0000-4000-8000-000000000002', '44444444-0000-4000-8000-000000000001', 'catalogo',
     'f0000000-0000-4000-8000-000000000003', 'Ergonómica', 'Ergo Plus',
     'Respaldo reclinable, soporte lumbar.', NULL, NULL, 'Negro', 1, 570.00, 570.00),
    ('55555555-0000-4000-8000-000000000003', '44444444-0000-4000-8000-000000000002', 'mueble_personalizado',
     NULL, 'Ejecutiva', 'Escritorio en L', 'Melamina 18 mm, canto PVC.',
     '160x80x75 cm', 'Melamina', 'Roble oscuro', 1, 2500.00, 2500.00),
    ('55555555-0000-4000-8000-000000000004', '44444444-0000-4000-8000-000000000003', 'manual',
     NULL, 'Accesorios', 'Reposapiés ajustable',
     'Ajuste de inclinación y base antideslizante.', NULL, NULL, NULL, 1, 450.00, 450.00),
    ('55555555-0000-4000-8000-000000000005', '44444444-0000-4000-8000-000000000004', 'catalogo',
     'f0000000-0000-4000-8000-000000000005', 'Reuniones', 'Visita Plegable',
     'Plegable y ligera.', NULL, NULL, 'Negro', 4, 120.00, 480.00),
    ('55555555-0000-4000-8000-000000000006', '44444444-0000-4000-8000-000000000004', 'catalogo',
     'f0000000-0000-4000-8000-000000000006', 'Reuniones', 'Sala de Juntas Premium',
     'Tapiz de lino, estructura de madera.', NULL, NULL, 'Gris', 1, 400.00, 400.00);

-- 12. Pagos de venta ----------------------------------------------------------
INSERT INTO pago_venta (
    id_pago_venta, id_venta, metodo_pago, monto,
    monto_recibido, vuelto, referencia_operacion, fecha_registro, id_vendedor, id_administrador
)
VALUES
    ('66666666-0000-4000-8000-000000000001', '44444444-0000-4000-8000-000000000001',
     'yape_qr', 1470.00, NULL, NULL, 'YAPE-DEMO-0001', '2026-08-02T10:35:00Z',
     'b0000000-0000-4000-8000-000000000001', NULL),
    ('66666666-0000-4000-8000-000000000002', '44444444-0000-4000-8000-000000000002',
     'transferencia', 1500.00, NULL, NULL, 'TRF-DEMO-0002', '2026-08-03T09:45:00Z',
     'b0000000-0000-4000-8000-000000000002', NULL),
    ('66666666-0000-4000-8000-000000000003', '44444444-0000-4000-8000-000000000002',
     'efectivo', 1000.00, 1000.00, 0.00, NULL, '2026-08-06T12:00:00Z',
     'b0000000-0000-4000-8000-000000000002', NULL),
    ('66666666-0000-4000-8000-000000000004', '44444444-0000-4000-8000-000000000003',
     'efectivo', 450.00, 500.00, 50.00, NULL, '2026-07-26T11:05:00Z',
     NULL, 'a0000000-0000-4000-8000-000000000001'),
    ('66666666-0000-4000-8000-000000000005', '44444444-0000-4000-8000-000000000004',
     'pos', 200.00, NULL, NULL, 'POS-DEMO-0005', '2026-08-05T16:30:00Z',
     'b0000000-0000-4000-8000-000000000001', NULL);

-- 13. Pedidos -----------------------------------------------------------------
INSERT INTO pedido (
    id_pedido, id_venta, estado, estado_fabricacion,
    fecha_entrega_comprometida, fecha_despacho, fecha_entrega_real,
    tiene_domicilio_especial, direccion_entrega
)
VALUES
    ('77777777-0000-4000-8000-000000000001', '44444444-0000-4000-8000-000000000001',
     'despachado', NULL, '2026-08-10', '2026-08-06T15:00:00Z', NULL, FALSE, NULL),
    ('77777777-0000-4000-8000-000000000002', '44444444-0000-4000-8000-000000000002',
     'en_fabricacion', 'en_proceso', '2026-08-15', NULL, NULL, TRUE, 'Av. Demostración 123, Lima'),
    ('77777777-0000-4000-8000-000000000003', '44444444-0000-4000-8000-000000000003',
     'entregado', NULL, '2026-08-01', NULL, '2026-08-01T11:30:00Z', FALSE, NULL),
    ('77777777-0000-4000-8000-000000000004', '44444444-0000-4000-8000-000000000004',
     'pendiente', NULL, '2026-08-12', NULL, NULL, FALSE, NULL);

-- 14. Historial de pedidos ----------------------------------------------------
INSERT INTO pedido_historial (
    id_pedido_historial, id_pedido, estado_anterior, estado_nuevo,
    id_vendedor, id_personal_taller, id_administrador, fecha_cambio
)
VALUES
    ('88888888-0000-4000-8000-000000000001', '77777777-0000-4000-8000-000000000001',
     'pendiente', 'listo', NULL, 'c0000000-0000-4000-8000-000000000002', NULL, '2026-08-06T14:00:00Z'),
    ('88888888-0000-4000-8000-000000000002', '77777777-0000-4000-8000-000000000001',
     'listo', 'despachado', NULL, 'c0000000-0000-4000-8000-000000000002', NULL, '2026-08-06T15:00:00Z'),
    ('88888888-0000-4000-8000-000000000003', '77777777-0000-4000-8000-000000000002',
     'pendiente', 'en_proceso', NULL, 'c0000000-0000-4000-8000-000000000001', NULL, '2026-08-04T09:00:00Z'),
    ('88888888-0000-4000-8000-000000000004', '77777777-0000-4000-8000-000000000003',
     'pendiente', 'entregado', NULL, NULL, 'a0000000-0000-4000-8000-000000000001', '2026-08-01T11:30:00Z');

-- 15. Movimientos de stock (entradas iniciales) -------------------------------
INSERT INTO movimiento_stock (
    id_movimiento_stock, id_silla, tipo_movimiento, cantidad, origen,
    cantidad_anterior, cantidad_nueva, id_administrador, fecha_registro
)
VALUES
    ('99999999-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001',
     'ingreso', 8, 'Stock inicial', 0, 8, 'a0000000-0000-4000-8000-000000000001', '2026-07-01T09:00:00Z'),
    ('99999999-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000003',
     'ingreso', 10, 'Stock inicial', 0, 10, 'a0000000-0000-4000-8000-000000000001', '2026-07-01T09:05:00Z'),
    ('99999999-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000005',
     'ingreso', 15, 'Stock inicial', 0, 15, 'a0000000-0000-4000-8000-000000000001', '2026-07-01T09:10:00Z');

-- -----------------------------------------------------------------------------
-- Avance de secuencias para que la siguiente venta no colisione con el seed
-- -----------------------------------------------------------------------------
SELECT setval('venta_boleta_numero_seq', 100);
SELECT setval('venta_factura_numero_seq', 100);

COMMIT;

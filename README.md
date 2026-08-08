# Plataforma de Gestión Operativa de MobiFlow

### Del análisis de arquitectura empresarial al rediseño del ciclo operativo del pedido

<p align="justify">
La <strong>Plataforma de Gestión Operativa de MobiFlow</strong> es un proyecto de análisis, rediseño funcional y digitalización de procesos aplicado a <strong>MobiFlow E.I.R.L.</strong>, una MYPE peruana dedicada a la fabricación y comercialización de sillas y mobiliario personalizado.
</p>

<p align="justify">
El proyecto estudia el recorrido de un pedido desde su registro hasta la fabricación, el traslado, el pago y la entrega al cliente. A partir de situaciones observadas en la operación, se analizaron los puntos en los que el pedido cambiaba de responsable y se diseñó un proceso integrado para conservar la continuidad de su información.
</p>

---

## Contenido

1. [Resumen del proyecto](#1-resumen-del-proyecto)
2. [Contexto empresarial](#2-contexto-empresarial)
3. [Problema identificado](#3-problema-identificado)
4. [Análisis del proceso](#4-análisis-del-proceso)
5. [Rediseño del proceso operativo](#5-rediseño-del-proceso-operativo)
6. [Decisiones principales](#6-decisiones-principales)
7. [Plataforma desarrollada](#7-plataforma-desarrollada)
8. [Resultados y alcance](#9-resultados-y-alcance)
9. [Evidencias del proyecto](#10-evidencias-del-proyecto)

---

## 1. Resumen del proyecto

<p align="justify">
El proyecto analiza el ciclo operativo del pedido en MobiFlow E.I.R.L. La iniciativa surgió a partir de situaciones en las que algunos muebles no se encontraban disponibles en la fecha comprometida con el cliente, lo que generaba reclamos y desacuerdos entre las áreas involucradas sobre el origen del retraso.
</p>

<p align="justify">
El análisis desplazó la atención desde el desempeño aislado de cada área hacia la continuidad del pedido completo. Se estudió cómo las especificaciones, fechas, productos y responsabilidades avanzaban entre ventas, fabricación, traslado y tienda. Como resultado, se diseñó un proceso operativo integrado y se desarrolló una plataforma funcional para materializarlo.
</p>

- **Organización analizada:** MobiFlow E.I.R.L.
- **Proceso estudiado:** gestión integral de pedidos.
- **Enfoque:** arquitectura empresarial, análisis y rediseño de procesos.
- **Propuesta:** centralización y trazabilidad del ciclo operativo del pedido.
- **Resultado del proyecto:** plataforma funcional con accesos diferenciados por responsabilidad.

---

## 2. Contexto empresarial

<p align="justify">
MobiFlow E.I.R.L. fabrica y comercializa sillas y mobiliario personalizado. Debido a la naturaleza de sus productos, una parte de las ventas requiere fabricación o preparación previa antes de completar la entrega.
</p>

<p align="justify">
El compromiso con el cliente no termina cuando se registra una venta. Las especificaciones deben llegar al personal de fabricación, los productos terminados deben ser trasladados hacia la tienda, los pagos deben mantenerse actualizados y la entrega debe realizarse de acuerdo con la fecha acordada.
</p>

<p align="justify">
En este ciclo intervienen vendedores, personal de tienda, responsables de fabricación, responsables de traslado y administración. Cada participante realiza actividades diferentes, pero todas se relacionan con un mismo pedido y con el cumplimiento de un mismo compromiso frente al cliente.
</p>

```text
Atención y venta
        ↓
Definición de especificaciones
        ↓
Fabricación
        ↓
Traslado hacia la tienda
        ↓
Verificación del pago
        ↓
Entrega al cliente
```

---

## 3. Problema identificado

### Problema observable

> **Algunos pedidos no estaban disponibles en la fecha comprometida, lo que generaba reclamos de clientes y desacuerdos entre las áreas involucradas.**

<p align="justify">
La situación no podía explicarse únicamente por el desempeño de una persona o de un área. Los vendedores reclamaban por pedidos que todavía no habían sido terminados, mientras que el personal de fabricación indicaba que algunos requerimientos o especificaciones habían sido comunicados después del momento esperado.
</p>

<p align="justify">
También se observaron situaciones en las que un pedido no había sido comunicado, los requerimientos se encontraban distribuidos entre diferentes mensajes o el personal de fabricación no disponía de una relación consolidada de todos los productos pendientes. El responsable del traslado, por su parte, dependía de indicaciones diarias para conocer qué productos debía recoger o movilizar.
</p>

### Impacto observado

<p align="justify">
Las dificultades se manifestaban en reclamos relacionados con las fechas de entrega, consultas constantes sobre el avance de los pedidos y desacuerdos entre ventas y fabricación acerca de la responsabilidad por los retrasos.
</p>

### Situaciones relacionadas

- Pedidos comunicados tarde al personal de fabricación.
- Especificaciones distribuidas entre diferentes mensajes.
- Pedidos que no llegaron a comunicarse oportunamente.
- Ausencia de una relación consolidada de los muebles pendientes.
- Traslados organizados mediante indicaciones diarias.
- Consultas directas entre áreas para reconstruir el estado del pedido.

### Hipótesis derivada del análisis

> **La información necesaria para atender el pedido no siempre llegaba completa y oportunamente al siguiente responsable.**

<p align="justify">
Esta hipótesis orientó el análisis del proceso, pero no se presenta como una causa raíz cuantitativamente comprobada. Su validación requeriría comparar fechas de venta, comunicación, fabricación, traslado y entrega durante un periodo operativo determinado.
</p>

```text
Información distribuida entre responsables
                    ↓
Dificultad para conocer pendientes y prioridades
                    ↓
Pérdida de continuidad durante el cambio de responsabilidad
                    ↓
Pedidos no disponibles en la fecha esperada
                    ↓
Reclamos y desacuerdos entre las áreas
```

---

## 4. Análisis del proceso

<p align="justify">
El proyecto tuvo como antecedente un análisis de arquitectura empresarial realizado mediante TOGAF y el método ADM. Esta etapa permitió estudiar la organización, sus participantes, procesos, capacidades y oportunidades de mejora antes de plantear una solución tecnológica.
</p>

<p align="justify">
El análisis permitió reconocer que venta, fabricación, traslado y entrega no debían tratarse como procesos completamente independientes. Todas estas actividades intervenían sobre un mismo pedido y dependían de la información generada durante las etapas anteriores.
</p>

### Hallazgo principal

> **El pedido era un elemento transversal del negocio, pero su información se encontraba distribuida entre responsables, actividades y medios de comunicación.**

<p align="justify">
El riesgo operativo aparecía principalmente durante los cambios de responsabilidad. Cuando ventas trasladaba el requerimiento hacia fabricación, cuando fabricación informaba que un producto estaba disponible para traslado o cuando tienda debía verificar la recepción y el pago, la continuidad dependía de una nueva comunicación.
</p>

### Puntos críticos analizados

1. **Venta y fabricación:** transferencia de especificaciones, cantidades y fechas comprometidas.
2. **Fabricación y traslado:** comunicación de productos terminados y disponibles para recojo.
3. **Traslado y tienda:** confirmación de recepción física del producto.
4. **Vendedor y cliente:** verificación del saldo pendiente y registro de la entrega final.

---

## 5. Rediseño del proceso operativo

<p align="justify">
El proceso propuesto se diseñó alrededor del ciclo integral del pedido. En lugar de depender exclusivamente de nuevas comunicaciones en cada cambio de responsabilidad, la información se mantiene asociada al pedido y puede ser consultada por el participante correspondiente.
</p>

```text
Venta registrada
        ↓
Pedido generado con productos y especificaciones
        ↓
Fabricación consulta su relación de pendientes
        ↓
Producto terminado y habilitado para traslado
        ↓
Traslado consulta los productos disponibles
        ↓
Tienda confirma la recepción
        ↓
Pago completado
        ↓
Entrega registrada con responsable, fecha e historial
```

<p align="justify">
El rediseño no buscó trasladar exactamente el método existente hacia una pantalla. Se definieron estados, responsabilidades y condiciones que permitieran representar formalmente el avance del pedido.
</p>

<p align="justify">
Cada cambio relevante conserva información sobre el responsable y el momento en que ocurrió. De esta manera, el estado actual no constituye un dato aislado, sino el resultado de una secuencia que puede ser consultada y verificada.
</p>

---

## 6. Decisiones principales

### 6.1. El pedido como eje transversal

<p align="justify">
<strong>Decisión:</strong> estructurar la información y el flujo operativo alrededor del pedido.
</p>

<p align="justify">
<strong>Razón:</strong> ventas, fabricación, traslado, pagos y entrega intervienen sobre el mismo compromiso asumido con el cliente. Separar completamente estas actividades habría mantenido la fragmentación identificada durante el análisis.
</p>

### 6.2. Perfiles diferenciados por responsabilidad

<p align="justify">
<strong>Decisión:</strong> diseñar accesos específicos para Administrador, Vendedor, Fabricador y Chofer.
</p>

<p align="justify">
<strong>Razón:</strong> cada participante necesita información y acciones diferentes. Mostrar todas las funciones a todos los usuarios habría incrementado la complejidad sin mejorar el desarrollo de sus actividades.
</p>

### 6.3. Estados e historial del pedido

<p align="justify">
<strong>Decisión:</strong> registrar el estado actual, el responsable y el historial de los cambios relevantes.
</p>

<p align="justify">
<strong>Razón:</strong> conocer únicamente el último estado no permite determinar cómo avanzó el pedido, quién realizó una acción ni cuándo ocurrió.
</p>

### 6.4. Relación entre recepción, pago y entrega

<p align="justify">
<strong>Decisión:</strong> permitir la entrega solamente cuando el pedido haya sido recibido en tienda y su saldo pendiente sea igual a cero.
</p>

<p align="justify">
<strong>Razón:</strong> la llegada física del producto no significa que el pedido se encuentre completamente cerrado. El cierre logístico debe mantener coherencia con el estado financiero.
</p>

---

## 7. Plataforma desarrollada

<p align="justify">
La Plataforma de Gestión Operativa de MobiFlow materializa el proceso propuesto mediante una aplicación que integra ventas, cotizaciones, pedidos, fabricación, traslado, pagos y entrega.
</p>

<p align="justify">
La plataforma no fue diseñada como una única interfaz administrativa. Cada perfil dispone de una experiencia adaptada a su responsabilidad dentro del ciclo del pedido.
</p>

### Administrador

<p align="justify">
El perfil Administrador mantiene una visión general de la operación. Permite gestionar información comercial, registrar operaciones, consultar pedidos y revisar reportes.
</p>

### Vendedor

<p align="justify">
El perfil Vendedor se concentra en la atención al cliente. Permite registrar ventas y cotizaciones, consultar pedidos, completar pagos pendientes y confirmar la entrega cuando se cumplen las condiciones definidas.
</p>

### Fabricador

<p align="justify">
El perfil Fabricador presenta los productos pendientes y sus especificaciones. Su propósito es proporcionar una relación centralizada del trabajo que debe realizarse y permitir la actualización del avance.
</p>

### Chofer

<p align="justify">
El perfil Chofer reúne los productos disponibles para traslado. Permite registrar el recojo y confirmar la recepción en tienda sin depender exclusivamente de indicaciones diarias.
</p>


---

## 8. Resultados y alcance

### Resultados alcanzados

<p align="justify">
El principal resultado del proyecto fue la representación integral del ciclo del pedido mediante participantes, estados, responsabilidades y reglas verificables. La propuesta fue materializada en una plataforma funcional que permite recorrer las etapas de venta, fabricación, traslado, pago y entrega.
</p>

<p align="justify">
También se definió un modelo de información capaz de relacionar clientes, productos, ventas, pedidos, pagos y responsables. La versión preparada para portafolio incorpora una base PostgreSQL reproducible y datos ficticios para facilitar la evaluación de la solución.
</p>

### Impacto esperado

<p align="justify">
La propuesta busca mejorar la visibilidad de los pedidos pendientes, reducir la dependencia de consultas individuales, facilitar la planificación del trabajo y mantener evidencia sobre las responsabilidades asumidas durante el proceso.
</p>

### Alcance de la validación

<p align="justify">
El proyecto cuenta con validación funcional y técnica de sus flujos principales. Sin embargo, no se atribuyen porcentajes de reducción de retrasos, reclamos o tiempos porque estos efectos requieren una prueba operativa sostenida y mediciones anteriores y posteriores a la adopción.
</p>

<p align="justify">
Por esta razón, la plataforma se presenta como una propuesta funcional de digitalización y rediseño de procesos, no como una transformación organizacional completamente implementada.
</p>

---

## 9. Evidencias del proyecto

<p align="justify">
El desarrollo de la propuesta se encuentra respaldado por artefactos de arquitectura empresarial, análisis de procesos, requerimientos, reglas de negocio, modelo de datos y pruebas funcionales.
</p>

### Documentación disponible

- 🗄️ [Preparación de la base de datos](database/README.md)
- ⚙️ [Configuración y ejecución del backend](backend/README.md)
- 🖥️ [Configuración y ejecución del frontend](frontend/README.md)

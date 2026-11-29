# Brasa Urbana | Plataforma Full Stack MVC

Proyecto academico Reto 2 - Desarrollo en Plataformas. Sistema de comercio electronico para un restaurante de comida rapida, integrado con un ERP relacional. Permite consultar el menu, gestionar un carrito persistente, registrar clientes, confirmar pedidos y administrar productos y registros del ERP.

## Tecnologias

- HTML5, CSS3 y JavaScript modular (Fetch API).
- Node.js 22.18+ (probado con Node 24), Express 5 y Prisma 7 con adaptador PostgreSQL.
- PostgreSQL 18 (version local probada), bcrypt, JWT, Helmet, CORS y express-validator.

## Arquitectura MVC

    frontend/
      models/       API y estado del carrito
      views/        Presentacion de productos y tablas administrativas
      controllers/ Eventos, navegacion y flujos de usuario
      assets/       Estilos e imagenes
    backend/
      routes/       Contratos HTTP y validaciones
      controllers/ Operaciones de autenticacion, productos, pedidos y ERP
      models/       Cliente Prisma y acceso a PostgreSQL
      middleware/   JWT, roles, validacion y errores
      prisma/       Esquema, migraciones y seed
      test/         Pruebas automatizadas
    bdd/            SQL inicial y scripts auxiliares
    docs/           Documentacion y archivos historicos

Flujo: navegador -> Fetch -> rutas Express -> middleware -> controlador -> Prisma -> PostgreSQL -> JSON -> interfaz. El servidor Express tambien sirve el frontend, por lo que no se requiere un segundo servidor local.

## Instalacion local

Requisitos: Node.js 22.18 o superior, npm y PostgreSQL 18. Crear una base vacia llamada brasa_urbana_erp con un usuario autorizado para crear objetos y la extension pgcrypto.

Clonar ambos repositorios en carpetas hermanas (el backend es privado y requiere acceso autorizado):

    git clone https://github.com/luzu1202/frontendFinal.git frontend
    git clone https://github.com/luzu1202/backendFinal.git backend

Desde la carpeta que contiene frontend y backend:

    cd backend
    npm ci
    copy .env.example .env

En Linux/macOS usar cp en lugar de copy. Editar .env con la URL de PostgreSQL, un JWT_SECRET aleatorio de al menos 32 caracteres, CORS_ORIGIN=http://localhost:3000 y PORT=3000. No publicar .env.

Para una base nueva:

    npx prisma generate
    npx prisma migrate deploy
    npx prisma db seed
    npm start

Abrir http://localhost:3000 en el navegador. Express sirve el frontend; no se requiere otro servidor ni abrir HTML con file://. Para validar el frontend, desde la raiz ejecutar cd frontend, npm ci y npm test. El seed carga datos de referencia desde backend/prisma/reference-data.sql; no crea cuentas de acceso ni pedidos de prueba. Registrar clientes desde la interfaz. Para provisionar el primer administrador, registrar una cuenta propia y solicitar al responsable autorizado de la BD que asigne el rol SUPER_ADMIN a esa cuenta concreta; no habilitar cuentas de terceros ni publicar contrasenas.

Para una base ya importada, verificar primero que su estructura coincide con la migracion inicial. Solo entonces registrar la baseline con:

    npx prisma migrate resolve --applied 20261128000000_baseline
    npx prisma migrate status

No ejecutar migrate reset en bases con datos. No importar el SQL completo sobre una base ya migrada.

## API REST

| Metodo | Endpoint | Acceso | Resultado habitual |
|---|---|---|---|
| POST | /api/auth/register | Publico | 201 |
| POST | /api/auth/login | Publico | 200, JWT |
| GET | /api/auth/me | Autenticado | 200 |
| POST | /api/auth/logout | Autenticado | 204 |
| GET | /api/productos | Publico | 200 |
| GET | /api/productos/:id | Publico | 200 |
| POST | /api/productos | SUPER_ADMIN | 201 |
| PUT | /api/productos/:id | SUPER_ADMIN | 200 |
| DELETE | /api/productos/:id | SUPER_ADMIN | 204 |
| POST | /api/pedidos | Autenticado | 201 |
| GET | /api/pedidos/mis-pedidos | Autenticado | 200 |
| GET | /api/pedidos | SUPER_ADMIN | 200 |
| GET | /api/catalogos | Publico | 200 |
| GET | /api/admin/productos | SUPER_ADMIN | 200 |
| GET | /api/admin/tablas | SUPER_ADMIN | 200 |
| GET | /api/admin/tablas/:table | SUPER_ADMIN | 200 |
| GET | /api/health | Publico | 200 |

Las rutas protegidas requieren Authorization: Bearer TOKEN. Los clientes registrados reciben el rol CLIENTE. El ERP contiene otros roles de referencia; el panel web se restringe a SUPER_ADMIN. DELETE desactiva el producto sin borrar su historial. PUT permite reactivarlo con activo=true. El SKU se genera en el servidor por categoria (HAM, ACO, ALI, BEB, POS, CMB).

Ejemplos reproducibles (sin credenciales reales):

    curl http://localhost:3000/api/productos
    curl -i http://localhost:3000/api/pedidos
    curl -i http://localhost:3000/api/productos/abc

El segundo ejemplo devuelve 401 y el tercero 400. Para probar un pedido autenticado, enviar JSON con tipo_servicio RETIRO e items con producto_id y cantidad. El servidor calcula precios y totales desde la BD, no desde valores enviados por el cliente.

## Persistencia

La baseline incluye 76 tablas, 6 vistas, 18 funciones y 27 triggers. Las entidades principales son usuario, rol, producto, categoria, pedido y pedidodetalle. El carrito se conserva en localStorage; el pedido y sus detalles se guardan en una transaccion PostgreSQL. El panel permite consultar las tablas ERP en modo lectura, con campos sensibles excluidos y limite de 100 filas.

## Seguridad OWASP

| Riesgo | Mitigacion |
|---|---|
| Control de acceso roto | JWT verificado, sesion vigente, rol SUPER_ADMIN en rutas administrativas y filtro por usuario en historial propio |
| Fallos criptograficos | Hash bcrypt de contrasenas, secreto JWT fuera del repositorio, expiracion del token |
| Inyeccion | Prisma con parametros, validacion de tipos y limites, campos permitidos para escritura |
| Configuracion insegura | Helmet, CORS con origen configurado, limite JSON, respuestas API sin cache y errores sin stack trace |
| Fallos de autenticacion | Limite de intentos de login/registro, revocacion de sesion al cerrar sesion |

El token se guarda en sessionStorage. No registrar tokens ni contrasenas en capturas. HTTPS activo en GitHub Pages y Render. npm audit reporto cero vulnerabilidades conocidas en la revision local; esto no garantiza ausencia de todos los riesgos.

## Accesibilidad

HTML semantico, idioma espanol, etiquetas de formularios, foco visible, mensajes de estado, dialogo de detalle y tablas adaptables. Las paginas secundarias incluyen enlace para saltar al contenido. Axe no detecto infracciones en las pantallas auditadas; se verifico el enlace de salto por teclado. No constituye certificacion WCAG.

## Pruebas y evidencias

Desde backend:

    npm test
    npm run db:validate
    npm audit
    npx prisma migrate status


Resultado final: backend CI 320 pruebas por version Node 22 y 24; frontend CI 10 por version. Produccion: 354 comprobaciones API y 22 navegador, aprobadas tras correcciones autorizadas. Evidencias originales conservadas en la entrega local. Los ejemplos y resultados comprobados se incluyen abajo.

## Produccion

- Frontend: https://luzu1202.github.io/frontendFinal/
- API: https://brasa-urbana-backend.onrender.com/api
- Repositorios: https://github.com/luzu1202/frontendFinal y https://github.com/luzu1202/backendFinal (privado).
- PostgreSQL 18 en Render, conexion interna, acceso externo cerrado.
- 76 rutas GET /api/admin/erp/{modelo}, solo SUPER_ADMIN, lectura limitada.

## Entrega

Incluir frontend, backend, README, docs, migraciones, seed, lockfiles y .env.example. Excluir .env, node_modules, .git y credenciales. Nombre requerido Reto2_Apellido_Nombre.zip. El ZIP academico se entrega por separado.
## Ejemplos de endpoints probados en produccion

Ejemplos de solo lectura, reproducibles sin credenciales:

    curl -i https://brasa-urbana-backend.onrender.com/api/health
    curl -i https://brasa-urbana-backend.onrender.com/api/productos
    curl -i https://brasa-urbana-backend.onrender.com/api/pedidos
    curl -i https://brasa-urbana-backend.onrender.com/api/productos/abc
    curl -i https://brasa-urbana-backend.onrender.com/api/admin/erp/asiento_contable

Resultados registrados: health 200 con {"ok":true}; catalogo 200 con 8 productos; pedidos sin JWT 401; ID invalido 400; ERP sin JWT 401.

| Prueba minima del profesor | Resultado observado |
|---|---|
| Login admin y JWT | 200, rol SUPER_ADMIN, token validado en rutas protegidas |
| Crear producto admin | 201, producto QA persistido |
| Cliente intenta crear producto | 403 |
| Catalogo frontend | 8 productos, HTTP 200 |
| Carrito persistente | Agregar, aumentar, disminuir, recargar y quitar aprobados |
| Confirmar pedido cliente | 201, pedido y detalle persistidos; total 7.50 USD |
| Admin consulta pedidos | 200, pedido QA encontrado |

No se publican tokens, contrasenas ni datos personales. Los ejemplos de escritura son resultados historicos de pruebas controladas, no instrucciones para repetir pedidos en produccion.

## CI/CD y despliegue

- CI frontend: Node 22/24, npm ci, pruebas HTML/CSS/JS/MVC/Fetch y npm audit.
- CD frontend: job deploy depende de validate, publica GitHub Pages e inyecta API_BASE_URL HTTPS.
- CI backend: PostgreSQL 18 desechable, Prisma generate/validate, migraciones, seed, pruebas y auditoria en Node 22/24.
- CD backend: Render auto deploy checksPass, build npm ci --include=dev && npx prisma generate, start npm start, health /api/health.
- PostgreSQL independiente en Render, conexion interna; no requiere git push.
- Ultimas ejecuciones verificadas: [Frontend CI/CD](https://github.com/luzu1202/frontendFinal/actions/runs/46215018692), [Backend CI](https://github.com/luzu1202/backendFinal/actions/runs/46215021572).
- 376 comprobaciones de produccion aprobadas tras correcciones; 76 rutas ERP verificadas con admin y cliente. Las auditorias axe cubren estados seleccionados, no certificacion WCAG ni pentest. La base gratuita vence el 28 de diciembre de 2026 hora Ecuador.

## Inventario de modelos y rutas ERP

Cada ruta GET requiere JWT y SUPER_ADMIN. Lectura de hasta 100 filas con proyeccion segura; puede devolver arreglo vacio si no hay campos permitidos. No es CRUD individual.
| Modelo Prisma | API |
|---|---|
| asiento_contable | /api/admin/erp/asiento_contable |
| asiento_detalle | /api/admin/erp/asiento_detalle |
| asistencia | /api/admin/erp/asistencia |
| auditoria_cambio | /api/admin/erp/auditoria_cambio |
| bodega | /api/admin/erp/bodega |
| caja | /api/admin/erp/caja |
| cargo | /api/admin/erp/cargo |
| carrito | /api/admin/erp/carrito |
| carrito_item | /api/admin/erp/carrito_item |
| carrito_item_opcion | /api/admin/erp/carrito_item_opcion |
| categoria | /api/admin/erp/categoria |
| categoria_gasto | /api/admin/erp/categoria_gasto |
| combo_componente | /api/admin/erp/combo_componente |
| comprobante | /api/admin/erp/comprobante |
| comprobante_detalle | /api/admin/erp/comprobante_detalle |
| conciliacion | /api/admin/erp/conciliacion |
| contrato | /api/admin/erp/contrato |
| cuenta_bancaria | /api/admin/erp/cuenta_bancaria |
| cuenta_contable | /api/admin/erp/cuenta_contable |
| cuenta_por_pagar | /api/admin/erp/cuenta_por_pagar |
| devolucion_proveedor | /api/admin/erp/devolucion_proveedor |
| devolucion_proveedor_detalle | /api/admin/erp/devolucion_proveedor_detalle |
| direccion_cliente | /api/admin/erp/direccion_cliente |
| empleado | /api/admin/erp/empleado |
| estado_pedido | /api/admin/erp/estado_pedido |
| etiqueta | /api/admin/erp/etiqueta |
| gasto_operativo | /api/admin/erp/gasto_operativo |
| grupo_modificador | /api/admin/erp/grupo_modificador |
| horario_empleado | /api/admin/erp/horario_empleado |
| impuesto | /api/admin/erp/impuesto |
| insumo | /api/admin/erp/insumo |
| kardex_movimiento | /api/admin/erp/kardex_movimiento |
| log_error | /api/admin/erp/log_error |
| log_evento | /api/admin/erp/log_evento |
| lote_insumo | /api/admin/erp/lote_insumo |
| merma | /api/admin/erp/merma |
| mesa | /api/admin/erp/mesa |
| metodo_pago | /api/admin/erp/metodo_pago |
| modulo | /api/admin/erp/modulo |
| movimiento_bancario | /api/admin/erp/movimiento_bancario |
| opcion_modificador | /api/admin/erp/opcion_modificador |
| orden_compra | /api/admin/erp/orden_compra |
| orden_compra_detalle | /api/admin/erp/orden_compra_detalle |
| pago | /api/admin/erp/pago |
| pago_proveedor | /api/admin/erp/pago_proveedor |
| pedido | /api/admin/erp/pedido |
| pedido_estado_historial | /api/admin/erp/pedido_estado_historial |
| pedidodetalle | /api/admin/erp/pedidodetalle |
| pedidodetalle_modificador | /api/admin/erp/pedidodetalle_modificador |
| periodo_nomina | /api/admin/erp/periodo_nomina |
| permiso | /api/admin/erp/permiso |
| producto | /api/admin/erp/producto |
| producto_etiqueta | /api/admin/erp/producto_etiqueta |
| producto_grupo_modificador | /api/admin/erp/producto_grupo_modificador |
| promocion | /api/admin/erp/promocion |
| promocion_dia | /api/admin/erp/promocion_dia |
| propina | /api/admin/erp/propina |
| proveedor | /api/admin/erp/proveedor |
| recepcion | /api/admin/erp/recepcion |
| recepcion_detalle | /api/admin/erp/recepcion_detalle |
| receta | /api/admin/erp/receta |
| receta_detalle | /api/admin/erp/receta_detalle |
| repartidor | /api/admin/erp/repartidor |
| rol | /api/admin/erp/rol |
| rol_pago | /api/admin/erp/rol_pago |
| rol_pago_detalle | /api/admin/erp/rol_pago_detalle |
| rol_permiso | /api/admin/erp/rol_permiso |
| rubro_nomina | /api/admin/erp/rubro_nomina |
| sesion_usuario | /api/admin/erp/sesion_usuario |
| stock_insumo | /api/admin/erp/stock_insumo |
| turno | /api/admin/erp/turno |
| turno_caja | /api/admin/erp/turno_caja |
| unidad_medida | /api/admin/erp/unidad_medida |
| usuario | /api/admin/erp/usuario |
| usuario_rol | /api/admin/erp/usuario_rol |
| zona_cobertura | /api/admin/erp/zona_cobertura |

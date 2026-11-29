# Brasa Urbana - Frontend MVC

Aplicacion publicada: https://luzu1202.github.io/frontendFinal/

HTML5, CSS3 y JavaScript modular. models gestiona Fetch y carrito; views renderiza; controllers coordina eventos; assets contiene estilos e imagenes. El carrito persiste en localStorage y el JWT en sessionStorage. La API valida roles y calcula precios.

## Desarrollo y CI/CD
Node 22 o 24, npm ci, npm test. Para ejecutar el sistema completo localmente, obtener el backend autorizado y colocar ambas carpetas como hermanas; seguir su README. Express sirve el frontend en localhost:3000. No abrir HTML directamente como file://.

GitHub Actions valida HTML, CSS, JS, MVC, Fetch y dependencias en Node 22/24. El job deploy depende de validate y publica Pages solo en main. La variable publica API_BASE_URL apunta a https://brasa-urbana-backend.onrender.com/api; se inyecta en dist, no en el codigo local.

## Pruebas
10 pruebas por version Node en CI anterior: https://github.com/luzu1202/frontendFinal/actions/runs/46212874915.
22 comprobaciones de navegador en produccion aprobadas tras corregir contraste y expectativa de restriccion admin. Axe sin infracciones en estados auditados, no certificacion WCAG. Catalogo, carrito, registro, pedido, historial y acceso restringido comprobados. Backend privado: https://github.com/luzu1202/backendFinal (requiere acceso).

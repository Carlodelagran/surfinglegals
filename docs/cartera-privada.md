# Cartera privada dentro de Surfing Legals

Destino: `/interno/cartera/`. La página usa nombres de 40 a 64 px en escritorio y 32 px en móvil. Presenta 12 nombres por grupo (6 en móvil), alterna cada 14 segundos y permite pausar, avanzar o ver todos. Los datos se abren al tocar un nombre. Respeta movimiento reducido. Los nombres NO están en el código ni en Git: se cargan desde un corte privado.

## Activación en Cloudflare (producción y, por separado, preview)

1. Crear aplicación Access de tipo Self-hosted para `surfinglegals.com/interno*` y cualquier alias de producción que se utilice. Política Allow limitada a la dirección de Carlos, sin Bypass ni Everyone. Elegir correo de un solo uso o proveedor ya existente. No ampliar usuarios.
2. Configurar estas variables de Pages Functions:
   - `CARTERA_ACCESS_TEAM`: `https://<equipo>.cloudflareaccess.com`.
   - `CARTERA_ACCESS_AUD`: audience de esa aplicación Access.
   - `CARTERA_ALLOWED_EMAILS`: exclusivamente el correo verificado de Carlos. Comas solo si Carlos autoriza otra identidad propia.
3. Crear/seleccionar un bucket R2 privado, sin acceso público, y enlazarlo a Pages como `CARTERA_DATA`.
4. Desplegar esta rama después de revisar el cambio. La ruta permanece cerrada (503) sin configuración y rechaza (401) JWT ausente, inválido, vencido, de otra aplicación o de otro correo; también en `pages.dev`.
5. Entrar con Carlos a `/interno/cartera/`, pulsar Datos > Importar corte e importar un JSON schemaVersion=1 elaborado por Roxana desde SIGES. El objeto se guarda en `cartera/snapshot-v1.json` de R2. NUNCA agregar ese archivo al repositorio público.
6. Comprobar que una sesión no autorizada no obtiene la página, JSON ni datos. Probar `.pages.dev`, aliases, API e index.html. Verificar que las páginas públicas permanecen accesibles.

## Actualizaciones de Roxana

La pantalla lee el último corte cada 30 segundos; no consulta directamente Google Sheets. Obtener corte desde SIGES, conservar IDs y categorías, distinguir cobrados brutos de ingresos propios y Bitácora de interacciones. No inventar cifras ni convertir valores faltantes en cero. Importar en la sesión privada de Carlos con revisión vigente; no repetir escrituras inciertas. Ninguna importación modifica SIGES.

Inicialmente no hay clientes de ejemplo ni corte incrustado. No hay conexión ni dependencia de ChatGPT Sites. Impresión mediante el navegador. No incluir en sitemap ni enlaces públicos; robots/noindex son complementarios, no el control de acceso.

## Comprobaciones

`node --test functions/cartera-privada.test.mjs`

Referencias oficiales:
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- https://developers.cloudflare.com/pages/functions/bindings/

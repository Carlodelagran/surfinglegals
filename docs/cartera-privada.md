# Cartera dentro del sitio existente

Ruta: `/interno/cartera/`. Nombres grandes animados, colores Surfing Legals, datos al tocar cada nombre, impresión desde el navegador. Fuera del menú y del sitemap; noindex. No hay clientes incrustados en Git.

## Configuración mínima en el Pages existente

1. Agregar el secreto `CARTERA_PASSWORD` en producción. Usuario fijo: `carlos`. El navegador solicita usuario y contraseña al entrar; se verifican en el servidor por HTTPS. No requiere Access, Zero Trust ni otra suscripción. La contraseña no se escribe en este repositorio.
2. Enlazar la base D1 existente `sl-memoria-institucional` a Pages con nombre `CARTERA_DB`. Se crea únicamente la tabla `sl_cartera_snapshot`, sin modificar otras tablas. Los previews deben permanecer sin estos secretos ni acceso a la base de producción.
3. Desplegar. Sin contraseña configurada la ruta queda cerrada (503); sin credenciales correctas responde 401, incluidos API y aliases pages.dev.
4. Entrar a `/interno/cartera/`, Datos > Importar corte, y elegir el JSON privado generado desde SIGES. Nunca agregar ese JSON a Git. La importación no modifica SIGES.

La pantalla consulta el último corte cada 30 segundos. Para actualizarlo, Roxana prepara un nuevo corte desde SIGES y lo importa en una sesión autorizada. Los cobros registrados no equivalen a ingresos netos; movimientos de Bitácora no equivalen a interacciones. No inventar cifras faltantes.

Pruebas: `node --test functions/cartera-privada.test.mjs functions/marcanet-fields.test.mjs`.

La contraseña protege página y datos en el servidor. Ocultar enlaces o usar noindex por sí solo no restringe el acceso. No hay dependencia de ChatGPT Sites.

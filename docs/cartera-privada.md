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

## Evolución del espacio y contrato de datos v2

Se conservan el Pages, la base D1 y el acceso por contraseña. No hay dependencias externas. `index.html`, `style.css` y `app.mjs` presentan los datos; `model.mjs` calcula indicadores y comparaciones. La API admite los cortes v1 existentes y los nuevos v2. No incrustar datos privados en código ni tests.

Cada cliente v2 conserva los campos de v1 y agrega:
- `relationship`: `direct`, `referred` o null; `lifecycle`: `active`, `inactive` o `excluded`. La clasificación comercial no depende de la temperatura ni del número de asuntos.
- `sectors`: arreglo de giros confirmados. Vacío significa desconocido.
- `incomeEvents`: entradas con id único, date YYYY-MM-DD, amount, currency MXN y ownConfirmed true. Son ingresos propios cobrados; no copiar cobros brutos ni deducir participaciones de observaciones ambiguas.
- `timeEntries`: id, date y minutes de trabajo medido.
- `engagements`: id y date de contrataciones/encargos, no de movimientos. Solo engagementCoverage true permite interpretar ausencia como cero.
- `activityEvents`: id y date de movimientos documentales. Caliente: hasta 30 días; templada: hasta 90; fría: último movimiento anterior. No mide interacción ni estado contractual.
- `members`: id, name y type para personas y sociedades vinculadas. La agrupación administrativa no altera titularidades.
- `assets`: id único por activo, name, holder, status (registered/application/proposed/toVerify), reference, evidence y fuente. Solo registered entra al gráfico de registros acreditados; no se presume vigencia actual.

No convertir datos ausentes en cero. Los gráficos muestran cobertura conocida y lista de pendientes. El periodo se aplica a ingresos, horas y contrataciones; actividad e inventario se consultan al corte. Los clientes inactivos se muestran bajo filtro explícito. Los IDs originales se conservan en legacyIds y matterIds; los registros fuera de cartera en unassigned.

El esquema permite que Roxana publique nuevos cortes; no implementa sincronización automática ni acceso nuevo. Antes de importar: exportar copia del corte actual, conciliar IDs, revisar fechas/fuentes y evitar sobrescrituras de revisiones ajenas.

## Vista mínima de presencia

La ruta principal muestra un único nombre grande. Cada 8,5 segundos se desvanece por completo antes de sustituir su texto: nunca se montan dos nombres simultáneos. Se ajusta el tamaño de los nombres largos. Al señalar, enfocar o tocar aparecen cuatro iconos (ingresos propios, tiempo, actividad y contratación); el movimiento y la rotación se detienen mientras se consulta. No se muestran cifras, filtros, gráficas ni menús en esta vista.

La gestión anterior se conserva en `/interno/cartera/gestion/`, sin enlace en la pantalla principal y bajo la misma protección. Allí se mantienen importación, exportación, fichas y análisis. No se modifica el corte guardado ni se elimina ninguna información.

## Vista de clientes con desplazamiento

La ruta principal muestra todos los clientes del corte en una columna de nombres grandes, con separación normal de documento. El usuario baja para recorrerlos. Cada nombre alterna suavemente turquesa, morado y magenta; se respeta movimiento reducido. Ya no existe el carrusel ni se sustituyen nombres por tiempo.

La barra derecha permanece fija y muestra ingresos propios cobrados, temperatura documental y registros de PI acreditados del cliente señalado, enfocado o tocado. Al desplazarse se selecciona el nombre visible más cercano al centro. Los datos desconocidos siguen pendientes; no se sustituyen cobros brutos por ingresos propios. La gestión permanece aparte y protegida.

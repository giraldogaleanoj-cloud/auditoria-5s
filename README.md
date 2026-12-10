# Auditorías 5'S

Aplicación web para diligenciar el formato **AUDITORÍA 5'S** desde el celular o el computador y descargarlo en Excel con el mismo formato original (logo, colores, fórmulas de total, calificación y próxima auditoría).

## Qué hace

- Crea todas las auditorías que necesites; cada una queda guardada en el dispositivo.
- **Nueva iteración**: repite un proceso copiando proceso y equipo auditor; en el criterio 32 muestra las contramedidas de la auditoría anterior.
- Cumple / No cumple con botones grandes; al marcar *No cumple* pide anomalía, contramedida, responsable y plazo.
- Fotos de evidencia con la cámara o la galería (hasta 6 por criterio) → van a la hoja **EVIDENCIAS** del Excel.
- Resumen con % de cumplimiento, pendientes, no conformidades y fecha de la próxima auditoría (misma regla del Excel: ≤25 % → 7 días, ≤50 % → 14, ≤80 % → 21, >80 % → 30).
- Descargar o **compartir** el Excel (WhatsApp, Teams, correo) desde el celular.
- Descargar todas las auditorías en un .zip, y respaldo/restauración en .json para pasar los datos a otro equipo.
- Funciona sin conexión después de la primera visita y se puede instalar en la pantalla de inicio.
- Modo claro, oscuro o automático (según el celular), con el botón de sol/luna o en el menú ⋮.
- Sin librerías externas: no depende de ningún CDN.

## Tablero de resultados (`/resultados/`)

Página aparte para ver y presentar los resultados mensuales: `https://giraldogaleanoj-cloud.github.io/auditoria-5s/resultados/`

- **Resumen del mes**: resultado general con velocímetro, disciplina, alcance, resultado por área (mes vs mes de comparación), resultado por S, mapa de calor área × S, NC por tipo y observaciones.
- **Histórico**: tendencia de 6/12 meses o todo, mapa de calor área × mes y tabla (descargable en CSV).
- **Por área**: tendencia del área contra la planta, detalle por S y puesto entre áreas.
- **Registrar mes**: se marcan las NC de cada S por área con botones + / − y se calcula todo solo.
- **Datos y publicación**: carga directa del Excel *Auditorías 5S* (hojas *Histórico* y *Datos Aud. N*) y descarga de `datos.json`.
- Botón **Presentar** para juntas (pantalla completa, ← → para cambiar de sección).

Lo que se carga o registra queda en el navegador de ese equipo. Para que todos lo vean: *Descargar datos.json* y subirlo a la carpeta `resultados/` del repositorio (reemplaza el anterior).

## Diagramas de flujo (`/flujo/`)

Levantamiento de procesos por área y diagrama de toda la planta: `https://giraldogaleanoj-cloud.github.io/auditoria-5s/flujo/`

- **Planta**: avance por área, tarjetas para abrir cada área y el diagrama de la planta (se arma con lo que cada área “recibe de” y “entrega a”).
- **Llenar área**: qué recibe/entrega, pasos en orden con su tipo (operación, inspección, transporte, espera, almacenamiento, decisión, registro), responsable, equipo, tiempo y distancia. El diagrama se dibuja mientras se escribe; las decisiones permiten la ruta “No” (volver a un paso, ir al fin o salir del proceso).
- **Documento final**: diagrama de planta, resumen por área y el diagrama + tabla de cada área; se imprime o guarda en PDF. Imágenes en PNG o SVG.
- **Datos y publicación**: `datos.json` para publicar, exportar/unir áreas sueltas si varias personas llenan.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub (por ejemplo `auditoria-5s`).
2. Sube **todo el contenido de esta carpeta** a la raíz del repositorio (`index.html` debe quedar en la raíz).
3. En el repositorio: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, rama `main`, carpeta `/ (root)` → **Save**.
4. En uno o dos minutos la app queda en `https://TU-USUARIO.github.io/auditoria-5s/`.
5. En el celular, abre el enlace y usa **"Agregar a pantalla de inicio"** / **"Instalar app"**.

Cuando publiques cambios, sube el número de `VERSION` en `sw.js` para que los celulares tomen la versión nueva.

## Importante

- Los datos se guardan **en el navegador de cada dispositivo** (no en un servidor). Si se borran los datos del navegador, se pierden: usa *Guardar respaldo* de vez en cuando.
- Para cambiar el formato Excel base, reemplaza la plantilla en `js/template.js` (se genera a partir del .xlsx) y los criterios en `js/data.js`.

## Estructura

```
index.html            página
css/styles.css        estilos (mobile first, modo oscuro automático)
js/app.js             interfaz y lógica
js/data.js            los 32 criterios por sección
js/template.js        el Excel original embebido
js/xlsx-export.js     rellena la plantilla y genera el .xlsx
js/zip.js             empaquetador .zip mínimo
js/db.js              almacenamiento local (IndexedDB)
sw.js, manifest.webmanifest, icons/   app instalable y uso sin conexión
resultados/           tablero de resultados (index.html, datos.json, css/, js/)
flujo/                diagramas de flujo por área y de la planta (index.html, datos.json, css/, js/)
```

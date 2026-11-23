# Auditoría de rendimiento y seguridad de NexusPlay

En la tienda y en administración, el enlace **Auditoría 3G y seguridad** abre `/auditoria.html`. Utiliza las credenciales de administración del servidor. El panel permite filtrar por área y por estado: Sí agregado, Falta agregar, Prueba realizada y Sin medición.

## Mejoras implementadas

- `npm run build` minifica JavaScript y CSS con esbuild y genera `public/assets/manifest.json`, con tamaños y huellas SHA-256. `npm start` ejecuta este paso automáticamente. Las páginas consumen los archivos minificados; los fuentes siguen disponibles para editarlos.
- El servidor comprime las respuestas de texto con gzip y configura caché para los recursos. HTML se revalida para recibir actualizaciones.
- El listado de productos devuelve metadatos y URL de imagen, sin transportar las imágenes base64 dentro del JSON. Las imágenes permanecen en PostgreSQL; `/api/productos/:id/imagen?v=...` sirve cada archivo con ETag y versión de contenido.
- Las portadas usan `loading="lazy"` y `decoding="async"`. No todas las imágenes se descargan al abrir el catálogo. El navegador decide su margen de anticipación. En 3G o ahorro de datos, el inventario se actualiza con menor frecuencia.
- `js/seguridad.js` desinfecta los campos de texto plano del servidor con sanitize-html. No altera el texto original de los avisos financieros. El navegador utiliza `.text()` y `textContent`, y CSP limita la ejecución de scripts al mismo origen. La sanitización y CSP no reemplazan autenticación ni pruebas de seguridad.
- `tienda.auditorias_web` conserva los informes en PostgreSQL. La consulta del panel comprueba la conexión real y la integridad de los archivos. Los informes solo se guardan por rutas de administración.

## Ejecutar las comprobaciones

1. `npm install` y `npx playwright install chromium`.
2. `npm start` en una terminal. Las variables de conexión y administración continúan en `.env` o Render.
3. En otra terminal, `npm run test:auditoria` ejecuta las comprobaciones locales de desinfección y build.
4. `npm run audit:seguridad` realiza pruebas HTTP y de DOM, sin insertar ataques en la base de datos.
5. `npm run audit:3g` mide caché fría y caliente con Chromium y el protocolo DevTools: 750 kb/s de descarga, 250 kb/s de subida y 300 ms de latencia. Abre la tienda y se desplaza hasta la primera pantalla del catálogo. No limita CPU ni realiza pagos. El objetivo de 8 s para mostrar los datos del catálogo es una referencia del proyecto, no un estándar universal.

Por defecto se prueba `http://localhost:3001`. Para medir Render, en PowerShell:

```powershell
$env:AUDIT_URL='https://actividad-3-javascript.onrender.com/'
npm run audit:3g
npm run audit:seguridad
```

`ADMIN_USER` y `ADMIN_PASSWORD` deben coincidir con el servidor que se mide. Se leen de `.env` si existe; no escribir claves en el código ni compartirlas. `AUDIT_BROWSER_EXECUTABLE` permite indicar un Chromium ya instalado; es opcional.

La prueba de seguridad sustituye el catálogo únicamente en el navegador de prueba y registra los resultados. La medición 3G guarda tiempos, bytes, perfil, origen de la página y errores observados. Una medición local no acredita el rendimiento del despliegue en Render. Un informe puede mostrar fallos: el panel no debe interpretarse como certificación de seguridad.

## Despliegue

Conservar `npm install --omit=dev` como comando de construcción en Render y `npm start` como inicio. Esbuild es dependencia de producción porque el inicio genera los recursos. Playwright solo se necesita en la máquina donde se ejecutan las pruebas. No es necesario instalar un navegador en Render.

## Referencias

- https://expressjs.com/en/advanced/best-practice-performance/
- https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- https://developer.chrome.com/docs/devtools/network/reference/

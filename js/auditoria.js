import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { limpiarTexto } from './seguridad.js';

export const esquemaAuditoria = `CREATE TABLE IF NOT EXISTS tienda.auditorias_web (
 id bigserial PRIMARY KEY, creado_en timestamptz NOT NULL DEFAULT now(),
 tipo text NOT NULL CHECK(tipo IN ('red_3g','seguridad','navegador')), resultado jsonb NOT NULL);
 ALTER TABLE tienda.auditorias_web DROP CONSTRAINT IF EXISTS auditorias_web_tipo_check;
 ALTER TABLE tienda.auditorias_web ADD CONSTRAINT auditorias_web_tipo_check CHECK(tipo IN ('red_3g','seguridad','navegador'))`;

export function registrarAuditoria(app, pool) {
    app.get('/api/admin/auditoria', async (req, res, next) => {
        try {
            let manifiesto = null, integridad = false;
            try {
                manifiesto = JSON.parse(await readFile(new URL('../public/assets/manifest.json', import.meta.url), 'utf8'));
                integridad = manifiesto.archivos.length > 0;
                for (const f of manifiesto.archivos) {
                    const bytes = await readFile(new URL('../public' + f.salida, import.meta.url));
                    if (createHash('sha256').update(bytes).digest('hex') !== f.sha256) integridad = false;
                }
            } catch { integridad = false; }
            const inicio = await readFile(new URL('../public/js/inicio.js', import.meta.url), 'utf8');
            const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
            const fuente = await readFile(new URL('./server.js', import.meta.url), 'utf8');
            const casos = ['<script>alert(1)</script>Nombre', '<img src=x onerror=alert(1)>Juego', '<svg onload=alert(1)>Hola</svg>'];
            const sanea = casos.every(x => !/[<>]/.test(limpiarTexto(x)));
            const base = Date.now();
            let cantidad=0, conexionBD=true, historial=[];
            try {
                cantidad = Number((await pool.query('SELECT count(*) AS n FROM tienda.productos')).rows[0].n);
                historial = (await pool.query('SELECT id,creado_en,tipo,resultado FROM tienda.auditorias_web ORDER BY id DESC LIMIT 20')).rows;
            } catch { conexionBD=false; }
            const tiempoBD = Date.now() - base;
            const ultimaRed = historial.find(r => r.tipo === 'red_3g');
            const ultimoXss = historial.find(r => r.tipo === 'seguridad');
            const ultimaVisual = historial.find(r => r.tipo === 'navegador');
            const fila = (id, nombre, area, implementado, detalle) => ({ id, nombre, area,
                estado: implementado ? 'implementado' : 'pendiente', detalle });
            const controles = [
                fila('min', 'Minificación de JavaScript y CSS', 'rendimiento', integridad && html.includes('/assets/inicio.min.js'),
                    integridad ? 'Archivos generados y huellas SHA-256 comprobadas. La tienda usa las versiones minificadas.' : 'Ejecuta npm run build; faltan archivos o la comprobación de integridad falló.'),
                fila('gzip', 'Compresión de respuestas', 'rendimiento', fuente.includes('app.use(compression('), 'Gzip negociado con el navegador. La prueba HTTP comprueba Content-Encoding.'),
                fila('lazy', 'Lazy loading de portadas', 'rendimiento', inicio.includes("loading:'lazy'") && inicio.includes("decoding:'async'"), 'Las portadas usan loading=lazy y decoding=async; se descargan por URL al aproximarse a la pantalla.'),
                fila('imagenes', 'Catálogo sin imágenes incrustadas', 'rendimiento', fuente.includes('AS imagen_version'), 'PostgreSQL conserva las imágenes. El listado devuelve URL y versión; cada portada se solicita por separado.'),
                fila('xss', 'Desinfección de insumos de texto', 'seguridad', sanea, 'Se eliminan etiquetas de nombres y descripciones en el servidor; se conservan los avisos originales de Yape.'),
                fila('dom', 'Datos mostrados como texto', 'seguridad', inicio.includes('.text(p.nombre)') && !inicio.includes('.html(p.'), 'Los datos del catálogo se insertan con .text(), evitando interpretarlos como HTML.'),
                fila('csp', 'Política CSP y cabeceras', 'seguridad', Boolean(res.getHeader('Content-Security-Policy')), 'Scripts del mismo origen, objetos y marcos bloqueados, tipos MIME estrictos. No sustituye la validación.'),
                fila('bd', 'Conexión a PostgreSQL en Neon', 'base_datos', conexionBD, conexionBD ? cantidad + ' productos consultados; ' + tiempoBD + ' ms para consultar productos e informes. Los informes se guardan en tienda.auditorias_web.' : 'No se pudo consultar PostgreSQL. Revisa DATABASE_URL, conectividad y migraciones; las mediciones guardadas no están disponibles.'),
                { id:'3g', nombre:'Medición en navegador con red 3G', area:'rendimiento', estado:ultimaRed ? 'verificado' : 'sin_medir',
                    detalle:ultimaRed ? 'Última medición guardada: ' + new Date(ultimaRed.creado_en).toISOString() + '. Consulta tiempos, perfil y alcance abajo.' : 'Aún no hay una medición guardada. Ejecuta npm run audit:3g. La presencia del código no acredita rendimiento 3G.' },
                { id:'visual', nombre:'Medición visual desde esta página', area:'rendimiento', estado:ultimaVisual ? 'verificado' : 'sin_medir', detalle:ultimaVisual ? 'Medición guardada de '+ultimaVisual.resultado.destino+'. Perfil declarado por el usuario; consulta el alcance en el historial.' : 'Pulsa Probar carga de la tienda para realizar una medición en tu navegador.' },
                { id:'pruebas-xss', nombre:'Pruebas de protección XSS', area:'seguridad', estado:ultimoXss ? (ultimoXss.resultado.correcto ? 'verificado' : 'pendiente') : 'sin_medir',
                    detalle:ultimoXss ? (ultimoXss.resultado.correcto ? 'Pruebas superadas. ' : 'Hay fallos; revisar informe. ') + (ultimoXss.resultado.alcance || 'Consulta el detalle del informe.') : 'Ejecuta npm run audit:seguridad para probar el servidor y el navegador sin modificar productos.' }
            ];
            res.set('Cache-Control', 'no-store').json({ controles, manifiesto, historial, consultado_en:new Date().toISOString() });
        } catch (e) { next(e); }
    });
    // Prueba sin guardar ni ejecutar el contenido recibido.
    app.post('/api/admin/auditoria/insumos', (req, res) => {
        if (typeof req.body?.texto !== 'string' || req.body.texto.length > 8000) return res.status(400).json({ error:'Texto inválido.' });
        res.json({ limpio: limpiarTexto(req.body.texto) });
    });
    app.post('/api/admin/auditoria/informes', async (req, res, next) => {
        const { tipo, resultado } = req.body || {};
        if (!['red_3g','seguridad','navegador'].includes(tipo) || !resultado || typeof resultado !== 'object' || Array.isArray(resultado) || JSON.stringify(resultado).length > 60000)
            return res.status(400).json({ error:'Informe inválido.' });
        if (tipo === 'red_3g' && (resultado.perfil !== '3G simulada' || !Array.isArray(resultado.muestras) || !resultado.muestras.length || resultado.muestras.length > 10 ||
            resultado.muestras.some(m => !Number.isFinite(m.duracion_ms) || m.duracion_ms < 0 || !Number.isFinite(m.bytes_transferidos) || m.bytes_transferidos < 0)))
            return res.status(400).json({ error:'Métricas 3G inválidas.' });
        if (tipo === 'navegador' && (resultado.destino !== (req.headers.origin || '') || !Number.isFinite(resultado.catalogo_ms) || resultado.catalogo_ms < 0 || !Number.isFinite(resultado.bytes_transferidos) || resultado.bytes_transferidos < 0)) return res.status(400).json({ error:'Medición visual inválida.' });
        if (tipo === 'seguridad' && (typeof resultado.correcto !== 'boolean' || !Array.isArray(resultado.pruebas))) return res.status(400).json({ error:'Pruebas inválidas.' });
        try { const r = await pool.query('INSERT INTO tienda.auditorias_web(tipo,resultado) VALUES($1,$2) RETURNING id,creado_en', [tipo, JSON.stringify(resultado)]);
            res.status(201).json(r.rows[0]); } catch (e) { next(e); }
    });
}

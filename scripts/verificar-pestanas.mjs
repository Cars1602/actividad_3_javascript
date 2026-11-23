import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const app = express();
app.use('/api', (req, res) => {
    if (req.path === '/categorias') return res.json([{ id: 1, nombre: 'General' }, { id: 2, nombre: 'Aventura' }]);
    if (req.path === '/configuracion') return res.json({ qr_imagen: '' });
    if (req.path === '/admin/ventas/historial') return res.json({ ventas: [], resumen: { cantidad: 0, pagadas: 0, pendientes: 0, total_pagado: 0, total_pendiente: 0 }, pagina: 1, paginas: 1 });
    return res.json([]);
});
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const browser = await chromium.launch({ headless: true, ...(process.env.AUDIT_BROWSER_EXECUTABLE ? { executablePath: process.env.AUDIT_BROWSER_EXECUTABLE } : {}) });
try {
    const page = await browser.newPage();
    const errores = [];
    page.on('pageerror', error => errores.push(error.message));
    await page.goto('http://127.0.0.1:' + server.address().port + '/admin.html');
    async function comprobar(nombre) {
        assert.equal(await page.locator('#tab-' + nombre).getAttribute('aria-selected'), 'true');
        assert.equal(await page.locator('#tab-' + nombre).getAttribute('tabindex'), '0');
        assert.equal(await page.locator('[role="tabpanel"]:visible').count(), 1);
        assert.ok(await page.locator('#panel-' + nombre).isVisible());
    }
    await comprobar('productos');
    for (const nombre of ['categorias', 'ventas', 'configuracion', 'productos']) {
        await page.locator('#tab-' + nombre).click();
        await comprobar(nombre);
    }
    await page.locator('#tab-productos').focus();
    await page.keyboard.press('ArrowRight'); await comprobar('categorias');
    await page.keyboard.press('End'); await comprobar('configuracion');
    await page.keyboard.press('ArrowRight'); await comprobar('productos');
    await page.keyboard.press('ArrowLeft'); await comprobar('configuracion');
    await page.keyboard.press('Home'); await comprobar('productos');
    // También debe cambiar de sección cuando las consultas a la API fallen.
    await page.route('**/api/**', route => route.fulfill({ status: 503, json: { error: 'Interrupción de prueba' } }));
    await page.reload();
    await page.locator('#tab-ventas').click(); await comprobar('ventas');
    await page.locator('#tab-configuracion').click(); await comprobar('configuracion');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#tab-categorias').click(); await comprobar('categorias');
    assert.deepEqual(errores, []);
    console.log('Correcto: cuatro pestañas con mouse, teclado, móvil y API interrumpida. Sin errores JavaScript.');
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }

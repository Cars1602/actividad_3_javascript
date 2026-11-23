import assert from 'node:assert/strict';
import {base,credenciales,authorization,navegador,guardar} from './auditoria-comun.mjs';
const pruebas=[];
async function probar(nombre,fn){try{await fn();pruebas.push({nombre,correcto:true});}catch(e){pruebas.push({nombre,correcto:false,detalle:e.message});}}
const payloads=['<script>window.__xss=1</script>Juego','<img src=x onerror="window.__xss=1">Juego','<svg onload="window.__xss=1">Juego</svg>','<a href="javascript:alert(1)">Juego</a>'];
for(const texto of payloads)await probar('Desinfección '+texto.slice(0,35),async()=>{
    const r=await fetch(new URL('/api/admin/auditoria/insumos',base),{method:'POST',headers:{Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify({texto})});
    assert.equal(r.status,200);const d=await r.json();assert.ok(!/[<>]/.test(d.limpio));assert.ok(!d.limpio.includes('window.__xss'));assert.ok(d.limpio.includes('Juego'));
});
await probar('Cabeceras CSP y MIME',async()=>{const r=await fetch(base);assert.ok(r.headers.get('content-security-policy').includes("script-src 'self'"));assert.equal(r.headers.get('x-content-type-options'),'nosniff');});
await probar('Compresión gzip de archivos minificados',async()=>{const r=await fetch(new URL('/assets/estilos.min.css',base),{headers:{'Accept-Encoding':'gzip'}});assert.equal(r.status,200);assert.equal(r.headers.get('content-encoding'),'gzip');});
await probar('Catálogo ligero e imagen con caché',async()=>{
    const r=await fetch(new URL('/api/productos',base));assert.equal(r.status,200);const lista=await r.json();
    assert.ok(lista.every(p=>!p.imagen||p.imagen.startsWith('/api/productos/')));
    const foto=lista.find(p=>p.imagen);if(!foto)return;
    const imagen=await fetch(new URL(foto.imagen,base));assert.equal(imagen.status,200);assert.ok(imagen.headers.get('content-type').startsWith('image/'));
    const cache=await fetch(new URL(foto.imagen,base),{headers:{'If-None-Match':imagen.headers.get('etag'),'Cache-Control':'max-age=0'}});assert.equal(cache.status,304);
});
const browser=await navegador();
try{
    const context=await browser.newContext({httpCredentials:credenciales});const page=await context.newPage();
    const errores=[];page.on('pageerror',e=>errores.push(e.message));
    // Se sustituye solo la respuesta en este navegador: no se inserta el ataque en Neon.
    await page.route('**/api/productos',route=>route.fulfill({json:payloads.map((p,i)=>({id:i+1,nombre:p,descripcion:p,categoria:'Prueba XSS',stock:3,precio:'10.00',imagen:''}))}));
    await probar('Catálogo representa insumos hostiles como texto',async()=>{
        await page.goto(base.href);await page.waitForSelector('#catalogo .producto h3');
        assert.equal(await page.locator('#catalogo script,#catalogo svg,#catalogo img[onerror]').count(),0);
        assert.equal(await page.evaluate(()=>window.__xss),undefined);
        assert.ok((await page.locator('#catalogo h3').first().textContent()).includes('<script>'));
        assert.deepEqual(errores,[]);
        await page.locator('#catalogo .agregar').first().click();assert.ok((await page.locator('#contador').textContent()).includes('1'));
    });
    await probar('Panel y filtros de auditoría',async()=>{
        await page.goto(new URL('/auditoria.html',base).href);await page.waitForSelector('#controles .control');
        await page.selectOption('#filtro-area','seguridad');assert.equal(await page.locator('#controles .control').count(),4);
        await page.selectOption('#filtro-estado','pendiente');assert.ok((await page.locator('#conteo-controles').textContent()).includes('comprobaciones'));
    });
}finally{await browser.close();}
const correcto=pruebas.every(p=>p.correcto);console.log(JSON.stringify({correcto,pruebas},null,2));
await guardar('seguridad',{correcto,alcance:'Pruebas de insumos, cabeceras y DOM; catálogo simulado solo en el navegador, sin modificar productos ni pagos.',pruebas});
if(!correcto)process.exitCode=1;

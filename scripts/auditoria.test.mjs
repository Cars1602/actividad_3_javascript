import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {limpiarTexto,desinfectarInsumos,politicaCSP} from '../js/seguridad.js';
test('desinfecta HTML activo sin perder nombres con acentos',()=>{
    assert.equal(limpiarTexto('  Acción y aventura  '),'Acción y aventura');
    assert.equal(limpiarTexto('<script>alert(1)</script><b>Juego</b>'),'Juego');
    assert.equal(limpiarTexto('<svg onload=alert(1)>Juego</svg>'),'Juego');
});
test('el middleware cubre nombres y descripción sin modificar avisos originales',()=>{
    const req={body:{nombre:'<img src=x onerror=alert(1)>Juego',descripcion:'<b>Texto</b>',TextoOriginal:'Recibiste un yapeo\nPago original'}};
    let llamado=false;desinfectarInsumos(req,{},()=>llamado=true);
    assert.equal(req.body.nombre,'Juego');assert.equal(req.body.descripcion,'Texto');assert.ok(llamado);assert.ok(req.body.TextoOriginal.endsWith('Pago original'));
    assert.ok(politicaCSP.includes("script-src 'self'"));assert.ok(!politicaCSP.includes("script-src 'self' 'unsafe-inline'"));
});
test('el build produce archivos menores con integridad verificable',async()=>{
    const manifest=JSON.parse(await readFile(new URL('../public/assets/manifest.json',import.meta.url),'utf8'));
    assert.ok(manifest.archivos.length>=7);
    for(const f of manifest.archivos){const bytes=await readFile(new URL('../public'+f.salida,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);assert.ok(f.bytes_min<f.bytes_original,f.salida);}
});

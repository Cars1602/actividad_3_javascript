import pg from 'pg';
import {readFile} from 'node:fs/promises';
if(process.env.AUDIT_ENV_FILE)process.loadEnvFile(process.env.AUDIT_ENV_FILE);
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{
    const rows=(await pool.query('SELECT * FROM tienda.productos ORDER BY id DESC')).rows;
    const original=Buffer.byteLength(JSON.stringify(rows));
    const respuesta=await fetch((process.env.AUDIT_URL||'http://localhost:3001')+'/api/productos');
    const ligero=Buffer.byteLength(await respuesta.text());
    const m=JSON.parse(await readFile(new URL('../public/assets/manifest.json',import.meta.url),'utf8'));
    const suma=campo=>m.archivos.reduce((s,f)=>s+f[campo],0);
    console.log(JSON.stringify({productos:rows.length,catalogo_original_bytes:original,catalogo_ligero_bytes:ligero,
        reduccion_catalogo_porcentaje:Number((100-ligero/original*100).toFixed(1)),fuentes_bytes:suma('bytes_original'),
        minificados_bytes:suma('bytes_min'),gzip_bytes:suma('bytes_gzip')},null,2));
}finally{await pool.end();}

import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
if (existsSync(process.env.AUDIT_ENV_FILE || '.env')) process.loadEnvFile(process.env.AUDIT_ENV_FILE || '.env');
export const base = new URL(process.env.AUDIT_URL || 'http://localhost:3001');
if (base.protocol !== 'https:' && !['localhost','127.0.0.1','[::1]'].includes(base.hostname)) throw new Error('Usa HTTPS para auditar un servidor remoto.');
export const credenciales = { username:process.env.ADMIN_USER || 'admin', password:process.env.ADMIN_PASSWORD || '' };
export const authorization = 'Basic '+Buffer.from(credenciales.username+':'+credenciales.password).toString('base64');
export async function navegador() {
    return chromium.launch({ headless:true, ...(process.env.AUDIT_BROWSER_EXECUTABLE ? {executablePath:process.env.AUDIT_BROWSER_EXECUTABLE} : {}) });
}
export async function guardar(tipo, resultado) {
    const r=await fetch(new URL('/api/admin/auditoria/informes',base),{ method:'POST',
        headers:{Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify({tipo,resultado}),signal:AbortSignal.timeout(25000) });
    if(!r.ok)throw new Error('No se pudo guardar la auditoría. Comprueba URL, credenciales y PostgreSQL. HTTP '+r.status);
    console.log('Informe guardado en PostgreSQL:',JSON.stringify(await r.json()));
}

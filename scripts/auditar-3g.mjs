import { base,credenciales,navegador,guardar } from './auditoria-comun.mjs';
const browser=await navegador();
try {
    const context=await browser.newContext({viewport:{width:390,height:844},httpCredentials:credenciales});
    const muestras=[];
    for(const cache of ['fria','caliente']) {
        const page=await context.newPage();
        const cdp=await context.newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:300,downloadThroughput:750000/8,uploadThroughput:250000/8,connectionType:'cellular3g'});
        await page.addInitScript(()=>{
            window.__ultimoLCP=0;
            new PerformanceObserver(list=>{for(const e of list.getEntries())window.__ultimoLCP=e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
        });
        const errores=[];let bytes=0;
        const recibir=e=>{bytes+=e.encodedDataLength||0;};
        const error=e=>errores.push(e.message);
        cdp.on('Network.loadingFinished',recibir);page.on('pageerror',error);
        await cdp.send('Network.setCacheDisabled',{cacheDisabled:false});
        if(cache==='fria')await cdp.send('Network.clearBrowserCache');
        const inicio=Date.now();
        await page.goto(base.href,{waitUntil:'domcontentloaded',timeout:90000});
        await page.waitForFunction(()=>document.querySelectorAll('#catalogo .producto').length>0 || document.querySelector('#sin-productos')?.textContent.includes('Aún no hay'),{},{timeout:90000});
        const catalogo_ms=Date.now()-inicio;
        if(await page.locator('#catalogo .producto').count())await page.locator('#catalogo .producto').first().scrollIntoViewIfNeeded();
        let portadasVisiblesCompletas=true;
        try {
            await page.waitForFunction(()=>[...document.querySelectorAll('#catalogo img')].filter(i=>i.getBoundingClientRect().top<innerHeight&&i.getBoundingClientRect().bottom>0).every(i=>i.complete&&i.naturalWidth>0),{},{timeout:45000});
        } catch { portadasVisiblesCompletas=false; }
        const medicion=await page.evaluate(()=>({fcp_ms:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,
            lcp_ms:window.__ultimoLCP||null,productos:document.querySelectorAll('#catalogo .producto').length,
            portadas_lazy:document.querySelectorAll('#catalogo img[loading=lazy]').length,
            portadas_solicitadas:performance.getEntriesByType('resource').filter(r=>r.name.includes('/imagen?')).length,
            recursos:performance.getEntriesByType('resource').length}));
        const muestra={cache,duracion_ms:Date.now()-inicio,catalogo_ms,bytes_transferidos:bytes,portadas_visibles_completas:portadasVisiblesCompletas,...medicion,errores_js:errores};
        muestras.push(muestra);console.log(JSON.stringify(muestra));
        await page.close();
    }
    await guardar('red_3g',{perfil:'3G simulada',destino:base.origin,descarga_kbps:750,subida_kbps:250,latencia_ms:300,viewport:'390 × 844',
        alcance:'Inicio y desplazamiento a la primera pantalla del catálogo, caché fría y caliente; sin CPU limitada, sin compras ni pagos. LCP es el observado al cerrar cada muestra.',
        objetivo_catalogo_ms:8000,objetivo_cumplido:muestras.every(m=>m.catalogo_ms<=8000&&m.errores_js.length===0),muestras});
} finally {await browser.close();}

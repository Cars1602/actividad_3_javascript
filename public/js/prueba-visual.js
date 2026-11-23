(() => {
    const $=id=>document.getElementById(id);
    const pausa=ms=>new Promise(r=>setTimeout(r,ms));
    const linea=t=>$('pasos-prueba').appendChild(Object.assign(document.createElement('li'),{textContent:t}));
    function tarjeta(t,v){const e=document.createElement('article');const a=document.createElement('span');a.textContent=t;const b=document.createElement('strong');b.textContent=v;e.append(a,b);return e;}
    async function json(ruta,opciones={}){const r=await fetch(ruta,{cache:'no-store',signal:AbortSignal.timeout(60000),...opciones});if(!r.ok)throw new Error(r.status===401?'Ingresa con tu cuenta de administración.':'No se pudo completar la solicitud (HTTP '+r.status+').');return r.json();}
    async function guardar(tipo,resultado){await json('/api/admin/auditoria/informes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tipo,resultado})});linea('Resultado guardado en PostgreSQL.');}
    async function ejecutar(tipo){
        const botones=[$('probar-pagina'),$('probar-xss')];botones.forEach(b=>b.disabled=true);
        $('pasos-prueba').replaceChildren();$('resultado-visual').replaceChildren();$('progreso-visual').hidden=false;
        $('progreso-visual').removeAttribute('value');$('estado-visual').textContent='Prueba en curso…';
        let frame;
        try{
            if(tipo==='red'){
                const red=$('perfil-visual').value;
                linea(red==='3g_devtools'?'Perfil declarado: 3G activada por ti en DevTools. La página no puede verificar ni activar esa limitación.':'Midiendo con la conexión actual de tu navegador.');
                frame=document.createElement('iframe');frame.title='Tienda durante la prueba de carga';frame.id='tienda-prueba';
                const listo=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('La tienda no terminó de cargar en 90 segundos.')),90000);frame.addEventListener('load',()=>{clearTimeout(timer);resolve();},{once:true});});
                frame.src='/?auditoria=1&medicion='+Date.now();$('vista-prueba').replaceChildren(frame);
                const inicio=performance.now();await listo;
                const w=frame.contentWindow,d=w.document;
                if(!d.querySelector('#catalogo'))throw new Error('No se pudo abrir la tienda en la vista de prueba.');
                linea('La página de la tienda respondió. Consultando el catálogo…');
                const limite=performance.now()+60000;
                while(!d.querySelector('#catalogo .producto')){
                    if(performance.now()>limite)throw new Error('El catálogo no apareció en 60 segundos. Revisa la conexión o el inventario.');
                    await pausa(200);
                }
                const catalogoMs=Math.round(performance.now()-inicio);
                const fotos=[...d.querySelectorAll('#catalogo img')];
                linea(d.querySelectorAll('#catalogo .producto').length+' productos visibles; '+fotos.filter(f=>f.loading==='lazy').length+' portadas con carga diferida.');
                d.querySelectorAll('button,input,select,textarea').forEach(c=>c.disabled=true);
                d.querySelector('#catalogo .producto').scrollIntoView({block:'start'});
                const visibles=()=>fotos.filter(i=>{const r=i.getBoundingClientRect();return r.top<w.innerHeight&&r.bottom>0;});
                const limiteImagenes=performance.now()+45000;
                while(visibles().some(i=>!i.complete||!i.naturalWidth)){
                    if(performance.now()>limiteImagenes)break;
                    await pausa(200);
                }
                const recursos=w.performance.getEntriesByType('resource'),nav=w.performance.getEntriesByType('navigation')[0];
                const bytes=recursos.reduce((n,r)=>n+r.transferSize,nav?.transferSize||0);
                const resultado={destino:location.origin,perfil:'Conexión del navegador',red_declarada:red,
                    red_indicada_por_navegador:navigator.connection?.effectiveType||'No disponible',
                    catalogo_ms:catalogoMs,duracion_ms:Math.round(performance.now()-inicio),bytes_transferidos:bytes,
                    fcp_ms:w.performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,
                    productos:d.querySelectorAll('#catalogo .producto').length,portadas_lazy:fotos.filter(f=>f.loading==='lazy').length,
                    portadas_visibles_completas:visibles().every(i=>i.complete&&i.naturalWidth>0),
                    alcance:'Medición visual en iframe del mismo sitio. Usa la conexión y caché actuales; 3G en DevTools es declarado por el usuario. Sin limitación de CPU. Los bytes proceden de Resource Timing; los recursos de caché pueden sumar cero.'};
                $('resultado-visual').append(tarjeta('Catálogo',(catalogoMs/1000).toFixed(2)+' s'),tarjeta('Transferidos',(bytes/1024).toFixed(1)+' KB'),tarjeta('Portadas diferidas',String(resultado.portadas_lazy)));
                linea(resultado.portadas_visibles_completas?'Las primeras portadas terminaron de cargar.':'Alguna portada sigue pendiente o no pudo descargarse.');
                await guardar('navegador',resultado);
            }else{
                $('vista-prueba').replaceChildren();const pruebas=[];
                const casos=['<script>alert(1)</script>Videojuego','<img src=x onerror=alert(1)>Videojuego','<svg onload=alert(1)>Videojuego</svg>'];
                for(let i=0;i<casos.length;i++){
                    const r=await json('/api/admin/auditoria/insumos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({texto:casos[i]})});
                    const correcto=!/[<>]/.test(r.limpio)&&!r.limpio.includes('alert(')&&r.limpio.includes('Videojuego');
                    pruebas.push({nombre:'Entrada '+(i+1)+' sin HTML activo',correcto});
                    const e=document.createElement('p');e.textContent='Entrada '+(i+1)+': '+casos[i]+' → '+r.limpio;$('vista-prueba').append(e);
                    linea((correcto?'✓ ':'✕ ')+'Caso XSS '+(i+1)+': '+(correcto?'etiquetas eliminadas.':'requiere revisión.'));
                }
                const correcto=pruebas.every(p=>p.correcto);
                $('resultado-visual').append(tarjeta('Casos probados',String(pruebas.length)),tarjeta('Resultado',correcto?'Superados':'Revisar'));
                await guardar('seguridad',{correcto,origen:location.origin,alcance:'Prueba visual de desinfección de tres entradas en el servidor. Los ejemplos se muestran como texto. No es una prueba exhaustiva de XSS ni modifica productos.',pruebas});
            }
            $('estado-visual').textContent='Prueba terminada. Los resultados están guardados.';
            $('actualizar-auditoria').click();
        }catch(e){$('estado-visual').textContent=e.message;linea('La prueba no se guardó como superada. Puedes volver a intentarlo.');}
        finally{botones.forEach(b=>b.disabled=false);$('progreso-visual').hidden=true;}
    }
    $('probar-pagina').addEventListener('click',()=>ejecutar('red'));
    $('probar-xss').addEventListener('click',()=>ejecutar('xss'));
})();

(() => {
    const $ = id => document.getElementById(id);
    const etiquetas = { implementado:'Sí agregado', pendiente:'Falta agregar o corregir', verificado:'Prueba realizada', sin_medir:'Sin medición' };
    let datos;
    function elemento(tag, texto, clase) {
        const e=document.createElement(tag); if(texto!==undefined)e.textContent=texto; if(clase)e.className=clase; return e;
    }
    const kb = n => (n/1024).toFixed(1)+' KB';
    function filtrar() {
        if(!datos)return;
        const estado=$('filtro-estado').value,area=$('filtro-area').value;
        const visibles=datos.controles.filter(c=>(!area||c.area===area)&&(!estado||(estado==='agregado'?['implementado','verificado'].includes(c.estado):c.estado===estado)));
        $('conteo-controles').textContent=visibles.length+' de '+datos.controles.length+' comprobaciones';
        $('controles').replaceChildren(...visibles.map(c=>{
            const e=elemento('article',undefined,'control');
            e.append(elemento('span',etiquetas[c.estado],'insignia '+c.estado),elemento('h3',c.nombre),elemento('p',c.detalle));return e;
        }));
        if(!visibles.length)$('controles').append(elemento('p','No hay comprobaciones con esos filtros.'));
    }
    async function cargar() {
        $('actualizar-auditoria').disabled=true; $('estado-auditoria').textContent='';
        try {
            const r=await fetch('/api/admin/auditoria',{cache:'no-store',signal:AbortSignal.timeout(25000)});
            if(!r.ok)throw new Error(r.status===401?'Ingresa con las credenciales del administrador.':'No se pudo consultar PostgreSQL o la auditoría.');
            datos=await r.json();
            $('fecha-auditoria').textContent='Consultado: '+new Date(datos.consultado_en).toLocaleString('es-BO');
            const cuenta=estados=>datos.controles.filter(c=>estados.includes(c.estado)).length;
            $('resumen-auditoria').replaceChildren(...[
                ['Sí agregado',cuenta(['implementado','verificado'])],['Falta agregar o corregir',cuenta(['pendiente'])],['Sin medición',cuenta(['sin_medir'])]
            ].map(([t,n])=>{const e=elemento('article');e.append(elemento('span',t),elemento('strong',String(n)));return e;}));
            $('archivos').replaceChildren(...(datos.manifiesto?.archivos||[]).map(f=>{
                const tr=elemento('tr');[f.salida,kb(f.bytes_original),kb(f.bytes_min),(100-f.bytes_min/f.bytes_original*100).toFixed(1)+' %',kb(f.bytes_gzip)].forEach(t=>tr.append(elemento('td',t)));return tr;
            }));
            $('historial-auditoria').replaceChildren(...datos.historial.map(m=>{
                const e=elemento('article',undefined,'medicion');
                e.append(elemento('h3',(m.tipo==='navegador'?'Prueba visual en la página':m.tipo==='red_3g'?'Prueba de red 3G':'Pruebas de seguridad')+' · '+new Date(m.creado_en).toLocaleString('es-BO')));
                if(m.tipo==='navegador'){
                    e.append(elemento('p','Página medida: '+m.resultado.destino+' · '+(m.resultado.red_declarada==='3g_devtools'?'3G declarada por el usuario en DevTools':'Conexión actual del navegador')),
                        elemento('p','Catálogo en '+(m.resultado.catalogo_ms/1000).toFixed(2)+' s · '+kb(m.resultado.bytes_transferidos)+' transferidos · '+m.resultado.portadas_lazy+' portadas diferidas.'));
                }else if(m.tipo==='red_3g'){
                    e.append(elemento('p','Página medida: '+m.resultado.destino+' · Red 3G simulada, '+m.resultado.descarga_kbps+' kb/s y '+m.resultado.latencia_ms+' ms de latencia.'));
                    for(const muestra of m.resultado.muestras)e.append(elemento('p','Caché '+muestra.cache+': catálogo en '+(muestra.catalogo_ms/1000).toFixed(2)+' s · muestra completa en '+(muestra.duracion_ms/1000).toFixed(2)+' s · '+kb(muestra.bytes_transferidos)+' transferidos.'));
                    e.append(elemento('p',m.resultado.objetivo_cumplido?'El catálogo cumplió el objetivo del proyecto de 8 segundos en ambas muestras.':'El catálogo no cumplió el objetivo del proyecto o la medición registró errores.'));
                }else{
                    e.append(elemento('p',m.resultado.correcto?'Las comprobaciones de esta ejecución se superaron.':'Esta ejecución encontró fallos; consulta los detalles.'));
                    for(const prueba of m.resultado.pruebas)e.append(elemento('p',(prueba.correcto?'✓ ':'✕ ')+prueba.nombre));
                }
                const detalle=elemento('details');detalle.append(elemento('summary','Ver detalles de la medición'),elemento('pre',JSON.stringify(m.resultado,null,2)));e.append(detalle);return e;
            }));
            if(!datos.historial.length)$('historial-auditoria').append(elemento('p','No hay mediciones guardadas todavía. Sigue los pasos de abajo para ejecutarlas.'));
            filtrar();
        } catch(e){$('estado-auditoria').textContent=e.message;}finally{$('actualizar-auditoria').disabled=false;}
    }
    $('filtro-estado').addEventListener('change',filtrar);$('filtro-area').addEventListener('change',filtrar);
    $('actualizar-auditoria').addEventListener('click',cargar);cargar();
})();

import fs from 'node:fs/promises';
import {PresentationFile,FileBlob} from 'file:///C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1112-737-0_26.1112.737.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
const p=await PresentationFile.importPptx(await FileBlob.load('C:/Users/Carlos/Downloads/NexusPlay-consumo-de-APIs-con-AJAX-y-JSON.pptx'));
const temp='C:/Users/Carlos/AppData/Local/Temp/';
const pic=id=>temp+'codex-clipboard-'+id+'.png';
const src='C:/universidad materias/diseno web 2/actividad_3/';
function addImage(s,path,x,y,w,h,alt){s.images.add({blob:new Uint8Array(),path,alt,fit:'contain',position:{left:x,top:y,width:w,height:h}});}
async function image(s,path,x,y,w,h,alt){s.images.add({blob:new Uint8Array(await fs.readFile(path)),contentType:'image/png',alt,fit:'contain',position:{left:x,top:y,width:w,height:h}});}
function text(s,t,x,y,w,h,size=24,bold=false,color='#FFE5E5'){
 const sh=s.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});sh.text=t;sh.text.style={fontFamily:bold?'Dela Gothic One':'DM Sans',fontSize:size,bold,color};return sh;
}
function clear(s){for(const sh of [...s.shapes.items])sh.delete();for(const im of [...s.images.items])im.delete();s.background.fill='#120D0D';}
function title(s,t){text(s,t,64,40,1152,70,40,true);}
async function replaceImage(s,path,alt){let im=s.images.items[0];if(!im)return;im.replace({blob:new Uint8Array(await fs.readFile(path)),contentType:'image/png',alt,fit:'contain'});im.fit='contain';}
const slides=p.slides.items;
await replaceImage(slides[0],pic('0369fd93-2606-4b29-bdb7-c1302104512b'),'Catálogo real de NexusPlay');
await replaceImage(slides[1],pic('f74e2ab3-042e-4dea-a85d-2beeaf7b7322'),'Registro de ventas y avisos');
clear(slides[2]);title(slides[2],'Arquitectura y conexión con Neon');await image(slides[2],src+'documento/diagramas/Flujo_base_datos_NexusPlay.png',64,119,1152,570,'Flujo de conexión del navegador con Express, Neon y Gmail API');
await replaceImage(slides[3],pic('aa4aadab-2111-4dd5-9b80-0434b2f287d8'),'Catálogo actualizado y formulario de compra');
await replaceImage(slides[4],pic('cf81b38f-1e16-4cf1-907f-a5823a9ea8bf'),'Lector Android de avisos Yape');
clear(slides[5]);title(slides[5],'Diagrama de la base de datos');await image(slides[5],src+'documento/diagramas/Diagrama_ER_NexusPlay.png',64,115,1152,565,'Tablas y relaciones reales del esquema tienda');
await replaceImage(slides[6],pic('eaa0bbf5-1cff-4dd0-a0a2-0297b244c846'),'Consultas SQL sobre los avisos guardados en Neon');
clear(slides[7]);title(slides[7],'Correo de confirmación con PDF');
text(slides[7],'Gmail API entrega el comprobante cuando el pedido queda pagado.',70,172,640,115,29,true);
text(slides[7],'OAuth 2.0 autoriza la cuenta remitente. El servidor genera el PDF con los productos comprados.',70,330,640,130,27);
text(slides[7],'AJAX consulta la API y JSON actualiza la interfaz. PostgreSQL conserva la compra.',70,505,640,110,25);
await image(slides[7],pic('13ac2672-a6a5-4842-b9fd-568fbe19c9ae'),780,125,390,550,'Correo real recibido del pedido 17 con PDF adjunto');
clear(slides[8]);title(slides[8],'Resultado del seguimiento del pago');
await image(slides[8],pic('e50e55eb-8c7a-4c73-9c10-4ee0af5a6b6d'),65,135,1150,500,'Pedido 17 pagado y comprobante disponible');
text(slides[8],'QR estático: conciliación del aviso o revisión administrativa. Consulta del estado cada 8 segundos.',70,650,1140,48,22);
clear(slides[9]);title(slides[9],'Google Cloud y recursos del proyecto');
await image(slides[9],pic('27cf6ac4-db25-4afa-ac12-021eb8bbb5f8'),65,145,565,340,'Gmail API habilitada en Google Cloud');
await image(slides[9],pic('2b49d3da-98a8-4b45-adf7-090359741d92'),650,145,565,340,'Cliente OAuth web y redirección autorizada');
text(slides[9],'Gmail API habilitada y cliente OAuth configurado',65,506,1150,52,27,true);
text(slides[9],'Tienda: https://actividad-3-javascript.onrender.com\nRepositorio: https://github.com/Cars1602/actividad_3_javascript',65,570,1150,80,22);
for(let i=0;i<slides.length;i++){
 const note=slides[i].speakerNotes;
 if(note)note.text='Imágenes: capturas del proyecto facilitadas por el autor. Diagramas elaborados con schema.sql y migracion.sql. Google Cloud y OAuth autorizan la cuenta de envío, no representan una API bancaria.';
 await fs.writeFile(`documento/presentacion/build/slide-${i+1}.png`,new Uint8Array(await (await p.export({slide:slides[i],format:'png',scale:1})).arrayBuffer()));
}
await (await PresentationFile.exportPptx(p)).save('documento/presentacion/build/candidate.pptx');
console.log('Exportadas 10 diapositivas con imágenes y diagramas.');

import fs from 'node:fs/promises';
import {Presentation,PresentationFile,FileBlob} from 'file:///C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1112-737-0_26.1112.737.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
const p=await PresentationFile.importPptx(await FileBlob.load('C:/Users/Carlos/Downloads/NexusPlay-consumo-de-APIs-con-AJAX-y-JSON.pptx'));
console.log(await p.inspect({kind:'slide,textbox,image',maxChars:18000}));
await fs.writeFile('documento/presentacion/build/antes.webp',new Uint8Array(await (await p.export({format:'webp',montage:true,scale:.5})).arrayBuffer()));



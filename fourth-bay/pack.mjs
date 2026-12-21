// Make one local HTML file. The playable repository itself needs no build step.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const path=name=>fileURLToPath(new URL(name,import.meta.url));
const read=name=>readFileSync(path(name),'utf8');
const data='data:image/webp;base64,'+readFileSync(path('assets/court.webp')).toString('base64');
const result=await build({
  entryPoints:[path('game.js')],bundle:true,write:false,format:'iife',
  alias:{three:path('../vendor/three/build/three.module.js')},
  minify:true,charset:'utf8',target:'es2020',legalComments:'none'
});
const src=result.outputFiles[0].text
  .replace('assets/court.webp',()=>data)
  .replace(/<\/script/gi,()=>'<\\/script');
const licenses=read('../vendor/three/LICENSE')+'\n'+read('LICENSE-icons.txt');
const html=read('index.html')
  .replace('<link rel="stylesheet" href="ui.css">',()=>'<style>'+read('ui.css')+'</style>')
  .replace(/<script type="importmap">.*?<\/script>/s,()=>'<!--\n'+licenses+'\n-->')
  .replace('<script type="module" src="game.js"></script>',()=>'<script>'+src+'</script>');
if(!html.includes(data)||html.includes('src="game.js"')||html.includes('href="ui.css"'))throw Error('Verify the bundle inputs');
const dest=process.argv[2]||'第四间_雨院与月牙柱.html';
writeFileSync(dest,html);
console.log(dest,Buffer.byteLength(html),'bytes');

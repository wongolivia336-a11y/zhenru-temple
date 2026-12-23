// Bundle a single offline file including every texture, brush face and license.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const path=name=>fileURLToPath(new URL(name,import.meta.url));
const read=name=>readFileSync(path(name),'utf8');
const mime={webp:'image/webp',png:'image/png',woff:'font/woff'};
const result=await build({
  entryPoints:[path('game.js')],bundle:true,write:false,format:'iife',
  alias:{three:path('../vendor/three/build/three.module.js')},
  minify:true,charset:'utf8',target:'es2020',legalComments:'none'
});
const src=result.outputFiles[0].text.replace(/<\/script/gi,()=>'<\\/script');
const licenses=['../vendor/three/LICENSE','LICENSE-fonts.txt'].map(read).join('\n').replaceAll('--','—');
const packed=new Set();
const html=read('index.html')
  .replace('<link rel="stylesheet" href="ui.css">',()=>'<style>'+read('ui.css')+'</style>')
  .replace(/<script type="importmap">.*?<\/script>/s,()=>'<!--\n'+licenses+'\n-->')
  .replace('<script type="module" src="game.js"></script>',()=>'<script>'+src+'</script>')
  .replace(/assets\/[\w-]+\.(woff|png|webp)/g,(name,ext)=>{
    packed.add(name);
    return 'data:'+mime[ext]+';base64,'+readFileSync(path(name)).toString('base64');
  });
if(packed.size!==7||html.includes('src="game.js"')||html.includes('href="ui.css"'))throw Error('Verify the bundle inputs');
const dest=process.argv[2]||'第四间_第三张底片.html';
writeFileSync(dest,html);
console.log(dest,Buffer.byteLength(html),'bytes');


import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(root,'dist');
const mimes={'.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.glb':'model/gltf-binary'};
const files=await fs.readdir(dist,{recursive:true,withFileTypes:true});
const resources={};
for(const file of files){
  const mime=mimes[path.extname(file.name).toLowerCase()];
  if(!file.isFile()||!mime)continue;
  const full=path.join(file.parentPath??file.path,file.name);
  const key=path.relative(dist,full).split(path.sep).join('/');
  resources[key]='data:'+mime+';base64,'+(await fs.readFile(full)).toString('base64');
}
let html=await fs.readFile(path.join(dist,'index.html'),'utf8');
const script=html.match(/<script\b[^>]*\bsrc="(\.\/assets\/[^"]+\.js)"[^>]*><\/script>/);
const css=html.match(/<link\b[^>]*\bhref="(\.\/assets\/[^"]+\.css)"[^>]*>/);
if(!script||!css)throw new Error('Unexpected Vite output.');
const js=(await fs.readFile(path.join(dist,script[1]),'utf8')).replace(/<\/script/gi,'<\\/script');
const style=await fs.readFile(path.join(dist,css[1]),'utf8');
const threeLicense=await fs.readFile(path.join(root,'licenses','three-MIT.txt'),'utf8');
html=html.replace(script[0],()=>'<script>globalThis.atlasEmbeddedAssets='+JSON.stringify(resources)+';</script><script type="module">'+js+'</script>')
  .replace(css[0],()=>'<style>'+style+'</style>').replaceAll('./mark.svg',resources['mark.svg'])
  .replace('</head>',()=>'<!-- Three.js\n'+threeLicense+'\n-->\n</head>');
const output=path.join(root,'deliverables','Pop-up Atlas.html');
await fs.mkdir(path.dirname(output),{recursive:true});
await fs.writeFile(output,html);
console.log(output, (await fs.stat(output)).size);

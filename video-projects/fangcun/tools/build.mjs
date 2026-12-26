import fs from 'node:fs'
import {build,transform} from 'esbuild'
const read=p=>fs.readFileSync(p,'utf8')
const files=await build({entryPoints:['src/main.js'],bundle:true,write:false,minify:true,format:'iife',target:'es2020',legalComments:'none',charset:'utf8'})
const {code}=await transform(read('src/style.css')+'\n'+read('src/collection.css'),{minify:true,loader:'css'})
const license=read('node_modules/three/LICENSE')
const js=files.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const html=read('src/index.html')
 .replace('/* STYLE */',()=>code)
 .replace('/* SCRIPT */',()=>'\n/*! Three.js\n'+license+'\n*/\n'+js)
fs.mkdirSync('build',{recursive:true})
fs.writeFileSync('build/index.html',html)
console.log('FANGCUN • 5 objects in one offline HTML: '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')


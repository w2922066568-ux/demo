import fs from 'node:fs'
import path from 'node:path'
import {createServer} from 'node:http'
import {build} from 'esbuild'

const port=41747
const origin='http://127.0.0.1:'+port
const dir='work/movie'
const output=['shots','renders','shorts','second','proof']
for(const sub of output)fs.mkdirSync(dir+'/'+sub,{recursive:true})
const bundle=async entry=>(await build({entryPoints:[entry],bundle:true,platform:'browser',target:'es2021',minify:true,write:false,format:'iife',charset:'utf8'})).outputFiles[0].text
const server=createServer(async(req,res)=>{
  function send(code,text,mime='text/plain'){
    res.writeHead(code,{'Content-Type':mime+'; charset=UTF-8','Cache-Control':'no-store'})
    res.end(text)
  }
  const url=new URL(req.url,origin)
  if(req.headers.host!=='127.0.0.1:'+port)return send(403,'no')
  try{
    if(req.method==='GET'){
      if(url.pathname==='/favicon.ico')return send(204,'')
      if(url.pathname==='/try')return send(200,fs.readFileSync('build/index.html'),'text/html')
      if(url.pathname==='/lite'){
        const js=fs.readFileSync('build/index.html','utf8')
        const note='<script>const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...opts){if(type.includes("webgl"))return null;return orig.call(this,type,...opts)}</script>'
        return send(200,js.replace('</head>',note+'</head>'),'text/html')
      }
      if(url.pathname==='/'){
        const js=await bundle('film/producer.js')
        const html='<!DOCTYPE html><meta charset=utf-8><title>方寸 · 导出工作台</title><style>body{font:16px Arial,system-ui;background:#282830;color:#fafafa;display:grid;place-items:center}canvas{height:81vh;box-shadow:0 15px 54px #0006}pre{max-width:90%;white-space:pre-wrap}</style><canvas id="movie"></canvas><pre id="status">绘制中</pre><script>'+js+'</script>'
        return send(200,html,'text/html')
      }
    }else if(req.method==='POST'&&req.headers.origin===origin){
      let a=[],size=0
      for await(const chunk of req){
        size+=chunk.length
        if(size>35000000)return send(413,'oversized frame')
        a.push(chunk)
      }
      const d=Buffer.concat(a)
      if(url.pathname==='/progress'){
        const p=JSON.parse(d)
        fs.writeFileSync(dir+'/progress.json',JSON.stringify(p))
        if(p.done||p.error)console.log(p)
        return send(200,'ok')
      }
      if(url.pathname==='/foley'&&d.toString('ascii',0,4)==='RIFF'){
        fs.writeFileSync(dir+'/foley.wav',d)
        return send(200,'ok')
      }
      if(url.pathname==='/cues'){
        fs.writeFileSync(dir+'/cues.json',JSON.stringify(JSON.parse(d),null,2))
        return send(200,'ok')
      }
      const m=url.pathname.match(/^\/render\/([a-z]+)\/(\d{5})\.(png|jpg)$/)
      if(m&&output.includes(m[1])){
        if(m[3]==='png'?d.readUInt32BE(0)!==0x89504e47:d.readUInt16BE(0)!==0xffd8)return send(400,'invalid image')
        await fs.promises.writeFile(path.join(dir,m[1],m[2]+'.'+m[3]),d)
        return send(200,'ok')
      }
    }
    send(404,'Unknown route')
  }catch(e){console.error(e);send(500,e.message)}
})
server.listen(port,'127.0.0.1',()=>console.log('Projector listening on '+origin))


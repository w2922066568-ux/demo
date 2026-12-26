import {createServer} from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {build} from 'esbuild'

const PORT=Number(process.env.IRIS_PORT||41736)
const origin='http://127.0.0.1:'+PORT
const qa='work/qa/'
const modes=['green','silver','black','press','macro']
const local=async name=>(await build({entryPoints:[name],bundle:true,write:false,platform:'browser',target:'es2020',format:'iife',minify:true})).outputFiles[0].text
const routes = {
  '/':async()=>fs.readFileSync('build/index.html'),
  '/studio':async()=>'<!doctype html><html><meta charset=utf-8><title>IRIS • Studio</title><body style="margin:0;background:#edece7;display:grid;place-items:center"><canvas style="width:90vmin;height:90vmin"></canvas><pre></pre><script>'+await local('work/studio.js')+'</script></body></html>',
}
fs.mkdirSync(qa,{recursive:true})
const server=createServer(async(req,res)=>{
  const send=(code,b,mime='text/plain')=>{res.writeHead(code,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store'});res.end(b)}
  if(req.headers.host!=='127.0.0.1:'+PORT){send(403,'Invalid origin');return}
  try{
    const p=new URL(req.url,origin).pathname
    if(req.method==='GET'&&Object.hasOwn(routes,p)){send(200,await routes[p](),'text/html');return}
    if(req.method==='GET'&&p==='/favicon.ico'){send(204,'');return}
    if(req.method==='POST'&&req.headers.origin===origin){
      if(Number(req.headers['content-length'])>20000000){send(413,'Too large');return}
      let data=[]
      for await(const x of req)data.push(x)
      let b=Buffer.concat(data)
      if(p==='/status'){
        fs.writeFileSync(qa+'status.json',JSON.stringify(JSON.parse(b),null,2))
        send(200,'ok');return
      }
      const name=p.split('/')[2]
      if(p.startsWith('/frame/')&&modes.includes(name)&&b.readUInt32BE(0)===0x89504e47){
        fs.writeFileSync(qa+name+'.png',b);send(200,'ok');return
      }
    }
    send(404,'not found')
  }catch(e){console.error(e);send(500,e.message)}
})
server.listen(PORT,'127.0.0.1',()=>console.log(origin+'/studio'))


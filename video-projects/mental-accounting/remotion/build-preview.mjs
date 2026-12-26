import {build} from "esbuild";
import {readFile,writeFile} from "node:fs/promises";

const web=await build({
  entryPoints:["src/preview.jsx"],bundle:true,minify:true,write:false,
  outfile:"preview.js",format:"iife",platform:"browser",target:"chrome120",
  define:{"process.env.NODE_ENV":'"production"'},
});
const js=web.outputFiles.find(f=>f.path.endsWith(".js")).text.replace(/<\/script/gi,"<\\/script");
const css=web.outputFiles.find(f=>f.path.endsWith(".css")).text;
const flac=(await readFile(new URL("./public/score.flac",import.meta.url))).toString("base64");
const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8">'
  +'<meta name="viewport" content="width=device-width, initial-scale=1">'
  +'<title>心理账户 · Remotion 转场版</title><style>'+css+'</style>'
  +'<main id="app"></main><script id="audio-payload" type="application/octet-stream">'
  + (flac.match(/.{1,4096}/g) ?? []).join("\n") +'</script><script>'+js+'</script></html>';
const out=new URL("../心理账户_Remotion转场版.html",import.meta.url);
await writeFile(out,html,"utf8");
console.log("心理账户_Remotion转场版.html");

"""Build a portable offline edition using only Python's standard library."""
import base64
import json
import mimetypes
import pathlib
import posixpath
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
def b64(data):
    return base64.b64encode(data).decode("ascii")
def mime(path):
    return {".hdr":"application/octet-stream",".mesh":"application/octet-stream",".ttf":"font/ttf",
            ".webp":"image/webp"}.get(path.suffix, mimetypes.guess_type(path)[0] or "application/octet-stream")
def data_uri(rel):
    path = ROOT / rel
    return "data:"+mime(path)+";base64,"+b64(path.read_bytes())
def build(output):
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    css = re.sub(r"url\('\./(assets/[^']+)'\)", lambda m:"url('"+data_uri(m[1])+"')",css)
    html = html.replace('<link rel="stylesheet" href="./style.css">','<style>'+css+'</style>')
    assets = {p.relative_to(ROOT).as_posix():[mime(p),b64(p.read_bytes())]
              for p in sorted((ROOT/"assets").rglob("*")) if p.is_file() and p.suffix not in (".txt",".md") and "ui" not in p.relative_to(ROOT).parts}
    modules = {}
    for p in [*sorted((ROOT/"vendor").glob("*.js")),*sorted((ROOT/"src").glob("*.js"))]:
        rel = p.relative_to(ROOT).as_posix()
        js = p.read_text(encoding="utf-8").replace("import.meta.url",json.dumps("https://windward.invalid/"+rel))
        js = re.sub(r"(from\s*['\"])(\.[^'\"]+)(['\"])",lambda m:m[1]+"windward/"+posixpath.normpath(posixpath.join(posixpath.dirname(rel),m[2]))+m[3],js)
        modules["three" if rel=="vendor/three.module.js" else "windward/"+rel] = js
    # Keep asset URLs stable across asynchronous fetches and THREE loaders.
    bootstrap = """
const payload=ASSET_DATA, cached=new Map(), source=MODULE_DATA;
function resolveAsset(input){
  if(typeof input!=='string')return input;
  const m=input.match(/(?:^|\\/)(assets\\/[^?#]+)(?:[?#].*)?$/);
  if(!m||!Object.hasOwn(payload,m[1]))return input;
  const id=m[1];
  if(!cached.has(id)){
    const [type,data]=payload[id], bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    cached.set(id,URL.createObjectURL(new Blob([bytes],{type})));
  }
  return cached.get(id);
}
window.windwardAsset=resolveAsset;
const nativeFetch=window.fetch.bind(window);
window.fetch=(url,options)=>nativeFetch(resolveAsset(typeof url==='string'?url:url instanceof URL?url.href:url),options);
const imports={};
for(const [name,code] of Object.entries(source))imports[name]=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
const map=document.createElement('script');map.type='importmap';map.textContent=JSON.stringify({imports});document.head.append(map);
"""
    def literal(obj):
        return json.dumps(obj,ensure_ascii=False,separators=(",",":")).replace("</","<\\/")
    bootstrap=bootstrap.replace("ASSET_DATA",literal(assets)).replace("MODULE_DATA",literal(modules))
    html=re.sub(r'<script type="importmap">.*?</script>',lambda m:'<script>'+bootstrap+'</script>',html,flags=re.S)
    html=html.replace('<script type="module" src="./src/app.js"></script>',
        '<script type="module">import {DefaultLoadingManager} from "three";DefaultLoadingManager.setURLModifier(window.windwardAsset);await import("windward/src/app.js");</script>')
    notices = sorted((ROOT / "assets").rglob("*.txt")) + [ROOT / "vendor/LICENSE.txt"]
    notice_text = "\n\n".join(p.relative_to(ROOT).as_posix()+"\n"+p.read_text(encoding="utf-8") for p in notices)
    html=html.replace("</body>",'<script type="text/plain" id="asset-notices">'+notice_text.replace("</","<\\/")+"</script>\n</body>")
    output.write_text(html,encoding="utf-8")
    print(output, f"{output.stat().st_size/1048576:.1f} MiB", len(assets),"assets",len(modules),"modules")

if __name__ == "__main__":
    build(pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else ROOT.parent/"风岬岛-离线版.html")

"""Build share packages from an explicit list of sources and finished assets."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
ROOT=Path(__file__).resolve().parents[1]
dist=ROOT/'build'
def pack(label,pairs):
    path=dist/label
    with ZipFile(path,'w',compression=ZIP_DEFLATED,compresslevel=6) as store:
        for p,q in pairs:
            assert p.resolve().is_relative_to(ROOT)
            assert not q.endswith(('.dat','.env','.log'))
            store.write(p,q)
    with ZipFile(path) as check:
        assert check.testzip() is None
        assert set(check.namelist())=={str(q) for p,q in pairs}
        for p,q in pairs:
            assert check.read(q)==p.read_bytes()
        print(label,len(pairs),'items',path.stat().st_size,'bytes')
if __name__=='__main__':
    files=[ROOT/n for n in ['package.json','package-lock.json','README.md','work/studio.js','build/index.html',
      'work/movie/bed18.wav','work/movie/foley.wav','work/movie/cues.json','work/movie/master.wav']]
    for directory in ['tools','film','src','assets']:
        files.extend(p for p in (ROOT/directory).iterdir() if p.is_file() and p.suffix in ['.mjs','.html','.js','.css','.py','.json'])
    files.extend(p for p in (ROOT/'work'/'sources').glob('*.wav') if not p.name.startswith('music-6s-'))
    source=[(p,p.relative_to(ROOT).as_posix()) for p in files]
    if (ROOT/'node_modules/three/LICENSE').exists():
        source.append((ROOT/'node_modules/three/LICENSE','THREE-LICENSE.txt'))
    pack('fangcun-h5.zip',[(dist/'index.html','index.html')])
    pack('fangcun-source.zip',source)


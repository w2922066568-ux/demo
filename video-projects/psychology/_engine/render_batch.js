// 批量渲染13个新片：逐个跑，失败继续，最后汇总
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const DIR = require('path').resolve(__dirname, '..', '心理学效应', '心理学效应');
const ENGINE = path.join(__dirname, 'render_mp4.js');
const NODE = process.execPath;

const files = fs.readdirSync(DIR).filter(f => f.endsWith('.html')).sort();

function runOne(html) {
  return new Promise(resolve => {
    const out = path.join(DIR, html.replace(/\.html$/, '.mp4'));
    console.log(`\n========== ${html} ==========`);
    const p = spawn(NODE, [ENGINE, path.join(DIR, html), out, '60', '60'], { cwd: DIR });
    p.stdout.on('data', d => process.stdout.write(d));
    p.stderr.on('data', d => process.stderr.write(d));
    p.on('close', code => {
      const ok = code === 0 && fs.existsSync(out);
      console.log(`RESULT ${html} exit=${code} ${ok ? 'OK' : 'FAILED'}`);
      resolve({ html, ok });
    });
  });
}

(async () => {
  const results = [];
  for (const f of files) {
    const r = await runOne(f);
    results.push(r);
  }
  console.log('\n===== SUMMARY =====');
  results.forEach(r => console.log((r.ok ? 'OK  ' : 'FAIL') + ' ' + r.file));
  const fail = results.filter(r => !r.ok).length;
  console.log(`TOTAL ${results.length}  OK ${results.length - fail}  FAIL ${fail}`);
  process.exit(fail ? 1 : 0);
})();

// 通用渲染：HTML(逐帧) + __renderAudio(离线音频) -> MP4
// 用法: node render_mp4.js <html路径> <输出mp4路径> [fps] [dur]
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { once } = require('events');
const { pathToFileURL } = require('url');
const { chromium } = require('D:/AI副业/workbuddy demo/HyperFrame视频/zeigarnik_render/node_modules/playwright-core');

const FFMPEG = 'C:/Users/Administrator/.workbuddy/binaries/python/envs/default/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const htmlPath = process.argv[2];
const outPath = process.argv[3];
const FPS = Number(process.argv[4] || 60);
const DURATION = Number(process.argv[5] || 60);
const TOTAL_FRAMES = FPS * DURATION;
const dir = path.dirname(htmlPath);
// 同名目录并行渲染时，音频/日志按 HTML 名隔离，避免互相覆盖
const base = path.basename(htmlPath, '.html');
const audioPath = path.join(dir, `_render_audio_${base}.wav`);
const logPath = path.join(dir, `_ffmpeg_render_${base}.log`);

if (!htmlPath || !outPath || !fs.existsSync(htmlPath)) {
  console.error('usage: node render_mp4.js <html> <out.mp4> [fps] [dur]');
  process.exit(1);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1', '--allow-file-access-from-files']
  });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(180000);
  page.on('pageerror', e => console.error('PAGEERROR:', e.message));

  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true');
  console.log('READY:', path.basename(htmlPath), 'frames:', TOTAL_FRAMES);

  // 1) 导出音频（离线渲染，返回 base64 WAV）
  console.log('Rendering audio...');
  const b64 = await page.evaluate(() => window.__renderAudio());
  fs.writeFileSync(audioPath, Buffer.from(b64, 'base64'));
  console.log('Audio written:', (fs.statSync(audioPath).size / 1024).toFixed(0), 'KB');

  // 2) ffmpeg 合成（jpeg pipe + wav）
  const logStream = fs.createWriteStream(logPath, { flags: 'w' });
  const ffArgs = [
    '-hide_banner', '-loglevel', 'info', '-y',
    '-f', 'image2pipe', '-framerate', String(FPS), '-vcodec', 'mjpeg', '-i', 'pipe:0',
    '-i', audioPath,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-profile:v', 'high', '-level', '4.2',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
    '-movflags', '+faststart', '-shortest',
    outPath
  ];
  const ff = spawn(FFMPEG, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  ff.stderr.on('data', d => logStream.write(d));
  let ffError = null;
  ff.on('error', e => { ffError = e; });

  const t0 = Date.now();
  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const t = f / FPS;
    await page.evaluate(t => window.__renderAt(t), t);
    const frame = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(frame)) await once(ff.stdin, 'drain');
    if (f % 600 === 0) {
      console.log(`FRAME ${f}/${TOTAL_FRAMES} t=${t.toFixed(1)}s elapsed=${((Date.now()-t0)/1000).toFixed(1)}s`);
    }
    if (ffError) throw ffError;
  }
  ff.stdin.end();
  console.log('Frames sent. Muxing...');
  const [code] = await once(ff, 'close');
  logStream.end();
  await browser.close();

  if (code !== 0) {
    console.error('FFMPEG FAILED', code, fs.readFileSync(logPath, 'utf8').slice(-1500));
    process.exit(1);
  }
  console.log('DONE:', outPath, (fs.statSync(outPath).size/1024/1024).toFixed(1), 'MB',
              'total', ((Date.now()-t0)/1000).toFixed(1), 's');
})().catch(e => { console.error('FATAL:', e.stack || e); process.exit(1); });

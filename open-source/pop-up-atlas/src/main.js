import './style.css';
import { createPaperAudio } from './audio.js';
import { createWorld } from './world/index.js';
import { assetUrl } from './assets.js';

const $ = selector => document.querySelector(selector);
const icons = {
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 0 1 5 .9c0 1.9-2.5 2.3-2.5 4"/><path d="M12 17h.01"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  collapse: '<path d="M4 9h5V4m6 0v5h5M9 20v-5H4m11 5v-5h5"/>',
  atlas: '<path d="m3 5 6-2 6 3 6-2v14l-6 2-6-3-6 2zM9 3v14m6-11v14"/>',
  trail: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
  pointer: '<path d="m5 3 13 10-7 1-3 7z"/>',
  route: '<circle cx="5" cy="17" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 17h5a3 3 0 0 0 0-6H9a2.5 2.5 0 0 1 0-5h8"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>'
};
function drawIcon(node, name) {
  node.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}
document.querySelectorAll('[data-icon]').forEach(node => drawIcon(node, node.dataset.icon));
const regions = [
  { en: 'Ember Valley', cn: '余烬山谷' },
  { en: 'Pinewood', cn: '松影林地' },
  { en: 'Moonwater', cn: '月照河湾' }
];
document.querySelectorAll('[data-thumb]').forEach(img => { img.src = assetUrl('thumbnails/' + img.dataset.thumb + '.webp'); });

const audio = createPaperAudio();
let world, view = matchMedia('(max-width: 560px) and (orientation: portrait)').matches ? 'trail' : 'atlas';
let region = 0, muted = false;
try { muted = localStorage.getItem('atlas:muted') === 'true'; } catch {}
function syncSound() {
  audio.mute(muted);
  $('#sound').setAttribute('aria-pressed', String(!muted));
  $('#sound span').textContent = muted ? '声音关闭' : '声音开启';
  $('#sound').setAttribute('aria-label', muted ? '开启声音' : '关闭声音');
}
syncSound();
function toggleSound() {
  muted = !muted;
  syncSound();
  try { localStorage.setItem('atlas:muted', String(muted)); } catch {}
  if (!muted) { audio.unlock(); audio.fold({ opening: true, strength: .4 }); }
}
function unlock() { if (!muted) audio.unlock(); }
document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
document.addEventListener('keydown', unlock, { capture: true });
$('#sound').addEventListener('click', toggleSound);
function setView(mode) {
  view = mode;
  world?.setView(mode);
  for (const key of ['atlas', 'trail']) $('#view-' + key).setAttribute('aria-pressed', String(mode === key));
}
$('#view-atlas').onclick = () => setView('atlas');
$('#view-trail').onclick = () => setView('trail');
function selectRegion(index) {
  if (!world || index === region) return;
  region = index;
  world.setRegion(index);
  $('#chapter-number').textContent = 'CHAPTER ' + String(index + 1).padStart(2, '0');
  $('#chapter-en').textContent = regions[index].en;
  $('#chapter-cn').textContent = regions[index].cn;
  document.querySelectorAll('.chapter-card').forEach((card, i) => card.setAttribute('aria-pressed', String(i === index)));
  audio.fold({ opening: true, pan: 0, strength: .7 });
}
document.querySelectorAll('.chapter-card').forEach(btn => btn.onclick = () => selectRegion(Number(btn.dataset.region)));
const guide = $('#guide');
function togglePause() { world?.setPaused(guide.open || document.hidden); }
function openGuide() { if (!guide.open) guide.showModal(); togglePause(); }
function closeGuide() { guide.close(); }
$('#help').onclick = openGuide;
$('#close-help').onclick = closeGuide;
$('#resume').onclick = closeGuide;
guide.addEventListener('close', () => { togglePause(); $('#world').focus({ preventScroll: true }); });
guide.addEventListener('click', e => {
  if (e.target !== guide) return;
  const box = guide.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) closeGuide();
});
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* The host may reserve fullscreen for its own window. */ }
}
if (!document.fullscreenEnabled) $('#fullscreen').hidden = true;
$('#fullscreen').onclick = fullscreen;
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement;
  drawIcon($('#fullscreen i'), full ? 'collapse' : 'expand');
  $('#fullscreen').setAttribute('aria-label', full ? '退出全屏' : '进入全屏');
  $('#fullscreen').title = (full ? '退出全屏' : '进入全屏') + '（F）';
});
document.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || guide.open) return;
  switch (e.key.toLowerCase()) {
    case 'v': setView(view === 'atlas' ? 'trail' : 'atlas'); break;
    case 'm': toggleSound(); break;
    case 'f': fullscreen(); break;
    case '?': openGuide(); break;
  }
});
document.addEventListener('visibilitychange', togglePause);
async function launch() {
  try {
    world = await createWorld($('#world'), {
      onFold: audio.fold, onStep: audio.step,
      onChange(state) { if (Number.isFinite(state.distance)) $('#distance').textContent = state.distance.toFixed(1); }
    });
    setView(view); togglePause();
    $('#loading').classList.add('ready');
    if (new URLSearchParams(location.search).has('capture')) {
      window.atlasCapture = { world, audio, selectRegion, setView, getRegion: () => region };
    }
  } catch (error) {
    console.error(error);
    $('#load-text').textContent = '场景未能载入。请启用浏览器的图形加速并刷新。';
    $('#loading').setAttribute('role', 'alert');
  }
}
launch();

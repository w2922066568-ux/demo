
/* =====================================================================
   SHARED ENGINE · TAIL
   依赖：score, scheduleStep, world, WORLD_INIT, renderFrame, tl, resetExtra
===================================================================== */

function updateHud(t) {
  const stepIdx = Math.floor(t / STEP_DUR);
  const beatIdx = Math.floor(stepIdx / 4) % 4;
  for (let i = 0; i < 4; i++) {
    const el = document.getElementById("bd" + i);
    if (!el) continue;
    const on = isPlaying && i === beatIdx;
    el.classList.toggle("on", on);
    el.classList.toggle("down", on && i === 0);
  }
  const tc = document.getElementById("tc");
  if (tc) tc.textContent = t >= 60 ? "01:00.0 / 01:00.0" : `00:${t.toFixed(1).padStart(4, "0")} / 01:00.0`;
}

function drawAt(t) {
  tl.time(t);
  updateHud(t);
  renderFrame(t);
}

/* ---------- 状态彻底重置（保证第 N 次重播与首次分毫不差） ---------- */
function resetAll() {
  if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
  shockwaves.length = 0;
  lastStepFired = -1;
  pausedAt = 0;
  nextStep = 0;
  document.querySelectorAll(".hl-mark").forEach(el => el.style.setProperty("--sweep", "0"));
  document.querySelectorAll(".ul-key").forEach(el => el.style.setProperty("--ul", "0"));
  Object.assign(world, JSON.parse(JSON.stringify(WORLD_INIT)));
  if (typeof resetExtra === "function") resetExtra();
  document.getElementById("pauseBtn").textContent = "⏸ 暂停";
}

function launchFilm() {
  document.getElementById("startOverlay").style.display = "none";
  manualRender = false;
  initAudio();
  resetAll();
  audioStartTime = audioCtx.currentTime + 0.06;
  isPlaying = true;
  schedulerLoop();
  schedTimer = setInterval(schedulerLoop, 20);
}

document.getElementById("startOverlay").addEventListener("click", launchFilm);
document.getElementById("replayBtn").addEventListener("click", launchFilm);

document.getElementById("pauseBtn").addEventListener("click", () => {
  if (!audioCtx) return;
  if (isPlaying) {
    pausedAt = Math.min(TOTAL_DUR, Math.max(0, audioCtx.currentTime - audioStartTime));
    isPlaying = false;
    if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
    audioCtx.suspend();
    document.getElementById("pauseBtn").textContent = "▶ 继续";
  } else {
    if (pausedAt >= TOTAL_DUR - 0.1) { launchFilm(); return; }
    audioCtx.resume().then(() => {
      audioStartTime = audioCtx.currentTime - pausedAt;
      nextStep = Math.ceil(pausedAt / STEP_DUR);
      isPlaying = true;
      schedulerLoop();
      schedTimer = setInterval(schedulerLoop, 20);
      document.getElementById("pauseBtn").textContent = "⏸ 暂停";
    });
  }
});

document.getElementById("muteBtn").addEventListener("click", () => {
  isMuted = !isMuted;
  document.getElementById("muteBtn").textContent = isMuted ? "🔇 音乐：关" : "🔊 音乐：开";
  if (masterGain && audioCtx) masterGain.gain.setValueAtTime(isMuted ? 0 : 0.88, audioCtx.currentTime);
});

let safeOn = false;
document.getElementById("safeBtn").addEventListener("click", () => {
  safeOn = !safeOn;
  document.getElementById("safeGuide").style.display = safeOn ? "block" : "none";
  document.getElementById("safeBtn").textContent = safeOn ? "📱 安全区预览：开" : "📱 安全区预览：关";
});

/* ---------- 确定性逐帧渲染 API（供后续导出 MP4 使用） ---------- */
let manualRender = false;
let lastRenderT = -999;

window.__renderAt = function (t) {
  manualRender = true;
  isPlaying = true;
  document.getElementById("startOverlay").style.display = "none";
  // 跨时间点跳转时清空冲击波，避免上一时间点的残留圆环污染当前帧
  if (Math.abs(t - lastRenderT) > 0.05) shockwaves.length = 0;
  lastRenderT = t;
  drawAt(t);
};

window.__renderAudio = async function () {
  const SR = 44100;
  const off = new OfflineAudioContext(2, Math.ceil(SR * TOTAL_DUR), SR);
  off.resume = function () { return Promise.resolve(); };
  const RealAC = window.AudioContext;
  const RealWebkitAC = window.webkitAudioContext;
  window.AudioContext = function () { return off; };
  window.webkitAudioContext = window.AudioContext;
  audioCtx = null;
  initAudio();
  window.AudioContext = RealAC;
  window.webkitAudioContext = RealWebkitAC;
  for (let step = 0; step < TOTAL_STEPS; step++) scheduleStep(step, step * STEP_DUR);
  const rendered = await off.startRendering();
  const n = rendered.length;
  const ab = new ArrayBuffer(44 + n * 4);
  const dv = new DataView(ab);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, "RIFF"); dv.setUint32(4, 36 + n * 4, true); ws(8, "WAVE");
  ws(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
  dv.setUint16(22, 2, true); dv.setUint32(24, SR, true);
  dv.setUint32(28, SR * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
  ws(36, "data"); dv.setUint32(40, n * 4, true);
  const L = rendered.getChannelData(0);
  const R = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : L;
  let pp = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, L[i]));
    dv.setInt16(pp, l < 0 ? l * 0x8000 : l * 0x7fff, true); pp += 2;
    const r = Math.max(-1, Math.min(1, R[i]));
    dv.setInt16(pp, r < 0 ? r * 0x8000 : r * 0x7fff, true); pp += 2;
  }
  const bytes = new Uint8Array(ab);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  return btoa(bin);
};

window.__world = world;
window.__tl = tl;
window.__ready = true;

/* ---------- 音频硬件时钟直驱主循环（零漂移铁律） ---------- */
function mainLoop() {
  requestAnimationFrame(mainLoop);
  if (manualRender) return;
  let currentT = pausedAt;
  if (isPlaying && audioCtx) {
    currentT = Math.max(0, audioCtx.currentTime - audioStartTime);
    if (currentT >= TOTAL_DUR) {
      currentT = TOTAL_DUR;
      isPlaying = false;
      pausedAt = TOTAL_DUR;
      if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
    }
  }
  drawAt(currentT);
}
mainLoop();

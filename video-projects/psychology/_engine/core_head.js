"use strict";
/* =====================================================================
   SHARED ENGINE · HEAD
   依赖（由各片 _main.js 在本文件之前定义）：
     BPM, BEAT_DUR, STEP_DUR, BAR_DUR, TOTAL_BARS, TOTAL_STEPS, TOTAL_DUR
   之后由各片定义：score[], scheduleStep(), world, WORLD_INIT,
     renderFrame(), 时间轴 tween, resetExtra()
===================================================================== */

/* ---------- 画布自适应（防黑屏铁律） ---------- */
function fitStage() {
  const stage = document.getElementById("stage");
  const scale = Math.min(window.innerWidth / 1080, window.innerHeight / 1920);
  stage.style.transform = (window.innerWidth < 1080 || window.innerHeight < 1920) ? `scale(${scale})` : "scale(1)";
}
fitStage();
window.addEventListener("resize", fitStage);

// 关闭 GSAP 惰性渲染：保证逐帧导出时 world 状态在 renderFrame 之前已全部落盘
gsap.defaults({ lazy: false });

/* ---------- 音频总线 ---------- */
let audioCtx = null;
let masterGain = null;
let busComp = null;
let hallSend = null;
let delaySend = null;
let duckGain = null;
let noiseBuf = null;

let isMuted = false;
let isPlaying = false;
let audioStartTime = 0;
let pausedAt = 0;
let nextStep = 0;
let schedTimer = null;

function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!audioCtx) {
    audioCtx = new AC();
    busComp = audioCtx.createDynamicsCompressor();
    busComp.threshold.value = -12;
    busComp.knee.value = 14;
    busComp.ratio.value = 5.5;
    busComp.attack.value = 0.004;
    busComp.release.value = 0.13;

    // 侧链抽吸总线（底鼓触发）
    duckGain = audioCtx.createGain();
    duckGain.gain.value = 1.0;
    duckGain.connect(busComp);

    // 厅堂立体声混响（双延迟反馈）
    hallSend = audioCtx.createGain();
    hallSend.gain.value = 0.34;
    const d1 = audioCtx.createDelay(); d1.delayTime.value = 0.071;
    const d2 = audioCtx.createDelay(); d2.delayTime.value = 0.127;
    const fb = audioCtx.createGain(); fb.gain.value = 0.36;
    const lp = audioCtx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3000;
    hallSend.connect(d1); d1.connect(lp); lp.connect(d2); d2.connect(fb); fb.connect(d1);
    lp.connect(busComp); d2.connect(busComp);

    // 附点八分延迟发送
    delaySend = audioCtx.createGain();
    delaySend.gain.value = 0.30;
    const dd = audioCtx.createDelay(1.0); dd.delayTime.value = STEP_DUR * 3;
    const dfb = audioCtx.createGain(); dfb.gain.value = 0.34;
    const dlp = audioCtx.createBiquadFilter(); dlp.type = "lowpass"; dlp.frequency.value = 2400;
    delaySend.connect(dd); dd.connect(dlp); dlp.connect(dfb); dfb.connect(dd);
    dlp.connect(busComp);

    masterGain = audioCtx.createGain();
    masterGain.gain.value = isMuted ? 0 : 0.88;
    busComp.connect(masterGain);
    masterGain.connect(audioCtx.destination);

    const len = Math.floor(audioCtx.sampleRate * 2.0);
    noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const out = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) out[i] = Math.random() * 2 - 1;
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
}

/* ---------- 通用打击乐（各片共用） ---------- */
function playKick(time, vol) {
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(158, time);
  o.frequency.exponentialRampToValueAtTime(46, time + 0.085);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol, time + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.30);
  o.connect(g); g.connect(busComp);
  o.start(time); o.stop(time + 0.32);

  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  const lp = audioCtx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 3200;
  const ng = audioCtx.createGain();
  ng.gain.setValueAtTime(vol * 0.30, time);
  ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.018);
  src.connect(lp); lp.connect(ng); ng.connect(busComp);
  src.start(time); src.stop(time + 0.024);

  duckGain.gain.cancelScheduledValues(time);
  duckGain.gain.setValueAtTime(0.24, time);
  duckGain.gain.linearRampToValueAtTime(1.0, time + BEAT_DUR * 0.72);
}

function playClap(time, vol) {
  [0, 0.011].forEach((off, ch) => {
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 1650; bp.Q.value = 1.3;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, time + off);
    g.gain.linearRampToValueAtTime(vol * 0.55, time + off + 0.002);
    g.gain.exponentialRampToValueAtTime(vol * 0.14, time + off + 0.016);
    g.gain.linearRampToValueAtTime(vol * 0.60, time + off + 0.022);
    g.gain.exponentialRampToValueAtTime(0.0001, time + off + 0.16);
    const pan = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
    if (pan) { pan.pan.value = ch === 0 ? -0.55 : 0.55; src.connect(bp); bp.connect(g); g.connect(pan); pan.connect(busComp); pan.connect(hallSend); }
    else { src.connect(bp); bp.connect(g); g.connect(busComp); g.connect(hallSend); }
    src.start(time + off); src.stop(time + off + 0.18);
  });
}

function playHat(time, vol, open) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = audioCtx.createBiquadFilter();
  hp.type = "highpass"; hp.frequency.value = 8200;
  const g = audioCtx.createGain();
  const dec = open ? 0.16 : 0.032;
  g.gain.setValueAtTime(vol * 0.34, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dec);
  src.connect(hp); hp.connect(g); g.connect(busComp);
  src.start(time); src.stop(time + dec + 0.01);
}

function playSnare(time, vol) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = audioCtx.createBiquadFilter();
  bp.type = "bandpass"; bp.frequency.value = 2100; bp.Q.value = 0.8;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol * 0.55, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
  src.connect(bp); bp.connect(g); g.connect(busComp); g.connect(hallSend);
  src.start(time); src.stop(time + 0.15);

  const o = audioCtx.createOscillator();
  const og = audioCtx.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(230, time);
  o.frequency.exponentialRampToValueAtTime(140, time + 0.06);
  og.gain.setValueAtTime(vol * 0.40, time);
  og.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
  o.connect(og); og.connect(busComp);
  o.start(time); o.stop(time + 0.10);
}

/* ---------- 通用音色（各片可覆盖/不用） ---------- */
function playArp(time, freq, vol) {
  const o1 = audioCtx.createOscillator();
  const o2 = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o1.type = "triangle";
  o2.type = "sine";
  o1.frequency.setValueAtTime(freq, time);
  o2.frequency.setValueAtTime(freq * 2, time);
  const g2 = audioCtx.createGain(); g2.gain.value = 0.34;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol * 0.50, time + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.30);
  o1.connect(g); o2.connect(g2); g2.connect(g);
  g.connect(busComp); g.connect(delaySend); g.connect(hallSend);
  o1.start(time); o2.start(time);
  o1.stop(time + 0.32); o2.stop(time + 0.32);
}

function playBell(time, freq, vol) {
  [1.0, 2.0, 2.756, 5.404].forEach((ratio, idx) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq * ratio, time);
    const amp = vol * (idx === 0 ? 0.52 : (idx === 1 ? 0.22 : (idx === 2 ? 0.10 : 0.05)));
    const dec = idx === 0 ? 1.55 : (idx === 1 ? 0.80 : 0.50);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amp, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dec);
    o.connect(g); g.connect(busComp); g.connect(hallSend);
    o.start(time); o.stop(time + dec + 0.05);
  });
}

function playHarp(time, scale) {
  scale.forEach((f, idx) => {
    const t = time + idx * 0.030;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.17, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    o.connect(g); g.connect(busComp); g.connect(hallSend);
    o.start(t); o.stop(t + 1.0);
  });
}

function playBoom(time) {
  const sub = audioCtx.createOscillator();
  const sg = audioCtx.createGain();
  sub.type = "sine";
  sub.frequency.setValueAtTime(170, time);
  sub.frequency.exponentialRampToValueAtTime(32, time + 0.95);
  sg.gain.setValueAtTime(0.85, time);
  sg.gain.exponentialRampToValueAtTime(0.0001, time + 1.15);
  sub.connect(sg); sg.connect(busComp);
  sub.start(time); sub.stop(time + 1.2);

  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  const lp = audioCtx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 900;
  const ng = audioCtx.createGain();
  ng.gain.setValueAtTime(0.42, time);
  ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.6);
  src.connect(lp); lp.connect(ng); ng.connect(busComp); ng.connect(hallSend);
  src.start(time); src.stop(time + 0.65);
}

function playRiser(time, dur, vol) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const bp = audioCtx.createBiquadFilter();
  bp.type = "bandpass"; bp.Q.value = 2.6;
  bp.frequency.setValueAtTime(380, time);
  bp.frequency.exponentialRampToValueAtTime(7800, time + dur);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(vol * 0.60, time + dur * 0.92);
  g.gain.linearRampToValueAtTime(0.0001, time + dur);
  src.connect(bp); bp.connect(g); g.connect(busComp); g.connect(hallSend);
  src.start(time); src.stop(time + dur + 0.02);
}

function playShatter(time) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = audioCtx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(5200, time);
  hp.frequency.exponentialRampToValueAtTime(1400, time + 0.5);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(0.46, time + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.55);
  src.connect(hp); hp.connect(g); g.connect(busComp); g.connect(hallSend);
  src.start(time); src.stop(time + 0.58);

  for (let i = 0; i < 9; i++) {
    const t = time + 0.03 + i * 0.035 + (i % 3) * 0.008;
    const o = audioCtx.createOscillator();
    const og = audioCtx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(2600 + ((i * 577) % 3200), t);
    og.gain.setValueAtTime(0.10, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.10);
    o.connect(og); og.connect(busComp); og.connect(hallSend);
    o.start(t); o.stop(t + 0.12);
  }
}

/* ---------- 调度器 ---------- */
function schedulerLoop() {
  if (!isPlaying || !audioCtx) return;
  const lookAhead = 0.12;
  while (nextStep < TOTAL_STEPS) {
    const stepTime = audioStartTime + nextStep * STEP_DUR;
    if (stepTime > audioCtx.currentTime + lookAhead) break;
    if (stepTime >= audioCtx.currentTime - 0.03) scheduleStep(nextStep, stepTime);
    nextStep++;
  }
}

/* 实时音符包络读取器（画面脉冲与真实发声零漂移） */
function getPulses(t) {
  const sf = t / STEP_DUR;
  const cur = Math.floor(sf);
  const out = { kick: 0, clap: 0, hat: 0, snare: 0, perc: 0, bass: 0, keys: 0, pad: 0, arp: 0, lead: 0, bell: 0, boom: 0 };
  for (let d = 0; d < 5; d++) {
    const idx = cur - d;
    if (idx < 0 || idx >= TOTAL_STEPS) continue;
    const ev = score[idx];
    if (!ev) continue;
    const age = (sf - idx) * STEP_DUR;
    if (ev.kick) out.kick = Math.max(out.kick, Math.exp(-age * 9));
    if (ev.clap) out.clap = Math.max(out.clap, Math.exp(-age * 12));
    if (ev.hat) out.hat = Math.max(out.hat, Math.exp(-age * 26));
    if (ev.snare) out.snare = Math.max(out.snare, Math.exp(-age * 14));
    if (ev.perc) out.perc = Math.max(out.perc, Math.exp(-age * 20));
    if (ev.bass) out.bass = Math.max(out.bass, Math.exp(-age * 10));
    if (ev.keys) out.keys = Math.max(out.keys, Math.exp(-age * 7));
    if (ev.pad) out.pad = Math.max(out.pad, Math.exp(-age * 4.2));
    if (ev.arp) out.arp = Math.max(out.arp, Math.exp(-age * 11));
    if (ev.lead) out.lead = Math.max(out.lead, Math.exp(-age * 6));
    if (ev.bell) out.bell = Math.max(out.bell, Math.exp(-age * 3.2));
    if (ev.boom) out.boom = Math.max(out.boom, Math.exp(-age * 2.6));
  }
  return out;
}

/* ---------- 光学冲击波 ---------- */
const shockwaves = [];
function spawnShock(x, y, col, maxR, w) {
  shockwaves.push({ x, y, r: 24, maxR: maxR || 760, col, w: w || 6, alpha: 0.94 });
}

/* ---------- GSAP 主时间轴与卡点助手 ---------- */
const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
const b = n => n * BAR_DUR;

/* 重点印章墨色：扫光前保持白色（暗底可读），扫光后翻成深色压在荧光底上 */
const INK = { "hl-ice": "#05070D", "hl-amber": "#05070D", "hl-mint": "#05070D", "hl-peak": "#FFFFFF", "hl-lime": "#05070D", "hl-orange": "#05070D", "hl-jade": "#05070D" };
function punchHighlight(sel, atTime) {
  const el = document.querySelector(sel);
  const cls = el ? Array.from(el.classList).find(c => c in INK) : null;
  const ink = cls ? INK[cls] : "#FFFFFF";
  tl.fromTo(sel, { "--sweep": 0, scale: 0.92, color: "#FFFFFF" },
                 { "--sweep": 1, scale: 1.07, color: ink, duration: 0.34, ease: "back.out(2.2)" }, atTime)
    .to(sel, { scale: 1.0, duration: 0.26, ease: "power2.out" }, atTime + 0.34);
}
function sweepUnderline(sel, atTime) {
  tl.fromTo(sel, { "--ul": 0 }, { "--ul": 1, duration: 0.55, ease: "expo.out" }, atTime);
}

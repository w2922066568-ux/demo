"use strict";

/* ==========================================================
   0. 画布自适应（防黑屏铁律）
========================================================== */
function fitStage() {
  const stage = document.getElementById("stage");
  const scale = Math.min(window.innerWidth / 1080, window.innerHeight / 1920);
  stage.style.transform = (window.innerWidth < 1080 || window.innerHeight < 1920) ? `scale(${scale})` : "scale(1)";
}
fitStage();
window.addEventListener("resize", fitStage);

// 关闭 GSAP 惰性渲染：保证逐帧导出时 world 状态在 renderFrame 之前已全部落盘
gsap.defaults({ lazy: false });

/* ==========================================================
   1. 128 BPM 电影感旋律电子 · 32 Bars = 512 Steps = 精准 60.000s
      1 Beat = 0.46875s · 1 Bar = 1.875s · 1 Step = 0.1171875s
      冷调 A 小调（Act 1-4）→ 暖调 C 大调（Act 5-6）
========================================================== */
const BPM = 128;
const BEAT_DUR = 60 / BPM;
const STEP_DUR = BEAT_DUR / 4;
const BAR_DUR = BEAT_DUR * 4;
const TOTAL_BARS = 32;
const TOTAL_STEPS = TOTAL_BARS * 16;
const TOTAL_DUR = 60.0;

const TONES = {
  E1: 41.20, F1: 43.65, G1: 49.00, A1: 55.00, C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00,
  D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, Gs3: 207.65, A3: 220.00, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, Gs4: 415.30, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, Gs5: 830.61, A5: 880.00, B5: 987.77,
  C6: 1046.50, D6: 1174.66, E6: 1318.51, F6: 1396.91, G6: 1567.98, A6: 1760.00
};
const T = TONES;

/* 冷调进行：Am9 → Fmaj7 → Dm9 → E7 */
const COLD = [
  { bass: T.A1, chord: [T.A3, T.C4, T.E4, T.B4], arp: [T.A4, T.C5, T.E5, T.B5, T.E5, T.C5, T.A4, T.E5] },
  { bass: T.F1, chord: [T.F3, T.A3, T.C4, T.E4], arp: [T.F4, T.A4, T.C5, T.E5, T.C5, T.A4, T.F4, T.C5] },
  { bass: T.D2, chord: [T.F3, T.A3, T.D4, T.E4], arp: [T.D5, T.F5, T.A5, T.E6, T.A5, T.F5, T.D5, T.A5] },
  { bass: T.E2, chord: [T.E3, T.Gs3, T.B3, T.D4], arp: [T.E5, T.Gs5, T.B5, T.D6, T.B5, T.Gs5, T.E5, T.B5] }
];
/* 暖调进行：Cmaj9 → G6 → Am9 → Fmaj9 */
const WARM = [
  { bass: T.C2, chord: [T.C4, T.E4, T.G4, T.B4], arp: [T.C5, T.E5, T.G5, T.D6, T.B5, T.G5, T.E5, T.G5] },
  { bass: T.G1, chord: [T.D4, T.G4, T.B4, T.E5], arp: [T.D5, T.G5, T.B5, T.E6, T.B5, T.G5, T.D5, T.G5] },
  { bass: T.A1, chord: [T.C4, T.E4, T.G4, T.B4], arp: [T.C5, T.E5, T.A5, T.C6, T.A5, T.E5, T.C5, T.E5] },
  { bass: T.F1, chord: [T.A3, T.C4, T.E4, T.G4], arp: [T.F5, T.A5, T.C6, T.E6, T.C6, T.A5, T.F5, T.A5] }
];

/* 冷调主旋律（Act 3 Drop #1）：A 小调张力线 */
const COLD_LEAD = [
  T.E5, 0, 0, T.D5, T.C5, 0, T.A4, 0, T.B4, 0, T.C5, 0, T.D5, 0, T.E5, 0,
  T.A5, 0, 0, T.G5, T.E5, 0, T.C5, 0, T.D5, 0, T.E5, 0, T.G5, 0, T.A5, 0
];
/* 暖调主旋律（Act 5 Big Drop）：C 大调昂扬线 */
const WARM_LEAD = [
  T.G5, 0, T.C6, 0, T.B5, 0, T.G5, 0, T.A5, 0, T.G5, 0, T.E5, 0, T.G5, 0,
  T.A5, 0, T.C6, 0, T.D6, 0, T.C6, 0, T.B5, 0, T.G5, 0, T.E5, 0, T.G5, 0
];

const score = new Array(TOTAL_STEPS);
(function buildScore() {
  for (let step = 0; step < TOTAL_STEPS; step++) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const ev = {
      kick: 0, clap: 0, hat: 0, ohat: 0, snare: 0,
      bass: null, saw: null, arp: null, lead: null,
      bell: null, harp: null, boom: false, riser: null, shatter: false, tick: 0
    };
    const cC = COLD[bar % 4];
    const cW = WARM[bar % 4];

    /* ---------- ACT 1 · Bars 0-3 (0 - 7.5s) 冷调钩子 ---------- */
    if (bar < 4) {
      if (bar === 0) {
        if (s === 0 || s === 8) ev.kick = 0.72;
        if (s === 4) ev.bell = { f: T.E6, v: 0.30 };          // 0.469s「多痛了 30 秒」踩拍
        if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) ev.arp = { f: cC.arp[(s + 1) % 8], v: 0.34 };
        if (s === 0) ev.bass = { f: cC.bass, dur: BAR_DUR * 0.9, v: 0.40 };
      } else {
        if (s % 4 === 0) ev.kick = 0.80;
        if (bar >= 2 && (s === 4 || s === 12)) ev.clap = 0.42;
        if (bar >= 2 && s % 2 === 0) ev.hat = s % 4 === 2 ? 0.30 : 0.16;
        if (s % 2 === 0) ev.arp = { f: cC.arp[(s / 2) % 8], v: 0.32 };
        if (s === 0) ev.bass = { f: cC.bass, dur: BAR_DUR * 0.55, v: 0.44 };
        if (s === 10) ev.bass = { f: cC.bass * 2, dur: BAR_DUR * 0.22, v: 0.36 };
        if (bar === 1 && s === 0) ev.bell = { f: T.A5, v: 0.22 };
        if (bar === 2 && s === 0) ev.saw = { notes: cC.chord, dur: BAR_DUR * 0.95, v: 0.20 };
        if (bar === 3) {
          if (s >= 12) ev.snare = 0.30 + (s - 12) * 0.07;       // 过门滚奏
          if (s === 12) ev.riser = { dur: BEAT_DUR, v: 0.34 };
        }
      }
    }
    /* ---------- ACT 2 · Bars 4-9 (7.5 - 18.75s) 冷水实验 ---------- */
    else if (bar < 10) {
      if (s % 4 === 0) ev.kick = 0.82;
      if (s === 4 || s === 12) ev.clap = 0.46;
      if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.30 : 0.15;
      if (s === 14) ev.ohat = 0.24;
      // 八度跳跃锯齿贝斯
      if (s === 0 || s === 6 || s === 12) ev.bass = { f: cC.bass, dur: STEP_DUR * 2.6, v: 0.48 };
      if (s === 2 || s === 8 || s === 14) ev.bass = { f: cC.bass * 2, dur: STEP_DUR * 1.8, v: 0.36 };
      if (s % 2 === 1 || s % 4 === 0) ev.arp = { f: cC.arp[s % 8], v: s % 4 === 0 ? 0.30 : 0.20 };
      if (bar === 4 && s === 4) ev.bell = { f: T.E6, v: 0.30 };   // 「冷水实验」踩拍
      if (bar === 4 && s === 0) ev.saw = { notes: cC.chord, dur: BAR_DUR * 0.9, v: 0.20 };
      if (bar === 5 && s === 0) ev.saw = { notes: cC.chord, dur: BAR_DUR * 0.9, v: 0.20 };
      // Bars 8-9：69% 反转揭晓 → 蓄力
      if (bar === 8) {
        if (s === 0) {
          ev.bell = { f: T.A5, v: 0.36 };
          ev.saw = { notes: [T.A3, T.E4, T.A4, T.C5], dur: BAR_DUR * 0.95, v: 0.30 };
          ev.boom = true;
        }
        if (s >= 8) ev.snare = 0.22 + (s - 8) * 0.03;
      }
      if (bar === 9) {
        if (s === 0) ev.riser = { dur: BAR_DUR * 0.92, v: 0.46 };
        if (s >= 4) ev.snare = 0.26 + (s - 4) * 0.035;
        if (s === 0) ev.saw = { notes: [T.E3, T.B3, T.E4, T.Gs4], dur: BAR_DUR * 0.95, v: 0.26 };
      }
    }
    /* ---------- ACT 3 · Bars 10-15 (18.75 - 30s) DROP #1 原理 ---------- */
    else if (bar < 16) {
      if (s % 4 === 0) ev.kick = 0.92;
      if (s === 4 || s === 12) ev.clap = 0.52;
      if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.34 : 0.18;
      if (s % 4 === 2) ev.ohat = 0.16;
      if (s === 0 || s === 6 || s === 10 || s === 14) ev.bass = { f: cC.bass, dur: STEP_DUR * 2.4, v: 0.54 };
      if (s === 3 || s === 8 || s === 12) ev.bass = { f: cC.bass * 2, dur: STEP_DUR * 1.7, v: 0.40 };
      if (s === 0) ev.saw = { notes: cC.chord, dur: BAR_DUR * 0.96, v: 0.40 };
      if (s % 2 === 0) ev.arp = { f: cC.arp[(s / 2) % 8], v: 0.26 };
      const ld = COLD_LEAD[s];
      if (ld) ev.lead = { f: ld, dur: STEP_DUR * 2.6, v: 0.34 };
      if (bar === 10 && s === 0) {
        ev.boom = true;
        ev.bell = { f: T.A5, v: 0.34 };
        ev.harp = { scale: [T.A3, T.C4, T.E4, T.A4, T.C5, T.E5, T.A5] };
      }
      if (bar === 10 && s === 4) ev.bell = { f: T.E6, v: 0.28 };  // 「峰终定律」踩拍
      if (bar === 13 && s === 0) {
        ev.bell = { f: T.C6, v: 0.32 };
        ev.harp = { scale: [T.D4, T.F4, T.A4, T.D5, T.F5, T.A5] };
      }
      if (bar === 15 && s >= 12) ev.snare = 0.30 + (s - 12) * 0.07;
      if (bar === 15 && s === 12) ev.riser = { dur: BEAT_DUR, v: 0.36 };
    }
    /* ---------- ACT 4 · Bars 16-21 (30 - 41.25s) 4 陷阱 + 骤停 ---------- */
    else if (bar < 22) {
      if (bar < 20) {
        if (s % 4 === 0) ev.kick = 0.88;
        if (s === 4 || s === 12) ev.clap = 0.50;
        if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.34 : 0.20;
        if (s % 4 === 2) ev.ohat = 0.20;
        if (s % 2 === 0) ev.bass = { f: s % 4 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.6, v: 0.52 };
        if (s % 2 === 1) ev.arp = { f: cC.arp[s % 8], v: 0.22 };
        if (s === 0) {
          ev.saw = { notes: cC.chord, dur: BAR_DUR * 0.7, v: 0.36 };
          ev.bell = { f: [T.A5, T.G5, T.E5, T.C5][bar - 16], v: 0.32 };  // 4 个陷阱踩拍
          ev.snare = 0.44;
        }
      } else if (bar === 20) {
        // 16 分全速：贝斯 + 琶音 + 军鼓加速
        if (s % 4 === 0) ev.kick = 0.88;
        ev.bass = { f: s % 2 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 0.9, v: 0.50 };
        ev.arp = { f: cC.arp[s % 8] * (s >= 8 ? 2 : 1), v: 0.24 };
        if (s % 2 === 0) ev.hat = 0.28;
        if (s >= 8) ev.snare = 0.22 + (s - 8) * 0.02;
        if (s === 0) ev.saw = { notes: cC.chord, dur: BAR_DUR * 0.95, v: 0.34 };
        if (s === 0) ev.riser = { dur: BAR_DUR * 1.7, v: 0.52 };
      } else {
        // Bar 21：前 12 步极限攀升，第 12 步（40.78s）全场骤停，只响一声水晶钟
        if (s < 12) {
          if (s % 4 === 0) ev.kick = 0.90;
          ev.bass = { f: T.E2 * (1 + s * 0.06), dur: STEP_DUR * 0.9, v: 0.52 };
          ev.arp = { f: [T.E5, T.Gs5, T.B5, T.E6][s % 4], v: 0.26 + s * 0.008 };
          ev.snare = 0.26 + s * 0.03;
          ev.hat = 0.30;
          if (s === 0) ev.saw = { notes: [T.E3, T.Gs3, T.B3, T.E4], dur: BAR_DUR * 0.7, v: 0.36 };
        } else if (s === 12) {
          ev.bell = { f: T.E6, v: 0.42 };  // 窒息留白唯一清脆高音
        }
      }
    }
    /* ---------- ACT 5 · Bars 22-27 (41.25 - 52.5s) BIG DROP 破局 ---------- */
    else if (bar < 28) {
      if (s % 4 === 0) ev.kick = 0.96;
      if (s === 4 || s === 12) ev.clap = 0.56;
      if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.36 : 0.20;
      if (s % 4 === 2) ev.ohat = 0.22;
      if (s === 0 || s === 6 || s === 10 || s === 14) ev.bass = { f: cW.bass, dur: STEP_DUR * 2.4, v: 0.56 };
      if (s === 3 || s === 8 || s === 12) ev.bass = { f: cW.bass * 2, dur: STEP_DUR * 1.7, v: 0.42 };
      if (s === 0) ev.saw = { notes: cW.chord, dur: BAR_DUR * 0.96, v: 0.46 };
      if (s === 6) ev.saw = { notes: cW.chord, dur: BAR_DUR * 0.42, v: 0.30 };
      if (s % 2 === 0) ev.arp = { f: cW.arp[(s / 2) % 8], v: 0.28 };
      const ld = WARM_LEAD[s];
      if (ld) ev.lead = { f: ld, dur: STEP_DUR * 2.6, v: 0.36 };
      if (bar === 22 && s === 0) {
        ev.boom = true;
        ev.shatter = true;
        ev.bell = { f: T.G6, v: 0.34 };
        ev.harp = { scale: [T.C4, T.E4, T.G4, T.C5, T.E5, T.G5, T.C6] };
      }
      if (bar === 22 && s === 4) ev.bell = { f: T.E6, v: 0.28 };  // 「主动设计」踩拍
      if (bar === 25 && s === 0) {
        ev.boom = true;
        ev.bell = { f: T.C6, v: 0.36 };
        ev.harp = { scale: [T.G4, T.B4, T.D5, T.G5, T.B5, T.D6] };
      }
      if (bar === 27 && s >= 12) ev.snare = 0.30 + (s - 12) * 0.07;
    }
    /* ---------- ACT 6 · Bars 28-31 (52.5 - 60s) 暖调终章 ---------- */
    else {
      if (bar === 28 && s === 0) {
        ev.kick = 0.80;
        ev.boom = true;
        ev.saw = { notes: [T.C4, T.E4, T.G4, T.B4, T.D5], dur: BAR_DUR * 1.9, v: 0.40 };
        ev.bass = { f: T.C2, dur: BAR_DUR * 1.9, v: 0.52 };
        ev.bell = { f: T.G6, v: 0.32 };
        ev.harp = { scale: [T.C4, T.E4, T.G4, T.B4, T.D5, T.E5, T.G5, T.C6] };
      }
      if (bar === 28 && s % 4 === 0 && s > 0) ev.arp = { f: cW.arp[(s / 4) % 8], v: 0.26 };
      if (bar === 29) {
        if (s === 0) {
          ev.saw = { notes: [T.A3, T.C4, T.E4, T.G4], dur: BAR_DUR * 1.9, v: 0.32 };
          ev.bass = { f: T.A1, dur: BAR_DUR * 1.9, v: 0.46 };
          ev.bell = { f: T.E6, v: 0.26 };
        }
        if (s % 4 === 0) ev.arp = { f: cW.arp[(s / 4) % 8], v: 0.24 };
      }
      if (bar === 30) {
        if (s === 0) {
          ev.kick = 0.60;
          ev.saw = { notes: [T.F3, T.A3, T.C4, T.E4, T.G4], dur: BAR_DUR * 1.9, v: 0.32 };
          ev.bass = { f: T.F1, dur: BAR_DUR * 1.9, v: 0.46 };
          ev.harp = { scale: [T.F4, T.A4, T.C5, T.E5, T.G5, T.A5] };
        }
        if (s % 4 === 0) ev.arp = { f: cW.arp[(s / 4) % 8], v: 0.22 };
      }
      if (bar === 31) {
        if (s === 0) {
          ev.saw = { notes: [T.C4, T.E4, T.G4, T.C5], dur: BAR_DUR * 1.6, v: 0.30 };
          ev.bass = { f: T.C2, dur: BAR_DUR * 1.6, v: 0.44 };
          ev.bell = { f: T.C6, v: 0.34 };   // 最终清澈金钟余韵
        }
        if (s === 6) ev.bell = { f: T.G5, v: 0.20 };
      }
    }
    score[step] = ev;
  }
})();

/* ==========================================================
   2. Web Audio 合成引擎
========================================================== */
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

/* 四拍底鼓（带侧链抽吸） */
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

  // 敲击瞬态
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  const lp = audioCtx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 3200;
  const ng = audioCtx.createGain();
  ng.gain.setValueAtTime(vol * 0.30, time);
  ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.018);
  src.connect(lp); lp.connect(ng); ng.connect(busComp);
  src.start(time); src.stop(time + 0.024);

  // 侧链抽吸
  duckGain.gain.cancelScheduledValues(time);
  duckGain.gain.setValueAtTime(0.24, time);
  duckGain.gain.linearRampToValueAtTime(1.0, time + BEAT_DUR * 0.72);
}

/* 错位 11ms 立体拍手 */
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

/* 八度跳跃锯齿贝斯 */
function playBass(time, freq, dur, vol) {
  const o1 = audioCtx.createOscillator();
  const o2 = audioCtx.createOscillator();
  const flt = audioCtx.createBiquadFilter();
  const g = audioCtx.createGain();
  o1.type = "sawtooth";
  o2.type = "square";
  o1.frequency.setValueAtTime(freq, time);
  o2.frequency.setValueAtTime(freq * 0.5, time);
  flt.type = "lowpass"; flt.Q.value = 5.5;
  flt.frequency.setValueAtTime(Math.min(2600, freq * 16), time);
  flt.frequency.exponentialRampToValueAtTime(Math.max(140, freq * 2.2), time + Math.min(dur, 0.20));
  const g2 = audioCtx.createGain(); g2.gain.value = 0.42;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol * 0.62, time + 0.006);
  g.gain.setValueAtTime(vol * 0.52, time + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.05);
  o1.connect(flt); o2.connect(g2); g2.connect(flt);
  flt.connect(g); g.connect(duckGain);
  o1.start(time); o2.start(time);
  o1.stop(time + dur + 0.08); o2.stop(time + dur + 0.08);
}

/* 双失谐 SuperSaw 宽广和弦 */
function playSaw(time, notes, dur, vol) {
  const flt = audioCtx.createBiquadFilter();
  flt.type = "lowpass"; flt.Q.value = 1.2;
  flt.frequency.setValueAtTime(5200, time);
  flt.frequency.exponentialRampToValueAtTime(1500, time + dur);
  flt.connect(duckGain); flt.connect(hallSend);

  const dets = [-17, -7, 0, 8, 18];
  notes.forEach((f, ni) => {
    dets.forEach((det, di) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, time);
      o.detune.setValueAtTime(det, time);
      const peak = (vol / Math.sqrt(notes.length)) * (ni === 0 ? 0.115 : 0.085);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.012 + di * 0.003);
      g.gain.setValueAtTime(peak * 0.86, time + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      o.connect(g); g.connect(flt);
      o.start(time); o.stop(time + dur + 0.03);
    });
  });
}

/* 晶体琶音 */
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

/* 主旋律 Lead */
function playLead(time, freq, dur, vol) {
  const flt = audioCtx.createBiquadFilter();
  flt.type = "lowpass"; flt.Q.value = 2.4;
  flt.frequency.setValueAtTime(4800, time);
  flt.frequency.exponentialRampToValueAtTime(1700, time + dur);
  flt.connect(busComp); flt.connect(delaySend); flt.connect(hallSend);
  [-9, 9].forEach(det => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(freq, time);
    o.detune.setValueAtTime(det, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol * 0.26, time + 0.012);
    g.gain.setValueAtTime(vol * 0.20, time + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.06);
    o.connect(g); g.connect(flt);
    o.start(time); o.stop(time + dur + 0.09);
  });
}

/* 水晶钟 */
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

/* 竖琴华彩 */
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

/* Sub Boom（Drop 冲击） */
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

/* Riser 扫频 */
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

/* 碎裂音效（Big Drop） */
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

  // 玻璃碎片细碎高频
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

function scheduleStep(step, time) {
  const ev = score[step];
  if (!ev) return;
  if (ev.kick) playKick(time, ev.kick);
  if (ev.clap) playClap(time, ev.clap);
  if (ev.hat) playHat(time, ev.hat, false);
  if (ev.ohat) playHat(time, ev.ohat, true);
  if (ev.snare) playSnare(time, ev.snare);
  if (ev.bass) playBass(time, ev.bass.f, ev.bass.dur, ev.bass.v);
  if (ev.saw) playSaw(time, ev.saw.notes, ev.saw.dur, ev.saw.v);
  if (ev.arp) playArp(time, ev.arp.f, ev.arp.v);
  if (ev.lead) playLead(time, ev.lead.f, ev.lead.dur, ev.lead.v);
  if (ev.bell) playBell(time, ev.bell.f, ev.bell.v);
  if (ev.harp) playHarp(time, ev.harp.scale);
  if (ev.boom) playBoom(time);
  if (ev.riser) playRiser(time, ev.riser.dur, ev.riser.v);
  if (ev.shatter) playShatter(time);
}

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
  const out = { kick: 0, clap: 0, hat: 0, snare: 0, bass: 0, saw: 0, arp: 0, lead: 0, bell: 0, boom: 0 };
  for (let d = 0; d < 5; d++) {
    const idx = cur - d;
    if (idx < 0 || idx >= TOTAL_STEPS) continue;
    const ev = score[idx];
    const age = (sf - idx) * STEP_DUR;
    if (ev.kick) out.kick = Math.max(out.kick, Math.exp(-age * 9));
    if (ev.clap) out.clap = Math.max(out.clap, Math.exp(-age * 12));
    if (ev.hat) out.hat = Math.max(out.hat, Math.exp(-age * 26));
    if (ev.snare) out.snare = Math.max(out.snare, Math.exp(-age * 14));
    if (ev.bass) out.bass = Math.max(out.bass, Math.exp(-age * 10));
    if (ev.saw) out.saw = Math.max(out.saw, Math.exp(-age * 4.2));
    if (ev.arp) out.arp = Math.max(out.arp, Math.exp(-age * 11));
    if (ev.lead) out.lead = Math.max(out.lead, Math.exp(-age * 6));
    if (ev.bell) out.bell = Math.max(out.bell, Math.exp(-age * 3.2));
    if (ev.boom) out.boom = Math.max(out.boom, Math.exp(-age * 2.6));
  }
  return out;
}

/* ==========================================================
   3. 体验曲线心电仪 Canvas 引擎
========================================================== */
const canvas = document.getElementById("curveCanvas");
const ctx = canvas.getContext("2d");
const CW = 1080, CH = 1920;

/* 画布曲线坐标系统 */
const PLOT = { x0: 130, x1: 950, base: 842, amp: 300 };

/* 3D 景深星尘 */
const dust = [];
for (let i = 0; i < 170; i++) {
  dust.push({
    x: Math.random() * CW,
    y: Math.random() * CH,
    z: 0.2 + Math.random() * 0.8,
    ph: Math.random() * Math.PI * 2,
    col: i % 6 === 0 ? "#FF3D71" : (i % 4 === 0 ? "#FFB938" : "#5CE1FF")
  });
}

/* 「中间过程被剪掉」的坠落粒子 */
const pruned = [];
for (let i = 0; i < 150; i++) {
  pruned.push({
    u: 0.14 + Math.random() * 0.70,
    vx: (Math.random() - 0.5) * 260,
    vy: 180 + Math.random() * 520,
    size: 1.4 + Math.random() * 3.2,
    ph: Math.random() * Math.PI * 2,
    col: i % 3 === 0 ? "#FFB938" : (i % 5 === 0 ? "#FF3D71" : "#5CE1FF")
  });
}

/* Big Drop 碎片 */
const shards = [];
for (let i = 0; i < 190; i++) {
  const ang = Math.random() * Math.PI * 2;
  const spd = 240 + Math.random() * 880;
  shards.push({
    u: Math.random(),
    ang, spd,
    size: 2 + Math.random() * 5.5,
    rot: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 14,
    col: i % 3 === 0 ? "#FFB938" : (i % 4 === 0 ? "#FF3D71" : "#5CE1FF")
  });
}

const shockwaves = [];
function spawnShock(x, y, col, maxR, w) {
  shockwaves.push({ x, y, r: 24, maxR: maxR || 760, col, w: w || 6, alpha: 0.94 });
}

/* 由 GSAP 时间轴确定性插值的世界状态 */
const world = {
  cy: 760,
  dustAlpha: 0.55,
  gridAlpha: 0,
  coldMix: 1,          // 1 = 冷调冰蓝背景, 0 = 暖调琥珀背景
  spectrum: 0,

  // Act 1 钩子曲线
  hookAlpha: 0,
  hookDraw: 0,
  hookPeak: 0,
  hookEnd: 0,

  // Act 2 双试验曲线
  trialAlpha: 0,
  trialDraw: 0,
  trialPick: 0,        // 0 = 中性, 1 = B 被选中（A 变暗）
  trialEndGlow: 0,

  // Act 3 原理：中间被剪掉，只剩 PEAK / END
  pruneAlpha: 0,
  prune: 0,
  nodePeak: 0,
  nodeEnd: 0,
  linkAlpha: 0,

  // Act 4 陷阱：结尾反复坠落
  trapAlpha: 0,
  trapLevel: 0,        // 0..4
  trapSlam: 0,

  // Act 5 破局：炸裂 → 重新设计
  shatter: 0,
  designAlpha: 0,
  designDraw: 0,
  lockPeak: 0,
  lockEnd: 0,

  // Act 6 终章
  finaleAlpha: 0,
  flash: 0
};

/* ---------- 曲线形状函数（v ∈ [-1, 1]，正值向上） ---------- */
function shapeHook(u) {
  const base = 0.10 + 0.06 * Math.sin(u * 9.0);
  const peak = 0.98 * Math.exp(-Math.pow((u - 0.63) / 0.055, 2));
  const dip = -0.18 * Math.exp(-Math.pow((u - 0.80) / 0.06, 2));
  const end = 0.34 * Math.exp(-Math.pow((u - 1.0) / 0.10, 2));
  return base + peak + dip + end;
}
function shapeTrialA(u) {
  // 60 秒全程 14℃：恒定高痛
  return 0.80 + 0.05 * Math.sin(u * 14.0);
}
function shapeTrialB(u) {
  // 90 秒：前 2/3 恒定高痛，最后 1/3 降到 15℃（略好受）
  const k = 0.667;
  if (u < k) return 0.80 + 0.05 * Math.sin(u * 21.0);
  const w = (u - k) / (1 - k);
  const ease = 1 - Math.pow(1 - w, 2.2);
  return 0.80 - 0.42 * ease + 0.03 * Math.sin(u * 30.0);
}
function shapeDesign(u) {
  // 主动设计：高峰被放大并前移，结尾被托高
  const base = 0.30 + 0.10 * Math.sin(u * 6.5);
  const peak = 0.60 * Math.exp(-Math.pow((u - 0.46) / 0.085, 2));
  const end = 0.52 * Math.exp(-Math.pow((u - 1.0) / 0.16, 2));
  return base + peak + end;
}
function shapeTrap(u, level) {
  // 4 个陷阱：体验整体不错，但结尾每中一次就往下砸
  const base = 0.22 + 0.26 * Math.exp(-Math.pow((u - 0.42) / 0.20, 2));
  const crash = -0.20 * level * Math.exp(-Math.pow((u - 1.0) / 0.085, 2));
  const slope = -0.07 * level * Math.max(0, (u - 0.72) / 0.28);
  return base + crash + slope;
}

function curveY(v) { return PLOT.base - v * PLOT.amp; }
function curveX(u) { return PLOT.x0 + u * (PLOT.x1 - PLOT.x0); }

/* 绘制一条发光曲线 */
function strokeCurve(fn, progress, opts) {
  if (progress <= 0.001) return;
  const N = 240;
  const end = Math.min(1, progress);
  const x1 = curveX(end);

  const grad = ctx.createLinearGradient(PLOT.x0, 0, PLOT.x1, 0);
  (opts.stops || [["#5CE1FF", 0], ["#FFB938", 1]]).forEach(([c, p]) => grad.addColorStop(p, c));

  // 面积填充
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(curveX(0), PLOT.base + 24);
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * end;
    ctx.lineTo(curveX(u), curveY(fn(u)));
  }
  ctx.lineTo(x1, PLOT.base + 24);
  ctx.closePath();
  const ag = ctx.createLinearGradient(0, PLOT.base - PLOT.amp, 0, PLOT.base + 24);
  ag.addColorStop(0, opts.fillTop || "rgba(92,225,255,0.20)");
  ag.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = ag;
  ctx.globalAlpha = opts.alpha === undefined ? 1 : opts.alpha;
  ctx.fill();
  ctx.restore();

  // 外发光
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = (opts.alpha === undefined ? 1 : opts.alpha) * 0.55;
  ctx.strokeStyle = grad;
  ctx.lineWidth = (opts.width || 5) * 3.4;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.shadowColor = opts.glow || "#5CE1FF";
  ctx.shadowBlur = 34;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * end;
    const x = curveX(u), y = curveY(fn(u));
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // 核心亮线
  ctx.save();
  ctx.globalAlpha = opts.alpha === undefined ? 1 : opts.alpha;
  ctx.strokeStyle = grad;
  ctx.lineWidth = opts.width || 5;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.shadowColor = opts.glow || "#5CE1FF";
  ctx.shadowBlur = 16;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * end;
    const x = curveX(u), y = curveY(fn(u));
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // 白色高光芯
  ctx.globalAlpha = (opts.alpha === undefined ? 1 : opts.alpha) * 0.7;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = (opts.width || 5) * 0.32;
  ctx.shadowBlur = 0;
  ctx.stroke();
  ctx.restore();

  // 读头光点
  if (progress < 0.999) {
    const hy = curveY(fn(end));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const hg = ctx.createRadialGradient(x1, hy, 2, x1, hy, 40);
    hg.addColorStop(0, "#FFFFFF");
    hg.addColorStop(0.35, opts.glow || "#5CE1FF");
    hg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(x1, hy, 40, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/* 峰 / 终 标记 */
function drawAnchor(u, v, pop, label, col, sub) {
  if (pop <= 0.001) return;
  const x = curveX(u), y = curveY(v);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = Math.min(1, pop);

  // 竖向定位虚线
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, PLOT.base + 26);
  ctx.stroke();
  ctx.setLineDash([]);

  // 光晕
  const g = ctx.createRadialGradient(x, y, 2, x, y, 70 * pop);
  g.addColorStop(0, "#FFFFFF");
  g.addColorStop(0.3, col);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 70 * pop, 0, Math.PI * 2); ctx.fill();

  // 菱形锚点
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  const r = 13 * pop;
  ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke();

  // 标签（单行；靠近右边界时右对齐，避免溢出画面）
  const right = u > 0.9;
  ctx.font = '900 30px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.textAlign = right ? "right" : "center";
  ctx.fillStyle = col;
  ctx.shadowColor = col; ctx.shadowBlur = 18;
  ctx.fillText(sub ? `${label} · ${sub}` : label, right ? x + 36 : x, y - 34 - 8 * pop);
  ctx.restore();
}

/* 示波器网格 */
function drawGrid(alpha, t, warm, labelAlpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = warm ? "rgba(255,185,56,0.16)" : "rgba(92,225,255,0.16)";
  ctx.lineWidth = 1.5;
  for (let i = -3; i <= 4; i++) {
    const y = PLOT.base - i * (PLOT.amp / 3.2);
    ctx.beginPath(); ctx.moveTo(PLOT.x0 - 20, y); ctx.lineTo(PLOT.x1 + 20, y); ctx.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    const x = curveX(i / 8);
    ctx.beginPath(); ctx.moveTo(x, PLOT.base - PLOT.amp - 26); ctx.lineTo(x, PLOT.base + 26); ctx.stroke();
  }
  // 基线
  ctx.strokeStyle = warm ? "rgba(255,185,56,0.42)" : "rgba(92,225,255,0.42)";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(PLOT.x0 - 30, PLOT.base + 24); ctx.lineTo(PLOT.x1 + 30, PLOT.base + 24); ctx.stroke();

  // 时间刻度标签（TIME 放左下、INTENSITY 放右上，避开右侧 END 锚点；频谱环亮起时自动淡出）
  ctx.globalAlpha = alpha * (labelAlpha === undefined ? 1 : labelAlpha);
  ctx.font = '700 20px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.fillStyle = warm ? "rgba(255,185,56,0.62)" : "rgba(92,225,255,0.62)";
  ctx.textAlign = "left";
  ctx.fillText("TIME →", PLOT.x0 - 22, PLOT.base + 62);
  ctx.textAlign = "right";
  ctx.fillText("INTENSITY ↑", PLOT.x1 + 22, PLOT.base - PLOT.amp - 56);
  ctx.restore();
}

/* 64 根径向频谱柱（椭圆环：横向更宽，纵向避开上下文案区） */
function drawSpectrum(cx, cy, alpha, p, warm) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const RX = 340, RY = 195;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 - Math.PI / 2;
    const wave = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.62 + p.arp * 3.0));
    const len = (16 + wave * 70 * (0.45 + p.kick * 0.75 + p.saw * 0.45)) * alpha;
    const ca = Math.cos(a), sa = Math.sin(a);
    const x0 = cx + ca * RX, y0 = cy + sa * RY;
    const x1 = cx + ca * (RX + len), y1 = cy + sa * (RY + len);
    ctx.strokeStyle = warm ? (i % 2 === 0 ? "#FFB938" : "#3DFFB0") : (i % 2 === 0 ? "#5CE1FF" : "#FF3D71");
    ctx.globalAlpha = alpha * (0.35 + 0.55 * wave);
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  ctx.restore();
}

let lastStepFired = -1;

function renderFrame(t) {
  const p = getPulses(t);
  const stepIdx = Math.floor(t / STEP_DUR);
  const barIdx = Math.floor(stepIdx / 16);
  const beatIdx = Math.floor(stepIdx / 4) % 4;

  // 4 拍呼吸节拍灯
  for (let i = 0; i < 4; i++) {
    const el = document.getElementById("bd" + i);
    if (!el) continue;
    const on = isPlaying && i === beatIdx;
    el.classList.toggle("on", on);
    el.classList.toggle("down", on && i === 0);
  }

  document.getElementById("tc").textContent = t >= 60 ? "01:00.0 / 01:00.0" : `00:${t.toFixed(1).padStart(4, "0")} / 01:00.0`;

  // 关键卡点发射光学冲击波（step = t / 0.1171875）
  if (stepIdx !== lastStepFired && isPlaying) {
    lastStepFired = stepIdx;
    const cy = world.cy;
    if (stepIdx === 4)   spawnShock(curveX(0.63), curveY(shapeHook(0.63)), "#FF3D71", 640, 6);   // 0.47s「多痛了 30 秒」
    if (stepIdx === 32)  spawnShock(CW * 0.5, cy, "#FFB938", 700, 5);                               // 3.75s Act1 底部横幅
    if (stepIdx === 64)  spawnShock(CW * 0.5, cy, "#5CE1FF", 620, 5);                               // 7.50s Act2 登场
    if (stepIdx === 68)  spawnShock(CW * 0.5, cy, "#5CE1FF", 660, 6);                               // 7.97s「冷水实验」
    if (stepIdx === 128) {                                                                          // 15.0s 69% 反转揭晓
      spawnShock(curveX(1.0), curveY(shapeTrialB(1.0)) + 96, "#FFB938", 820, 8);
      spawnShock(CW * 0.5, cy, "#FF3D71", 640, 5);
    }
    if (stepIdx === 160) {                                                                          // 18.75s DROP #1
      spawnShock(CW * 0.5, cy, "#FFFFFF", 980, 9);
      spawnShock(CW * 0.5, cy, "#5CE1FF", 820, 7);
    }
    if (stepIdx === 164) spawnShock(CW * 0.5, cy, "#FFB938", 700, 5);                               // 19.22s「峰终定律」
    if (stepIdx === 208) spawnShock(CW * 0.5, cy, "#5CE1FF", 800, 7);                               // 24.38s 数据碑
    if (stepIdx >= 256 && stepIdx <= 304 && (stepIdx - 256) % 16 === 0) {                           // 4 个陷阱
      const lvl = (stepIdx - 256) / 16 + 1;
      spawnShock(curveX(1.0), curveY(0.22 - 0.27 * lvl) - 90, "#FF3D71", 640, 6);
      spawnShock(CW * 0.5, cy, "#FF3D71", 560, 4);
    }
    if (stepIdx === 348) spawnShock(curveX(1.0), curveY(-0.86) - 90, "#FFFFFF", 760, 8);            // 40.78s 骤停水晶钟
    if (stepIdx === 352) {                                                                          // 41.25s BIG DROP 三连虹彩
      spawnShock(CW * 0.5, cy, "#FFFFFF", 1040, 11);
      spawnShock(CW * 0.5, cy, "#3DFFB0", 880, 8);
      spawnShock(CW * 0.5, cy, "#FFB938", 720, 6);
    }
    if (stepIdx === 356) spawnShock(CW * 0.5, cy, "#3DFFB0", 680, 5);                               // 41.72s「主动设计」
    if (stepIdx === 400) spawnShock(CW * 0.5, cy, "#FFB938", 900, 8);                               // 46.88s 法则 2
    if (stepIdx === 448) spawnShock(CW * 0.5, cy, "#5CE1FF", 940, 7);                               // 52.50s 终章
  }

  const energy = Math.min(1, p.kick * 0.55 + p.saw * 0.45 + p.bell * 0.4 + p.arp * 0.25);
  const cx = CW * 0.5;
  const cy = world.cy;
  const warm = world.coldMix < 0.5;

  // 0. 先整幅铺满不透明底色（径向渐变外圈是半透明的，不清屏会透出上一幕残影）
  ctx.fillStyle = "#05060D";
  ctx.fillRect(0, 0, CW, CH);

  ctx.save();
  const camZoom = 1 + energy * 0.016;
  ctx.translate(cx, cy);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-cx, -cy);

  // 1. 背景：冷调冰蓝 → 暖调琥珀
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 1300);
  const m = world.coldMix;
  const mix = (a, b) => a + (b - a) * (1 - m);
  bg.addColorStop(0, `rgba(${Math.round(mix(10, 58))}, ${Math.round(mix(40, 38))}, ${Math.round(mix(74, 14))}, ${0.72 + energy * 0.25})`);
  bg.addColorStop(0.5, `rgba(${Math.round(mix(12, 30))}, ${Math.round(mix(20, 22))}, ${Math.round(mix(24, 12))}, 0.55)`);
  bg.addColorStop(1, "#05060D");
  ctx.fillStyle = bg;
  ctx.fillRect(-40, -40, CW + 80, CH + 80);

  // 2. 景深星尘
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < dust.length; i++) {
    const d = dust[i];
    const y = (d.y - t * 22 * d.z + 4000) % CH;
    const x = d.x + Math.sin(t * 0.6 + d.ph) * 12 * d.z;
    const a = (0.20 + 0.50 * Math.abs(Math.sin(t * 1.3 + d.ph))) * d.z * world.dustAlpha * (0.6 + energy * 0.5);
    ctx.fillStyle = warm && i % 3 === 0 ? "#FFB938" : d.col;
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x, y, (0.8 + d.z * 2.4) * (1 + p.arp * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. 径向频谱柱
  drawSpectrum(cx, cy, world.spectrum, p, warm);

  // 4. 示波器网格
  drawGrid(world.gridAlpha, t, warm, 1 - world.spectrum * 0.9);

  /* ---------- ACT 1：钩子曲线 ---------- */
  if (world.hookAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = world.hookAlpha;
    strokeCurve(shapeHook, world.hookDraw, {
      alpha: world.hookAlpha,
      width: 5,
      glow: "#5CE1FF",
      stops: [["#5CE1FF", 0], ["#FF3D71", 0.6], ["#FFB938", 1]],
      fillTop: "rgba(255,61,113,0.16)"
    });
    if (world.hookDraw > 0.66) drawAnchor(0.63, shapeHook(0.63), world.hookPeak, "PEAK", "#FF3D71", "峰");
    if (world.hookDraw > 0.97) drawAnchor(1.0, shapeHook(1.0), world.hookEnd, "END", "#FFB938", "终");
    ctx.restore();
  }

  /* ---------- ACT 2：双试验曲线 ---------- */
  if (world.trialAlpha > 0.01) {
    ctx.save();
    const pk = world.trialPick;
    // A 曲线（60 秒）
    const aAlpha = world.trialAlpha * (1 - pk * 0.62);
    ctx.save();
    ctx.globalAlpha = aAlpha;
    ctx.translate(0, -52);
    strokeCurve(shapeTrialA, world.trialDraw * 0.667, {
      alpha: aAlpha, width: 4.5, glow: "#5CE1FF",
      stops: [["#5CE1FF", 0], ["#5CE1FF", 1]],
      fillTop: "rgba(92,225,255,0.16)"
    });
    ctx.restore();
    // B 曲线（90 秒）
    const bAlpha = world.trialAlpha;
    ctx.save();
    ctx.globalAlpha = bAlpha;
    ctx.translate(0, 96);
    strokeCurve(shapeTrialB, world.trialDraw, {
      alpha: bAlpha, width: 5.5, glow: pk > 0.5 ? "#FFB938" : "#5CE1FF",
      stops: [["#5CE1FF", 0], ["#5CE1FF", 0.66], ["#FFB938", 0.80], ["#FFB938", 1]],
      fillTop: "rgba(255,185,56,0.18)"
    });
    // B 的终点（15℃ 温水）发光
    if (world.trialDraw > 0.98) {
      const ex = curveX(1.0), ey = curveY(shapeTrialB(1.0));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(ex, ey, 2, ex, ey, 60 + world.trialEndGlow * 60);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(0.3, "#FFB938");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = bAlpha * (0.6 + world.trialEndGlow * 0.4);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ex, ey, 60 + world.trialEndGlow * 60, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 标签（放在各自曲线下方左端，避开左上角 INTENSITY）
    ctx.font = '900 26px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.textAlign = "left";
    ctx.globalAlpha = world.trialAlpha * (1 - pk * 0.62);
    ctx.fillStyle = "#5CE1FF";
    ctx.fillText("A · 60s · 14℃", curveX(0.0) + 6, curveY(0.80) - 52 + 42);
    ctx.globalAlpha = world.trialAlpha;
    ctx.fillStyle = "#FFB938";
    ctx.fillText("B · 90s · 14℃ → 15℃", curveX(0.0) + 6, curveY(0.80) + 96 + 42);
    ctx.restore();
  }

  /* ---------- ACT 3：中间被剪掉，只剩 PEAK + END ---------- */
  if (world.pruneAlpha > 0.01) {
    ctx.save();
    const pa = world.pruneAlpha;
    const pr = world.prune;

    // 坠落粒子
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < pruned.length; i++) {
      const pt = pruned[i];
      const x = curveX(pt.u) + pt.vx * pr * pr;
      const y = curveY(shapeHook(pt.u)) + pt.vy * pr * pr;
      const a = pa * (1 - pr) * (0.5 + 0.5 * Math.sin(t * 5 + pt.ph));
      if (a <= 0.01) continue;
      ctx.fillStyle = pt.col;
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(x, y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 中段曲线（随 prune 淡出）
    if (pr < 0.98) {
      strokeCurve(shapeHook, 1, {
        alpha: pa * (1 - pr * 0.92), width: 5, glow: "#5CE1FF",
        stops: [["#5CE1FF", 0], ["#FF3D71", 0.6], ["#FFB938", 1]],
        fillTop: "rgba(92,225,255,0.12)"
      });
    }

    // PEAK ↔ END 连线
    if (world.linkAlpha > 0.01) {
      const px = curveX(0.63), py = curveY(shapeHook(0.63));
      const ex = curveX(1.0), ey = curveY(shapeHook(1.0));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = pa * world.linkAlpha;
      const lg = ctx.createLinearGradient(px, py, ex, ey);
      lg.addColorStop(0, "#FF3D71");
      lg.addColorStop(1, "#FFB938");
      ctx.strokeStyle = lg;
      ctx.lineWidth = 6;
      ctx.shadowColor = "#FFB938";
      ctx.shadowBlur = 28;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.restore();
    }

    drawAnchor(0.63, shapeHook(0.63), pa * world.nodePeak, "PEAK", "#FF3D71", "峰");
    drawAnchor(1.0, shapeHook(1.0), pa * world.nodeEnd, "END", "#FFB938", "终");
    ctx.restore();
  }

  /* ---------- ACT 4：陷阱 —— 结尾反复坠落 ---------- */
  if (world.trapAlpha > 0.01) {
    ctx.save();
    const ta = world.trapAlpha;
    const lvl = world.trapLevel;
    const shake = world.trapSlam * 10;
    ctx.translate(Math.sin(t * 70) * shake, Math.cos(t * 55) * shake - 90);
    strokeCurve(u => shapeTrap(u, lvl), 1, {
      alpha: ta, width: 5.5, glow: "#FF3D71",
      stops: [["#5CE1FF", 0], ["#FFB938", 0.55], ["#FF3D71", 1]],
      fillTop: "rgba(255,61,113,0.18)"
    });
    const ev = shapeTrap(1.0, lvl);
    drawAnchor(1.0, ev, ta * Math.min(1, 0.35 + lvl * 0.22), "END", "#FF3D71", "终 · 崩");
    // 峰值仍在高位
    drawAnchor(0.42, shapeTrap(0.42, lvl), ta * 0.55, "PEAK", "#FFB938", null);
    ctx.restore();
  }

  /* ---------- ACT 5：炸裂 → 主动设计 ---------- */
  if (world.shatter > 0.01 && world.shatter < 0.999) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const sh = world.shatter;
    for (let i = 0; i < shards.length; i++) {
      const sd = shards[i];
      const bx = curveX(sd.u), by = curveY(shapeHook(sd.u));
      const dist = sd.spd * (1 - Math.pow(1 - sh, 3));
      const x = bx + Math.cos(sd.ang) * dist;
      const y = by + Math.sin(sd.ang) * dist;
      const a = (1 - sh) * 0.95;
      ctx.globalAlpha = a;
      ctx.fillStyle = sd.col;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(sd.rot + sd.spin * sh);
      ctx.fillRect(-sd.size, -sd.size * 0.42, sd.size * 2, sd.size * 0.84);
      ctx.restore();
    }
    ctx.restore();
  }

  if (world.designAlpha > 0.01) {
    ctx.save();
    strokeCurve(shapeDesign, world.designDraw, {
      alpha: world.designAlpha, width: 6, glow: "#3DFFB0",
      stops: [["#3DFFB0", 0], ["#FFFFFF", 0.42], ["#FFB938", 1]],
      fillTop: "rgba(61,255,176,0.20)"
    });
    if (world.designDraw > 0.50) {
      const x = curveX(0.46), y = curveY(shapeDesign(0.46));
      drawLock(x, y, world.lockPeak, "#FF3D71", "PEAK · 造峰");
    }
    if (world.designDraw > 0.98) {
      const x = curveX(1.0), y = curveY(shapeDesign(1.0));
      drawLock(x, y, world.lockEnd, "#FFB938", "END · 守终");
    }
    ctx.restore();
  }

  /* ---------- ACT 6：终章光环 ---------- */
  if (world.finaleAlpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = world.finaleAlpha * 0.42;
    const r = 390 * (1 + Math.sin(t * 1.5) * 0.016);
    const fg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    fg.addColorStop(0, "#FFB938");
    fg.addColorStop(0.5, "#FFFFFF");
    fg.addColorStop(1, "#5CE1FF");
    ctx.strokeStyle = fg;
    ctx.lineWidth = 5;
    ctx.shadowColor = "#5CE1FF";
    ctx.shadowBlur = 36;
    ctx.beginPath(); ctx.arc(cx, cy - 40, r, 0, Math.PI * 2); ctx.stroke();

    ctx.globalAlpha = world.finaleAlpha * 0.16;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy - 40, r * 1.24, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 5. 光学冲击波
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.r += 27;
    sw.alpha *= 0.90;
    if (sw.alpha < 0.015 || sw.r > sw.maxR) { shockwaves.splice(i, 1); continue; }
    ctx.strokeStyle = sw.col;
    ctx.globalAlpha = sw.alpha;
    ctx.lineWidth = sw.w;
    ctx.shadowColor = sw.col;
    ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  ctx.restore(); // 结束微呼吸缩放

  // 6. Drop 瞬态高光闪屏
  if (world.flash > 0.005) {
    const fg = ctx.createRadialGradient(cx, cy, 20, cx, cy, 1160);
    fg.addColorStop(0, `rgba(255, 255, 255, ${world.flash * 0.72})`);
    fg.addColorStop(0.5, `rgba(92, 225, 255, ${world.flash * 0.26})`);
    fg.addColorStop(1, "rgba(255, 185, 56, 0)");
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, CW, CH);
  }
}

/* 锁定环（Act 5：峰与终被主动锁住） */
function drawLock(x, y, pop, col, label) {
  if (pop <= 0.001) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = Math.min(1, pop);
  const g = ctx.createRadialGradient(x, y, 2, x, y, 78 * pop);
  g.addColorStop(0, "#FFFFFF");
  g.addColorStop(0.3, col);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 78 * pop, 0, Math.PI * 2); ctx.fill();

  // 双层锁环
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.shadowColor = col; ctx.shadowBlur = 22;
  ctx.beginPath(); ctx.arc(x, y, 34 * pop, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 50 * pop, 0, Math.PI * 2); ctx.stroke();

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath(); ctx.arc(x, y, 10 * pop, 0, Math.PI * 2); ctx.fill();

  ctx.font = '900 28px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.textAlign = "center";
  ctx.fillStyle = col;
  ctx.shadowColor = col; ctx.shadowBlur = 16;
  ctx.fillText(label, x, y - 56);
  ctx.restore();
}

/* ==========================================================
   4. 60 秒 128 BPM (32 Bars) 主时间轴
========================================================== */
const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
const b = n => n * BAR_DUR;

/* 重点印章墨色：扫光前保持白色（暗底可读），扫光后翻成深色压在荧光底上 */
const INK = { "hl-ice": "#05070D", "hl-amber": "#05070D", "hl-mint": "#05070D", "hl-peak": "#FFFFFF" };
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

tl.to("#progressFill", { width: "100%", duration: TOTAL_DUR, ease: "none" }, 0);

/* ---------- ACT 1 · Bars 0-3 (0 - 7.5s) ---------- */
tl.to(world, { hookAlpha: 1, gridAlpha: 1, duration: 0.6 }, b(0))
  .to(world, { hookDraw: 1, duration: 1.5, ease: "power2.inOut" }, b(0))
  .set("#c1", { opacity: 1 }, b(0))
  .from("#c1 .kicker", { y: 18, opacity: 0, duration: 0.4 }, b(0))
  .from(".c1-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(0));
punchHighlight("#hl1", b(0) + BEAT_DUR);
tl.to(world, { hookPeak: 1, duration: 0.4, ease: "back.out(2.4)" }, b(0) + BEAT_DUR * 2)
  .to(world, { hookEnd: 1, duration: 0.4, ease: "back.out(2.4)" }, b(1));

tl.fromTo("#c1b", { opacity: 0, y: 28, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.5 }, b(2));
sweepUnderline("#ul1", b(2) + BEAT_DUR);

tl.to(["#c1", "#c1b"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(4) - 0.38)
  .to(world, { hookAlpha: 0, gridAlpha: 0, hookPeak: 0, hookEnd: 0, duration: 0.35, ease: "power2.in" }, b(4) - 0.36);

/* ---------- ACT 2 · Bars 4-9 (7.5 - 18.75s) ---------- */
tl.to(world, { trialAlpha: 1, gridAlpha: 0.9, duration: 0.5 }, b(4))
  .to(world, { trialDraw: 1, duration: 2.2, ease: "power1.inOut" }, b(4))
  .set("#c2", { opacity: 1 }, b(4))
  .set("#c2b1", { opacity: 1 }, b(4))
  .from("#c2 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(4))
  .from(".c2-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(4));
punchHighlight("#hl2", b(4) + BEAT_DUR);

tl.to("#trialA", { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, b(4) + BEAT_DUR * 2)
  .to("#trialB", { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, b(5));

// Bar 8 (15.0s)：69% 反转揭晓
const sObj = { pct: 0 };
tl.to("#c2b1", { opacity: 0, y: -16, duration: 0.30, ease: "power2.in" }, b(8) - 0.34)
  .to(world, { trialPick: 1, trialEndGlow: 1, duration: 0.8, ease: "back.out(1.6)" }, b(8))
  .fromTo("#c2b2", { opacity: 0, y: 30, scale: 0.90 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.5)" }, b(8))
  .to(sObj, {
    pct: 69, duration: 0.95, ease: "expo.out",
    onUpdate: () => { document.getElementById("stat69").textContent = Math.round(sObj.pct) + "%"; }
  }, b(8))
  .to(world, { trialAlpha: 0, gridAlpha: 0, duration: 0.35, ease: "power2.in" }, b(10) - 0.38)
  .to(["#c2", "#c2b2"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(10) - 0.38);

/* ---------- ACT 3 · Bars 10-15 (18.75 - 30s) DROP #1 ---------- */
tl.fromTo(world, { flash: 0.78 }, { flash: 0, duration: 0.55 }, b(10))
  .to(world, { pruneAlpha: 1, gridAlpha: 1, spectrum: 1, duration: 0.5 }, b(10))
  .to(world, { nodePeak: 1, nodeEnd: 1, duration: 0.4, ease: "back.out(2.2)" }, b(10) + BEAT_DUR)
  .set("#c3", { opacity: 1 }, b(10))
  .from("#c3 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(10))
  .from(".c3-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(10));
punchHighlight("#hl3", b(10) + BEAT_DUR);

// 重点 1 (Bar 11)：公式宣言 —— 中间过程被剪掉
tl.fromTo("#c3b1", { opacity: 0, y: 26, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.48 }, b(11))
  .to(world, { prune: 1, duration: 1.6, ease: "power2.inOut" }, b(11) + BEAT_DUR)
  .to(world, { linkAlpha: 1, duration: 0.5 }, b(12));

// 重点 2 (Bar 13)：154 名结肠镜患者数据碑
tl.to("#c3b1", { opacity: 0, y: -16, duration: 0.3, ease: "power2.in" }, b(13) - 0.34)
  .fromTo("#c3b2", { opacity: 0, y: 26, scale: 0.93 }, { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: "back.out(1.4)" }, b(13))
  .to(world, { spectrum: 0.55, duration: 0.6 }, b(13))
  .to(["#c3", "#c3b2"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(16) - 0.38)
  .to(world, { pruneAlpha: 0, gridAlpha: 0, spectrum: 0, duration: 0.35, ease: "power2.in" }, b(16) - 0.36);

/* ---------- ACT 4 · Bars 16-21 (30 - 41.25s) ---------- */
tl.to(world, { trapAlpha: 1, gridAlpha: 1, duration: 0.45 }, b(16))
  .set("#c4", { opacity: 1 }, b(16))
  .set("#c4b", { opacity: 1 }, b(16))
  .from("#c4 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(16))
  .from(".c4-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(16));
punchHighlight("#hl4", b(16) + BEAT_DUR);

// 4 条陷阱条踩 Bars 16 / 17 / 18 / 19 第一拍弹入
for (let i = 0; i < 4; i++) {
  tl.to("#tr" + (i + 1), { opacity: 1, x: 0, rotation: 0, duration: 0.42, ease: "back.out(1.7)" }, b(16 + i))
    .fromTo(world, { trapSlam: 1 }, { trapSlam: 0, duration: 0.5, ease: "power2.out" }, b(16 + i))
    .to(world, { trapLevel: i + 1, duration: 0.28, ease: "back.out(2.0)" }, b(16 + i));
}

// Bars 20-21：极速蓄力 → 40.78s 全场骤停（画面冻结定格，直到 Drop 炸裂）
tl.to(world, { trapLevel: 4.6, duration: BAR_DUR * 1.7, ease: "power2.in" }, b(20))
  .to(["#c4", "#c4b"], { opacity: 0, scale: 0.92, duration: 0.16, ease: "power2.in" }, b(22) - 0.16)
  .to(world, { trapAlpha: 0, gridAlpha: 0, duration: 0.16, ease: "power2.in" }, b(22) - 0.16);

/* ---------- ACT 5 · Bars 22-27 (41.25 - 52.5s) BIG DROP ---------- */
tl.fromTo(world, { flash: 1.0 }, { flash: 0.0, duration: 0.5, ease: "power2.out" }, b(22))
  .to(world, { shatter: 1, duration: 1.5, ease: "power2.out" }, b(22))
  .to(world, { coldMix: 0, spectrum: 1, gridAlpha: 1, duration: 0.5 }, b(22))
  .to(world, { designAlpha: 1, duration: 0.3 }, b(22) + BEAT_DUR)
  .to(world, { designDraw: 1, duration: 1.5, ease: "power2.inOut" }, b(22) + BEAT_DUR)
  .set("#c5", { opacity: 1 }, b(22))
  .from("#c5 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(22))
  .from(".c5-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(22));
punchHighlight("#hl5", b(22) + BEAT_DUR);
tl.to(world, { lockPeak: 1, duration: 0.4, ease: "back.out(2.4)" }, b(22) + BEAT_DUR * 3)
  .to(world, { lockEnd: 1, duration: 0.4, ease: "back.out(2.4)" }, b(23) + BEAT_DUR);

// 法则 1 (Bar 23)
tl.fromTo("#c5b1", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.4)" }, b(23))
  // 法则 2 (Bar 25 | 46.875s)
  .to("#c5b1", { opacity: 0, y: -16, duration: 0.32, ease: "power2.in" }, b(25) - 0.34)
  .fromTo(world, { flash: 0.6 }, { flash: 0, duration: 0.5 }, b(25))
  .fromTo("#c5b2", { opacity: 0, y: 30, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.4)" }, b(25));

tl.to(world, { designAlpha: 0, spectrum: 0, gridAlpha: 0, duration: 0.45, ease: "power2.in" }, b(28) - 0.48)
  .to(["#c5", "#c5b2"], { opacity: 0, y: -18, duration: 0.42, ease: "power2.in" }, b(28) - 0.44);

/* ---------- ACT 6 · Bars 28-31 (52.5 - 60s) 终章 ---------- */
tl.fromTo(world, { flash: 0.65 }, { flash: 0, duration: 0.75 }, b(28))
  .to(world, { finaleAlpha: 1, duration: 1.1 }, b(28))
  .set("#c6", { opacity: 1 }, b(28))
  .from(".c6-m", { yPercent: 115, duration: 0.9, stagger: BEAT_DUR * 1.4 }, b(28));
punchHighlight("#hl6", b(29));

tl.from("#c6line", { scaleX: 0, opacity: 0, duration: 0.85 }, b(29) + BEAT_DUR)
  .from("#c6badge", { y: 18, opacity: 0, duration: 0.85 }, b(29) + BEAT_DUR * 2);

/* ==========================================================
   5. 音频硬件时钟直驱主循环（零漂移铁律）
========================================================== */
let manualRender = false;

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
  tl.time(currentT);
  renderFrame(currentT);
}

/* ==========================================================
   6. 交互控制与状态彻底重置
========================================================== */
function resetAll() {
  if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
  shockwaves.length = 0;
  lastStepFired = -1;
  pausedAt = 0;
  nextStep = 0;
  sObj.pct = 0;
  document.getElementById("stat69").textContent = "0%";
  ["#hl1", "#hl2", "#hl3", "#hl4", "#hl5", "#hl6"].forEach(s => {
    const el = document.querySelector(s);
    if (el) el.style.setProperty("--sweep", "0");
  });
  ["#ul1"].forEach(s => {
    const el = document.querySelector(s);
    if (el) el.style.setProperty("--ul", "0");
  });
  Object.assign(world, {
    cy: 760, dustAlpha: 0.55, gridAlpha: 0, coldMix: 1, spectrum: 0,
    hookAlpha: 0, hookDraw: 0, hookPeak: 0, hookEnd: 0,
    trialAlpha: 0, trialDraw: 0, trialPick: 0, trialEndGlow: 0,
    pruneAlpha: 0, prune: 0, nodePeak: 0, nodeEnd: 0, linkAlpha: 0,
    trapAlpha: 0, trapLevel: 0, trapSlam: 0,
    shatter: 0, designAlpha: 0, designDraw: 0, lockPeak: 0, lockEnd: 0,
    finaleAlpha: 0, flash: 0
  });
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

/* ==========================================================
   7. 确定性逐帧渲染 API（供后续导出 MP4 使用）
========================================================== */
window.__renderAt = function (t) {
  manualRender = true;
  isPlaying = true;
  document.getElementById("startOverlay").style.display = "none";
  tl.time(t);
  renderFrame(t);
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
mainLoop();

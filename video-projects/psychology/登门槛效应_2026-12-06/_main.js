/* =====================================================================
   登门槛效应 · THE FOOT-IN-THE-DOOR EFFECT
   132 BPM · 33 Bars · 528 Steps = 精准 60.000s
   编曲配方 #3：机械铅字 × Funky 键琴
     机械打字机铅字敲击 + 锋利 Clavinet 切分拨弦 + Moog 模拟贝斯 + 换行铃留白
     Act 1-4：F# 小调 funky → Act 5-6：A 大调
===================================================================== */
const BPM = 132;
const BEAT_DUR = 60 / BPM;
const STEP_DUR = BEAT_DUR / 4;
const BAR_DUR = BEAT_DUR * 4;
const TOTAL_BARS = 33;
const TOTAL_STEPS = TOTAL_BARS * 16;
const TOTAL_DUR = 60.0;

//@@CORE_HEAD@@

/* ---------- 音高表 ---------- */
const TONES = {
  Fs1: 46.25, A1: 55.00, B1: 61.74, Cs2: 69.30, D2: 73.42, E2: 82.41, Fs2: 92.50, A2: 110.00,
  Fs3: 185.00, Gs3: 207.65, A3: 220.00, B3: 246.94, Cs4: 277.18, D4: 293.66, E4: 329.63,
  Fs4: 369.99, Gs4: 415.30, A4: 440.00, B4: 493.88,
  Cs5: 554.37, D5: 587.33, E5: 659.25, Fs5: 739.99, Gs5: 830.61, A5: 880.00, B5: 987.77,
  Cs6: 1108.73, D6: 1174.66, E6: 1318.51, Fs6: 1479.98, A6: 1760.00
};
const T = TONES;

/* 冷调 funky：F#m7 → Bm7 → C#m7 → F#m7 */
const COLD = [
  { bass: T.Fs1, chord: [T.Fs3, T.A3, T.Cs4, T.E4], clav: [T.Fs4, T.A4, T.Cs5, T.E5] },
  { bass: T.B1, chord: [T.B3, T.D4, T.Fs4, T.A4], clav: [T.B4, T.D5, T.Fs5, T.A5] },
  { bass: T.Cs2, chord: [T.Cs4, T.E4, T.Gs4, T.B4], clav: [T.Cs5, T.E5, T.Gs5, T.B5] },
  { bass: T.Fs1, chord: [T.Fs3, T.A3, T.Cs4, T.E4], clav: [T.Fs4, T.A4, T.Cs5, T.E5] }
];
/* 暖调：A6/9 → Dmaj7 → E7 → A6/9 */
const WARM = [
  { bass: T.A1, chord: [T.A3, T.Cs4, T.E4, T.Fs4, T.B4], clav: [T.A4, T.Cs5, T.E5, T.Fs5] },
  { bass: T.D2, chord: [T.A3, T.D4, T.Fs4, T.Cs5], clav: [T.D5, T.Fs5, T.A5, T.Cs6] },
  { bass: T.E2, chord: [T.Gs3, T.B3, T.D4, T.E4], clav: [T.E5, T.Gs5, T.B5, T.D6] },
  { bass: T.A1, chord: [T.A3, T.Cs4, T.E4, T.Fs4], clav: [T.A4, T.Cs5, T.E5, T.A5] }
];
const WARM_LEAD = [
  T.E5, 0, T.A5, 0, T.Cs6, 0, T.B5, 0, T.A5, 0, T.Gs5, 0, T.E5, 0, T.A5, 0,
  T.Fs5, 0, T.A5, 0, T.D6, 0, T.Cs6, 0, T.B5, 0, T.A5, 0, T.Gs5, 0, T.E5, 0
];
const FUNK = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0];

/* ---------- 专属音色 ---------- */
/* 机械打字机铅字敲击 */
function playTypeClack(time, vol, hi) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = audioCtx.createBiquadFilter();
  bp.type = "bandpass"; bp.frequency.value = hi ? 3600 : 2500; bp.Q.value = 2.2;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol * 0.62, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.036);
  src.connect(bp); bp.connect(g); g.connect(busComp);
  src.start(time); src.stop(time + 0.046);

  const o = audioCtx.createOscillator();
  const og = audioCtx.createGain();
  o.type = "square";
  o.frequency.setValueAtTime(hi ? 1900 : 1450, time);
  og.gain.setValueAtTime(vol * 0.16, time);
  og.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);
  o.connect(og); og.connect(busComp);
  o.start(time); o.stop(time + 0.03);
}

/* Clavinet 切分拨弦 */
function playClav(time, freq, vol) {
  const o1 = audioCtx.createOscillator();
  const o2 = audioCtx.createOscillator();
  const flt = audioCtx.createBiquadFilter();
  const g = audioCtx.createGain();
  o1.type = "square";
  o2.type = "sawtooth";
  o1.frequency.setValueAtTime(freq, time);
  o2.frequency.setValueAtTime(freq * 1.004, time);
  flt.type = "lowpass"; flt.Q.value = 4.5;
  flt.frequency.setValueAtTime(Math.min(7000, freq * 12), time);
  flt.frequency.exponentialRampToValueAtTime(Math.max(500, freq * 1.6), time + 0.16);
  const g2 = audioCtx.createGain(); g2.gain.value = 0.55;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol * 0.50, time + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
  o1.connect(flt); o2.connect(g2); g2.connect(flt);
  flt.connect(g); g.connect(busComp); g.connect(delaySend);
  o1.start(time); o2.start(time);
  o1.stop(time + 0.24); o2.stop(time + 0.24);
}

/* Moog 模拟贝斯 */
function playMoog(time, freq, dur, vol) {
  const o1 = audioCtx.createOscillator();
  const o2 = audioCtx.createOscillator();
  const flt = audioCtx.createBiquadFilter();
  const g = audioCtx.createGain();
  o1.type = "sawtooth";
  o2.type = "square";
  o1.frequency.setValueAtTime(freq, time);
  o2.frequency.setValueAtTime(freq * 0.5, time);
  flt.type = "lowpass"; flt.Q.value = 8;
  flt.frequency.setValueAtTime(Math.min(2200, freq * 14), time);
  flt.frequency.exponentialRampToValueAtTime(Math.max(150, freq * 2), time + Math.min(dur, 0.18));
  const g2 = audioCtx.createGain(); g2.gain.value = 0.45;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol * 0.62, time + 0.006);
  g.gain.setValueAtTime(vol * 0.50, time + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.05);
  o1.connect(flt); o2.connect(g2); g2.connect(flt);
  flt.connect(g); g.connect(duckGain);
  o1.start(time); o2.start(time);
  o1.stop(time + dur + 0.08); o2.stop(time + dur + 0.08);
}

/* 复古打字机换行铃 */
function playDing(time, vol) {
  [[2093, 0.55, 1.3], [4186, 0.24, 0.8], [6279, 0.10, 0.45]].forEach(([f, amp, dec]) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(f, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol * amp, time + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dec);
    o.connect(g); g.connect(busComp); g.connect(hallSend);
    o.start(time); o.stop(time + dec + 0.05);
  });
}

/* 短促铜管顿音 */
function playBrass(time, notes, dur, vol) {
  const flt = audioCtx.createBiquadFilter();
  flt.type = "lowpass"; flt.Q.value = 2.0;
  flt.frequency.setValueAtTime(700, time);
  flt.frequency.linearRampToValueAtTime(4200, time + 0.05);
  flt.frequency.exponentialRampToValueAtTime(1200, time + dur);
  flt.connect(busComp); flt.connect(hallSend);
  notes.forEach((f) => {
    [-6, 6].forEach(det => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, time);
      o.detune.setValueAtTime(det, time);
      const peak = (vol / Math.sqrt(notes.length)) * 0.24;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.03);
      g.gain.setValueAtTime(peak * 0.8, time + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      o.connect(g); g.connect(flt);
      o.start(time); o.stop(time + dur + 0.03);
    });
  });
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

/* ---------- 528 步确定性乐谱 ---------- */
const score = new Array(TOTAL_STEPS);
(function buildScore() {
  for (let step = 0; step < TOTAL_STEPS; step++) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const ev = {
      kick: 0, clap: 0, hat: 0, ohat: 0, snare: 0, perc: null,
      bass: null, keys: null, pad: null, arp: null, lead: null,
      bell: null, harp: null, boom: false, riser: null, shatter: false, fx: null
    };
    const cC = COLD[bar % 4];
    const cW = WARM[bar % 4];

    /* ---------- ACT 1 · Bars 0-4 (0 - 9.09s) 铅字钩子 ---------- */
    if (bar < 5) {
      if (bar === 0) {
        if (s % 2 === 0) ev.perc = { v: s % 4 === 0 ? 0.42 : 0.26, hi: s % 4 === 0 };
        if (s === 0) ev.bass = { f: cC.bass, dur: BAR_DUR * 0.8, v: 0.44 };
        if (s === 4) ev.fx = { type: "ding", v: 0.34 };        // 0.45s「小请求」踩拍
      } else {
        if (bar >= 2 && s % 4 === 0) ev.kick = 0.80;
        if (s % 2 === 1 || s === 0 || s === 8) ev.perc = { v: s % 4 === 0 ? 0.34 : 0.22, hi: s % 4 === 0 };
        if (bar >= 3 && s % 2 === 0) ev.hat = s % 4 === 2 ? 0.26 : 0.14;
        if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) ev.bass = { f: s % 6 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.7, v: 0.46 };
        if (bar >= 2 && FUNK[s]) ev.keys = { f: cC.clav[s % 4], v: 0.34 };
        if (bar === 2 && s === 0) ev.bell = { f: T.A5, v: 0.22 };
        if (bar === 4) {
          if (s >= 12) ev.snare = 0.28 + (s - 12) * 0.07;
          if (s === 12) ev.riser = { dur: BEAT_DUR, v: 0.34 };
        }
      }
    }
    /* ---------- ACT 2 · Bars 5-10 (9.09 - 20.00s) 1966 实验 ---------- */
    else if (bar < 11) {
      if (s % 4 === 0) ev.kick = 0.82;
      if (s === 4 || s === 12) ev.clap = 0.44;
      if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.28 : 0.16;
      if (s === 14) ev.ohat = 0.22;
      if (s % 4 === 2) ev.perc = { v: 0.24, hi: false };
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) ev.bass = { f: s % 6 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.7, v: 0.48 };
      if (FUNK[s]) ev.keys = { f: cC.clav[s % 4], v: 0.34 };
      if (bar === 5 && s === 0) { ev.boom = true; ev.fx = { type: "ding", v: 0.30 }; }
      if (bar === 5 && s === 4) ev.bell = { f: T.E6, v: 0.30 };   // 「登门槛实验」踩拍
      if (bar === 8 && s === 0) { ev.boom = true; ev.bell = { f: T.A5, v: 0.34 }; ev.harp = { scale: [T.Fs3, T.A3, T.Cs4, T.Fs4, T.A4, T.Cs5, T.Fs5] }; }
      if (bar === 10) {
        if (s === 0) ev.riser = { dur: BAR_DUR * 0.92, v: 0.46 };
        if (s >= 4) ev.snare = 0.26 + (s - 4) * 0.035;
      }
    }
    /* ---------- ACT 3 · Bars 11-16 (20.00 - 30.91s) DROP #1 原理 ---------- */
    else if (bar < 17) {
      if (s % 4 === 0) ev.kick = 0.92;
      if (s === 4 || s === 12) ev.clap = 0.52;
      if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.32 : 0.18;
      if (s % 4 === 2) ev.ohat = 0.15;
      if (s % 2 === 0) ev.perc = { v: 0.20, hi: s % 8 === 0 };
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) ev.bass = { f: s % 6 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.8, v: 0.52 };
      if (FUNK[s]) ev.keys = { f: cC.clav[s % 4], v: 0.38 };
      if (s === 0 || s === 6) ev.pad = { notes: cC.chord, dur: STEP_DUR * 2.4, v: 0.34 };
      if (s % 2 === 0) ev.arp = { f: cC.clav[(s / 2) % 4] * 2, v: 0.20 };
      if (bar === 11 && s === 0) {
        ev.boom = true;
        ev.bell = { f: T.A5, v: 0.34 };
        ev.harp = { scale: [T.Fs3, T.A3, T.Cs4, T.Fs4, T.A4, T.Cs5, T.Fs5] };
      }
      if (bar === 11 && s === 4) ev.bell = { f: T.E6, v: 0.28 };  // 「登门槛效应」踩拍
      if (bar === 14 && s === 0) { ev.bell = { f: T.Cs6, v: 0.32 }; ev.harp = { scale: [T.B3, T.D4, T.Fs4, T.B4, T.D5, T.Fs5] }; }
      if (bar === 16 && s >= 12) ev.snare = 0.30 + (s - 12) * 0.07;
      if (bar === 16 && s === 12) ev.riser = { dur: BEAT_DUR, v: 0.36 };
    }
    /* ---------- ACT 4 · Bars 17-22 (30.91 - 41.82s) 4 个小台阶 + 骤停 ---------- */
    else if (bar < 23) {
      if (bar < 21) {
        if (s % 4 === 0) ev.kick = 0.88;
        if (s === 4 || s === 12) ev.clap = 0.50;
        if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.32 : 0.20;
        if (s % 4 === 2) ev.ohat = 0.19;
        if (s % 2 === 0) ev.perc = { v: 0.22, hi: s % 4 === 0 };
        if (s % 2 === 0) ev.bass = { f: s % 4 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.5, v: 0.50 };
        if (FUNK[s]) ev.keys = { f: cC.clav[s % 4], v: 0.34 };
        if (s === 0) {
          ev.fx = { type: "ding", v: 0.30 };                        // 4 个台阶踩拍
          ev.snare = 0.44;
          ev.pad = { notes: cC.chord, dur: STEP_DUR * 2.2, v: 0.30 };
        }
      } else if (bar === 21) {
        if (s % 4 === 0) ev.kick = 0.88;
        ev.bass = { f: s % 2 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 0.9, v: 0.50 };
        ev.perc = { v: 0.22 + s * 0.006, hi: s % 2 === 0 };
        if (s >= 8) ev.snare = 0.22 + (s - 8) * 0.02;
        if (s === 0) ev.riser = { dur: BAR_DUR * 1.7, v: 0.52 };
        if (s === 0) ev.pad = { notes: cC.chord, dur: BAR_DUR * 0.95, v: 0.32 };
      } else {
        // Bar 22：前 12 步极限攀升，第 12 步（41.36s）全场骤停，只响一声换行铃
        if (s < 12) {
          if (s % 4 === 0) ev.kick = 0.90;
          ev.bass = { f: T.E2 * (1 + s * 0.06), dur: STEP_DUR * 0.9, v: 0.50 };
          ev.perc = { v: 0.26 + s * 0.01, hi: true };
          ev.snare = 0.26 + s * 0.03;
          ev.hat = 0.28;
        } else if (s === 12) {
          ev.fx = { type: "ding", v: 0.46 };
        }
      }
    }
    /* ---------- ACT 5 · Bars 23-28 (41.82 - 52.73s) BIG DROP · A 大调 ---------- */
    else if (bar < 29) {
      if (s % 4 === 0) ev.kick = 0.96;
      if (s === 4 || s === 12) ev.clap = 0.56;
      if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.34 : 0.20;
      if (s % 4 === 2) ev.ohat = 0.21;
      if (s === 0 || s === 6 || s === 10 || s === 14) ev.bass = { f: cW.bass, dur: STEP_DUR * 2.4, v: 0.54 };
      if (s === 3 || s === 8 || s === 12) ev.bass = { f: cW.bass * 2, dur: STEP_DUR * 1.7, v: 0.40 };
      if (FUNK[s]) ev.keys = { f: cW.clav[s % 4], v: 0.36 };
      if (s === 0) ev.pad = { notes: cW.chord, dur: BAR_DUR * 0.96, v: 0.46 };
      if (s === 6) ev.pad = { notes: cW.chord, dur: BAR_DUR * 0.42, v: 0.30 };
      if (s % 2 === 0) ev.arp = { f: cW.clav[(s / 2) % 4] * 2, v: 0.24 };
      const ld = WARM_LEAD[s];
      if (ld) ev.lead = { f: ld, dur: STEP_DUR * 2.6, v: 0.34 };
      if (bar === 23 && s === 0) {
        ev.boom = true;
        ev.shatter = true;
        ev.bell = { f: T.A6 * 0.5, v: 0.34 };
        ev.harp = { scale: [T.A3, T.Cs4, T.E4, T.A4, T.Cs5, T.E5, T.A5] };
      }
      if (bar === 23 && s === 4) ev.bell = { f: T.E6, v: 0.28 };  // 「答应第一步」踩拍
      if (bar === 26 && s === 0) {
        ev.boom = true;
        ev.bell = { f: T.Cs6, v: 0.36 };
        ev.harp = { scale: [T.D4, T.Fs4, T.A4, T.D5, T.Fs5, T.A5] };
      }
      if (bar === 28 && s >= 12) ev.snare = 0.30 + (s - 12) * 0.07;
    }
    /* ---------- ACT 6 · Bars 29-32 (52.73 - 60s) 终章 ---------- */
    else {
      if (bar === 29 && s === 0) {
        ev.kick = 0.80;
        ev.boom = true;
        ev.pad = { notes: [T.A3, T.Cs4, T.E4, T.Fs4, T.B4], dur: BAR_DUR * 1.9, v: 0.42 };
        ev.bass = { f: T.A1, dur: BAR_DUR * 1.9, v: 0.50 };
        ev.fx = { type: "ding", v: 0.32 };
        ev.harp = { scale: [T.A3, T.Cs4, T.E4, T.A4, T.Cs5, T.E5, T.A5] };
      }
      if (bar === 29 && s % 4 === 0 && s > 0) ev.keys = { f: cW.clav[(s / 4) % 4], v: 0.30 };
      if (bar === 30) {
        if (s === 0) {
          ev.pad = { notes: [T.A3, T.D4, T.Fs4, T.Cs5], dur: BAR_DUR * 1.9, v: 0.32 };
          ev.bass = { f: T.D2, dur: BAR_DUR * 1.9, v: 0.44 };
          ev.bell = { f: T.Fs6 * 0.5, v: 0.26 };
        }
        if (s % 4 === 0) ev.keys = { f: cW.clav[(s / 4) % 4], v: 0.28 };
      }
      if (bar === 31) {
        if (s === 0) {
          ev.kick = 0.60;
          ev.pad = { notes: [T.Gs3, T.B3, T.D4, T.E4], dur: BAR_DUR * 1.9, v: 0.32 };
          ev.bass = { f: T.E2, dur: BAR_DUR * 1.9, v: 0.44 };
          ev.harp = { scale: [T.E4, T.Gs4, T.B4, T.D5, T.E5, T.Gs5] };
        }
        if (s % 4 === 0) ev.keys = { f: cW.clav[(s / 4) % 4], v: 0.26 };
      }
      if (bar === 32) {
        if (s === 0) {
          ev.pad = { notes: [T.A3, T.Cs4, T.E4, T.A4], dur: BAR_DUR * 1.6, v: 0.30 };
          ev.bass = { f: T.A1, dur: BAR_DUR * 1.6, v: 0.42 };
          ev.fx = { type: "ding", v: 0.36 };
        }
        if (s === 6) ev.bell = { f: T.E5, v: 0.20 };
      }
    }
    score[step] = ev;
  }
})();

function scheduleStep(step, time) {
  const ev = score[step];
  if (!ev) return;
  if (ev.kick) playKick(time, ev.kick);
  if (ev.clap) playClap(time, ev.clap);
  if (ev.hat) playHat(time, ev.hat, false);
  if (ev.ohat) playHat(time, ev.ohat, true);
  if (ev.snare) playSnare(time, ev.snare);
  if (ev.perc) playTypeClack(time, ev.perc.v, ev.perc.hi);
  if (ev.bass) playMoog(time, ev.bass.f, ev.bass.dur, ev.bass.v);
  if (ev.keys) playClav(time, ev.keys.f, ev.keys.v);
  if (ev.pad) playBrass(time, ev.pad.notes, ev.pad.dur, ev.pad.v);
  if (ev.arp) playArp(time, ev.arp.f, ev.arp.v);
  if (ev.lead) playLead(time, ev.lead.f, ev.lead.dur, ev.lead.v);
  if (ev.bell) playBell(time, ev.bell.f, ev.bell.v);
  if (ev.harp) playHarp(time, ev.harp.scale);
  if (ev.boom) playBoom(time);
  if (ev.riser) playRiser(time, ev.riser.dur, ev.riser.v);
  if (ev.shatter) playShatter(time);
  if (ev.fx && ev.fx.type === "ding") playDing(time, ev.fx.v);
}

/* =====================================================================
   Canvas 2D · 上升台阶 + 逐渐推开的门
===================================================================== */
const canvas = document.getElementById("heroCanvas");
const ctx = canvas.getContext("2d");
const CW = 1080, CH = 1920;
const CX = 540;

const STAIR = { x0: 150, y0: 990, w: 100, h: 76, n: 5 };
const DOOR = { cx: 820, cy: 790, w: 200, h: 400 };
const BALL_R = 30;

const WORLD_INIT = {
  cy: 760,
  dustAlpha: 0.55,
  spectrum: 0,
  coldMix: 1,
  stairsAlpha: 0,
  stepLit: 0,
  ballLevel: 0,
  doorAlpha: 0,
  doorOpen: 0,
  doorGlow: 0,
  compareAlpha: 0,
  compareB: 0,
  compareFail: 0,
  trapAlpha: 0,
  trapLevel: 0,
  trapSlam: 0,
  stopAlpha: 0,
  shatterAlpha: 0,
  finaleAlpha: 0,
  flash: 0
};
const world = JSON.parse(JSON.stringify(WORLD_INIT));

const dust = [];
for (let i = 0; i < 170; i++) {
  dust.push({ x: Math.random() * CW, y: Math.random() * CH, z: 0.2 + Math.random() * 0.8, ph: Math.random() * Math.PI * 2, col: i % 6 === 0 ? "#FF006E" : (i % 4 === 0 ? "#FF6B35" : "#3A86FF") });
}
const shards = [];
for (let i = 0; i < 180; i++) {
  const ang = Math.random() * Math.PI * 2;
  shards.push({ a: ang, spd: 240 + Math.random() * 880, size: 2 + Math.random() * 5.5, rot: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 14, col: i % 3 === 0 ? "#FFE14D" : (i % 4 === 0 ? "#FF006E" : "#3A86FF") });
}

let lastStepFired = -1;

function mixRGB(a, b, k) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)}, ${Math.round(a[1] + (b[1] - a[1]) * k)}, ${Math.round(a[2] + (b[2] - a[2]) * k)})`;
}

/* 台阶上第 lv 级（0 = 地面）的落点 */
function posAt(lv) {
  if (lv <= 0) return { x: 112, y: STAIR.y0 - BALL_R };
  const i = Math.min(STAIR.n, lv) - 1;
  return { x: STAIR.x0 + i * STAIR.w + STAIR.w / 2, y: STAIR.y0 - (i + 1) * STAIR.h - BALL_R };
}
/* 连续层级 → 带跳跃弧线的坐标 */
function ballPos(lv) {
  const lo = Math.max(0, Math.min(STAIR.n, Math.floor(lv)));
  const hi = Math.max(0, Math.min(STAIR.n, lo + 1));
  const f = lv - lo;
  const p0 = posAt(lo), p1 = posAt(hi);
  return { x: p0.x + (p1.x - p0.x) * f, y: p0.y + (p1.y - p0.y) * f - Math.sin(f * Math.PI) * 48 };
}

/* 绘制主台阶 */
function drawStairs(alpha, lit, trapLevel, trapAlpha, warm) {
  if (alpha <= 0.01) return;
  ctx.save();
  for (let i = 0; i < STAIR.n; i++) {
    const x = STAIR.x0 + i * STAIR.w;
    const top = STAIR.y0 - (i + 1) * STAIR.h;
    const on = Math.max(0, Math.min(1, lit - i));
    const trap = trapAlpha * Math.max(0, Math.min(1, trapLevel - i));
    const base = warm ? [255, 225, 77] : [255, 107, 53];
    const col = mixRGB(base, [255, 0, 110], trap);
    ctx.globalAlpha = alpha * (0.20 + on * 0.75);
    ctx.fillStyle = "rgba(18, 12, 14, 0.86)";
    ctx.beginPath(); ctx.roundRect(x + 4, top, STAIR.w - 8, STAIR.y0 - top, 8); ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.shadowColor = col; ctx.shadowBlur = 8 + on * 20;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // 顶面高光
    ctx.globalAlpha = alpha * (0.35 + on * 0.65);
    ctx.fillStyle = col;
    ctx.fillRect(x + 6, top, STAIR.w - 12, 7);
    // YES 标签
    ctx.globalAlpha = alpha * (0.45 + on * 0.55);
    ctx.font = '900 26px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = trap > 0.5 ? "#FF6FB0" : col;
    ctx.fillText("YES" + (i + 1), x + STAIR.w / 2, top + 44);
  }
  ctx.restore();
}

/* 绘制门（两片门板 + 门缝光柱） */
function drawDoor(alpha, open, glow, warm) {
  if (alpha <= 0.01) return;
  const { cx, cy, w, h } = DOOR;
  const x0 = cx - w / 2, y0 = cy - h / 2;
  const gap = Math.max(2, open * 116);
  const pw = (w - gap) / 2;
  const col = warm ? "#FFE14D" : "#FF6B35";

  ctx.save();
  ctx.globalAlpha = alpha;
  // 门缝透出的光柱
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const lg = ctx.createLinearGradient(0, y0, 0, y0 + h + 120);
  lg.addColorStop(0, `rgba(255, 240, 200, ${0.20 + glow * 0.45})`);
  lg.addColorStop(1, "rgba(255, 240, 200, 0)");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(cx - gap / 2, y0); ctx.lineTo(cx + gap / 2, y0);
  ctx.lineTo(cx + gap / 2 + 70, y0 + h + 120); ctx.lineTo(cx - gap / 2 - 70, y0 + h + 120);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // 门板
  ctx.fillStyle = "rgba(20, 13, 15, 0.94)";
  ctx.strokeStyle = col;
  ctx.lineWidth = 5;
  ctx.shadowColor = col; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.roundRect(x0, y0, pw, h, 6); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(x0 + w - pw, y0, pw, h, 6); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  // 门把手
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x0 + pw - 16, cy + 20, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x0 + w - pw + 16, cy + 20, 8, 0, Math.PI * 2); ctx.fill();
  // 门缝亮线
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha * (0.5 + glow * 0.5);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 4;
  ctx.shadowColor = "#FFFFFF"; ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.moveTo(cx, y0 + 8); ctx.lineTo(cx, y0 + h - 8); ctx.stroke();
  ctx.restore();
}

/* 光球 */
function drawBall(x, y, r, gold, warm) {
  const col = mixRGB(warm ? [255, 225, 77] : [58, 134, 255], [255, 107, 53], gold);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createRadialGradient(x, y, 3, x, y, r * 3.4);
  g.addColorStop(0, "#FFFFFF");
  g.addColorStop(0.26, col);
  g.addColorStop(0.62, warm ? "rgba(255, 225, 77, 0.24)" : "rgba(58, 134, 255, 0.24)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath(); ctx.arc(x, y, r * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* 64 根椭圆频谱环 */
function drawSpectrum(cx, cy, alpha, p, warm) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const RX = 340, RY = 195;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 - Math.PI / 2;
    const wave = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.62 + p.arp * 3.0));
    const len = (16 + wave * 70 * (0.45 + p.kick * 0.75 + p.pad * 0.45)) * alpha;
    const ca = Math.cos(a), sa = Math.sin(a);
    ctx.strokeStyle = warm ? (i % 2 === 0 ? "#FFE14D" : "#FF6B35") : (i % 2 === 0 ? "#3A86FF" : "#FF006E");
    ctx.globalAlpha = alpha * (0.35 + 0.55 * wave);
    ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx + ca * RX, cy + sa * RY);
    ctx.lineTo(cx + ca * (RX + len), cy + sa * (RY + len));
    ctx.stroke();
  }
  ctx.restore();
}

function renderFrame(t) {
  const p = getPulses(t);
  const stepIdx = Math.floor(t / STEP_DUR);
  const energy = Math.min(1, p.kick * 0.55 + p.pad * 0.45 + p.bell * 0.4 + p.arp * 0.25);
  const cx = CX, cy = world.cy;
  const warm = world.coldMix < 0.5;

  if (stepIdx !== lastStepFired && isPlaying) {
    lastStepFired = stepIdx;
    if (stepIdx === 4) spawnShock(cx, cy, "#FF6B35", 640, 6);          // 0.45s「小请求」
    if (stepIdx === 32) spawnShock(cx, cy, "#FF6B35", 700, 5);         // 3.64s Act1 横幅
    if (stepIdx === 80) spawnShock(cx, cy, "#3A86FF", 620, 5);         // 9.09s Act2 登场
    if (stepIdx === 84) spawnShock(cx, cy, "#FF6B35", 660, 6);         // 9.55s「登门槛实验」
    if (stepIdx === 128) { spawnShock(cx, cy, "#FFFFFF", 820, 8); spawnShock(cx, cy, "#FF6B35", 640, 5); } // 14.55s 76% vs 17%
    if (stepIdx === 176) { spawnShock(cx, cy, "#FFFFFF", 980, 9); spawnShock(cx, cy, "#3A86FF", 820, 7); } // 20.00s DROP #1
    if (stepIdx === 180) spawnShock(cx, cy, "#3A86FF", 700, 5);        // 20.45s「登门槛效应」
    if (stepIdx === 224) spawnShock(cx, cy, "#FFE14D", 800, 7);        // 25.45s 数据碑
    if (stepIdx >= 272 && stepIdx <= 320 && (stepIdx - 272) % 16 === 0) { // 4 个小台阶
      spawnShock(DOOR.cx, DOOR.cy, "#FF006E", 620, 6);
      spawnShock(cx, cy, "#FF006E", 520, 4);
    }
    if (stepIdx === 364) spawnShock(DOOR.cx, DOOR.cy, "#FFFFFF", 780, 8);  // 41.36s 骤停换行铃
    if (stepIdx === 368) {                                             // 41.82s BIG DROP 三连虹彩
      spawnShock(cx, cy, "#FFFFFF", 1040, 11);
      spawnShock(cx, cy, "#FFE14D", 880, 8);
      spawnShock(cx, cy, "#FF6B35", 720, 6);
    }
    if (stepIdx === 372) spawnShock(cx, cy, "#FFE14D", 680, 5);        // 42.27s「答应第一步」
    if (stepIdx === 416) spawnShock(cx, cy, "#FFE14D", 900, 8);        // 47.27s 法则 2
    if (stepIdx === 464) spawnShock(cx, cy, "#3A86FF", 940, 7);        // 52.73s 终章
  }

  // 0. 整幅铺满不透明底色
  ctx.fillStyle = "#07060A";
  ctx.fillRect(0, 0, CW, CH);

  ctx.save();
  const camZoom = 1 + energy * 0.016;
  ctx.translate(cx, cy); ctx.scale(camZoom, camZoom); ctx.translate(-cx, -cy);

  // 1. 背景：冷调 F# 小调 → 暖调 A 大调
  const m = world.coldMix;
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 1300);
  bg.addColorStop(0, `rgba(${Math.round(18 + 40 * (1 - m))}, ${Math.round(22 + 22 * (1 - m))}, ${Math.round(66 - 48 * (1 - m))}, ${0.72 + energy * 0.25})`);
  bg.addColorStop(0.5, `rgba(${Math.round(12 + 18 * (1 - m))}, ${Math.round(12 + 12 * (1 - m))}, ${Math.round(24 - 14 * (1 - m))}, 0.55)`);
  bg.addColorStop(1, "#07060A");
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
    ctx.fillStyle = warm && i % 3 === 0 ? "#FFE14D" : d.col;
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(x, y, (0.8 + d.z * 2.4) * (1 + p.arp * 0.4), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // 3. 椭圆频谱环
  drawSpectrum(cx, cy, world.spectrum, p, warm);

  // 4. 地面线（仅在台阶/门/对比场景可见时绘制）
  const groundA = Math.max(world.stairsAlpha, world.doorAlpha, world.compareAlpha);
  if (groundA > 0.01) {
    ctx.save();
    ctx.globalAlpha = 0.5 * groundA;
    ctx.strokeStyle = warm ? "rgba(255,225,77,0.42)" : "rgba(255,107,53,0.42)";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(90, STAIR.y0 + 4); ctx.lineTo(990, STAIR.y0 + 4); ctx.stroke();
    ctx.restore();
  }

  /* ---------- 5. Act 2：直接请求 vs 先小后大 ---------- */
  if (world.compareAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = world.compareAlpha;
    // A：一堵高墙（直接请求）
    const ax = 170, aw = 150, atop = 620;
    ctx.fillStyle = "rgba(16, 14, 24, 0.90)";
    ctx.strokeStyle = "#3A86FF";
    ctx.lineWidth = 4;
    ctx.shadowColor = "#3A86FF"; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.roundRect(ax, atop, aw, STAIR.y0 - atop, 8); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = '900 26px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = "#7FB0FF";
    ctx.fillText("直接请求", ax + aw / 2, atop + 54);
    ctx.font = '900 44px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = "rgba(232,238,252,0.52)";
    ctx.fillText("17%", ax + aw / 2, atop + 112);

    // A 组光球撞墙（跳不上去）
    const fail = world.compareFail;
    const abx = ax - 62 + Math.sin(fail * Math.PI * 3) * 22 * (1 - fail);
    const aby = STAIR.y0 - BALL_R - Math.abs(Math.sin(fail * Math.PI * 3)) * 70 * (1 - fail);
    drawBall(abx, aby, BALL_R * 0.8, 0, false);

    // B：五级缓坡（先小后大）
    const bx0 = 400, bw = 100, bh = 74;
    for (let i = 0; i < 5; i++) {
      const x = bx0 + i * bw;
      const top = STAIR.y0 - (i + 1) * bh;
      const on = Math.max(0, Math.min(1, world.compareB * 5 - i));
      ctx.globalAlpha = world.compareAlpha * (0.22 + on * 0.72);
      ctx.fillStyle = "rgba(18, 12, 14, 0.88)";
      ctx.beginPath(); ctx.roundRect(x + 4, top, bw - 8, STAIR.y0 - top, 8); ctx.fill();
      ctx.strokeStyle = "#FF6B35";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#FF6B35"; ctx.shadowBlur = 8 + on * 18;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = world.compareAlpha * (0.4 + on * 0.6);
      ctx.fillStyle = "#FF6B35";
      ctx.fillRect(x + 6, top, bw - 12, 7);
    }
    ctx.globalAlpha = world.compareAlpha;
    ctx.font = '900 26px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = "#FF6B35";
    ctx.fillText("先小后大", bx0 + 250, 518);
    ctx.font = '900 46px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = "#FF6B35";
    ctx.shadowColor = "#FF6B35"; ctx.shadowBlur = 18;
    ctx.fillText("76%", bx0 + 250, 572);
    ctx.restore();

    // B 组光球逐级爬升
    const lv = world.compareB * 5;
    const lo = Math.max(0, Math.min(5, Math.floor(lv)));
    const hi = Math.max(0, Math.min(5, lo + 1));
    const f = lv - lo;
    const p0 = lo <= 0 ? { x: bx0 - 46, y: STAIR.y0 - BALL_R } : { x: bx0 + (lo - 1) * bw + bw / 2, y: STAIR.y0 - lo * bh - BALL_R };
    const p1 = hi <= 0 ? { x: bx0 - 46, y: STAIR.y0 - BALL_R } : { x: bx0 + (hi - 1) * bw + bw / 2, y: STAIR.y0 - hi * bh - BALL_R };
    drawBall(p0.x + (p1.x - p0.x) * f, p0.y + (p1.y - p0.y) * f - Math.sin(f * Math.PI) * 44, BALL_R * 0.8, 0, false);
  }

  /* ---------- 6. 主台阶 + 门 + 光球 ---------- */
  if (world.stairsAlpha > 0.01) {
    drawStairs(world.stairsAlpha, world.stepLit, world.trapLevel, world.trapAlpha, warm);
  }
  if (world.doorAlpha > 0.01) {
    drawDoor(world.doorAlpha, world.doorOpen, world.doorGlow, warm);
  }
  if (world.stairsAlpha > 0.01) {
    const bp = ballPos(world.ballLevel);
    const shake = world.trapSlam * 8;
    drawBall(bp.x + Math.sin(t * 70) * shake, bp.y + Math.cos(t * 55) * shake, BALL_R, warm ? 0.6 : 0.2, warm);

    // Act 5：STOP 标记
    if (world.stopAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = world.stopAlpha;
      ctx.translate(bp.x, bp.y - 96);
      ctx.fillStyle = "rgba(20, 14, 6, 0.92)";
      ctx.strokeStyle = "#FFE14D";
      ctx.lineWidth = 4;
      ctx.shadowColor = "#FFE14D"; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.roundRect(-78, -32, 156, 64, 12); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.font = '900 34px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
      ctx.textAlign = "center";
      ctx.fillStyle = "#FFE14D";
      ctx.fillText("STOP", 0, 12);
      ctx.restore();
    }
  }

  /* ---------- 7. Act 5：碎片 ---------- */
  if (world.shatterAlpha > 0.01 && world.shatterAlpha < 0.999) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const sh = world.shatterAlpha;
    for (let i = 0; i < shards.length; i++) {
      const sd = shards[i];
      const dist = sd.spd * (1 - Math.pow(1 - sh, 3));
      ctx.globalAlpha = (1 - sh) * 0.95;
      ctx.fillStyle = sd.col;
      ctx.save();
      ctx.translate(DOOR.cx + Math.cos(sd.a) * dist, DOOR.cy + Math.sin(sd.a) * dist * 0.8);
      ctx.rotate(sd.rot + sd.spin * sh);
      ctx.fillRect(-sd.size, -sd.size * 0.42, sd.size * 2, sd.size * 0.84);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- 8. Act 6：终章光环 ---------- */
  if (world.finaleAlpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = world.finaleAlpha * 0.42;
    const r = 390 * (1 + Math.sin(t * 1.5) * 0.016);
    const fg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    fg.addColorStop(0, "#FF6B35");
    fg.addColorStop(0.5, "#FFFFFF");
    fg.addColorStop(1, "#3A86FF");
    ctx.strokeStyle = fg; ctx.lineWidth = 5;
    ctx.shadowColor = "#FF6B35"; ctx.shadowBlur = 36;
    ctx.beginPath(); ctx.arc(cx, cy - 40, r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = world.finaleAlpha * 0.16;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy - 40, r * 1.24, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 9. 光学冲击波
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
    ctx.shadowColor = sw.col; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  ctx.restore();

  // 10. Drop 瞬态高光闪屏
  if (world.flash > 0.005) {
    const fg = ctx.createRadialGradient(cx, cy, 20, cx, cy, 1160);
    fg.addColorStop(0, `rgba(255, 255, 255, ${world.flash * 0.72})`);
    fg.addColorStop(0.5, `rgba(255, 225, 77, ${world.flash * 0.26})`);
    fg.addColorStop(1, "rgba(58, 134, 255, 0)");
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, CW, CH);
  }
}

/* =====================================================================
   60 秒 132 BPM (33 Bars) 主时间轴
===================================================================== */
const sObj = { pct: 0 };

tl.to("#progressFill", { width: "100%", duration: TOTAL_DUR, ease: "none" }, 0);

/* ---------- ACT 1 · Bars 0-4 (0 - 9.09s) ---------- */
tl.to(world, { stairsAlpha: 1, doorAlpha: 1, duration: 0.6 }, b(0))
  .to(world, { stepLit: 1, ballLevel: 1, doorOpen: 0.14, duration: 0.9, ease: "back.out(1.8)" }, b(1))
  .set("#c1", { opacity: 1 }, b(0))
  .from("#c1 .kicker", { x: -24, opacity: 0, duration: 0.4 }, b(0))
  .from(".c1-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(0));
punchHighlight("#hl1", b(0) + BEAT_DUR);

tl.fromTo("#c1b", { opacity: 0, y: 28, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.5 }, b(2));

tl.to(["#c1", "#c1b"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(5) - 0.38)
  .to(world, { stairsAlpha: 0, doorAlpha: 0, duration: 0.35, ease: "power2.in" }, b(5) - 0.36);

/* ---------- ACT 2 · Bars 5-10 (9.09 - 20.00s) ---------- */
tl.to(world, { compareAlpha: 1, duration: 0.5 }, b(5))
  .to(world, { compareFail: 1, duration: 1.4, ease: "none" }, b(5) + BEAT_DUR)
  .set("#c2", { opacity: 1 }, b(5))
  .set("#c2b1", { opacity: 1 }, b(5))
  .from("#c2 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(5))
  .from(".c2-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(5));
punchHighlight("#hl2", b(5) + BEAT_DUR);

tl.to("#trialA", { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, b(5) + BEAT_DUR * 2)
  .to("#trialB", { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, b(6))
  .to(world, { compareB: 1, duration: 2.6, ease: "power1.inOut" }, b(6));

// Bar 8 (14.55s)：76% vs 17% 揭晓
tl.to("#c2b1", { opacity: 0, y: -16, duration: 0.30, ease: "power2.in" }, b(8) - 0.34)
  .fromTo("#c2b2", { opacity: 0, y: 30, scale: 0.90 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.5)" }, b(8))
  .to(sObj, {
    pct: 76, duration: 0.95, ease: "expo.out",
    onUpdate: () => { document.getElementById("stat76").textContent = Math.round(sObj.pct) + "%"; }
  }, b(8))
  .to(world, { compareAlpha: 0, duration: 0.35, ease: "power2.in" }, b(11) - 0.38)
  .to(["#c2", "#c2b2"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(11) - 0.38);

/* ---------- ACT 3 · Bars 11-16 (20.00 - 30.91s) DROP #1 ---------- */
tl.fromTo(world, { flash: 0.78 }, { flash: 0, duration: 0.55 }, b(11))
  .to(world, { stairsAlpha: 1, doorAlpha: 1, spectrum: 0, ballLevel: 1, stepLit: 1, doorOpen: 0.14, duration: 0.4 }, b(11))
  .to(world, { ballLevel: 5, stepLit: 5, doorOpen: 0.82, duration: 4.4, ease: "power1.inOut" }, b(11) + BEAT_DUR)
  .to(world, { doorGlow: 0.6, duration: 4.4 }, b(11) + BEAT_DUR)
  .set("#c3", { opacity: 1 }, b(11))
  .from("#c3 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(11))
  .from(".c3-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(11));
punchHighlight("#hl3", b(11) + BEAT_DUR);

tl.fromTo("#c3b1", { opacity: 0, y: 26, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.48 }, b(12))
  .to("#c3b1", { opacity: 0, y: -16, duration: 0.3, ease: "power2.in" }, b(14) - 0.34)
  .fromTo("#c3b2", { opacity: 0, y: 26, scale: 0.93 }, { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: "back.out(1.4)" }, b(14))
  .to(["#c3", "#c3b2"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(17) - 0.38)
  .to(world, { stairsAlpha: 0, doorAlpha: 0, duration: 0.35, ease: "power2.in" }, b(17) - 0.36);

/* ---------- ACT 4 · Bars 17-22 (30.91 - 41.82s) ---------- */
tl.to(world, { stairsAlpha: 1, doorAlpha: 1, ballLevel: 0, stepLit: 0, doorOpen: 0.10, doorGlow: 0.2, trapAlpha: 1, duration: 0.45 }, b(17))
  .set("#c4", { opacity: 1 }, b(17))
  .set("#c4b", { opacity: 1 }, b(17))
  .from("#c4 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(17))
  .from(".c4-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(17));
punchHighlight("#hl4", b(17) + BEAT_DUR);

for (let i = 0; i < 4; i++) {
  tl.to("#tr" + (i + 1), { opacity: 1, x: 0, rotation: 0, duration: 0.42, ease: "back.out(1.7)" }, b(17 + i))
    .fromTo(world, { trapSlam: 1 }, { trapSlam: 0, duration: 0.5, ease: "power2.out" }, b(17 + i))
    .to(world, { trapLevel: i + 1, ballLevel: i + 1, stepLit: i + 1, doorOpen: 0.10 + (i + 1) * 0.22, doorGlow: 0.2 + (i + 1) * 0.2, duration: 0.34, ease: "back.out(1.8)" }, b(17 + i));
}

// Bars 21-22：极速蓄力 → 41.36s 全场骤停（画面冻结定格）
tl.to(world, { doorOpen: 1.0, doorGlow: 1, ballLevel: 5, stepLit: 5, duration: BAR_DUR * 1.7, ease: "power2.in" }, b(21))
  .to(["#c4", "#c4b"], { opacity: 0, scale: 0.92, duration: 0.16, ease: "power2.in" }, b(23) - 0.16)
  .to(world, { stairsAlpha: 0, doorAlpha: 0, trapAlpha: 0, duration: 0.16, ease: "power2.in" }, b(23) - 0.16);

/* ---------- ACT 5 · Bars 23-28 (41.82 - 52.73s) BIG DROP ---------- */
tl.fromTo(world, { flash: 1.0 }, { flash: 0.0, duration: 0.5, ease: "power2.out" }, b(23))
  .to(world, { shatterAlpha: 1, duration: 1.5, ease: "power2.out" }, b(23))
  .to(world, { coldMix: 0, spectrum: 1, duration: 0.5 }, b(23))
  .to(world, { stairsAlpha: 1, doorAlpha: 1, trapAlpha: 0, trapLevel: 0, ballLevel: 5, stepLit: 5, duration: 0.4 }, b(23))
  .to(world, { ballLevel: 3, stepLit: 3, doorOpen: 0.55, duration: 0.6, ease: "power2.inOut" }, b(23) + BEAT_DUR)
  .to(world, { stopAlpha: 1, duration: 0.4, ease: "back.out(2.2)" }, b(23) + BEAT_DUR * 2)
  .set("#c5", { opacity: 1 }, b(23))
  .from("#c5 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(23))
  .from(".c5-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(23));
punchHighlight("#hl5", b(23) + BEAT_DUR);

tl.fromTo("#c5b1", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.4)" }, b(24))
  .to("#c5b1", { opacity: 0, y: -16, duration: 0.32, ease: "power2.in" }, b(26) - 0.34)
  .fromTo(world, { flash: 0.6 }, { flash: 0, duration: 0.5 }, b(26))
  .fromTo("#c5b2", { opacity: 0, y: 30, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.4)" }, b(26))
  // 光球跳回地面，门缝收窄
  .to(world, { ballLevel: 0, stepLit: 0, doorOpen: 0.16, doorGlow: 0.2, stopAlpha: 0, duration: 1.0, ease: "power2.inOut" }, b(26));

tl.to(world, { stairsAlpha: 0, doorAlpha: 0, spectrum: 0, duration: 0.45, ease: "power2.in" }, b(29) - 0.48)
  .to(["#c5", "#c5b2"], { opacity: 0, y: -18, duration: 0.42, ease: "power2.in" }, b(29) - 0.44);

/* ---------- ACT 6 · Bars 29-32 (52.73 - 60s) 终章 ---------- */
tl.fromTo(world, { flash: 0.65 }, { flash: 0, duration: 0.75 }, b(29))
  .to(world, { finaleAlpha: 1, duration: 1.1 }, b(29))
  .set("#c6", { opacity: 1 }, b(29))
  .from(".c6-m", { yPercent: 115, duration: 0.9, stagger: BEAT_DUR * 1.4 }, b(29));
punchHighlight("#hl6", b(30));

tl.from("#c6line", { scaleX: 0, opacity: 0, duration: 0.85 }, b(30) + BEAT_DUR)
  .from("#c6badge", { y: 18, opacity: 0, duration: 0.85 }, b(30) + BEAT_DUR * 2);

function resetExtra() {
  sObj.pct = 0;
  document.getElementById("stat76").textContent = "0%";
}

//@@CORE_TAIL@@

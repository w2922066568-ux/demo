/* =====================================================================
   留面子效应 · THE DOOR-IN-THE-FACE EFFECT
   120 BPM · 30 Bars · 480 Steps = 精准 60.000s
   编曲配方 #2：Neo-Soul / UK 2-Step 碎拍电钢
     切分 2-Step 底鼓（+15ms 16 分微摇摆）+ 木质边击 Rimshot
     + 音叉泛音 Rhodes 九和弦 + 808 Glide 丝绒贝斯 + 磁带急停留白
     Act 1-4：D 小调 neo-soul → Act 5-6：F 大调
===================================================================== */
const BPM = 120;
const BEAT_DUR = 60 / BPM;
const STEP_DUR = BEAT_DUR / 4;
const BAR_DUR = BEAT_DUR * 4;
const TOTAL_BARS = 30;
const TOTAL_STEPS = TOTAL_BARS * 16;
const TOTAL_DUR = 60.0;
const SWING = 0.015;   // 16 分微摇摆

//@@CORE_HEAD@@

/* ---------- 音高表 ---------- */
const TONES = {
  F1: 43.65, G1: 49.00, A1: 55.00, Bb1: 58.27, C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00,
  D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08,
  C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, Bb4: 466.16,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, Bb5: 932.33,
  C6: 1046.50, D6: 1174.66, E6: 1318.51, F6: 1396.91, G6: 1567.98
};
const T = TONES;

/* 冷调 neo-soul：Dm9 → G13 → Cmaj9 → A7alt */
const COLD = [
  { bass: T.D2, chord: [T.F3, T.A3, T.C4, T.E4], arp: [T.D5, T.F5, T.A5, T.C6, T.E6, T.C6, T.A5, T.F5] },
  { bass: T.G1, chord: [T.F3, T.A3, T.B3, T.E4], arp: [T.G4, T.B4, T.D5, T.E5, T.A5, T.E5, T.D5, T.B4] },
  { bass: T.C2, chord: [T.E3, T.G3, T.B3, T.D4], arp: [T.C5, T.E5, T.G5, T.B5, T.D6, T.B5, T.G5, T.E5] },
  { bass: T.A1, chord: [T.G3, T.Bb3, T.Cs4, T.F4], arp: [T.A4, T.Cs5, T.F5, T.G5, T.Bb5, T.G5, T.F5, T.Cs5] }
];
/* 暖调：Fmaj9 → Bbmaj7 → Gm9 → C9sus */
const WARM = [
  { bass: T.F1, chord: [T.A3, T.C4, T.E4, T.G4], arp: [T.F5, T.A5, T.C6, T.E6, T.G6, T.E6, T.C6, T.A5] },
  { bass: T.Bb1, chord: [T.A3, T.Bb3, T.D4, T.F4], arp: [T.Bb4, T.D5, T.F5, T.A5, T.D6, T.A5, T.F5, T.D5] },
  { bass: T.G1, chord: [T.F3, T.A3, T.Bb3, T.D4], arp: [T.G4, T.Bb4, T.D5, T.F5, T.A5, T.F5, T.D5, T.Bb4] },
  { bass: T.C2, chord: [T.F3, T.G3, T.Bb3, T.D4], arp: [T.C5, T.F5, T.G5, T.Bb5, T.D6, T.Bb5, T.G5, T.F5] }
];
const WARM_LEAD = [
  T.A5, 0, T.C6, 0, T.G5, 0, T.A5, 0, T.F5, 0, T.G5, 0, T.A5, 0, T.C6, 0,
  T.D6, 0, T.C6, 0, T.A5, 0, T.G5, 0, T.F5, 0, T.G5, 0, T.A5, 0, T.C6, 0
];
/* 2-Step 碎拍底鼓 */
const K2 = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0];
const K2B = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0];

/* ---------- 专属音色 ---------- */
/* 木质边击 Rimshot */
function playRim(time, vol) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = audioCtx.createBiquadFilter();
  bp.type = "bandpass"; bp.frequency.value = 1900; bp.Q.value = 3.5;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol * 0.70, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
  src.connect(bp); bp.connect(g); g.connect(busComp); g.connect(hallSend);
  src.start(time); src.stop(time + 0.05);

  const o = audioCtx.createOscillator();
  const og = audioCtx.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(820, time);
  o.frequency.exponentialRampToValueAtTime(520, time + 0.03);
  og.gain.setValueAtTime(vol * 0.45, time);
  og.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
  o.connect(og); og.connect(busComp);
  o.start(time); o.stop(time + 0.06);
}

/* 沙锤 Shaker */
function playShaker(time, vol) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = audioCtx.createBiquadFilter();
  hp.type = "highpass"; hp.frequency.value = 6500;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol * 0.30, time + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
  src.connect(hp); hp.connect(g); g.connect(busComp);
  src.start(time); src.stop(time + 0.08);
}

/* 音叉泛音 Rhodes 九和弦 */
function playRhodes(time, notes, dur, vol) {
  const flt = audioCtx.createBiquadFilter();
  flt.type = "lowpass"; flt.Q.value = 1.0;
  flt.frequency.setValueAtTime(3200, time);
  flt.frequency.exponentialRampToValueAtTime(900, time + dur);
  flt.connect(busComp); flt.connect(hallSend);
  notes.forEach((f, ni) => {
    const o1 = audioCtx.createOscillator();
    const o2 = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o1.type = "sine";
    o2.type = "sine";
    o1.frequency.setValueAtTime(f, time);
    o2.frequency.setValueAtTime(f * 2, time);
    const g2 = audioCtx.createGain(); g2.gain.value = 0.22;
    const peak = (vol / Math.sqrt(notes.length)) * (ni === 0 ? 0.55 : 0.42);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peak, time + 0.008);
    g.gain.setValueAtTime(peak * 0.7, time + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o1.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(flt);
    o1.start(time); o2.start(time);
    o1.stop(time + dur + 0.05); o2.stop(time + dur + 0.05);
    // 音叉泛音起音
    const o3 = audioCtx.createOscillator();
    const g3 = audioCtx.createGain();
    o3.type = "sine";
    o3.frequency.setValueAtTime(f * 7, time);
    g3.gain.setValueAtTime(peak * 0.30, time);
    g3.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
    o3.connect(g3); g3.connect(flt);
    o3.start(time); o3.stop(time + 0.14);
  });
}

/* 808 Glide 丝绒贝斯 */
function play808(time, freq, dur, vol, glideFrom) {
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = "sine";
  if (glideFrom) {
    o.frequency.setValueAtTime(glideFrom, time);
    o.frequency.exponentialRampToValueAtTime(freq, time + 0.09);
  } else {
    o.frequency.setValueAtTime(freq, time);
  }
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol, time + 0.006);
  g.gain.setValueAtTime(vol * 0.85, time + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(g); g.connect(duckGain);
  o.start(time); o.stop(time + dur + 0.03);
}

/* 模拟磁带急停 Tape-Stop（留白音） */
function playTapeStop(time, dur) {
  const o1 = audioCtx.createOscillator();
  const o2 = audioCtx.createOscillator();
  const flt = audioCtx.createBiquadFilter();
  const g = audioCtx.createGain();
  o1.type = "sawtooth";
  o2.type = "sawtooth";
  o1.frequency.setValueAtTime(220, time);
  o1.frequency.exponentialRampToValueAtTime(30, time + dur);
  o2.frequency.setValueAtTime(331, time);
  o2.frequency.exponentialRampToValueAtTime(45, time + dur);
  flt.type = "lowpass";
  flt.frequency.setValueAtTime(3000, time);
  flt.frequency.exponentialRampToValueAtTime(200, time + dur);
  g.gain.setValueAtTime(0.34, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o1.connect(flt); o2.connect(flt); flt.connect(g);
  g.connect(busComp); g.connect(hallSend);
  o1.start(time); o2.start(time);
  o1.stop(time + dur + 0.05); o2.stop(time + dur + 0.05);
}

/* 主旋律 Lead */
function playLead(time, freq, dur, vol) {
  const flt = audioCtx.createBiquadFilter();
  flt.type = "lowpass"; flt.Q.value = 2.0;
  flt.frequency.setValueAtTime(4200, time);
  flt.frequency.exponentialRampToValueAtTime(1500, time + dur);
  flt.connect(busComp); flt.connect(delaySend); flt.connect(hallSend);
  [-8, 8].forEach(det => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(freq, time);
    o.detune.setValueAtTime(det, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol * 0.30, time + 0.014);
    g.gain.setValueAtTime(vol * 0.22, time + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.06);
    o.connect(g); g.connect(flt);
    o.start(time); o.stop(time + dur + 0.09);
  });
}

/* ---------- 480 步确定性乐谱 ---------- */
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

    /* ---------- ACT 1 · Bars 0-3 (0 - 8.00s) 温润钩子 ---------- */
    if (bar < 4) {
      if (bar === 0) {
        if (s === 0) { ev.keys = { notes: cC.chord, dur: BAR_DUR * 0.95, v: 0.40 }; ev.bass = { f: cC.bass, dur: BAR_DUR * 0.9, v: 0.50 }; }
        if (s % 2 === 0) ev.perc = { type: "shaker", v: s % 4 === 0 ? 0.30 : 0.18 };
        if (s === 4 || s === 12) ev.perc = { type: "rim", v: 0.30 };
        if (s === 4) ev.bell = { f: T.A5, v: 0.30 };          // 0.50s「你一定会拒绝」踩拍
      } else {
        if (K2[s]) ev.kick = 0.82;
        if (s === 4 || s === 12) ev.perc = { type: "rim", v: 0.34 };
        if (s % 2 === 0) ev.perc = { type: "shaker", v: s % 4 === 2 ? 0.26 : 0.16 };
        if (s === 0 || s === 6) ev.keys = { notes: cC.chord, dur: BAR_DUR * 0.45, v: 0.36 };
        if (s === 0 || s === 6 || s === 10) ev.bass = { f: cC.bass, dur: STEP_DUR * 3, v: 0.50 };
        if (s === 3) ev.bass = { f: cC.bass * 2, dur: STEP_DUR * 1.6, v: 0.36, glide: cC.bass };
        if (bar === 2 && s === 0) ev.bell = { f: T.D5, v: 0.22 };
        if (bar === 3) {
          if (s >= 12) ev.snare = 0.28 + (s - 12) * 0.07;
          if (s === 12) ev.riser = { dur: BEAT_DUR, v: 0.34 };
        }
      }
    }
    /* ---------- ACT 2 · Bars 4-9 (8.00 - 20.00s) 1975 实验 ---------- */
    else if (bar < 10) {
      if (K2[s]) ev.kick = 0.84;
      if (s === 4 || s === 12) ev.perc = { type: "rim", v: 0.36 };
      if (s % 2 === 0) ev.perc = { type: "shaker", v: s % 4 === 2 ? 0.28 : 0.16 };
      if (s === 14) ev.ohat = 0.20;
      if (s === 0 || s === 6) ev.keys = { notes: cC.chord, dur: BAR_DUR * 0.45, v: 0.38 };
      if (s === 0 || s === 6 || s === 10) ev.bass = { f: cC.bass, dur: STEP_DUR * 3, v: 0.52 };
      if (s === 3 || s === 13) ev.bass = { f: cC.bass * 2, dur: STEP_DUR * 1.6, v: 0.38, glide: cC.bass };
      if (bar === 4 && s === 0) { ev.boom = true; ev.bell = { f: T.D5, v: 0.30 }; }
      if (bar === 4 && s === 4) ev.bell = { f: T.F6, v: 0.30 };   // 「门面效应实验」踩拍
      if (bar === 8 && s === 0) { ev.boom = true; ev.bell = { f: T.A5, v: 0.34 }; ev.harp = { scale: [T.D4, T.F4, T.A4, T.D5, T.F5, T.A5] }; }
      if (bar === 9) {
        if (s === 0) ev.riser = { dur: BAR_DUR * 0.92, v: 0.46 };
        if (s >= 4) ev.snare = 0.26 + (s - 4) * 0.035;
      }
    }
    /* ---------- ACT 3 · Bars 10-14 (20.00 - 30.00s) DROP #1 原理 ---------- */
    else if (bar < 15) {
      if (K2B[s]) ev.kick = 0.92;
      if (s === 4 || s === 12) ev.perc = { type: "rim", v: 0.44 };
      if (s % 2 === 0) ev.perc = { type: "shaker", v: s % 4 === 2 ? 0.32 : 0.18 };
      if (s % 4 === 2) ev.ohat = 0.15;
      if (s === 0 || s === 6 || s === 10) ev.bass = { f: cC.bass, dur: STEP_DUR * 3, v: 0.54 };
      if (s === 3 || s === 13) ev.bass = { f: cC.bass * 2, dur: STEP_DUR * 1.6, v: 0.40, glide: cC.bass };
      if (s === 0) ev.keys = { notes: cC.chord, dur: BAR_DUR * 0.96, v: 0.44 };
      if (s === 6) ev.keys = { notes: cC.chord, dur: BAR_DUR * 0.42, v: 0.32 };
      if (s % 2 === 0) ev.arp = { f: cC.arp[(s / 2) % 8], v: 0.22 };
      if (bar === 10 && s === 0) {
        ev.boom = true;
        ev.bell = { f: T.A5, v: 0.34 };
        ev.harp = { scale: [T.D4, T.F4, T.A4, T.D5, T.F5, T.A5, T.D6] };
      }
      if (bar === 10 && s === 4) ev.bell = { f: T.F6, v: 0.28 };  // 「留面子效应」踩拍
      if (bar === 13 && s === 0) { ev.bell = { f: T.C6, v: 0.32 }; ev.harp = { scale: [T.G4, T.B4, T.D5, T.G5, T.B5, T.D6] }; }
      if (bar === 14 && s >= 12) ev.snare = 0.30 + (s - 12) * 0.07;
      if (bar === 14 && s === 12) ev.riser = { dur: BEAT_DUR, v: 0.36 };
    }
    /* ---------- ACT 4 · Bars 15-19 (30.00 - 40.00s) 4 种假让步 + 磁带急停 ---------- */
    else if (bar < 20) {
      if (bar < 19) {
        if (K2B[s]) ev.kick = 0.90;
        if (s === 4 || s === 12) ev.perc = { type: "rim", v: 0.42 };
        if (s % 2 === 0) ev.perc = { type: "shaker", v: s % 4 === 2 ? 0.32 : 0.20 };
        if (s % 4 === 2) ev.ohat = 0.19;
        if (s % 2 === 0) ev.bass = { f: s % 4 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.5, v: 0.52 };
        if (s === 0 || s === 6) ev.keys = { notes: cC.chord, dur: BAR_DUR * 0.4, v: 0.36 };
        if (s === 0) {
          ev.bell = { f: [T.A5, T.G5, T.F5, T.E5][bar - 15], v: 0.32 };   // 4 种假让步踩拍
          ev.snare = 0.40;
        }
      } else {
        // Bar 19：前 12 步极限攀升，第 12 步（39.50s）磁带急停留白
        if (s < 12) {
          if (s % 4 === 0) ev.kick = 0.90;
          ev.bass = { f: T.A1 * (1 + s * 0.07), dur: STEP_DUR * 0.9, v: 0.50 };
          ev.perc = { type: "shaker", v: 0.24 + s * 0.008 };
          ev.snare = 0.26 + s * 0.03;
          if (s === 0) ev.riser = { dur: BAR_DUR * 0.70, v: 0.52 };
          if (s === 0) ev.keys = { notes: cC.chord, dur: BAR_DUR * 0.7, v: 0.36 };
        } else if (s === 12) {
          ev.fx = { type: "tape", dur: BEAT_DUR * 0.95, v: 0.46 };
        }
      }
    }
    /* ---------- ACT 5 · Bars 20-25 (40.00 - 52.00s) BIG DROP · F 大调 ---------- */
    else if (bar < 26) {
      if (K2B[s]) ev.kick = 0.96;
      if (s === 4 || s === 12) ev.perc = { type: "rim", v: 0.48 };
      if (s % 2 === 0) ev.perc = { type: "shaker", v: s % 4 === 2 ? 0.34 : 0.20 };
      if (s % 4 === 2) ev.ohat = 0.21;
      if (s === 0 || s === 6 || s === 10) ev.bass = { f: cW.bass, dur: STEP_DUR * 3, v: 0.56 };
      if (s === 3 || s === 13) ev.bass = { f: cW.bass * 2, dur: STEP_DUR * 1.6, v: 0.42, glide: cW.bass };
      if (s === 0) ev.keys = { notes: cW.chord, dur: BAR_DUR * 0.96, v: 0.48 };
      if (s === 6) ev.keys = { notes: cW.chord, dur: BAR_DUR * 0.42, v: 0.34 };
      if (s % 2 === 0) ev.arp = { f: cW.arp[(s / 2) % 8], v: 0.26 };
      const ld = WARM_LEAD[s];
      if (ld) ev.lead = { f: ld, dur: STEP_DUR * 2.6, v: 0.34 };
      if (bar === 20 && s === 0) {
        ev.boom = true;
        ev.shatter = true;
        ev.bell = { f: T.G6, v: 0.34 };
        ev.harp = { scale: [T.F4, T.A4, T.C5, T.F5, T.A5, T.C6, T.F6] };
      }
      if (bar === 20 && s === 4) ev.bell = { f: T.F6, v: 0.28 };  // 「反向出价」踩拍
      if (bar === 23 && s === 0) {
        ev.boom = true;
        ev.bell = { f: T.C6, v: 0.36 };
        ev.harp = { scale: [T.Bb4, T.D5, T.F5, T.Bb5, T.D6, T.F6] };
      }
      if (bar === 25 && s >= 12) ev.snare = 0.30 + (s - 12) * 0.07;
    }
    /* ---------- ACT 6 · Bars 26-29 (52.00 - 60.00s) 终章 ---------- */
    else {
      if (bar === 26 && s === 0) {
        ev.kick = 0.80;
        ev.boom = true;
        ev.keys = { notes: [T.A3, T.C4, T.E4, T.G4, T.C5], dur: BAR_DUR * 1.9, v: 0.46 };
        ev.bass = { f: T.F1, dur: BAR_DUR * 1.9, v: 0.50 };
        ev.bell = { f: T.G6, v: 0.32 };
        ev.harp = { scale: [T.F4, T.A4, T.C5, T.E5, T.G5, T.A5, T.C6] };
      }
      if (bar === 26 && s % 4 === 0 && s > 0) ev.arp = { f: cW.arp[(s / 4) % 8], v: 0.25 };
      if (bar === 27) {
        if (s === 0) {
          ev.keys = { notes: [T.A3, T.Bb3, T.D4, T.F4], dur: BAR_DUR * 1.9, v: 0.36 };
          ev.bass = { f: T.Bb1, dur: BAR_DUR * 1.9, v: 0.44 };
          ev.bell = { f: T.F6, v: 0.26 };
        }
        if (s % 4 === 0) ev.arp = { f: cW.arp[(s / 4) % 8], v: 0.23 };
      }
      if (bar === 28) {
        if (s === 0) {
          ev.kick = 0.60;
          ev.keys = { notes: [T.F3, T.A3, T.Bb3, T.D4], dur: BAR_DUR * 1.9, v: 0.36 };
          ev.bass = { f: T.G1, dur: BAR_DUR * 1.9, v: 0.44 };
          ev.harp = { scale: [T.G4, T.Bb4, T.D5, T.F5, T.A5] };
        }
        if (s % 4 === 0) ev.arp = { f: cW.arp[(s / 4) % 8], v: 0.21 };
      }
      if (bar === 29) {
        if (s === 0) {
          ev.keys = { notes: [T.F3, T.A3, T.C4, T.F4], dur: BAR_DUR * 1.6, v: 0.34 };
          ev.bass = { f: T.F1, dur: BAR_DUR * 1.6, v: 0.42 };
          ev.bell = { f: T.C6, v: 0.34 };
        }
        if (s === 6) ev.bell = { f: T.F5, v: 0.20 };
      }
    }
    score[step] = ev;
  }
})();

function scheduleStep(step, time) {
  const ev = score[step];
  if (!ev) return;
  const t = time + (step % 2 === 1 ? SWING : 0);
  if (ev.kick) playKick(t, ev.kick);
  if (ev.clap) playClap(t, ev.clap);
  if (ev.hat) playHat(t, ev.hat, false);
  if (ev.ohat) playHat(t, ev.ohat, true);
  if (ev.snare) playSnare(t, ev.snare);
  if (ev.perc) {
    if (ev.perc.type === "rim") playRim(t, ev.perc.v);
    else if (ev.perc.type === "shaker") playShaker(t, ev.perc.v);
  }
  if (ev.bass) play808(t, ev.bass.f, ev.bass.dur, ev.bass.v, ev.bass.glide);
  if (ev.keys) playRhodes(t, ev.keys.notes, ev.keys.dur, ev.keys.v);
  if (ev.pad) playRhodes(t, ev.pad.notes, ev.pad.dur, ev.pad.v);
  if (ev.arp) playArp(t, ev.arp.f, ev.arp.v);
  if (ev.lead) playLead(t, ev.lead.f, ev.lead.dur, ev.lead.v);
  if (ev.bell) playBell(t, ev.bell.f, ev.bell.v);
  if (ev.harp) playHarp(t, ev.harp.scale);
  if (ev.boom) playBoom(t);
  if (ev.riser) playRiser(t, ev.riser.dur, ev.riser.v);
  if (ev.shatter) playShatter(t);
  if (ev.fx && ev.fx.type === "tape") playTapeStop(t, ev.fx.dur);
}

/* =====================================================================
   Canvas 2D · 门缝光柱 + 请求标尺
===================================================================== */
const canvas = document.getElementById("heroCanvas");
const ctx = canvas.getContext("2d");
const CW = 1080, CH = 1920;
const CX = 540;

const DOOR = { cx: 400, cy: 760, w: 240, h: 460 };
const RULER = { x0: 700, x1: 760, yb: 980, yt: 540 };

const WORLD_INIT = {
  cy: 760,
  dustAlpha: 0.55,
  spectrum: 0,
  coldMix: 1,
  doorAlpha: 0,
  doorOpen: 0,
  doorWarm: 0,
  rulerAlpha: 0,
  marker: 0.22,
  markerCol: 0,
  reject: 0,
  compareAlpha: 0,
  compareA: 0,
  compareB: 0,
  fakeAlpha: 0,
  fakeBase: 0,
  truthAlpha: 0,
  shatterAlpha: 0,
  finaleAlpha: 0,
  flash: 0
};
const world = JSON.parse(JSON.stringify(WORLD_INIT));

const dust = [];
for (let i = 0; i < 170; i++) {
  dust.push({ x: Math.random() * CW, y: Math.random() * CH, z: 0.2 + Math.random() * 0.8, ph: Math.random() * Math.PI * 2, col: i % 6 === 0 ? "#FF5A4E" : (i % 4 === 0 ? "#F5C451" : "#2EE6A6") });
}
const shards = [];
for (let i = 0; i < 180; i++) {
  const ang = Math.random() * Math.PI * 2;
  shards.push({ a: ang, spd: 240 + Math.random() * 880, size: 2 + Math.random() * 5.5, rot: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 14, col: i % 3 === 0 ? "#2EE6A6" : (i % 4 === 0 ? "#FF5A4E" : "#5AC8FA") });
}

let lastStepFired = -1;

function mixRGB(a, b, k) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)}, ${Math.round(a[1] + (b[1] - a[1]) * k)}, ${Math.round(a[2] + (b[2] - a[2]) * k)})`;
}

/* 门：两片门板 + 门缝光柱 */
function drawDoor(cx, cy, w, h, open, alpha, warm, glow) {
  if (alpha <= 0.01) return;
  const x0 = cx - w / 2, y0 = cy - h / 2;
  const gap = Math.max(2, open * w * 0.58);
  const pw = (w - gap) / 2;
  const col = mixRGB([255, 90, 78], [46, 230, 166], warm);

  ctx.save();
  ctx.globalAlpha = alpha;
  // 门缝光柱
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const lg = ctx.createLinearGradient(0, y0, 0, y0 + h + 130);
  lg.addColorStop(0, `rgba(${warm > 0.5 ? "180, 255, 225" : "255, 210, 200"}, ${0.18 + glow * 0.45})`);
  lg.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(cx - gap / 2, y0); ctx.lineTo(cx + gap / 2, y0);
  ctx.lineTo(cx + gap / 2 + 80, y0 + h + 130); ctx.lineTo(cx - gap / 2 - 80, y0 + h + 130);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.fillStyle = "rgba(14, 18, 24, 0.94)";
  ctx.strokeStyle = col;
  ctx.lineWidth = 5;
  ctx.shadowColor = col; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.roundRect(x0, y0, pw, h, 6); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(x0 + w - pw, y0, pw, h, 6); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x0 + pw - 16, cy + 20, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x0 + w - pw + 16, cy + 20, 8, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha * (0.45 + glow * 0.55);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 4;
  ctx.shadowColor = "#FFFFFF"; ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.moveTo(cx, y0 + 8); ctx.lineTo(cx, y0 + h - 8); ctx.stroke();
  ctx.restore();
}

/* 请求标尺 + 滑块 */
function drawRuler(alpha, marker, markerCol, reject, fakeBase, fakeAlpha, truthAlpha) {
  if (alpha <= 0.01) return;
  const { x0, x1, yb, yt } = RULER;
  const H = yb - yt;
  const col = mixRGB([255, 90, 78], [46, 230, 166], markerCol);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(12, 16, 22, 0.90)";
  ctx.strokeStyle = "rgba(90, 200, 250, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x0, yt, x1 - x0, H, 12); ctx.fill(); ctx.stroke();

  // 刻度
  for (let i = 0; i <= 8; i++) {
    const y = yb - i * H / 8;
    const major = i % 4 === 0;
    ctx.strokeStyle = major ? "rgba(232,238,252,0.75)" : "rgba(232,238,252,0.30)";
    ctx.lineWidth = major ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x0 + (major ? 4 : 14), y);
    ctx.lineTo(x1 - (major ? 4 : 14), y);
    ctx.stroke();
  }

  // 标签
  ctx.font = '900 26px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = "left";
  ctx.fillStyle = "#FF8E85";
  ctx.fillText("大请求", x1 + 18, yt + 26);
  ctx.fillStyle = "#2EE6A6";
  ctx.fillText("小请求", x1 + 18, yb - 8);

  // 被抬高的假基准线（Act 4）—— 标签放左侧，避开右侧刻度文字
  if (fakeAlpha > 0.01) {
    const fy = yb - fakeBase * H;
    ctx.globalAlpha = alpha * fakeAlpha;
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = "#F5C451";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0 - 150, fy); ctx.lineTo(x1 + 30, fy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '800 24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = "right";
    ctx.fillStyle = "#F5C451";
    ctx.fillText("虚高基准", x0 - 70, fy - 14);
    ctx.textAlign = "left";
  }

  // 真实价值线（Act 5）
  if (truthAlpha > 0.01) {
    const ty = yb - 0.25 * H;
    ctx.globalAlpha = alpha * truthAlpha;
    ctx.setLineDash([14, 8]);
    ctx.strokeStyle = "#2EE6A6";
    ctx.lineWidth = 4;
    ctx.shadowColor = "#2EE6A6"; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.moveTo(x0 - 150, ty); ctx.lineTo(x1 + 30, ty); ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    ctx.font = '800 24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = "right";
    ctx.fillStyle = "#2EE6A6";
    ctx.fillText("真实价值", x0 - 70, ty - 14);
    ctx.textAlign = "left";
  }

  // 滑块
  ctx.globalAlpha = alpha;
  const my = yb - marker * H;
  ctx.fillStyle = col;
  ctx.shadowColor = col; ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.moveTo(x0 - 16, my); ctx.lineTo(x0 - 54, my - 20); ctx.lineTo(x0 - 54, my + 20);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(x0, my - 5, x1 - x0, 10);
  ctx.shadowBlur = 0;

  // 被拒的 X
  if (reject > 0.01) {
    ctx.globalAlpha = alpha * reject;
    ctx.strokeStyle = "#FF5A4E";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.shadowColor = "#FF5A4E"; ctx.shadowBlur = 20;
    const r = 34;
    ctx.beginPath();
    ctx.moveTo(x0 - 110 - r, my - r); ctx.lineTo(x0 - 110 + r, my + r);
    ctx.moveTo(x0 - 110 + r, my - r); ctx.lineTo(x0 - 110 - r, my + r);
    ctx.stroke();
  }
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
    const len = (16 + wave * 70 * (0.45 + p.kick * 0.75 + p.keys * 0.45)) * alpha;
    const ca = Math.cos(a), sa = Math.sin(a);
    ctx.strokeStyle = warm ? (i % 2 === 0 ? "#2EE6A6" : "#F5C451") : (i % 2 === 0 ? "#5AC8FA" : "#FF5A4E");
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
  const energy = Math.min(1, p.kick * 0.55 + p.keys * 0.45 + p.bell * 0.4 + p.arp * 0.25);
  const cx = CX, cy = world.cy;
  const warm = world.coldMix < 0.5;

  if (stepIdx !== lastStepFired && isPlaying) {
    lastStepFired = stepIdx;
    if (stepIdx === 4) spawnShock(DOOR.cx, DOOR.cy, "#FF5A4E", 640, 6);     // 0.50s「你一定会拒绝」
    if (stepIdx === 32) spawnShock(cx, cy, "#FF5A4E", 700, 5);              // 4.00s Act1 横幅
    if (stepIdx === 64) spawnShock(cx, cy, "#5AC8FA", 620, 5);              // 8.00s Act2 登场
    if (stepIdx === 68) spawnShock(cx, cy, "#FF5A4E", 660, 6);              // 8.50s「门面效应实验」
    if (stepIdx === 128) { spawnShock(cx, cy, "#FFFFFF", 820, 8); spawnShock(cx, cy, "#2EE6A6", 640, 5); } // 16.00s 50% vs 17%
    if (stepIdx === 160) { spawnShock(cx, cy, "#FFFFFF", 980, 9); spawnShock(cx, cy, "#5AC8FA", 820, 7); } // 20.00s DROP #1
    if (stepIdx === 164) spawnShock(cx, cy, "#2EE6A6", 700, 5);             // 20.50s「留面子效应」
    if (stepIdx === 208) spawnShock(cx, cy, "#F5C451", 800, 7);             // 26.00s 条件碑
    if (stepIdx >= 240 && stepIdx <= 288 && (stepIdx - 240) % 16 === 0) {   // 4 种假让步
      spawnShock(RULER.x0 - 110, RULER.yb - world.marker * (RULER.yb - RULER.yt), "#FF5A4E", 560, 6);
      spawnShock(cx, cy, "#FF5A4E", 520, 4);
    }
    if (stepIdx === 316) spawnShock(cx, cy, "#FFFFFF", 780, 8);             // 39.50s 磁带急停
    if (stepIdx === 320) {                                                  // 40.00s BIG DROP 三连虹彩
      spawnShock(cx, cy, "#FFFFFF", 1040, 11);
      spawnShock(cx, cy, "#2EE6A6", 880, 8);
      spawnShock(cx, cy, "#F5C451", 720, 6);
    }
    if (stepIdx === 324) spawnShock(cx, cy, "#2EE6A6", 680, 5);             // 40.50s「反向出价」
    if (stepIdx === 368) spawnShock(cx, cy, "#2EE6A6", 900, 8);             // 46.00s 法则 2
    if (stepIdx === 416) spawnShock(cx, cy, "#5AC8FA", 940, 7);             // 52.00s 终章
  }

  // 0. 整幅铺满不透明底色
  ctx.fillStyle = "#06070B";
  ctx.fillRect(0, 0, CW, CH);

  ctx.save();
  const camZoom = 1 + energy * 0.016;
  ctx.translate(cx, cy); ctx.scale(camZoom, camZoom); ctx.translate(-cx, -cy);

  // 1. 背景：冷调 D 小调 → 暖调 F 大调
  const m = world.coldMix;
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 1300);
  bg.addColorStop(0, `rgba(${Math.round(14 + 14 * (1 - m))}, ${Math.round(34 + 22 * (1 - m))}, ${Math.round(58 - 30 * (1 - m))}, ${0.72 + energy * 0.25})`);
  bg.addColorStop(0.5, `rgba(${Math.round(10 + 12 * (1 - m))}, ${Math.round(16 + 14 * (1 - m))}, ${Math.round(22 - 12 * (1 - m))}, 0.55)`);
  bg.addColorStop(1, "#06070B");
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
    ctx.fillStyle = warm && i % 3 === 0 ? "#2EE6A6" : d.col;
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(x, y, (0.8 + d.z * 2.4) * (1 + p.arp * 0.4), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // 3. 椭圆频谱环
  drawSpectrum(cx, cy, world.spectrum, p, warm);

  // 4. 地面线
  const groundA = Math.max(world.doorAlpha, world.rulerAlpha, world.compareAlpha);
  if (groundA > 0.01) {
    ctx.save();
    ctx.globalAlpha = 0.5 * groundA;
    ctx.strokeStyle = warm ? "rgba(46,230,166,0.42)" : "rgba(255,90,78,0.42)";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(90, 994); ctx.lineTo(990, 994); ctx.stroke();
    ctx.restore();
  }

  /* ---------- 5. Act 2：两扇门对比 ---------- */
  if (world.compareAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = world.compareAlpha;
    drawDoor(300, 760, 200, 420, world.compareA, world.compareAlpha, 0, 0.1);
    drawDoor(760, 760, 200, 420, world.compareB, world.compareAlpha, 1, 0.7);
    ctx.globalAlpha = world.compareAlpha;
    ctx.font = '900 26px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = "#5AC8FA";
    ctx.fillText("直接请求", 300, 486);
    ctx.fillStyle = "#2EE6A6";
    ctx.fillText("先大后小", 760, 486);
    ctx.font = '900 46px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = "rgba(232,238,252,0.50)";
    ctx.fillText("17%", 300, 536);
    ctx.fillStyle = "#2EE6A6";
    ctx.shadowColor = "#2EE6A6"; ctx.shadowBlur = 18;
    ctx.fillText("50%", 760, 536);
    ctx.restore();
  }

  /* ---------- 6. 主门 + 请求标尺 ---------- */
  if (world.doorAlpha > 0.01) {
    drawDoor(DOOR.cx, DOOR.cy, DOOR.w, DOOR.h, world.doorOpen, world.doorAlpha, world.doorWarm, world.doorWarm);
  }
  if (world.rulerAlpha > 0.01) {
    drawRuler(world.rulerAlpha, world.marker, world.markerCol, world.reject, world.fakeBase, world.fakeAlpha, world.truthAlpha);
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
    fg.addColorStop(0, "#2EE6A6");
    fg.addColorStop(0.5, "#FFFFFF");
    fg.addColorStop(1, "#5AC8FA");
    ctx.strokeStyle = fg; ctx.lineWidth = 5;
    ctx.shadowColor = "#2EE6A6"; ctx.shadowBlur = 36;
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
    fg.addColorStop(0.5, `rgba(46, 230, 166, ${world.flash * 0.26})`);
    fg.addColorStop(1, "rgba(90, 200, 250, 0)");
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, CW, CH);
  }
}

/* =====================================================================
   60 秒 120 BPM (30 Bars) 主时间轴
===================================================================== */
const sObj = { pct: 0 };

tl.to("#progressFill", { width: "100%", duration: TOTAL_DUR, ease: "none" }, 0);

/* ---------- ACT 1 · Bars 0-3 (0 - 8.00s) ---------- */
tl.to(world, { doorAlpha: 1, rulerAlpha: 1, duration: 0.6 }, b(0))
  // 大请求：滑块冲到顶 → 被拒（X）→ 让步到低位 → 门缝打开
  .to(world, { marker: 0.96, duration: 0.7, ease: "power2.out" }, b(0))
  .to(world, { reject: 1, duration: 0.3, ease: "back.out(2.4)" }, b(0) + BEAT_DUR)
  .to(world, { marker: 0.24, markerCol: 1, doorOpen: 0.42, doorWarm: 1, duration: 0.9, ease: "back.out(1.6)" }, b(1))
  .to(world, { reject: 0, duration: 0.4 }, b(1) + BEAT_DUR)
  .set("#c1", { opacity: 1 }, b(0))
  .from("#c1 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(0))
  .from(".vf-corner", { scale: 0, opacity: 0, duration: 0.5, stagger: 0.06, ease: "back.out(2.2)" }, b(0))
  .from(".c1-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(0));
punchHighlight("#hl1", b(0) + BEAT_DUR);

tl.fromTo("#c1b", { opacity: 0, y: 28, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.5 }, b(2));

tl.to(["#c1", "#c1b"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(4) - 0.38)
  .to(world, { doorAlpha: 0, rulerAlpha: 0, duration: 0.35, ease: "power2.in" }, b(4) - 0.36);

/* ---------- ACT 2 · Bars 4-9 (8.00 - 20.00s) ---------- */
tl.to(world, { compareAlpha: 1, duration: 0.5 }, b(4))
  .to(world, { compareA: 0.17, compareB: 0.17, duration: 0.8, ease: "power2.out" }, b(4) + BEAT_DUR)
  .set("#c2", { opacity: 1 }, b(4))
  .set("#c2b1", { opacity: 1 }, b(4))
  .from("#c2 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(4))
  .from(".c2-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(4));
punchHighlight("#hl2", b(4) + BEAT_DUR);

tl.to("#trialA", { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, b(4) + BEAT_DUR * 2)
  .to("#trialB", { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, b(5))
  // Bar 6：实验组的门被"大请求"撞上再打开
  .to(world, { compareA: 0.17, compareB: 0.02, duration: 0.4, ease: "power2.in" }, b(6))
  .to(world, { compareB: 0.50, duration: 0.9, ease: "back.out(1.8)" }, b(7));

// Bar 8 (16.00s)：50% vs 17% 揭晓
tl.to("#c2b1", { opacity: 0, y: -16, duration: 0.30, ease: "power2.in" }, b(8) - 0.34)
  .fromTo("#c2b2", { opacity: 0, y: 30, scale: 0.90 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.5)" }, b(8))
  .to(sObj, {
    pct: 50, duration: 0.95, ease: "expo.out",
    onUpdate: () => { document.getElementById("stat50").textContent = Math.round(sObj.pct) + "%"; }
  }, b(8))
  .to(world, { compareAlpha: 0, duration: 0.35, ease: "power2.in" }, b(10) - 0.38)
  .to(["#c2", "#c2b2"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(10) - 0.38);

/* ---------- ACT 3 · Bars 10-14 (20.00 - 30.00s) DROP #1 ---------- */
tl.fromTo(world, { flash: 0.78 }, { flash: 0, duration: 0.55 }, b(10))
  .to(world, { doorAlpha: 1, rulerAlpha: 1, doorOpen: 0.02, doorWarm: 0, marker: 0.96, markerCol: 0, reject: 0, duration: 0.4 }, b(10))
  .set("#c3", { opacity: 1 }, b(10))
  .from("#c3 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(10))
  .from(".c3-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(10));
punchHighlight("#hl3", b(10) + BEAT_DUR);

// 机制循环：大请求 → 被拒 → 让步 → 门开
tl.to(world, { reject: 1, duration: 0.3, ease: "back.out(2.4)" }, b(11))
  .to(world, { marker: 0.24, markerCol: 1, doorOpen: 0.55, doorWarm: 1, duration: 0.9, ease: "back.out(1.6)" }, b(12))
  .to(world, { reject: 0, duration: 0.4 }, b(12) + BEAT_DUR);

tl.fromTo("#c3b1", { opacity: 0, y: 26, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.48 }, b(11))
  .to("#c3b1", { opacity: 0, y: -16, duration: 0.3, ease: "power2.in" }, b(13) - 0.34)
  .fromTo("#c3b2", { opacity: 0, y: 26, scale: 0.93 }, { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: "back.out(1.4)" }, b(13))
  .to(["#c3", "#c3b2"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(15) - 0.38)
  .to(world, { doorAlpha: 0, rulerAlpha: 0, duration: 0.35, ease: "power2.in" }, b(15) - 0.36);

/* ---------- ACT 4 · Bars 15-19 (30.00 - 40.00s) ---------- */
tl.to(world, { doorAlpha: 1, rulerAlpha: 1, doorOpen: 0.18, doorWarm: 0, marker: 0.30, markerCol: 0, fakeAlpha: 0, duration: 0.45 }, b(15))
  .set("#c4", { opacity: 1 }, b(15))
  .set("#c4b", { opacity: 1 }, b(15))
  .from("#c4 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(15))
  .from(".c4-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(15));
punchHighlight("#hl4", b(15) + BEAT_DUR);

// 4 种假让步：滑块先冲到虚高位，再"降"到被抬高的基准
for (let i = 0; i < 4; i++) {
  tl.to("#tr" + (i + 1), { opacity: 1, x: 0, rotation: 0, duration: 0.42, ease: "back.out(1.7)" }, b(15 + i))
    .to(world, { marker: 0.96, duration: 0.30, ease: "power2.out" }, b(15 + i))
    .to(world, { fakeAlpha: 1, fakeBase: 0.52, duration: 0.3 }, b(15 + i))
    .to(world, { marker: 0.52, doorOpen: 0.18 + (i + 1) * 0.10, duration: 0.45, ease: "back.out(1.8)" }, b(15 + i) + BEAT_DUR);
}

// Bar 19：极速蓄力 → 39.50s 磁带急停（画面冻结定格）
tl.to(world, { marker: 0.98, doorOpen: 0.05, duration: BAR_DUR * 0.72, ease: "power2.in" }, b(19))
  .to(["#c4", "#c4b"], { opacity: 0, scale: 0.92, duration: 0.16, ease: "power2.in" }, b(20) - 0.16)
  .to(world, { doorAlpha: 0, rulerAlpha: 0, fakeAlpha: 0, duration: 0.16, ease: "power2.in" }, b(20) - 0.16);

/* ---------- ACT 5 · Bars 20-25 (40.00 - 52.00s) BIG DROP ---------- */
tl.fromTo(world, { flash: 1.0 }, { flash: 0.0, duration: 0.5, ease: "power2.out" }, b(20))
  .to(world, { shatterAlpha: 1, duration: 1.5, ease: "power2.out" }, b(20))
  .to(world, { coldMix: 0, spectrum: 1, duration: 0.5 }, b(20))
  .to(world, { doorAlpha: 1, rulerAlpha: 1, doorOpen: 0.05, doorWarm: 1, marker: 0.98, markerCol: 0, duration: 0.4 }, b(20))
  // 亮出真实价值线，滑块落回真实价值，门完全打开
  .to(world, { truthAlpha: 1, duration: 0.4, ease: "back.out(2.0)" }, b(20) + BEAT_DUR)
  .to(world, { marker: 0.25, markerCol: 1, doorOpen: 0.95, duration: 1.0, ease: "back.out(1.6)" }, b(20) + BEAT_DUR * 2)
  .set("#c5", { opacity: 1 }, b(20))
  .from("#c5 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(20))
  .from(".c5-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(20));
punchHighlight("#hl5", b(20) + BEAT_DUR);

tl.fromTo("#c5b1", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.4)" }, b(21))
  .to("#c5b1", { opacity: 0, y: -16, duration: 0.32, ease: "power2.in" }, b(23) - 0.34)
  .fromTo(world, { flash: 0.6 }, { flash: 0, duration: 0.5 }, b(23))
  .fromTo("#c5b2", { opacity: 0, y: 30, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.4)" }, b(23));

tl.to(world, { doorAlpha: 0, rulerAlpha: 0, truthAlpha: 0, spectrum: 0, duration: 0.45, ease: "power2.in" }, b(26) - 0.48)
  .to(["#c5", "#c5b2"], { opacity: 0, y: -18, duration: 0.42, ease: "power2.in" }, b(26) - 0.44);

/* ---------- ACT 6 · Bars 26-29 (52.00 - 60.00s) 终章 ---------- */
tl.fromTo(world, { flash: 0.65 }, { flash: 0, duration: 0.75 }, b(26))
  .to(world, { finaleAlpha: 1, duration: 1.1 }, b(26))
  .set("#c6", { opacity: 1 }, b(26))
  .from(".c6-m", { yPercent: 115, duration: 0.9, stagger: BEAT_DUR * 1.4 }, b(26));
punchHighlight("#hl6", b(27));

tl.from("#c6line", { scaleX: 0, opacity: 0, duration: 0.85 }, b(27) + BEAT_DUR)
  .from("#c6badge", { y: 18, opacity: 0, duration: 0.85 }, b(27) + BEAT_DUR * 2);

function resetExtra() {
  sObj.pct = 0;
  document.getElementById("stat50").textContent = "0%";
}

//@@CORE_TAIL@@

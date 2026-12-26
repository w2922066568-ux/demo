/* =====================================================================
   皮格马利翁效应 · THE PYGMALION EFFECT
   124 BPM · 31 Bars · 496 Steps = 精准 60.000s
   编曲配方 #4：不协和转协和实验电声
     Act 1-4：三全音失调拉弦刺音 + 酸性共振贝斯 + 880Hz 调音叉留白
     Act 5-6：瞬间锁相为宽广 A Lydian 大调
===================================================================== */
const BPM = 124;
const BEAT_DUR = 60 / BPM;
const STEP_DUR = BEAT_DUR / 4;
const BAR_DUR = BEAT_DUR * 4;
const TOTAL_BARS = 31;
const TOTAL_STEPS = TOTAL_BARS * 16;
const TOTAL_DUR = 60.0;

//@@CORE_HEAD@@

/* ---------- 音高表 ---------- */
const TONES = {
  A1: 55.00, B1: 61.74, Cs2: 69.30, D2: 73.42, E2: 82.41, F2: 87.31, Fs2: 92.50, G2: 98.00, A2: 110.00,
  A3: 220.00, B3: 246.94, C4: 261.63, Cs4: 277.18, D4: 293.66, Ds4: 311.13, E4: 329.63, F4: 349.23,
  Fs4: 369.99, G4: 392.00, Gs4: 415.30, As4: 466.16, A4: 440.00, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Ds5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99,
  G5: 783.99, Gs5: 830.61, A5: 880.00, B5: 987.77,
  C6: 1046.50, Cs6: 1108.73, D6: 1174.66, E6: 1318.51, Fs6: 1479.98, Gs6: 1661.22, A6: 1760.00
};
const T = TONES;

/* 冷调（失调）：Am → F → Dm → E，每组带一个三全音刺音 */
const COLD = [
  { bass: T.A1, chord: [T.A3, T.C4, T.E4, T.B4], stab: [T.A4, T.Ds5, T.E5], arp: [T.A4, T.C5, T.E5, T.B5, T.E5, T.C5, T.A4, T.E5] },
  { bass: T.F2, chord: [T.F3, T.A3, T.C4, T.E4], stab: [T.F4, T.B4, T.C5], arp: [T.F4, T.A4, T.C5, T.E5, T.C5, T.A4, T.F4, T.C5] },
  { bass: T.D2, chord: [T.F3, T.A3, T.D4, T.E4], stab: [T.D4, T.Gs4, T.A4], arp: [T.D5, T.F5, T.A5, T.E6, T.A5, T.F5, T.D5, T.A5] },
  { bass: T.E2, chord: [T.E3, T.Gs3, T.B3, T.D4], stab: [T.E4, T.As4, T.B4], arp: [T.E5, T.Gs5, T.B5, T.D6, T.B5, T.Gs5, T.E5, T.B5] }
];
/* 暖调（A Lydian）：Amaj9#11 → B6/9 → C#m7 → F#m7 */
const WARM = [
  { bass: T.A1, chord: [T.A3, T.Cs4, T.E4, T.Gs4, T.B4], arp: [T.A4, T.Cs5, T.E5, T.Gs5, T.B5, T.Gs5, T.E5, T.Cs5] },
  { bass: T.B1, chord: [T.B3, T.Ds4, T.Fs4, T.Gs4], arp: [T.B4, T.Ds5, T.Fs5, T.Gs5, T.Fs5, T.Ds5, T.B4, T.Fs5] },
  { bass: T.Cs2, chord: [T.Cs4, T.E4, T.Gs4, T.B4], arp: [T.Cs5, T.E5, T.Gs5, T.B5, T.Gs5, T.E5, T.Cs5, T.E5] },
  { bass: T.Fs2, chord: [T.Fs3, T.A3, T.Cs4, T.E4], arp: [T.Fs5, T.A5, T.Cs6, T.E6, T.Cs6, T.A5, T.Fs5, T.A5] }
];
/* Act 5 主旋律（A Lydian 昂扬线） */
const WARM_LEAD = [
  T.E5, 0, T.Gs5, 0, T.A5, 0, T.Cs6, 0, T.B5, 0, T.A5, 0, T.Gs5, 0, T.E5, 0,
  T.Fs5, 0, T.A5, 0, T.Cs6, 0, T.E6, 0, T.Cs6, 0, T.B5, 0, T.A5, 0, T.Gs5, 0
];

/* ---------- 专属音色 ---------- */
/* 酸性共振贝斯：锯齿 + 高 Q 低通扫频 */
function playAcidBass(time, freq, dur, vol) {
  const o = audioCtx.createOscillator();
  const o2 = audioCtx.createOscillator();
  const flt = audioCtx.createBiquadFilter();
  const g = audioCtx.createGain();
  o.type = "sawtooth";
  o2.type = "square";
  o.frequency.setValueAtTime(freq, time);
  o2.frequency.setValueAtTime(freq * 0.5, time);
  flt.type = "lowpass"; flt.Q.value = 13;
  flt.frequency.setValueAtTime(Math.min(3400, freq * 22), time);
  flt.frequency.exponentialRampToValueAtTime(Math.max(160, freq * 2.4), time + Math.min(dur, 0.16));
  const g2 = audioCtx.createGain(); g2.gain.value = 0.38;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol * 0.60, time + 0.005);
  g.gain.setValueAtTime(vol * 0.46, time + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.05);
  o.connect(flt); o2.connect(g2); g2.connect(flt);
  flt.connect(g); g.connect(duckGain);
  o.start(time); o2.start(time);
  o.stop(time + dur + 0.08); o2.stop(time + dur + 0.08);
}

/* 失调拉弦刺音：三全音 / 小二度音簇 */
function playStab(time, notes, dur, vol) {
  const flt = audioCtx.createBiquadFilter();
  flt.type = "bandpass"; flt.Q.value = 1.1;
  flt.frequency.setValueAtTime(2600, time);
  flt.frequency.exponentialRampToValueAtTime(900, time + dur);
  flt.connect(busComp); flt.connect(hallSend);
  notes.forEach((f, ni) => {
    [-13, 0, 12].forEach(det => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, time);
      o.detune.setValueAtTime(det, time);
      const peak = (vol / Math.sqrt(notes.length)) * 0.22;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      o.connect(g); g.connect(flt);
      o.start(time); o.stop(time + dur + 0.03);
    });
  });
}

/* 880Hz 调音叉留白音 */
function playFork(time, vol) {
  [[1, 0.62, 2.3], [2, 0.16, 1.2], [3, 0.06, 0.7]].forEach(([ratio, amp, dec]) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(880 * ratio, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol * amp, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dec);
    o.connect(g); g.connect(busComp); g.connect(hallSend);
    o.start(time); o.stop(time + dec + 0.05);
  });
}

/* Lydian 宽广 Pad：五重失谐锯齿，缓起 */
function playPad(time, notes, dur, vol) {
  const flt = audioCtx.createBiquadFilter();
  flt.type = "lowpass"; flt.Q.value = 1.0;
  flt.frequency.setValueAtTime(900, time);
  flt.frequency.linearRampToValueAtTime(5600, time + dur * 0.25);
  flt.frequency.exponentialRampToValueAtTime(1600, time + dur);
  flt.connect(duckGain); flt.connect(hallSend);
  notes.forEach((f, ni) => {
    [-19, -9, 0, 9, 19].forEach(det => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, time);
      o.detune.setValueAtTime(det, time);
      const peak = (vol / Math.sqrt(notes.length)) * (ni === 0 ? 0.105 : 0.082);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.08);
      g.gain.setValueAtTime(peak * 0.88, time + dur * 0.7);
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

/* ---------- 496 步确定性乐谱 ---------- */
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

    /* ---------- ACT 1 · Bars 0-3 (0 - 7.74s) 失调钩子 ---------- */
    if (bar < 4) {
      if (bar === 0) {
        if (s === 0 || s === 8) ev.kick = 0.70;
        if (s === 0) ev.pad = { notes: cC.stab, dur: BAR_DUR * 0.9, v: 0.30 };
        if (s === 4) ev.fx = { type: "fork", v: 0.34 };          // 0.48s「真的变聪明」踩拍
        if (s === 0) ev.bass = { f: cC.bass, dur: BAR_DUR * 0.8, v: 0.42 };
        if (s === 10) ev.bass = { f: cC.bass * 2, dur: STEP_DUR * 2, v: 0.32 };
      } else {
        if (s % 4 === 0) ev.kick = 0.80;
        if (bar >= 2 && (s === 4 || s === 12)) ev.clap = 0.40;
        if (bar >= 2 && s % 2 === 0) ev.hat = s % 4 === 2 ? 0.28 : 0.15;
        if (s === 0 || s === 6 || s === 10) ev.pad = { notes: cC.stab, dur: STEP_DUR * 2.4, v: 0.26 };
        if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) ev.bass = { f: s % 6 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.7, v: 0.42 };
        if (bar === 1 && s === 0) ev.fx = { type: "fork", v: 0.24 };
        if (bar === 2 && s === 0) ev.bell = { f: T.A5, v: 0.22 };
        if (bar === 3) {
          if (s >= 12) ev.snare = 0.28 + (s - 12) * 0.07;
          if (s === 12) ev.riser = { dur: BEAT_DUR, v: 0.34 };
        }
      }
    }
    /* ---------- ACT 2 · Bars 4-9 (7.74 - 19.35s) 橡树小学实验 ---------- */
    else if (bar < 10) {
      if (s % 4 === 0) ev.kick = 0.82;
      if (s === 4 || s === 12) ev.clap = 0.44;
      if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.28 : 0.14;
      if (s === 14) ev.ohat = 0.22;
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) ev.bass = { f: s % 6 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.7, v: 0.46 };
      if (s === 0 || s === 6) ev.pad = { notes: cC.stab, dur: STEP_DUR * 2.6, v: 0.26 };
      if (s % 4 === 0) ev.arp = { f: cC.arp[(s / 4) % 8], v: 0.22 };
      if (bar === 4 && s === 0) { ev.boom = true; ev.fx = { type: "fork", v: 0.30 }; }
      if (bar === 4 && s === 4) ev.bell = { f: T.E6, v: 0.30 };   // 「橡树小学实验」踩拍
      if (bar === 8 && s === 0) { ev.boom = true; ev.bell = { f: T.A5, v: 0.34 }; ev.harp = { scale: [T.A3, T.C4, T.E4, T.A4, T.C5, T.E5, T.A5] }; }
      if (bar === 9) {
        if (s === 0) ev.riser = { dur: BAR_DUR * 0.92, v: 0.46 };
        if (s >= 4) ev.snare = 0.26 + (s - 4) * 0.035;
      }
    }
    /* ---------- ACT 3 · Bars 10-15 (19.35 - 30.97s) DROP #1 原理 ---------- */
    else if (bar < 16) {
      if (s % 4 === 0) ev.kick = 0.92;
      if (s === 4 || s === 12) ev.clap = 0.52;
      if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.32 : 0.17;
      if (s % 4 === 2) ev.ohat = 0.15;
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) ev.bass = { f: s % 6 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.8, v: 0.52 };
      if (s === 0) ev.pad = { notes: cC.chord, dur: BAR_DUR * 0.96, v: 0.34 };
      if (s === 0 || s === 6 || s === 12) ev.pad = { notes: cC.stab, dur: STEP_DUR * 2.2, v: 0.24 };
      if (s % 2 === 0) ev.arp = { f: cC.arp[(s / 2) % 8], v: 0.24 };
      if (bar === 10 && s === 0) {
        ev.boom = true;
        ev.bell = { f: T.A5, v: 0.34 };
        ev.harp = { scale: [T.A3, T.C4, T.E4, T.A4, T.C5, T.E5, T.A5] };
      }
      if (bar === 10 && s === 4) ev.bell = { f: T.E6, v: 0.28 };  // 「皮格马利翁效应」踩拍
      if (bar === 13 && s === 0) { ev.bell = { f: T.C6, v: 0.32 }; ev.harp = { scale: [T.D4, T.F4, T.A4, T.D5, T.F5, T.A5] }; }
      if (bar === 15 && s >= 12) ev.snare = 0.30 + (s - 12) * 0.07;
      if (bar === 15 && s === 12) ev.riser = { dur: BEAT_DUR, v: 0.36 };
    }
    /* ---------- ACT 4 · Bars 16-20 (30.97 - 40.65s) 4 张标签 + 骤停 ---------- */
    else if (bar < 21) {
      if (bar < 20) {
        if (s % 4 === 0) ev.kick = 0.88;
        if (s === 4 || s === 12) ev.clap = 0.50;
        if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.32 : 0.19;
        if (s % 4 === 2) ev.ohat = 0.19;
        if (s % 2 === 0) ev.bass = { f: s % 4 === 0 ? cC.bass : cC.bass * 2, dur: STEP_DUR * 1.5, v: 0.50 };
        if (s % 4 === 0) ev.pad = { notes: cC.stab, dur: STEP_DUR * 2.4, v: 0.30 };
        if (s === 0) {
          ev.bell = { f: [T.A5, T.G5, T.E5, T.C5][bar - 16], v: 0.32 };  // 4 张标签踩拍
          ev.snare = 0.44;
        }
      } else {
        // Bar 20：前 12 步极限攀升，第 12 步（40.16s）全场骤停，只响一声 880Hz 调音叉
        if (s < 12) {
          if (s % 4 === 0) ev.kick = 0.90;
          ev.bass = { f: T.E2 * (1 + s * 0.06), dur: STEP_DUR * 0.9, v: 0.50 };
          ev.pad = { notes: cC.stab, dur: STEP_DUR * 1.2, v: 0.26 + s * 0.008 };
          ev.snare = 0.26 + s * 0.03;
          ev.hat = 0.28;
          if (s === 0) ev.riser = { dur: BAR_DUR * 0.70, v: 0.52 };
        } else if (s === 12) {
          ev.fx = { type: "fork", v: 0.44 };
        }
      }
    }
    /* ---------- ACT 5 · Bars 21-26 (40.65 - 52.26s) BIG DROP · Lydian 锁相 ---------- */
    else if (bar < 27) {
      if (s % 4 === 0) ev.kick = 0.96;
      if (s === 4 || s === 12) ev.clap = 0.56;
      if (s % 2 === 0) ev.hat = s % 4 === 2 ? 0.34 : 0.19;
      if (s % 4 === 2) ev.ohat = 0.21;
      if (s === 0 || s === 6 || s === 10 || s === 14) ev.bass = { f: cW.bass, dur: STEP_DUR * 2.4, v: 0.54 };
      if (s === 3 || s === 8 || s === 12) ev.bass = { f: cW.bass * 2, dur: STEP_DUR * 1.7, v: 0.40 };
      if (s === 0) ev.pad = { notes: cW.chord, dur: BAR_DUR * 0.96, v: 0.46 };
      if (s === 6) ev.pad = { notes: cW.chord, dur: BAR_DUR * 0.42, v: 0.30 };
      if (s % 2 === 0) ev.arp = { f: cW.arp[(s / 2) % 8], v: 0.27 };
      const ld = WARM_LEAD[s];
      if (ld) ev.lead = { f: ld, dur: STEP_DUR * 2.6, v: 0.34 };
      if (bar === 21 && s === 0) {
        ev.boom = true;
        ev.shatter = true;
        ev.bell = { f: T.Gs6, v: 0.34 };
        ev.harp = { scale: [T.A3, T.Cs4, T.E4, T.A4, T.Cs5, T.E5, T.A5] };
      }
      if (bar === 21 && s === 4) ev.bell = { f: T.E6, v: 0.28 };  // 「给对期待」踩拍
      if (bar === 24 && s === 0) {
        ev.boom = true;
        ev.bell = { f: T.Cs6, v: 0.36 };
        ev.harp = { scale: [T.B3, T.Ds4, T.Fs4, T.B4, T.Ds5, T.Fs5] };
      }
      if (bar === 26 && s >= 12) ev.snare = 0.30 + (s - 12) * 0.07;
    }
    /* ---------- ACT 6 · Bars 27-30 (52.26 - 60s) Lydian 终章 ---------- */
    else {
      if (bar === 27 && s === 0) {
        ev.kick = 0.80;
        ev.boom = true;
        ev.pad = { notes: [T.A3, T.Cs4, T.E4, T.Gs4, T.B4], dur: BAR_DUR * 1.9, v: 0.42 };
        ev.bass = { f: T.A1, dur: BAR_DUR * 1.9, v: 0.50 };
        ev.bell = { f: T.A6 * 0.5, v: 0.32 };
        ev.harp = { scale: [T.A3, T.Cs4, T.E4, T.Gs4, T.B4, T.Cs5, T.E5, T.A5] };
      }
      if (bar === 27 && s % 4 === 0 && s > 0) ev.arp = { f: cW.arp[(s / 4) % 8], v: 0.25 };
      if (bar === 28) {
        if (s === 0) {
          ev.pad = { notes: [T.B3, T.Ds4, T.Fs4, T.Gs4], dur: BAR_DUR * 1.9, v: 0.32 };
          ev.bass = { f: T.B1, dur: BAR_DUR * 1.9, v: 0.44 };
          ev.bell = { f: T.Fs6 * 0.5, v: 0.26 };
        }
        if (s % 4 === 0) ev.arp = { f: cW.arp[(s / 4) % 8], v: 0.23 };
      }
      if (bar === 29) {
        if (s === 0) {
          ev.kick = 0.60;
          ev.pad = { notes: [T.Cs4, T.E4, T.Gs4, T.B4], dur: BAR_DUR * 1.9, v: 0.32 };
          ev.bass = { f: T.Cs2, dur: BAR_DUR * 1.9, v: 0.44 };
          ev.harp = { scale: [T.Cs4, T.E4, T.Gs4, T.B4, T.E5, T.Gs5] };
        }
        if (s % 4 === 0) ev.arp = { f: cW.arp[(s / 4) % 8], v: 0.21 };
      }
      if (bar === 30) {
        if (s === 0) {
          ev.pad = { notes: [T.A3, T.Cs4, T.E4, T.A4], dur: BAR_DUR * 1.6, v: 0.30 };
          ev.bass = { f: T.A1, dur: BAR_DUR * 1.6, v: 0.42 };
          ev.bell = { f: T.A6 * 0.5, v: 0.34 };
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
  if (ev.bass) playAcidBass(time, ev.bass.f, ev.bass.dur, ev.bass.v);
  if (ev.pad) playPad(time, ev.pad.notes, ev.pad.dur, ev.pad.v);
  if (ev.arp) playArp(time, ev.arp.f, ev.arp.v);
  if (ev.lead) playLead(time, ev.lead.f, ev.lead.dur, ev.lead.v);
  if (ev.bell) playBell(time, ev.bell.f, ev.bell.v);
  if (ev.harp) playHarp(time, ev.harp.scale);
  if (ev.boom) playBoom(time);
  if (ev.riser) playRiser(time, ev.riser.dur, ev.riser.v);
  if (ev.shatter) playShatter(time);
  if (ev.fx && ev.fx.type === "fork") playFork(time, ev.fx.v);
}

/* =====================================================================
   Canvas 2D · 期望之光 + 被照亮的轮廓
===================================================================== */
const canvas = document.getElementById("heroCanvas");
const ctx = canvas.getContext("2d");
const CW = 1080, CH = 1920;
const CX = 540;

const WORLD_INIT = {
  cy: 760,
  dustAlpha: 0.55,
  spectrum: 0,
  coldMix: 1,
  beamAlpha: 0,
  beamSweep: 0,
  outlineAlpha: 0,
  outlineDraw: 0,
  ringR: 230,
  coreR: 26,
  coreGold: 0,
  coreLift: 0,
  chevron: 0,
  classAlpha: 0,
  classMark: 0,
  loopAlpha: 0,
  loopSpin: 0,
  labelAlpha: 0,
  labelCount: 0,
  clamp: 0,
  clampSlam: 0,
  burst: 0,
  pillar: 0,
  finaleAlpha: 0,
  flash: 0
};
const world = JSON.parse(JSON.stringify(WORLD_INIT));

const dust = [];
for (let i = 0; i < 170; i++) {
  dust.push({ x: Math.random() * CW, y: Math.random() * CH, z: 0.2 + Math.random() * 0.8, ph: Math.random() * Math.PI * 2, col: i % 6 === 0 ? "#F72585" : (i % 4 === 0 ? "#FFC857" : "#4CC9F0") });
}
const motes = [];
for (let i = 0; i < 90; i++) {
  motes.push({ a: Math.random() * Math.PI * 2, r: 60 + Math.random() * 330, sp: 0.2 + Math.random() * 0.9, size: 1.4 + Math.random() * 3.0, ph: Math.random() * Math.PI * 2, col: i % 3 === 0 ? "#FFC857" : (i % 5 === 0 ? "#F72585" : "#4CC9F0") });
}
const shards = [];
for (let i = 0; i < 180; i++) {
  const ang = Math.random() * Math.PI * 2;
  shards.push({ a: ang, spd: 240 + Math.random() * 880, size: 2 + Math.random() * 5.5, rot: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 14, col: i % 3 === 0 ? "#FFC857" : (i % 4 === 0 ? "#F72585" : "#4CC9F0") });
}

let lastStepFired = -1;

function mixRGB(a, b, k) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)}, ${Math.round(a[1] + (b[1] - a[1]) * k)}, ${Math.round(a[2] + (b[2] - a[2]) * k)})`;
}

/* 向上生长箭头（三层 chevron） */
function drawChevrons(cx, cy, lit, warm) {
  const base = warm ? "#FFC857" : "#4CC9F0";
  for (let i = 0; i < 3; i++) {
    const y = cy + 46 - i * 44;
    const on = Math.max(0, Math.min(1, lit * 3 - i));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.20 + on * 0.80;
    ctx.strokeStyle = base;
    ctx.lineWidth = 7 + on * 3;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.shadowColor = base; ctx.shadowBlur = 10 + on * 20;
    ctx.beginPath();
    ctx.moveTo(cx - 46, y + 20);
    ctx.lineTo(cx, y - 16);
    ctx.lineTo(cx + 46, y + 20);
    ctx.stroke();
    ctx.restore();
  }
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
    ctx.strokeStyle = warm ? (i % 2 === 0 ? "#FFC857" : "#7AE582") : (i % 2 === 0 ? "#4CC9F0" : "#F72585");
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

  // 关键卡点发射光学冲击波
  if (stepIdx !== lastStepFired && isPlaying) {
    lastStepFired = stepIdx;
    if (stepIdx === 4) spawnShock(cx, cy, "#FFC857", 640, 6);          // 0.48s「真的变聪明」
    if (stepIdx === 32) spawnShock(cx, cy, "#FFC857", 700, 5);         // 3.87s Act1 横幅
    if (stepIdx === 64) spawnShock(cx, cy, "#4CC9F0", 620, 5);         // 7.74s Act2 登场
    if (stepIdx === 68) spawnShock(cx, cy, "#FFC857", 660, 6);         // 8.23s「橡树小学实验」
    if (stepIdx === 128) { spawnShock(cx, cy, "#FFFFFF", 820, 8); spawnShock(cx, cy, "#FFC857", 640, 5); } // 15.48s +12 vs +8
    if (stepIdx === 160) { spawnShock(cx, cy, "#FFFFFF", 980, 9); spawnShock(cx, cy, "#4CC9F0", 820, 7); } // 19.35s DROP #1
    if (stepIdx === 164) spawnShock(cx, cy, "#4CC9F0", 700, 5);        // 19.84s「皮格马利翁效应」
    if (stepIdx === 208) spawnShock(cx, cy, "#4CC9F0", 800, 7);        // 25.16s 老鼠实验
    if (stepIdx >= 256 && stepIdx <= 304 && (stepIdx - 256) % 16 === 0) { // 4 张标签
      spawnShock(cx, cy, "#F72585", 660, 6);
      spawnShock(cx, cy, "#F72585", 520, 4);
    }
    if (stepIdx === 332) spawnShock(cx, cy, "#FFFFFF", 780, 8);        // 40.16s 骤停调音叉
    if (stepIdx === 336) {                                             // 40.65s BIG DROP 三连虹彩
      spawnShock(cx, cy, "#FFFFFF", 1040, 11);
      spawnShock(cx, cy, "#7AE582", 880, 8);
      spawnShock(cx, cy, "#FFC857", 720, 6);
    }
    if (stepIdx === 340) spawnShock(cx, cy, "#7AE582", 680, 5);        // 41.13s「给对期待」
    if (stepIdx === 384) spawnShock(cx, cy, "#FFC857", 900, 8);        // 46.45s 法则 2
    if (stepIdx === 432) spawnShock(cx, cy, "#4CC9F0", 940, 7);        // 52.26s 终章
  }

  // 0. 整幅铺满不透明底色（径向渐变外圈半透明，不清屏会透出上一幕残影）
  ctx.fillStyle = "#06050C";
  ctx.fillRect(0, 0, CW, CH);

  ctx.save();
  const camZoom = 1 + energy * 0.016;
  ctx.translate(cx, cy); ctx.scale(camZoom, camZoom); ctx.translate(-cx, -cy);

  // 1. 背景：冷调失调紫蓝 → 暖调 Lydian 琥珀
  const m = world.coldMix;
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 1300);
  bg.addColorStop(0, `rgba(${Math.round(26 + 34 * (1 - m))}, ${Math.round(14 + 24 * (1 - m))}, ${Math.round(62 - 48 * (1 - m))}, ${0.72 + energy * 0.25})`);
  bg.addColorStop(0.5, `rgba(${Math.round(14 + 16 * (1 - m))}, ${Math.round(10 + 12 * (1 - m))}, ${Math.round(26 - 14 * (1 - m))}, 0.55)`);
  bg.addColorStop(1, "#06050C");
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
    ctx.fillStyle = warm && i % 3 === 0 ? "#FFC857" : d.col;
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(x, y, (0.8 + d.z * 2.4) * (1 + p.arp * 0.4), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // 3. 椭圆频谱环
  drawSpectrum(cx, cy, world.spectrum, p, warm);

  /* ---------- 4. 期望之光：自左上方射向光核的光束 ---------- */
  if (world.beamAlpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = world.beamAlpha;
    const sx = -140, sy = 180;
    const tx = cx + Math.cos(-Math.PI / 2 + world.beamSweep) * 20;
    const ty = cy + Math.sin(-Math.PI / 2 + world.beamSweep) * 20;
    const ang = Math.atan2(ty - sy, tx - sx);
    const spread = 0.20 + p.pad * 0.05;
    const len = Math.hypot(tx - sx, ty - sy) + 120;
    const lg = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    lg.addColorStop(0, "rgba(255, 200, 87, 0.34)");
    lg.addColorStop(0.6, "rgba(255, 200, 87, 0.14)");
    lg.addColorStop(1, "rgba(255, 200, 87, 0)");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang - spread) * len, sy + Math.sin(ang - spread) * len);
    ctx.lineTo(sx + Math.cos(ang + spread) * len, sy + Math.sin(ang + spread) * len);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ---------- 5. 期望轮廓（虚线圆 + 向上生长箭头） ---------- */
  if (world.outlineAlpha > 0.01) {
    const R = world.ringR * (1 - world.clamp * 0.34);
    const col = warm ? "#FFC857" : (world.clamp > 0.3 ? "#F72585" : "#FFC857");
    ctx.save();
    ctx.globalAlpha = world.outlineAlpha;
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 12]);
    ctx.shadowColor = col; ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.outlineDraw);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 轮廓被标签压住时画出 4 个标签框
    if (world.labelAlpha > 0.01) {
      const labels = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      for (let i = 0; i < 4; i++) {
        const on = Math.max(0, Math.min(1, world.labelCount - i));
        if (on <= 0.01) continue;
        const lx = cx + labels[i][0] * (R * 0.80);
        const ly = cy + labels[i][1] * (R * 0.62);
        ctx.save();
        ctx.globalAlpha = world.labelAlpha * on;
        ctx.translate(lx, ly);
        ctx.rotate(labels[i][0] * labels[i][1] * 0.10);
        ctx.fillStyle = "rgba(40, 6, 24, 0.92)";
        ctx.strokeStyle = "#F72585";
        ctx.lineWidth = 4;
        ctx.shadowColor = "#F72585"; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.roundRect(-82, -30, 164, 60, 10); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.font = '900 30px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "#FF7FB6";
        ctx.fillText(["笨", "没潜力", "算法", "你就是这样"][i], 0, 11);
        ctx.restore();
      }
    }

    drawChevrons(cx, cy, world.chevron, warm);
  }

  /* ---------- 6. Act 2：18 个班级点阵，20% 被随机标记 ---------- */
  if (world.classAlpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const marked = [1, 4, 10, 15];
    for (let i = 0; i < 18; i++) {
      const col = i % 6, row = Math.floor(i / 6);
      const x = cx - 250 + col * 100;
      const y = cy - 70 + row * 70;
      const isMark = marked.indexOf(i) >= 0;
      const k = isMark ? world.classMark : 0;
      const r = 14 + k * 12 + p.arp * 4;
      const c = isMark ? mixRGB([76, 201, 240], [255, 200, 87], k) : "#4CC9F0";
      ctx.globalAlpha = world.classAlpha * (isMark ? 0.95 : 0.42);
      const g = ctx.createRadialGradient(x, y, 2, x, y, r * 2.4);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(0.3, c);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = world.classAlpha;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(x, y, 4 + k * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = world.classAlpha;
    ctx.font = '800 26px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(232,238,252,0.78)";
    ctx.fillText("18 CLASSROOMS · 20% RANDOMLY LABELED", cx, cy + 176);
    ctx.restore();
  }

  /* ---------- 7. Act 3：六节点期望反馈环（椭圆，避开上下文案区） ---------- */
  if (world.loopAlpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const RX = 345, RY = 232;
    const words = ["期待", "关注", "机会", "反馈", "自我认知", "表现"];
    ctx.globalAlpha = world.loopAlpha * 0.5;
    ctx.strokeStyle = "#4CC9F0";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 10]);
    ctx.beginPath(); ctx.ellipse(cx, cy, RX, RY, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i / 6) * Math.PI * 2 + world.loopSpin;
      const x = cx + Math.cos(a) * RX, y = cy + Math.sin(a) * RY;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4 - i * 1.05);
      ctx.globalAlpha = world.loopAlpha * (0.45 + pulse * 0.55);
      const g = ctx.createRadialGradient(x, y, 2, x, y, 40);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(0.3, i === 0 ? "#FFC857" : "#4CC9F0");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 40, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = world.loopAlpha;
      ctx.font = '800 26px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = i === 0 ? "#FFC857" : "#FAF8F2";
      ctx.fillText(words[i], x, y + 9);
      ctx.globalCompositeOperation = "lighter";
    }
    ctx.restore();
  }

  /* ---------- 8. 被观察者光核 ---------- */
  if (world.coreR > 1) {
    const coreY = cy - world.burst * 30 - world.coreLift;
    const R = world.coreR * (1 + p.kick * 0.10 + p.arp * 0.05);
    const col = mixRGB([76, 201, 240], [255, 200, 87], world.coreGold);
    const dim = 1 - world.clamp * 0.45;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = dim;
    const g = ctx.createRadialGradient(cx, coreY, 3, cx, coreY, R * 3.4);
    g.addColorStop(0, "#FFFFFF");
    g.addColorStop(0.24, col);
    g.addColorStop(0.62, world.coreGold > 0.5 ? "rgba(255, 200, 87, 0.26)" : "rgba(76, 201, 240, 0.24)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, coreY, R * 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = dim;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); ctx.arc(cx, coreY, R * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 环绕光核的记忆微粒
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < motes.length; i++) {
      const mt = motes[i];
      const a = mt.a + t * 0.5 * mt.sp;
      const rr = mt.r * (1 - world.burst * 0.3);
      const x = cx + Math.cos(a) * rr, y = coreY + Math.sin(a) * rr * 0.72;
      ctx.globalAlpha = (0.25 + 0.5 * Math.abs(Math.sin(t * 2 + mt.ph))) * dim * 0.8;
      ctx.fillStyle = world.coreGold > 0.5 ? (i % 2 === 0 ? "#FFC857" : "#7AE582") : mt.col;
      ctx.beginPath(); ctx.arc(x, y, mt.size * (1 + p.arp * 0.4), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- 9. Act 5：冲破上限的光柱 + 碎片 ---------- */
  if (world.pillar > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = world.pillar;
    const pg = ctx.createLinearGradient(0, cy - 900, 0, cy + 40);
    pg.addColorStop(0, "rgba(255, 200, 87, 0)");
    pg.addColorStop(0.5, "rgba(255, 200, 87, 0.30)");
    pg.addColorStop(1, "rgba(255, 255, 255, 0.55)");
    ctx.fillStyle = pg;
    const w = 70 + p.kick * 40;
    ctx.beginPath();
    ctx.moveTo(cx - w, cy + 40); ctx.lineTo(cx - w * 0.4, cy - 900);
    ctx.lineTo(cx + w * 0.4, cy - 900); ctx.lineTo(cx + w, cy + 40);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (world.burst > 0.01 && world.burst < 0.999) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const sh = world.burst;
    for (let i = 0; i < shards.length; i++) {
      const sd = shards[i];
      const dist = sd.spd * (1 - Math.pow(1 - sh, 3));
      ctx.globalAlpha = (1 - sh) * 0.95;
      ctx.fillStyle = sd.col;
      ctx.save();
      ctx.translate(cx + Math.cos(sd.a) * dist, cy + Math.sin(sd.a) * dist * 0.8);
      ctx.rotate(sd.rot + sd.spin * sh);
      ctx.fillRect(-sd.size, -sd.size * 0.42, sd.size * 2, sd.size * 0.84);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- 10. Act 6：终章光环 ---------- */
  if (world.finaleAlpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = world.finaleAlpha * 0.42;
    const r = 390 * (1 + Math.sin(t * 1.5) * 0.016);
    const fg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    fg.addColorStop(0, "#FFC857");
    fg.addColorStop(0.5, "#FFFFFF");
    fg.addColorStop(1, "#4CC9F0");
    ctx.strokeStyle = fg; ctx.lineWidth = 5;
    ctx.shadowColor = "#FFC857"; ctx.shadowBlur = 36;
    ctx.beginPath(); ctx.arc(cx, cy - 40, r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = world.finaleAlpha * 0.16;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy - 40, r * 1.24, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 11. 光学冲击波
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

  ctx.restore(); // 结束微呼吸缩放

  // 12. Drop 瞬态高光闪屏
  if (world.flash > 0.005) {
    const fg = ctx.createRadialGradient(cx, cy, 20, cx, cy, 1160);
    fg.addColorStop(0, `rgba(255, 255, 255, ${world.flash * 0.72})`);
    fg.addColorStop(0.5, `rgba(255, 200, 87, ${world.flash * 0.26})`);
    fg.addColorStop(1, "rgba(76, 201, 240, 0)");
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, CW, CH);
  }
}

/* =====================================================================
   60 秒 124 BPM (31 Bars) 主时间轴
===================================================================== */
const sObj = { pts: 0 };

tl.to("#progressFill", { width: "100%", duration: TOTAL_DUR, ease: "none" }, 0);

/* ---------- ACT 1 · Bars 0-3 (0 - 7.74s) ---------- */
tl.to(world, { beamAlpha: 1, outlineAlpha: 1, duration: 0.6 }, b(0))
  .to(world, { outlineDraw: 1, duration: 1.6, ease: "power2.inOut" }, b(0))
  .to(world, { beamSweep: 0.5, duration: 2.4, ease: "sine.inOut" }, b(0))
  .to(world, { coreR: 54, chevron: 0.34, duration: 2.4, ease: "power2.out" }, b(0) + BEAT_DUR)
  .set("#c1", { opacity: 1 }, b(0))
  .from("#c1 .kicker", { x: -24, opacity: 0, duration: 0.4 }, b(0))
  .from("#c1bar", { scaleY: 0, duration: 0.6, ease: "expo.out" }, b(0))
  .from(".c1-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(0));
punchHighlight("#hl1", b(0) + BEAT_DUR);

tl.fromTo("#c1b", { opacity: 0, y: 28, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.5 }, b(2));

tl.to(["#c1", "#c1b"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(4) - 0.38)
  .to(world, { beamAlpha: 0, outlineAlpha: 0, duration: 0.35, ease: "power2.in" }, b(4) - 0.36);

/* ---------- ACT 2 · Bars 4-9 (7.74 - 19.35s) ---------- */
tl.to(world, { classAlpha: 1, duration: 0.5 }, b(4))
  .to(world, { coreR: 0, chevron: 0, duration: 0.4 }, b(4))
  .set("#c2", { opacity: 1 }, b(4))
  .set("#c2b1", { opacity: 1 }, b(4))
  .from("#c2 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(4))
  .from(".c2-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(4));
punchHighlight("#hl2", b(4) + BEAT_DUR);

tl.to("#trialA", { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, b(4) + BEAT_DUR * 2)
  .to("#trialB", { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, b(5))
  .to(world, { classMark: 1, duration: 0.7, ease: "back.out(2.0)" }, b(5) + BEAT_DUR);

// Bar 8 (15.48s)：+12 vs +8 揭晓
tl.to("#c2b1", { opacity: 0, y: -16, duration: 0.30, ease: "power2.in" }, b(8) - 0.34)
  .fromTo("#c2b2", { opacity: 0, y: 30, scale: 0.90 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.5)" }, b(8))
  .to(sObj, {
    pts: 12, duration: 0.95, ease: "expo.out",
    onUpdate: () => { document.getElementById("stat12").textContent = "+" + Math.round(sObj.pts); }
  }, b(8))
  .to(world, { classAlpha: 0, duration: 0.35, ease: "power2.in" }, b(10) - 0.38)
  .to(["#c2", "#c2b2"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(10) - 0.38);

/* ---------- ACT 3 · Bars 10-15 (19.35 - 30.97s) DROP #1 ---------- */
tl.fromTo(world, { flash: 0.78 }, { flash: 0, duration: 0.55 }, b(10))
  .to(world, { outlineAlpha: 1, outlineDraw: 1, beamAlpha: 1, spectrum: 0, loopAlpha: 1, ringR: 200, duration: 0.5 }, b(10))
  .to(world, { coreR: 96, coreGold: 0.55, chevron: 1, duration: 2.6, ease: "power2.out" }, b(10))
  .to(world, { loopSpin: Math.PI * 2, duration: 11, ease: "none" }, b(10))
  .set("#c3", { opacity: 1 }, b(10))
  .from("#c3 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(10))
  .from(".c3-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(10));
punchHighlight("#hl3", b(10) + BEAT_DUR);

tl.fromTo("#c3b1", { opacity: 0, y: 26, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.48 }, b(11))
  .to("#c3b1", { opacity: 0, y: -16, duration: 0.3, ease: "power2.in" }, b(13) - 0.34)
  .fromTo("#c3b2", { opacity: 0, y: 26, scale: 0.93 }, { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: "back.out(1.4)" }, b(13))
  .to(world, { spectrum: 0, duration: 0.6 }, b(13))
  .to(["#c3", "#c3b2"], { opacity: 0, y: -18, duration: 0.35, ease: "power2.in" }, b(16) - 0.38)
  .to(world, { loopAlpha: 0, beamAlpha: 0, duration: 0.35, ease: "power2.in" }, b(16) - 0.36);

/* ---------- ACT 4 · Bars 16-20 (30.97 - 40.65s) ---------- */
tl.to(world, { outlineAlpha: 1, outlineDraw: 1, labelAlpha: 1, duration: 0.45 }, b(16))
  .set("#c4", { opacity: 1 }, b(16))
  .set("#c4b", { opacity: 1 }, b(16))
  .from("#c4 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(16))
  .from(".c4-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(16));
punchHighlight("#hl4", b(16) + BEAT_DUR);

for (let i = 0; i < 4; i++) {
  tl.to("#tr" + (i + 1), { opacity: 1, x: 0, rotation: 0, duration: 0.42, ease: "back.out(1.7)" }, b(16 + i))
    .fromTo(world, { clampSlam: 1 }, { clampSlam: 0, duration: 0.5, ease: "power2.out" }, b(16 + i))
    .to(world, { labelCount: i + 1, clamp: (i + 1) * 0.25, coreR: 96 - (i + 1) * 18, coreGold: 0.55 - (i + 1) * 0.13, chevron: 1 - (i + 1) * 0.25, duration: 0.3, ease: "back.out(2.0)" }, b(16 + i));
}

// Bar 20：极速蓄力 → 40.16s 全场骤停（画面冻结定格，直到 Drop 炸裂）
tl.to(world, { clamp: 1.15, coreR: 22, coreGold: 0, chevron: 0, duration: BAR_DUR * 0.72, ease: "power2.in" }, b(20))
  .to(["#c4", "#c4b"], { opacity: 0, scale: 0.92, duration: 0.16, ease: "power2.in" }, b(21) - 0.16)
  .to(world, { outlineAlpha: 0, labelAlpha: 0, duration: 0.16, ease: "power2.in" }, b(21) - 0.16);

/* ---------- ACT 5 · Bars 21-26 (40.65 - 52.26s) BIG DROP ---------- */
tl.fromTo(world, { flash: 1.0 }, { flash: 0.0, duration: 0.5, ease: "power2.out" }, b(21))
  .to(world, { burst: 1, duration: 1.5, ease: "power2.out" }, b(21))
  .to(world, { coldMix: 0, spectrum: 1, duration: 0.5 }, b(21))
  .to(world, { outlineAlpha: 1, outlineDraw: 1, ringR: 300, clamp: 0, labelCount: 0, duration: 0.4 }, b(21))
  .to(world, { coreR: 176, coreGold: 1, chevron: 1, pillar: 1, duration: 0.9, ease: "back.out(1.6)" }, b(21))
  .set("#c5", { opacity: 1 }, b(21))
  .from("#c5 .kicker", { y: 16, opacity: 0, duration: 0.4 }, b(21))
  .from(".c5-m", { yPercent: 115, duration: 0.55, stagger: BEAT_DUR }, b(21));
punchHighlight("#hl5", b(21) + BEAT_DUR);

tl.fromTo("#c5b1", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.4)" }, b(22))
  .to("#c5b1", { opacity: 0, y: -16, duration: 0.32, ease: "power2.in" }, b(24) - 0.34)
  .fromTo(world, { flash: 0.6 }, { flash: 0, duration: 0.5 }, b(24))
  .fromTo("#c5b2", { opacity: 0, y: 30, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.4)" }, b(24));

tl.to(world, { outlineAlpha: 0, spectrum: 0, pillar: 0, duration: 0.45, ease: "power2.in" }, b(27) - 0.48)
  .to(["#c5", "#c5b2"], { opacity: 0, y: -18, duration: 0.42, ease: "power2.in" }, b(27) - 0.44);

/* ---------- ACT 6 · Bars 27-30 (52.26 - 60s) 终章 ---------- */
tl.fromTo(world, { flash: 0.65 }, { flash: 0, duration: 0.75 }, b(27))
  .to(world, { finaleAlpha: 1, duration: 1.1 }, b(27))
  .to(world, { coreR: 40, coreGold: 1, coreLift: 230, duration: 1.4, ease: "power2.out" }, b(27))
  .set("#c6", { opacity: 1 }, b(27))
  .from(".c6-m", { yPercent: 115, duration: 0.9, stagger: BEAT_DUR * 1.4 }, b(27));
punchHighlight("#hl6", b(28));

tl.from("#c6line", { scaleX: 0, opacity: 0, duration: 0.85 }, b(28) + BEAT_DUR)
  .from("#c6badge", { y: 18, opacity: 0, duration: 0.85 }, b(28) + BEAT_DUR * 2);

function resetExtra() {
  sObj.pts = 0;
  document.getElementById("stat12").textContent = "+0";
}

//@@CORE_TAIL@@

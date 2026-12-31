// A sheet brushing past a neighbour, a short dry crease, and soft cardstock footsteps.
// Recording replays the same grains and envelopes on an OfflineAudioContext.
function random(seed) {
  let state = seed >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const buffers = new WeakMap();
function paperBuffer(ctx) {
  if (buffers.has(ctx)) return buffers.get(ctx);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0), rand = random(843191);
  let previous = 0;
  for (let i = 0; i < data.length; i++) {
    previous = .63 * previous + .37 * (rand() * 2 - 1);
    data[i] = previous * 1.6 + (rand() * 2 - 1) * .2;
  }
  buffers.set(ctx, noise);
  return noise;
}

function voice(ctx, bus, event, time) {
  const rand = random(event.seed), fold = event.type === 'fold';
  const strength = event.strength;
  const duration = fold ? (.18 + rand() * .12) * (.89 + strength * .20) : .05 + rand() * .022;
  const source = ctx.createBufferSource(), band = ctx.createBiquadFilter();
  const gain = ctx.createGain(), pan = ctx.createStereoPanner();
  source.buffer = paperBuffer(ctx);
  source.loop = true;
  source.playbackRate.value = (.75 + rand() * .59) * event.pitch;
  const startFrequency = (fold ? 1050 + rand() * 1100 : 520 + rand() * 220) * event.pitch;
  band.type = 'bandpass';
  band.Q.value = fold ? .8 : .55;
  band.frequency.setValueAtTime(startFrequency, time);
  band.frequency.exponentialRampToValueAtTime(startFrequency * (event.open ? 1.55 : .54), time + duration * .8);
  pan.pan.value = Math.max(-.7, Math.min(.7, event.pan || 0));
  const peak = fold ? (.27 + rand() * .10) * (.31 + .83 * strength) : .063 + .049 * strength;
  gain.gain.setValueAtTime(.00005, time);
  gain.gain.exponentialRampToValueAtTime(peak, time + duration * .21);
  gain.gain.exponentialRampToValueAtTime(peak * .28, time + duration * .42);
  gain.gain.exponentialRampToValueAtTime(peak * .64, time + duration * .56);
  gain.gain.exponentialRampToValueAtTime(.00005, time + duration);
  source.connect(band).connect(gain).connect(pan).connect(bus);
  source.start(time, rand() * .6);
  source.stop(time + duration + .01);
  // The contact lag follows the hinge's first return. The quiet secondary grain avoids a
  // uniform two-beat envelope and keeps closing folds drier and shorter than opening ones.
  if (fold) {
    const grain = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), crease = ctx.createGain();
    const start = time + duration * (event.open ? .60 + rand() * .12 : .38 + rand() * .12);
    const length = .021 + rand() * .028;
    grain.buffer = source.buffer;
    grain.playbackRate.value = (.86 + rand() * .45) * event.pitch;
    filter.type = 'bandpass'; filter.Q.value = .72;
    filter.frequency.setValueAtTime((event.open ? 3450 : 2540) * event.pitch, start);
    filter.frequency.exponentialRampToValueAtTime(1250 * event.pitch, start + length);
    crease.gain.setValueAtTime(.00005, start);
    crease.gain.exponentialRampToValueAtTime(peak * (.15 + rand() * .09), start + .003);
    crease.gain.exponentialRampToValueAtTime(.00005, start + length);
    grain.connect(filter).connect(crease).connect(pan);
    grain.start(start, rand() * .65); grain.stop(start + length + .003);
    grain.onended = () => { grain.disconnect(); filter.disconnect(); crease.disconnect(); };
  }
  source.onended = () => { source.disconnect(); band.disconnect(); gain.disconnect(); pan.disconnect(); };
}

export function createPaperAudio() {
  let ctx, bus, muted = false, seed = 745872, captureTime = null, events = [];
  function unlock() {
    if (!ctx) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      bus.gain.value = muted ? 0 : .82;
      bus.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  function emit(type, details) {
    const item = typeof details === 'object' && details ? details : {};
    const event = {
      type, seed: ++seed * 93661, open: item.open ?? item.opening ?? details !== false, pan: item.pan ?? 0,
      strength: Math.max(0, Math.min(1, item.strength ?? item.speed ?? .8)),
      pitch: Math.max(.64, Math.min(1.50, item.pitch ?? 1))
    };
    if (!muted && captureTime !== null) events.push({ ...event, time: captureTime });
    if (ctx && !muted && ctx.state === 'running') voice(ctx, bus, event, ctx.currentTime + .006);
  }
  return {
    unlock, fold: details => emit('fold', details), step: details => emit('step', details),
    mute(value) {
      muted = value;
      if (ctx) bus.gain.setTargetAtTime(value ? 0 : .82, ctx.currentTime, .015);
    },
    beginCapture() { events = []; captureTime = 0; },
    setTime(t) { captureTime = t; },
    async renderRecording(duration) {
      captureTime = null;
      const offline = new OfflineAudioContext(2, Math.round(duration * 48000), 48000);
      const master = offline.createGain(); master.gain.value = .82; master.connect(offline.destination);
      for (const event of events) if (event.time < duration) voice(offline, master, event, event.time);
      const result = await offline.startRendering();
      const pcm = new Int16Array(result.length * 2);
      for (let ch = 0; ch < 2; ch++) {
        const data = result.getChannelData(ch);
        for (let i = 0; i < data.length; i++) pcm[i * 2 + ch] = Math.round(Math.max(-1, Math.min(1, data[i])) * 32767);
      }
      const bytes = new Uint8Array(pcm.buffer);
      const blocks = [];
      for (let i = 0; i < bytes.length; i += 16384) blocks.push(String.fromCharCode(...bytes.subarray(i, i + 16384)));
      return { pcm: btoa(blocks.join('')), foldCount: events.filter(e => e.type === 'fold').length, stepCount: events.filter(e => e.type === 'step').length };
    }
  };
}

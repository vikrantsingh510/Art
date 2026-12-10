const TAN = [98.0, 130.81, 130.81, 65.41];
const GAP = [1.15, 1.15, 1.15, 2.1];

const SND = {
  ctx: null,
  on: false,
  timer: 0,
  next: 0,
  i: 0,
  master: null,
  wave: null,
  stopT: 0,
  unavailable: false,
};

const listeners = new Set();

function notifyTanpura() {
  listeners.forEach((listener) => {
    listener({
      on: SND.on,
      unavailable: SND.unavailable,
    });
  });
}

function sndInit() {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) {
    throw new Error('no audio');
  }
  const ctx = new Ctor();
  const master = ctx.createGain();
  master.gain.value = 0;
  const rev = ctx.createConvolver();
  const len = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i += 1) {
      data[i] = (Math.random() * 2 - 1) * ((1 - i / len) ** 2.6);
    }
  }
  rev.buffer = buf;
  const wet = ctx.createGain();
  wet.gain.value = 0.4;
  master.connect(ctx.destination);
  master.connect(rev);
  rev.connect(wet);
  wet.connect(ctx.destination);
  const n = 28;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  for (let k = 1; k < n; k += 1) {
    im[k] = (k % 2 ? 1 : 0.75) / (k ** 0.8);
  }
  SND.wave = ctx.createPeriodicWave(re, im);
  SND.ctx = ctx;
  SND.master = master;
}

function pluck(frequency, time) {
  const ctx = SND.ctx;
  const gain = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 4;
  lp.frequency.setValueAtTime(3600, time);
  lp.frequency.exponentialRampToValueAtTime(700, time + 3.5);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(0.2, time + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0008, time + 4.6);
  [1, 1.0035, 0.9972].forEach((detune) => {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(SND.wave);
    osc.frequency.value = frequency * detune;
    osc.connect(lp);
    osc.start(time);
    osc.stop(time + 4.7);
  });
  lp.connect(gain);
  gain.connect(SND.master);
}

function sndTick() {
  const ctx = SND.ctx;
  if (!ctx) {
    return;
  }
  while (SND.next < ctx.currentTime + 0.35) {
    pluck(TAN[SND.i % 4], SND.next);
    SND.next += GAP[SND.i % 4];
    SND.i += 1;
  }
}

export function isTanpuraOn() {
  return SND.on;
}

export function isTanpuraUnavailable() {
  return SND.unavailable;
}

export function subscribeTanpura(listener) {
  listeners.add(listener);
  listener({ on: SND.on, unavailable: SND.unavailable });
  return () => listeners.delete(listener);
}

export function startTanpura() {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    if (!SND.ctx) {
      sndInit();
    }
    const ctx = SND.ctx;
    clearTimeout(SND.stopT);
    ctx.resume();
    SND.master.gain.cancelScheduledValues(ctx.currentTime);
    SND.master.gain.setValueAtTime(SND.master.gain.value, ctx.currentTime);
    SND.master.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 2.5);
    if (!SND.on) {
      SND.next = ctx.currentTime + 0.12;
      SND.i = 0;
      clearInterval(SND.timer);
      SND.timer = setInterval(sndTick, 100);
    }
    SND.on = true;
    SND.unavailable = false;
    notifyTanpura();
    return true;
  } catch {
    SND.unavailable = true;
    SND.on = false;
    notifyTanpura();
    return false;
  }
}

export function stopTanpura() {
  if (!SND.ctx) {
    SND.on = false;
    notifyTanpura();
    return;
  }
  const ctx = SND.ctx;
  SND.master.gain.cancelScheduledValues(ctx.currentTime);
  SND.master.gain.setValueAtTime(SND.master.gain.value, ctx.currentTime);
  SND.master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);
  SND.on = false;
  notifyTanpura();
  SND.stopT = setTimeout(() => {
    if (!SND.on) {
      clearInterval(SND.timer);
    }
  }, 1600);
}

export function toggleTanpura() {
  return SND.on ? (stopTanpura(), false) : startTanpura();
}

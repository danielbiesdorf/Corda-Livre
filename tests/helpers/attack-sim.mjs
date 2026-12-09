// Deterministic plucked-string simulator and analysis loop for attack tests.
// It models what the app does in analyzeMic: a 4096-sample analyser buffer,
// RMS of the last 256 samples, detectPitch and AttackTracker.update on an
// irregular ~35 ms timer. This is synthesized audio, not a real instrument.
import { STRINGS, frequencyFor, detectPitch, AttackTracker, judge, expireNotes } from '../../src/music.mjs';

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// events: [{time, midi, string?, velocity?, cutAt?, tremolo?:{rate,depth}, vibrato?:{rate,cents}}]. A new event on the same
// string damps the previous voice (pick contact); other strings keep ringing.
export function renderPerformance(events, options = {}) {
  const {
    sampleRate = 48000, tail = 1, noise = 0.0015, hum = 0, seed = 7,
    velocity = [0.75, 1], gain = 0.16, pickNoise = 0.25, decay = 1, partials = 6, clicks = []
  } = options;
  const random = rng(seed);
  const duration = Math.max(...events.map(e => e.time), ...clicks.map(c => c.time)) + tail;
  const out = new Float32Array(Math.ceil(duration * sampleRate));
  const ordered = [...events].sort((a, b) => a.time - b.time);
  ordered.forEach((event, index) => {
    const string = event.string ?? STRINGS.findIndex(open => event.midi >= open);
    const next = ordered.slice(index + 1).find(other => (other.string ?? -1) === string && string >= 0);
    const end = Math.min(event.cutAt ?? Infinity, next ? next.time : Infinity, event.time + 3);
    const fade = 0.006;
    const vel = event.velocity ?? velocity[0] + (velocity[1] - velocity[0]) * random();
    const f0 = frequencyFor(event.midi) * (event.detune ? 2 ** (event.detune / 1200) : 1);
    const base = (1.6 + Math.max(0, event.midi - 40) * 0.06) * decay;
    const harmonics = [];
    for (let k = 1; k <= partials; k++) {
      const fk = k * f0 * Math.sqrt(1 + 1e-4 * k * k);
      if (fk > sampleRate * 0.45) break;
      harmonics.push({ w: 2 * Math.PI * fk / sampleRate, a: (k === 1 ? 1 : 0.55 / k ** 0.9) * (0.7 + 0.6 * random()), d: base * (1 + 0.7 * (k - 1)), p: random() * 2 * Math.PI });
    }
    const first = Math.max(0, Math.floor(event.time * sampleRate));
    const last = Math.min(out.length, Math.ceil(end * sampleRate));
    const burst = Math.floor(0.004 * sampleRate);
    const { tremolo, vibrato } = event, phase = harmonics.map(h => h.p);
    for (let i = first; i < last; i++) {
      const age = i / sampleRate - event.time;
      const attack = Math.min(1, age / 0.0015);
      const release = end - i / sampleRate < fade ? Math.max(0, (end - i / sampleRate) / fade) : 1;
      const swell = tremolo ? 1 + tremolo.depth * Math.sin(2 * Math.PI * tremolo.rate * age) : 1;
      const bend = vibrato ? 2 ** (vibrato.cents * Math.sin(2 * Math.PI * vibrato.rate * age) / 1200) : 1;
      let value = 0;
      harmonics.forEach((h, k) => {
        if (vibrato) { phase[k] += h.w * bend; value += h.a * Math.exp(-h.d * age) * Math.sin(phase[k]); }
        else value += h.a * Math.exp(-h.d * age) * Math.sin(h.p + h.w * (i - first));
      });
      value *= swell;
      if (i - first < burst) value += pickNoise * (random() * 2 - 1) * (1 - (i - first) / burst);
      out[i] += gain * vel * attack * release * value;
    }
  });
  // Impulsive noise (tap on the body, cable): ~1 ms decaying burst.
  for (const click of clicks) {
    const at = Math.floor(click.time * sampleRate), length = Math.floor(0.001 * sampleRate);
    for (let i = 0; i < length && at + i < out.length; i++) out[at + i] += (click.amp ?? 0.4) * (random() * 2 - 1) * (1 - i / length);
  }
  if (noise || hum) for (let i = 0; i < out.length; i++) {
    out[i] += noise * (random() * 2 - 1) + hum * Math.sin(2 * Math.PI * 60 * i / sampleRate);
  }
  return out;
}

// Irregular analysis timer like setInterval(35): jitter and occasional stalls.
export function frameTimes(start, end, { cadence = 0.035, jitter = 0.008, stallEvery = 47, stall = 0.03, seed = 3 } = {}) {
  const random = rng(seed), times = [];
  let t = start, count = 0;
  while (t < end) {
    times.push(t);
    count++;
    t += cadence + (random() * 2 - 1) * jitter + (stallEvery && count % stallEvery === 0 ? stall : 0);
  }
  return times;
}

// buffer: also pass the analyser buffer to the tracker (proposed app wiring).
export function analyse(signal, { sampleRate = 48000, floor = 0.008, tracker = new AttackTracker(), timer = {}, start = 0.1, end, buffer = false } = {}) {
  const size = 4096, samples = new Float32Array(size), onsets = [], frames = [];
  const stop = end ?? signal.length / sampleRate;
  for (const time of frameTimes(start, stop, timer)) {
    const at = Math.floor(time * sampleRate);
    samples.fill(0);
    const from = Math.max(0, at - size);
    samples.set(signal.subarray(from, at), size - (at - from));
    let rms = 0;
    for (let i = size - 256; i < size; i++) rms += samples[i] * samples[i];
    rms = Math.sqrt(rms / 256);
    const pitch = detectPitch(samples, sampleRate, floor);
    const onset = buffer ? tracker.update(rms, pitch, time, floor, samples, sampleRate) : tracker.update(rms, pitch, time, floor);
    frames.push(time);
    if (pitch && onset !== null) onsets.push({ time: onset, midi: pitch.midi, cents: pitch.cents, at: time });
  }
  return { onsets, frames };
}

// Feeds onsets to judge in arrival order while a render loop expires notes with
// the app's detector grace. Returns scoring and onset accounting.
export function score(session, analysis, { grace = 0.08 } = {}) {
  let o = 0, rejected = 0;
  const pending = [...analysis.onsets].sort((a, b) => a.at - b.at);
  for (const frame of analysis.frames) {
    while (o < pending.length && pending[o].at <= frame) {
      const onset = pending[o++];
      if (!judge(session, onset.midi, onset.time, onset.cents)) rejected++;
    }
    expireNotes(session, frame - grace);
  }
  expireNotes(session, Infinity);
  const errors = session.errors.map(e => Math.round(e * 1000));
  const meanError = errors.length ? errors.reduce((a, b) => a + b, 0) / errors.length : NaN;
  return { hits: session.hits, total: session.notes.length, perfect: session.perfect, rejected, onsets: analysis.onsets.length, meanError, missed: session.notes.filter(n => n.result === 'miss') };
}

// Fretted notes stop shortly after their written length (the finger lifts);
// open strings keep a residual ring unless the same string is played again.
export function eventsFor(session, { frettedRelease = 0.02, openResidual = 0.25, ring = false } = {}) {
  return session.notes.map(n => {
    const length = (n.durationBeats ?? 1) * session.beatSeconds;
    const cutAt = ring ? undefined : n.time + length + (n.fret > 0 ? frettedRelease : openResidual);
    return { time: n.time, midi: n.midi, string: n.string, cutAt };
  });
}

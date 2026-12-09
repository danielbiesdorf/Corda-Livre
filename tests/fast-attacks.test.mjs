// Fast, repeated and sustained attacks through the full analysis path:
// synthesized plucks -> 4096-sample buffer -> detectPitch -> AttackTracker ->
// judge. Synthesized audio only; this is not a real-instrument validation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, createSession, judge, expireNotes, AttackTracker, findOnsets, detectPitch, frequencyFor } from '../src/music.mjs';
import { ACTIVITIES } from '../src/repertoire.mjs';
import { renderPerformance, analyse, score, eventsFor } from './helpers/attack-sim.mjs';

// Same time base as the complete Für Elise: eighth = 96 BPM, a 16th is 0.25 beat
// (156.25 ms at 100%, 125 ms at 125%, 104 ms at 150%).
function activity(pattern, step = 0.25, durationBeats = step) {
  const notes = pattern.map(([string, fret], i) => ({ string, fret, midi: STRINGS[string] + fret, beat: i * step, durationBeats }));
  return { id: 'sim', bpm: 96, beatsPerBar: 3, beatUnit: 8, beats: pattern.length * step, notes };
}
function run(source, { speed = 1, sampleRate = 48000, buffer = false, render = {}, timer = {}, events = {} } = {}) {
  const session = createSession(source, speed);
  const signal = renderPerformance(eventsFor(session, events), { sampleRate, ...render });
  const analysis = analyse(signal, { sampleRate, buffer, timer, end: session.endTime + 0.6 });
  return { session, analysis, ...score(session, analysis) };
}
const label = r => `${r.hits}/${r.total} hits, ${r.onsets} onsets, ${r.rejected} rejected, missed ${r.missed.map(n => `${n.midi}@${n.time.toFixed(3)}`).slice(0, 6).join(' ')}`;
// The frame-RMS mode is what src/app.mjs runs today; the buffer mode needs the
// one-line wiring proposed in docs/fast-attacks.md. slack: misses tolerated.
const MODES = [{ name: 'frame RMS (current app wiring)', buffer: false, slack: (speed = 1) => (speed > 1.25 ? 3 : 1) }, { name: 'analysis buffer (proposed wiring)', buffer: true, slack: () => 1 }];

function eliseExcerpt(seconds = 7) {
  const source = ACTIVITIES.find(a => a.id === 'song-elise-completa');
  const first = source.notes.findIndex(n => n.beat >= 152); // dense 16th passage
  const start = source.notes[first].beat;
  const notes = source.notes.filter(n => n.beat >= start && n.beat < start + seconds / 0.625).map(n => ({ ...n, beat: n.beat - start }));
  return { ...source, id: 'elise-excerpt', pickupBeats: 0, countInBeats: 3, beats: Math.max(...notes.map(n => n.beat + n.durationBeats)), notes };
}

test('Für Elise 16th-note passage is recognized at 100% study tempo (156 ms attacks)', () => {
  const excerpt = eliseExcerpt();
  const fast = excerpt.notes.filter((n, i) => i && n.beat - excerpt.notes[i - 1].beat === 0.25).length;
  assert.ok(fast >= 20, `excerpt should contain the fast intervals (${fast})`);
  for (const mode of MODES) {
    const r = run(excerpt, { buffer: mode.buffer, events: { openResidual: 0.03 } });
    assert.ok(r.hits >= r.total * 0.95, `${mode.name}: ${label(r)}`);
    assert.ok(r.onsets <= r.total + 1, `${mode.name}: extra onsets ${label(r)}`);
  }
});

// Repeated notes need the transient inside the buffer: a re-pick can be quieter
// than the decayed previous note, so the frame RMS alone cannot see it.
test('repeated notes with a new pick stroke are counted once each from 312 to 104 ms', () => {
  const repeated = activity(Array.from({ length: 16 }, () => [0, 0]));
  for (const mode of MODES.filter(m => m.buffer)) for (const speed of [0.5, 1, 1.25, 1.5]) {
    const r = run(repeated, { speed, buffer: mode.buffer, events: { ring: true } });
    assert.equal(r.hits, r.total, `${mode.name} ${speed}: ${label(r)}`);
    assert.ok(r.onsets <= r.total, `${mode.name} ${speed}: ${label(r)}`);
  }
});

test('repeated low notes with a soft (finger) attack are separated in the buffer mode', () => {
  const repeated = activity(Array.from({ length: 12 }, () => [5, 3]));
  for (const speed of [0.65, 1, 1.5]) {
    const r = run(repeated, { speed, buffer: true, render: { pickNoise: 0.08 }, events: { ring: true } });
    assert.ok(r.hits >= r.total - 1, `${speed}: ${label(r)}`);
    assert.ok(r.onsets <= r.total, `${speed}: ${label(r)}`);
  }
});

test('fast pitch changes across strings and positions keep up to 150%', () => {
  const pattern = [[0, 0], [1, 4], [0, 0], [1, 4], [0, 0], [1, 0], [1, 3], [1, 1], [2, 2], [3, 2], [2, 2], [3, 0], [4, 3], [3, 0], [3, 2], [2, 0]];
  for (const mode of MODES) for (const speed of [1, 1.25, 1.5]) {
    const r = run(activity(pattern), { speed, buffer: mode.buffer, events: { openResidual: 0.03 } });
    assert.ok(r.hits >= r.total - mode.slack(speed), `${mode.name} ${speed}: ${label(r)}`);
    assert.ok(r.rejected <= 1, `${mode.name} ${speed}: ${label(r)}`);
  }
});

test('a sustained note produces one attack, even with vibrato, tremolo or a body tap', () => {
  const cases = [
    { name: 'low E', note: [5, 0] }, { name: 'A2', note: [4, 0] }, { name: 'G3', note: [2, 0] }, { name: 'high E', note: [0, 0] },
    { name: 'vibrato', note: [1, 5], event: { vibrato: { rate: 5.5, cents: 25 } } },
    { name: 'tremolo', note: [2, 2], event: { tremolo: { rate: 6, depth: 0.2 } } }
  ];
  for (const mode of MODES) for (const item of cases) {
    const source = activity([item.note], 1, 6);
    const session = createSession(source);
    const events = eventsFor(session, { ring: true }).map(e => ({ ...e, ...item.event }));
    const signal = renderPerformance(events, { tail: 3.2 });
    const { onsets } = analyse(signal, { buffer: mode.buffer, end: session.notes[0].time + 3 });
    assert.equal(onsets.length, 1, `${mode.name} ${item.name}: ${onsets.map(o => o.time.toFixed(3))}`);
  }
  const tapSession = createSession(activity([[3, 2]], 1, 6));
  const tapped = renderPerformance(eventsFor(tapSession, { ring: true }), { tail: 3.2, clicks: [1, 1.6, 2.2].map(d => ({ time: tapSession.notes[0].time + d, amp: 0.3 })) });
  const { onsets } = analyse(tapped, { buffer: true, end: tapSession.notes[0].time + 3 });
  assert.equal(onsets.length, 1, `buffer mode with taps: ${onsets.map(o => o.time.toFixed(3))}`);
});

test('background noise, hum and uneven picking volume', () => {
  const pattern = [[0, 0], [0, 3], [1, 1], [1, 3], [0, 1], [0, 0], [1, 0], [2, 2], [1, 1], [0, 0], [1, 3], [1, 1]];
  for (const mode of MODES) {
    const r = run(activity(pattern), { buffer: mode.buffer, render: { noise: 0.004, hum: 0.006, velocity: [0.55, 1] }, events: { openResidual: 0.03 } });
    assert.ok(r.hits >= r.total - 1, `${mode.name}: ${label(r)}`);
    assert.ok(r.onsets <= r.total, `${mode.name}: ${label(r)}`);
    const silence = renderPerformance([{ time: 0, midi: 64, velocity: 0 }], { tail: 4, noise: 0.016, hum: 0.006 });
    assert.equal(analyse(silence, { buffer: mode.buffer }).onsets.length, 0, `${mode.name}: noise alone`);
  }
});

test('string changes with residual ringing do not create extra attacks', () => {
  // Open B and E strings alternate; the previous string keeps ringing.
  const pattern = Array.from({ length: 12 }, (_, i) => (i % 2 ? [0, 0] : [1, 0]));
  for (const mode of MODES) for (const speed of [1, 1.5]) {
    const r = run(activity(pattern), { speed, buffer: mode.buffer, events: { ring: true } });
    assert.ok(r.onsets <= r.total, `${mode.name} ${speed}: ${label(r)}`);
  }
  // With partial damping the new string must be recognized. The frame-RMS mode
  // can confirm the two-string subharmonic first (see docs/fast-attacks.md).
  for (const mode of MODES.filter(m => m.buffer)) for (const speed of [1, 1.5]) {
    const r = run(activity(pattern), { speed, buffer: mode.buffer, events: { openResidual: 0.03 } });
    assert.ok(r.hits >= r.total - 1, `${mode.name} ${speed} damped: ${label(r)}`);
  }
});

test('a new note over a softer ringing string is not reported as their common subharmonic', () => {
  const sampleRate = 48000, tone = (midi, amp) => Array.from({ length: 4096 }, (_, i) => [1, 0.5, 0.33, 0.25, 0.2, 0.15].reduce((sum, a, k) => sum + amp * a * Math.sin(2 * Math.PI * frequencyFor(midi) * (k + 1) * (i / sampleRate + 0.05) + k), 0));
  for (const [loud, soft] of [[64, 59], [59, 64], [67, 60]]) {
    const a = tone(loud, 0.2), b = tone(soft, 0.08);
    const pitch = detectPitch(Float32Array.from(a, (v, i) => v + b[i]), sampleRate);
    assert.equal(pitch?.midi, loud, `${loud} over ${soft}: ${pitch?.midi}`);
  }
  // Octave-related mixtures can also be one low string with a strong second harmonic.
  // Prefer the lower fundamental: promoting it broke five recorded-note frames.
  const lower = renderPerformance([{time:0,midi:67,string:0,velocity:1},{time:0,midi:55,string:2,velocity:.4}],{sampleRate,noise:0,tail:1});
  assert.equal(detectPitch(lower.slice(4800,8896),sampleRate)?.midi,55);
  // Single low notes with a weak fundamental stay in their octave.
  for (const midi of [40, 45, 50]) {
    const weak = Float32Array.from({ length: 4096 }, (_, i) => [0.05, 0.7, 0.4, 0.35, 0.2, 0.15].reduce((sum, a, k) => sum + 0.2 * a * Math.sin(2 * Math.PI * frequencyFor(midi) * (k + 1) * i / sampleRate + k), 0));
    assert.equal(detectPitch(weak, sampleRate)?.midi, midi);
  }
});

test('irregular analysis cadence, sample rates and speeds', () => {
  const pattern = [[0, 0], [0, 1], [0, 3], [1, 0], [1, 1], [1, 3], [2, 0], [2, 2], [1, 0], [0, 0], [0, 0], [1, 1]];
  const timers = [{}, { jitter: 0.014, stallEvery: 9, stall: 0.035, seed: 11 }, { cadence: 0.03, jitter: 0.004, stallEvery: 0 }];
  for (const mode of MODES) for (const sampleRate of [22050, 44100, 48000, 96000]) for (const timer of timers) {
    for (const speed of [0.5, 1, 1.5]) {
      const r = run(activity(pattern), { speed, sampleRate, buffer: mode.buffer, timer, events: { openResidual: 0.03 } });
      // At 96 kHz a 4096-sample buffer holds only 43 ms, so a stalled frame can lose an onset.
      const allowed = (mode.buffer ? 1 : mode.slack(speed) + 1) + (timer.stallEvery === 9 && speed === 1.5 ? 1 : 0) + (sampleRate > 48000 && speed > 1.25 ? 1 : 0);
      assert.ok(r.hits >= r.total - allowed, `${mode.name} ${sampleRate} Hz ${speed} ${JSON.stringify(timer)}: ${label(r)}`);
    }
  }
});

test('one attack scores one note and the result does not depend on render cadence', () => {
  const source = activity([[0, 0], [0, 0], [1, 1], [0, 0], [0, 3], [0, 0]]);
  const session = createSession(source);
  const signal = renderPerformance(eventsFor(session, { openResidual: 0.03 }));
  const analysis = analyse(signal, { buffer: true, end: session.endTime + 0.6 });
  const single = score(createSession(source), analysis);
  assert.equal(single.hits, source.notes.length, label(single));
  // Duplicate each onset: the copy must never score a second note.
  const doubled = { ...analysis, onsets: analysis.onsets.flatMap(o => [o, { ...o, at: o.at + 0.001 }]) };
  const a = score(createSession(source), doubled);
  assert.equal(a.hits, single.hits);
  assert.equal(a.rejected, single.rejected + analysis.onsets.length);
  // Same onsets with expiry on every frame versus only at the end.
  const lazy = createSession(source);
  for (const onset of analysis.onsets) judge(lazy, onset.midi, onset.time, onset.cents);
  expireNotes(lazy, Infinity);
  const eager = createSession(source);
  score(eager, analysis);
  assert.deepEqual(lazy.notes.map(n => n.result), eager.notes.map(n => n.result));
  assert.equal(lazy.score, eager.score);
  assert.equal(lazy.bestCombo, eager.bestCombo);
});

test('findOnsets locates a pluck inside the buffer within a few milliseconds', () => {
  for (const sampleRate of [44100, 48000, 96000]) {
    const signal = renderPerformance([{ time: 0.2, midi: 59, string: 1 }, { time: 0.33, midi: 59, string: 1 }], { sampleRate, tail: 0.5 });
    const end = 0.33 + 0.03, samples = signal.slice(Math.floor(end * sampleRate) - 4096, Math.floor(end * sampleRate));
    const onsets = findOnsets(samples, sampleRate, end);
    const found = onsets.find(o => Math.abs(o.time - 0.33) < 0.01);
    assert.ok(found, `${sampleRate}: ${onsets.map(o => o.time.toFixed(4))}`);
    assert.ok(Math.abs(found.time - 0.33) <= 0.004, `${sampleRate}: ${found.time}`);
  }
});

test('tracker API remains compatible with the four-argument call', () => {
  const tracker = new AttackTracker();
  assert.equal(tracker.update(0, null, 0), null);
  assert.equal(tracker.update(0.2, { midi: 64, span: 0.047 }, 0.035), null);
});

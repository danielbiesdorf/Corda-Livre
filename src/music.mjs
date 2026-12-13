// All exercises are original. MIDI uses concert pitch, A4 = 440 Hz.
export const STRINGS = [64, 59, 55, 50, 45, 40]; // tablature order: e B G D A E
export const STRING_NAMES = ['e', 'B', 'G', 'D', 'A', 'E'];
export const NOTE_NAMES = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
export const frequencyFor = midi => 440 * 2 ** ((midi - 69) / 12);
export function noteFor(frequency) {
  if (!(frequency > 0) || !Number.isFinite(frequency)) return null;
  const exact = 69 + 12 * Math.log2(frequency / 440);
  const midi = Math.round(exact);
  return { midi, cents: 100 * (exact - midi), name: NOTE_NAMES[(midi % 12 + 12) % 12], octave: Math.floor(midi / 12) - 1, frequency };
}

const MIXTURE_DIP = 0.3;
// YIN difference function with cumulative mean normalization and interpolation.
// One fundamental at a time; no claim of polyphonic/chord recognition.
export function detectPitch(samples, sampleRate, noiseFloor = 0.008) {
  if (!samples || samples.length < 2048 || sampleRate < 8000) return null;
  let rms = 0;
  for (const sample of samples) rms += sample * sample;
  rms = Math.sqrt(rms / samples.length);
  if (rms < noiseFloor) return null;
  const maxTau = Math.min(Math.floor(sampleRate / 65), Math.floor(samples.length / 2) - 1);
  const minTau = Math.max(2, Math.floor(sampleRate / 1100));
  // About 32-35 ms of integration at any rate: 1536 samples at 44.1/48 kHz (unchanged),
  // fewer at low rates so the window does not reach far into the previous note.
  const size = Math.min(1536, Math.ceil(sampleRate * 0.035), samples.length - maxTau);
  const offset = samples.length - size - maxTau;
  const diff = new Float32Array(maxTau + 1);
  let sum = 0;
  diff[0] = 1;
  for (let tau = 1; tau <= maxTau; tau++) {
    let value = 0;
    for (let j = 0; j < size; j++) {
      const delta = samples[offset + j] - samples[offset + j + tau];
      value += delta * delta;
    }
    sum += value;
    diff[tau] = sum > 0 ? value * tau / sum : 1;
  }
  let tau = minTau;
  while (tau < maxTau) {
    if (diff[tau] < 0.14) {
      while (tau + 1 < maxTau && diff[tau + 1] < diff[tau]) tau++;
      if (diff[tau] > 0.2) return null;
      // Two strings sounding together (a new note over a ringing one) are
      // periodic at a common subharmonic, e.g. B3+E4 at E2. If a sub-multiple of
      // the period also has a clear dip, prefer the strongest one conservatively.
      // Recorded strings can have strong harmonic dips; this is still monophonic.
      let mixture = null;
      // A half-period dip can be the second harmonic of one real string.
      // Preserve its fundamental; octave-related mixtures are inherently ambiguous.
      for (let m = 3; m <= 6; m++) {
        const center = tau / m;
        for (let t = Math.max(minTau, Math.floor(center) - 2); t <= Math.min(maxTau - 1, Math.ceil(center) + 2); t++) {
          if (diff[t] < MIXTURE_DIP && diff[t] <= diff[t - 1] && diff[t] <= diff[t + 1] && (!mixture || diff[t] < diff[mixture])) mixture = t;
        }
      }
      if (mixture) tau = mixture;
      const left = diff[tau - 1], center = diff[tau], right = diff[tau + 1];
      const denom = 2 * (2 * center - right - left);
      const refined = tau + (Math.abs(denom) > 1e-10 ? (right - left) / denom : 0);
      const frequency = sampleRate / refined;
      // span: seconds of the most recent audio that influenced this estimate.
      return { ...noteFor(frequency), confidence: 1 - diff[tau], rms, span: (size + maxTau) / sampleRate };
    }
    tau++;
  }
  return null;
}

const n = (string, fret, beat) => ({ string, fret, beat, midi: STRINGS[string] + fret });
function drill(id, title, subtitle, chapter, bpm, pattern, tip) {
  return { id, title, subtitle, chapter, bpm, tip, notes: pattern.map(([string, fret], i) => n(string, fret, i)), beats: pattern.length };
}
const repeat = (pattern, count = 2) => Array.from({ length: count }, () => pattern).flat();
export const DRILLS = [
  drill('primeiro-pulso', 'Encontre o pulso', 'Uma corda. Um toque por tempo.', 0, 60, repeat([[0,0],[0,0],[0,0],[0,0]], 3), 'Toque a primeira corda (a mais fina) solta, uma vez a cada pulso. Abafe entre os toques para separar os ataques.'),
  drill('cordas-agudas', 'Conheça as cordas', 'Mi, Si e Sol, sem apertar casas.', 0, 60, repeat([[0,0],[1,0],[2,0],[1,0]], 3), 'Os números na tablatura indicam a casa. Zero significa corda solta. A linha de cima representa a corda mais fina.'),
  drill('cordas-graves', 'Explore os graves', 'Mi, Lá e Ré em afinação padrão.', 0, 60, repeat([[5,0],[4,0],[3,0],[4,0]], 3), 'Use a palheta ou o polegar com leveza. As três cordas mais grossas soam uma oitava abaixo do que você pode esperar.'),
  drill('primeiras-casas', 'Um dedo de cada vez', 'Casas 1, 2, 3 e 4 na primeira corda.', 1, 60, repeat([[0,1],[0,2],[0,3],[0,4],[0,4],[0,3],[0,2],[0,1]]), 'Use indicador, médio, anelar e mínimo. Pressione perto do traste, com a menor força que produza um som limpo.'),
  drill('troca-cordas', 'Atravesse as cordas', 'Coordenação entre as duas mãos.', 1, 65, repeat([[2,0],[1,0],[0,0],[1,0],[2,2],[1,1],[0,1],[1,1]]), 'Mantenha a mão relaxada. Comece a 50% da velocidade se a troca de corda ainda interromper seu movimento.'),
  drill('escala-do', 'Suba e desça a escala', 'Uma oitava de Dó maior.', 1, 65, [[4,3],[3,0],[3,2],[3,3],[2,0],[2,2],[1,0],[1,1],[1,0],[2,2],[2,0],[3,3],[3,2],[3,0],[4,3]], 'Diga os nomes enquanto toca: Dó, Ré, Mi, Fá, Sol, Lá, Si, Dó. A escala aqui é tocada uma nota por vez.'),
  drill('colcheias', 'Dobre o movimento', 'Dois toques por pulso, alternando a palheta.', 2, 60, repeat([[0,0],[0,0],[0,3],[0,3],[0,1],[0,1],[0,0],[0,0]], 3), 'Conte “um e dois e três e quatro e”. Alterne palhetadas para baixo e para cima. As notas deste drill têm meio tempo.'),
  drill('pausas', 'O silêncio também conta', 'Toque, abafe e espere o próximo ataque.', 2, 70, repeat([[0,0],[0,3],[1,1],[1,3]], 3), 'Ouça o metrônomo mesmo nas pausas. Abafe a corda para não confundir uma nota sustentada com o próximo ataque.'),
  drill('arpejo-em', 'Desenhe um arpejo', 'Notas de Mi menor, tocadas separadamente.', 3, 65, repeat([[5,0],[4,2],[3,2],[2,0],[1,0],[0,0],[1,0],[2,0]]), 'Monte Mi menor e toque cada corda separadamente. O detector desta versão avalia notas isoladas, não o acorde inteiro.'),
  drill('circuito', 'Seu circuito diário', 'Mudanças de casa, corda e direção.', 3, 75, repeat([[2,0],[2,2],[1,0],[1,1],[0,0],[0,3],[0,1],[0,0],[1,3],[1,1],[2,2],[2,0]]), 'Priorize som limpo e constância. Complete devagar antes de aumentar o andamento. Um pequeno treino diário vale mais que correr.')
];
DRILLS.find(d => d.id === 'colcheias').notes.forEach((note, i) => note.beat = i / 2);
DRILLS.find(d => d.id === 'colcheias').beats = 12;
DRILLS.find(d => d.id === 'pausas').notes.forEach((note, i) => note.beat = i + Math.floor(i / 2));
DRILLS.find(d => d.id === 'pausas').beats = 18;
export const CHAPTERS = [
  { title: 'Primeiros sons', description: 'O começo de uma boa relação com o instrumento.', icon: '01' },
  { title: 'Mãos em movimento', description: 'Precisão, coordenação e notas novas.', icon: '02' },
  { title: 'No tempo certo', description: 'Palhetadas, subdivisões e pausas.', icon: '03' },
  { title: 'Crie consistência', description: 'Junte tudo e faça do treino um hábito.', icon: '04' }
];

export const FINGER_STYLES = [
  { finger: 0, label: 'Solta', color: '#c1c8cc' },
  { finger: 1, label: 'Indicador', color: '#77dbb3' },
  { finger: 2, label: 'Médio', color: '#f6ce74' },
  { finger: 3, label: 'Anelar', color: '#9abcf5' },
  { finger: 4, label: 'Mínimo', color: '#ee91cf' }
];

export function tabPresentation(note, mode = 'fret') {
  const style = FINGER_STYLES.find(item => item.finger === note.finger);
  const names = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const index = (note.midi % 12 + 12) % 12;
  const name = mode === 'letters' ? names[index] : mode === 'solfege' ? NOTE_NAMES[index] : '';
  return { label: `${note.fret}${name ? ' · '+name : ''}`, color: style?.color || '#c1c8cc', finger: style?.finger ?? null, fingerLabel: style?.label || 'Não indicado', durationBeats: note.durationBeats ?? 1 };
}

export function rhythmGuide(notes, time, beatSeconds) {
  if (!notes.length || !Number.isFinite(time) || !(beatSeconds > 0)) return null;
  const index = notes.findIndex(note => note.time >= time);
  if (index < 0) return { from: notes.at(-1), to: notes.at(-1), phase: 1 };
  const to = notes[index], from = index ? notes[index-1] : { ...to, time: to.time - beatSeconds };
  const phase = Math.max(0, Math.min(1, (time-from.time)/(to.time-from.time)));
  return { from, to, phase };
}

export function tabLayout(width, height, notes, mode = 'fret') {
  const top = Math.max(34, height * .12), bottom = height - Math.max(38, height * .1);
  const gap = Math.max(1, (bottom - top) / 5);
  const headWidth = Math.max(26, Math.min(40, gap * .62));
  let minStep = 1;
  for(let i=1;i<notes.length;i++)minStep=Math.min(minStep,notes[i].beat-notes[i-1].beat);
  const labelWidth = mode === 'fret' ? headWidth : 82;
  const beatWidth = Math.max(width<550?84:112, (labelWidth+24)/Math.max(.125,minStep));
  return { headWidth, beatWidth, strike: Math.max(80,width*.18), top, gap };
}

// Authored left-hand fingerings; a fret number never determines its color at render time.
const fingerings = {
  'primeiras-casas': repeat([1,2,3,4,4,3,2,1]),
  'troca-cordas': repeat([0,0,0,0,2,1,1,1]),
  'escala-do': [3,0,2,3,0,2,0,1,0,2,0,3,2,0,3],
  'colcheias': repeat([0,0,3,3,1,1,0,0],3),
  'pausas': repeat([0,3,1,3],3),
  'arpejo-em': repeat([0,2,3,0,0,0,0,0]),
  'circuito': repeat([0,2,0,1,0,3,1,0,3,1,2,0])
};
const positions = drill('posicoes','Mude de posição','Os mesmos dedos nas casas 1–4 e 3–6.',1,60,
  repeat([[0,1],[0,2],[0,3],[0,4],[0,3],[0,4],[0,5],[0,6]]),
  'Primeiro use os dedos 1, 2, 3 e 4 nas casas 1 a 4. Depois mova a mão inteira: dedos 1, 2, 3 e 4 nas casas 3 a 6. A cor acompanha o dedo; rosa continua sendo o mínimo.');
DRILLS.splice(DRILLS.findIndex(item=>item.id==='primeiras-casas')+1,0,positions);
fingerings.posicoes=repeat([1,2,3,4,1,2,3,4]);
for(const exercise of DRILLS)exercise.notes.forEach((note,index)=>{
  note.finger=fingerings[exercise.id]?.[index] ?? (note.fret===0?0:null);
  note.durationBeats=Math.min(1,exercise.notes[index+1] ? exercise.notes[index+1].beat-note.beat : exercise.beats-note.beat);
});
DRILLS.find(item=>item.id==='primeiro-pulso').tip='Toque a corda mais fina, solta, em cada clique. Conte 1, 2, 3, 4. Para separar os ataques, encoste de leve a palma da mão direita nas cordas entre os toques.';
DRILLS.find(item=>item.id==='cordas-graves').tip='Use a palheta ou o polegar com leveza. As três linhas de baixo representam as cordas Ré, Lá e Mi, das mais grossas. Busque um volume parecido nos três toques.';

export function createSession(drill, speed = 1) {
  const beatSeconds = 60 / (drill.bpm * speed);
  const beatsPerBar=drill.beatsPerBar??4, pickupBeats=drill.pickupBeats??0;
  const countInBeats=drill.countInBeats??(beatsPerBar-pickupBeats);
  const endBeat=Math.max(drill.beats,...drill.notes.map(note=>note.beat+(note.durationBeats??1)));
  return { speed, assisted:0, beatSeconds, beatsPerBar, beatUnit:drill.beatUnit??4, pickupBeats, countInBeats, endTime:(countInBeats+endBeat)*beatSeconds, notes: drill.notes.map(note => ({ ...note, time: (note.beat + countInBeats) * beatSeconds, result: null })), score: 0, combo: 0, bestCombo: 0, hits: 0, perfect: 0, errors: [], pendingMisses: [], finished: false };
}
export function timingWindow(session) { return Math.min(0.3, session.beatSeconds * 0.44); }
export function judge(session, midi, time, cents = 0) {
  if (session.finished || time <= (session.lastAcceptedOnset??-Infinity) || !Number.isFinite(time) || !Number.isFinite(cents) || Math.abs(cents) > 45) return null;
  // Expire earlier misses before awarding combo bonuses, independent of RAF cadence.
  expireNotes(session, time);
  const window = timingWindow(session);
  const candidates = session.notes.filter(n => !n.result && n.midi === midi && Math.abs(time - n.time) <= window);
  candidates.sort((a, b) => Math.abs(time - a.time) - Math.abs(time - b.time));
  const note = candidates[0];
  if (!note) return null;
  session.lastAcceptedOnset=time;
  const delta = time - note.time;
  const perfectWindow = Math.min(0.09, session.beatSeconds * 0.18);
  const rating = Math.abs(delta) <= perfectWindow ? 'perfect' : delta < 0 ? 'early' : 'late';
  session.combo++;
  const points = Math.round(((rating === 'perfect' ? 100 : 60) + Math.min(50, Math.floor(session.combo / 5) * 10))*(session.speed??1));
  Object.assign(note, { result: rating, delta, points });
  session.score += points; session.hits++;
  session.bestCombo = Math.max(session.bestCombo, session.combo);
  session.perfect += rating === 'perfect' ? 1 : 0;
  session.errors.push(delta);
  return { rating, delta, points, note };
}
export function expireNotes(session, time) {
  const expired = [];
  for (const note of session.notes) if (!note.result && time > note.time + timingWindow(session)) {
    note.result = 'miss'; session.combo = 0; expired.push(note);
    session.pendingMisses.push(note);
  }
  return expired;
}

export function consumeMisses(session) {
  return session.pendingMisses.splice(0);
}

// Attack (onset) detection. See docs/fast-attacks.md.
// Shared limits in seconds. minGap is the shortest accepted interval between
// estimated onsets (about 16th notes at 200 BPM); it is measured between onset
// estimates, never from the moment an attack was reported.
export const ATTACK_LIMITS = { minGap: 0.07, pendingLife: 0.12, settle: 1.2, bufferSettle: 1.5, quiet: 0.12, window: 0.012, block: 0.002, onsetRatio: 1.4, sustainRatio: 1.3 };

// Finds note onsets inside an analysis buffer whose last sample is at endTime.
// Uses first-difference energy (emphasizes the attack transient and is less
// sensitive to the phase of low notes than a short RMS) in ~12 ms windows. A
// pluck renews the fast-decaying upper partials, so that energy stays high after
// the transient; a click on a sustained note does not and is rejected. Onsets
// too close to the end of the buffer to be confirmed are skipped; the next frame
// sees them again.
// history (optional array, owned by the caller) keeps window energies from
// earlier frames, so onsets near the start of this buffer still get a full
// reference. findOnsets appends this buffer's windows and prunes old ones.
export function findOnsets(samples, sampleRate, endTime, fromTime = -Infinity, floor = 0.008, history = null) {
  if (!samples || !(sampleRate > 0)) return [];
  const B = Math.max(8, Math.round(sampleRate * ATTACK_LIMITS.block));
  const blocks = Math.floor((samples.length - 1) / B), first = samples.length - blocks * B;
  const W = Math.max(2, Math.round(ATTACK_LIMITS.window * sampleRate / B));
  if (blocks < 3 * W) return [];
  const hf = new Float64Array(blocks + 1), raw = new Float64Array(blocks + 1); // prefix sums
  for (let b = 0; b < blocks; b++) {
    let h = 0, r = 0;
    for (let i = first + b * B, stop = i + B; i < stop; i++) { const x = samples[i], d = x - samples[i - 1]; h += d * d; r += x * x; }
    hf[b + 1] = hf[b] + h; raw[b + 1] = raw[b] + r;
  }
  const blockStart = b => endTime - (samples.length - (first + b * B)) / sampleRate;
  const span = (prefix, a, b) => prefix[b] - prefix[a];
  const floorEnergy = floor * floor * W * B, found = [];
  let best = null;
  const flush = () => { if (best) found.push(best); best = null; };
  // Window [k-W,k) against the loudest of up to three preceding windows, so the
  // beating of two close pitches (e.g. a semitone, ~20 Hz) is not an onset.
  const windowSeconds = W * B / sampleRate, reach = 3 * windowSeconds;
  const earlier = history ? history.filter(h => h.time > blockStart(0) - reach - windowSeconds && h.time <= blockStart(W) + 1e-9) : [];
  for (let k = 2 * W; k <= blocks; k++) {
    const post = span(hf, k - W, k), postStart = blockStart(k - W);
    let pre = 0;
    for (let r = 1; r <= 3 && k - (r + 1) * W >= 0; r++) pre = Math.max(pre, span(hf, k - (r + 1) * W, k - r * W));
    for (const h of earlier) if (h.time <= postStart + 1e-9 && h.time >= postStart - reach) pre = Math.max(pre, h.energy);
    const ratio = post / (pre + 1e-12), reference = span(hf, k - 2 * W, k - W) / W;
    if (ratio < ATTACK_LIMITS.onsetRatio || span(raw, k - W, k) < floorEnergy) { flush(); continue; }
    if (!best || ratio > best.ratio) {
      let j = k - W;
      for (let b = Math.max(k - 2 * W, k - W - 2); b < k; b++) if (hf[b + 1] - hf[b] > ATTACK_LIMITS.onsetRatio * reference) { j = b; break; }
      best = { ratio, j };
    }
  }
  flush();
  if (history) {
    const last = history.length ? history[history.length - 1].time : -Infinity;
    for (let k = W; k <= blocks; k++) if (blockStart(k) > last + 1e-9) history.push({ time: blockStart(k), energy: span(hf, k - W, k) });
    while (history.length && history[0].time < endTime - 0.25) history.shift();
  }
  const onsets = [];
  for (const { ratio, j } of found) {
    const time = blockStart(j);
    if (time <= fromTime) continue;
    if (j + 2 + W > blocks || j - W < 0) continue; // not confirmable yet
    const before = span(hf, j - W, j), after = span(hf, j + 2, j + 2 + W);
    if (after < ATTACK_LIMITS.sustainRatio * before) continue;
    onsets.push({ time, strength: ratio });
  }
  return onsets;
}

export class AttackTracker {
  constructor() {
    this.envelope = 0; this.lastOnset = -Infinity; this.lastSignal = -Infinity; this.lastFrame = null;
    this.lastMidi = null; this.pending = null; this.pendingStrength = 0; this.candidate = null; this.previousRms = 0;
    this.levels = []; this.levelRate = 0; // findOnsets window history (buffer mode)
  }
  // update(rms, pitch, time, floor[, samples, sampleRate]). Without samples it
  // uses the frame RMS (current app wiring). With the analysis buffer it locates
  // the onset inside the buffer, which is faster and more precise.
  update(rms, pitch, time, floor = 0.008, samples = null, sampleRate = 0) {
    const L = ATTACK_LIMITS, previousFrame = this.lastFrame ?? time - 0.035;
    this.lastFrame = time;
    const located = !!(samples && sampleRate > 0);
    if (located) {
      const scanFrom = Math.max(this.lastOnset + L.minGap, (this.pending ?? -Infinity) + 0.025);
      if (this.levelRate !== sampleRate) { this.levels = []; this.levelRate = sampleRate; }
      for (const onset of findOnsets(samples, sampleRate, time, scanFrom, floor, this.levels)) {
        if (onset.time - this.lastOnset < L.minGap) continue;
        // A weaker onset right after the pending one is usually beating or the
        // decay of the same pluck; it may replace it only once that one is stale.
        const stale = this.pending !== null && onset.time - this.pending > L.minGap;
        if (this.pending === null || stale || onset.strength > this.pendingStrength) { this.pending = onset.time; this.pendingStrength = onset.strength; }
      }
    } else {
      // Same envelope rule as before, plus a rise over the previous frame: the
      // envelope lags at the start of a note and would accept frames 2-3 again.
      const rising = rms > floor && rms > this.envelope * 1.8 && rms > this.previousRms * 1.25;
      // The onset lies between the previous frame and this one: use the middle.
      const estimate = Math.max(time - 0.04, (previousFrame + time) / 2);
      if (rising && estimate - this.lastOnset >= L.minGap && (this.pending === null || estimate - this.pending > L.minGap)) this.pending = estimate;
    }
    this.envelope = this.envelope * 0.65 + rms * 0.35; this.previousRms = rms;
    if (this.pending !== null && time - this.pending > L.pendingLife + 0.05) this.pending = null;
    if (!pitch || rms < floor) { if (!pitch) this.candidate = null; return null; }
    const wasQuiet = time - this.lastSignal > L.quiet;
    this.lastSignal = time;
    if (wasQuiet) this.lastMidi = null;
    const span = pitch.span ?? 0.047;
    if (this.pending !== null) {
      // Wait until most of the pitch window lies after the onset: a new string
      // can still contain the previous note at the start of the window.
      if (time - this.pending < (located ? L.bufferSettle : L.settle) * span) return null;
      const onset = this.pending;
      this.pending = null; this.candidate = null; this.lastOnset = onset; this.lastMidi = pitch.midi;
      return onset;
    }
    if (pitch.midi === this.lastMidi) { this.candidate = null; return null; }
    // Pitch change without a detected amplitude onset (legato, soft attack):
    // confirm on two consecutive frames; after silence one frame is enough.
    if (!this.candidate || this.candidate.midi !== pitch.midi) this.candidate = { midi: pitch.midi, since: time, frames: 0 };
    this.candidate.frames++;
    if (this.candidate.frames < (this.lastMidi === null ? 1 : 2)) return null;
    // The new pitch usually wins the window one frame after the onset.
    const onset = this.candidate.since - span;
    this.candidate = null; this.lastMidi = pitch.midi;
    if (onset - this.lastOnset < L.minGap) return null; // same attack; the pitch only settled
    this.lastOnset = onset;
    return onset;
  }
}

export function mergeDrillProgress(saved, incoming) {
  if (!saved) return { ...incoming };
  if(incoming.scoringVersion===2){
    const faster=incoming.accuracy>saved.accuracy||(incoming.accuracy===saved.accuracy&&incoming.speed>saved.speed);
    const bestScore=saved.scoringVersion===2&&saved.score>incoming.score?saved:incoming;
    return {score:bestScore.score,accuracy:Math.max(saved.accuracy,incoming.accuracy),plays:Math.max(saved.plays,incoming.plays),speed:faster?incoming.speed:saved.speed,scoringVersion:2,scoreSpeed:bestScore.scoreSpeed??bestScore.speed,...((saved.legacyScore??(saved.scoringVersion===2?null:saved.score))!=null?{legacyScore:saved.legacyScore??saved.score}:{})};
  }
  if(saved.scoringVersion===2){const merged=mergeDrillProgress(incoming,saved);return {...merged,plays:Math.max(saved.plays,incoming.plays)};}
  const fasterBest = incoming.accuracy > saved.accuracy || (incoming.accuracy === saved.accuracy && incoming.speed > saved.speed);
  return {
    score: Math.max(saved.score, incoming.score), accuracy: Math.max(saved.accuracy, incoming.accuracy),
    plays: Math.max(saved.plays, incoming.plays), speed: fasterBest ? incoming.speed : saved.speed
  };
}

export function sanitizeProgress(value, activities = DRILLS) {
  if (!value || value.version !== 1 || typeof value.drills !== 'object' || !value.drills) throw new Error('Arquivo de progresso incompatível.');
  const drills = {};
  for (const d of activities) {
    const item = value.drills[d.id];
    if (!item || typeof item !== 'object') continue;
    drills[d.id] = {
      score: Math.min(1000000, Math.max(0, Math.floor(Number(item.score) || 0))),
      accuracy: Math.min(100, Math.max(0, Number(item.accuracy) || 0)),
      plays: Math.min(100000, Math.max(0, Math.floor(Number(item.plays) || 0))),
      speed: Math.min(item.scoringVersion===2?2:1.5, Math.max(item.scoringVersion===2?.1:.5, Number(item.speed) || 1)),
      ...(item.scoringVersion===2?{scoringVersion:2,scoreSpeed:Math.min(2,Math.max(.1,Number(item.scoreSpeed)||Number(item.speed)||1)),...(Number.isFinite(item.legacyScore)?{legacyScore:Math.min(1000000,Math.max(0,Math.floor(item.legacyScore)))}:{})}:{})
    };
  }
  const dates = Array.isArray(value.dates) ? [...new Set(value.dates.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].slice(-366) : [];
  return { version: 1, drills, dates, seconds: Math.min(1e9, Math.max(0, Number(value.seconds) || 0)), xp: Math.min(1e9, Math.max(0, Number(value.xp) || 0)) };
}

export function measureAt(session, absoluteBeat) {
  const relative=absoluteBeat-session.countInBeats-session.pickupBeats;
  const phase=((relative%session.beatsPerBar)+session.beatsPerBar)%session.beatsPerBar;
  return {pulse:phase+1,boundary:Math.abs(phase)<1e-8,number:relative>=0?Math.floor(relative/session.beatsPerBar)+1:0};
}


export function judgeAssisted(session,note,midi,cents=0){
  if(!note||note.result||note.midi!==midi||!Number.isFinite(cents)||Math.abs(cents)>45)return null;
  const previousBest=session.bestCombo;session.combo=0;const result=judge(session,midi,note.time,cents);if(!result)return null;
  if(result.rating==='perfect')session.perfect--;
  const points=Math.round(50*(session.speed??1));session.score+=points-result.points;session.combo=0;session.assisted=(session.assisted||0)+1;session.bestCombo=previousBest;session.errors.pop();
  Object.assign(note,{result:'assisted',points,delta:null});return {...result,rating:'assisted',points,delta:null};
}

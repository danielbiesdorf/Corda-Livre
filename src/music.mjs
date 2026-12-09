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
  const size = Math.min(1536, samples.length - maxTau);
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
      const left = diff[tau - 1], center = diff[tau], right = diff[tau + 1];
      const denom = 2 * (2 * center - right - left);
      const refined = tau + (Math.abs(denom) > 1e-10 ? (right - left) / denom : 0);
      const frequency = sampleRate / refined;
      return { ...noteFor(frequency), confidence: 1 - diff[tau], rms };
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
  const headWidth = mode === 'fret' ? 36 : 82;
  let minStep = 1;
  for(let i=1;i<notes.length;i++)minStep=Math.min(minStep,notes[i].beat-notes[i-1].beat);
  const beatWidth = Math.max(width<550?84:112, (headWidth+24)/Math.max(.125,minStep));
  return { headWidth, beatWidth, strike: Math.max(74,width*.22), top: 58, gap: Math.max(24,(height-122)/5) };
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
  return { beatSeconds, beatsPerBar, beatUnit:drill.beatUnit??4, pickupBeats, countInBeats, endTime:(countInBeats+endBeat)*beatSeconds, notes: drill.notes.map(note => ({ ...note, time: (note.beat + countInBeats) * beatSeconds, result: null })), score: 0, combo: 0, bestCombo: 0, hits: 0, perfect: 0, errors: [], pendingMisses: [], finished: false };
}
export function timingWindow(session) { return Math.min(0.3, session.beatSeconds * 0.44); }
export function judge(session, midi, time, cents = 0) {
  if (session.finished || !Number.isFinite(time) || !Number.isFinite(cents) || Math.abs(cents) > 45) return null;
  // Expire earlier misses before awarding combo bonuses, independent of RAF cadence.
  expireNotes(session, time);
  const window = timingWindow(session);
  const candidates = session.notes.filter(n => !n.result && n.midi === midi && Math.abs(time - n.time) <= window);
  candidates.sort((a, b) => Math.abs(time - a.time) - Math.abs(time - b.time));
  const note = candidates[0];
  if (!note) return null;
  const delta = time - note.time;
  const perfectWindow = Math.min(0.09, session.beatSeconds * 0.18);
  const rating = Math.abs(delta) <= perfectWindow ? 'perfect' : delta < 0 ? 'early' : 'late';
  session.combo++;
  const points = (rating === 'perfect' ? 100 : 60) + Math.min(50, Math.floor(session.combo / 5) * 10);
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

export class AttackTracker {
  constructor() { this.envelope = 0; this.lastAttack = -Infinity; this.lastSignal = -Infinity; this.lastMidi = null; this.pending = null; }
  update(rms, pitch, time, floor = 0.008) {
    const wasQuiet = time - this.lastSignal > 0.12;
    const rising = rms > floor && rms > this.envelope * 1.8;
    if (rising && time - this.lastAttack > 0.16 && (this.pending === null || time - this.pending > 0.14)) this.pending = time;
    this.envelope = this.envelope * 0.65 + rms * 0.35;
    if (!pitch || rms < floor) return null;
    const changed = this.lastMidi !== pitch.midi;
    const freshAttack = this.pending !== null && time - this.pending < 0.14;
    this.lastSignal = time;
    this.lastMidi = pitch.midi;
    // A new attack can arrive while the pitch window still contains the old
    // string. Keep its timestamp, but wait two analysis frames for the new pitch.
    if (freshAttack && time - this.pending < 0.045) return null;
    if ((changed || wasQuiet || freshAttack) && time - this.lastAttack > 0.16) {
      const onset = freshAttack ? this.pending - 0.008 : time - 0.035;
      this.pending = null; this.lastAttack = time;
      return onset;
    }
    return null;
  }
}

export function mergeDrillProgress(saved, incoming) {
  if (!saved) return { ...incoming };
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
      speed: Math.min(1.5, Math.max(0.5, Number(item.speed) || 1))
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

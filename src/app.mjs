import { STRINGS, STRING_NAMES, DRILLS, CHAPTERS, frequencyFor, noteFor, detectPitch, createSession, judge, expireNotes, sanitizeProgress, AttackTracker, mergeDrillProgress, consumeMisses } from './music.mjs';

const $ = id => document.getElementById(id);
const STORE = 'cordalivre.progress.v1', SETTINGS = 'cordalivre.settings.v1';
const emptyProgress = () => ({ version: 1, drills: {}, dates: [], seconds: 0, xp: 0 });
let progress = emptyProgress(), settings = { latency: 0, sensitivity: 0.008 }, storageOK = true;
try {
  const saved = localStorage.getItem(STORE);
  if (saved) progress = sanitizeProgress(JSON.parse(saved));
  const config = JSON.parse(localStorage.getItem(SETTINGS) || '{}');
  settings.latency = Math.min(400, Math.max(-200, Number(config.latency) || 0));
  settings.sensitivity = [0.004,0.008,0.018].includes(Number(config.sensitivity)) ? Number(config.sensitivity) : 0.008;
} catch { storageOK = false; }
let view = 'learn', selected = DRILLS[0], session = null, exploring = false;
let context = null, stream = null, analyser = null, source = null, audioTimer = null, micGeneration = 0;
let startTime = 0, pausedAt = 0, running = false, paused = false, raf = null, metronomeTimer = null;
let lastScheduledBeat = -1, scheduledSounds = [], tracker = new AttackTracker(), micPitch = null;
let selectedString = null, referenceUntil = 0, flash = null, nextLoop = null, silentFrames = 0;
let micRequest = null, startGeneration = 0, starting = false;
let toastTimer, lastTargetKey = '', lastFeedbackKey = '';
const fmt = n => Math.round(n).toLocaleString('pt-BR');
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function toast(message) {
  $('toast').textContent = message; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 5500);
}
function persist() {
  try { localStorage.setItem(STORE, JSON.stringify(progress)); }
  catch { storageOK = false; toast('O navegador bloqueou o salvamento. Exporte seu progresso antes de sair.'); }
}
function setFeedback(label, detail = '', kind = '') {
  const key = `${label}|${detail}|${kind}`;
  if (key === lastFeedbackKey) return;
  lastFeedbackKey = key;
  $('game-feedback').className = `game-status ${kind}`;
  $('game-feedback').replaceChildren(document.createTextNode(label));
  if (detail) { const small = document.createElement('small'); small.textContent = detail; $('game-feedback').append(small); }
}
function showView(name) {
  if (name !== view) { stopSession(); stopMic(); }
  view = name;
  document.querySelectorAll('.view').forEach(el => el.hidden = el.id !== `view-${name}`);
  document.querySelectorAll('.nav-button').forEach(el => {
    const active = el.dataset.view === name || (name === 'practice' && el.dataset.view === 'learn');
    el.classList.toggle('active', active);
    active ? el.setAttribute('aria-current','page') : el.removeAttribute('aria-current');
  });
  if (name === 'learn' || name === 'progress') renderProgress();
  if (name === 'practice') requestAnimationFrame(drawTab);
  window.scrollTo({ top: 0, behavior: 'instant' });
}
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
document.querySelector('.brand').addEventListener('click', e => { e.preventDefault(); showView('learn'); });

function renderProgress() {
  const complete = DRILLS.filter(d => progress.drills[d.id]?.accuracy >= 80).length;
  $('stat-minutes').textContent = `${Math.floor(progress.seconds / 60)} min`;
  $('stat-drills').textContent = `${complete} / ${DRILLS.length}`;
  $('stat-xp').textContent = `${fmt(progress.xp)} XP`;
  const next = DRILLS.find(d => !(progress.drills[d.id]?.accuracy >= 80)) || DRILLS[0];
  $('continue-title').textContent = progress.seconds > 0 ? next.title : 'O primeiro som começa com você.';
  $('continue-description').textContent = progress.seconds > 0 ? 'Seu próximo passo está aqui. Repita no seu ritmo, quantas vezes quiser.' : 'Pegue seu instrumento. Vamos encontrar o pulso, uma nota de cada vez.';
  $('continue-button').onclick = () => openDrill(next);
  $('chapters').replaceChildren();
  CHAPTERS.forEach((chapter, index) => {
    const section = document.createElement('section'); section.className = 'chapter';
    section.innerHTML = `<div class="chapter-title"><span class="chapter-number">${chapter.icon}</span><div><h3>${chapter.title}</h3><p>${chapter.description}</p></div></div>`;
    DRILLS.filter(d => d.chapter === index).forEach(d => {
      const saved = progress.drills[d.id], completed = saved?.accuracy >= 80;
      const button = document.createElement('button');
      button.className = `drill-card ${completed ? 'completed' : d === next ? 'next' : ''}`;
      button.innerHTML = `<span class="drill-icon">${completed ? '✓' : d.chapter === 2 ? '♩' : '♫'}</span><span class="drill-copy"><strong>${d.title}</strong><p>${d.subtitle}</p></span><span class="drill-meta">${d.notes.length} notas · ${d.bpm} BPM<small>${saved ? `${Math.round(saved.accuracy)}% de acertos` : 'Disponível para você'}</small></span><span class="drill-play" aria-hidden="true">▶</span>`;
      button.onclick = () => openDrill(d); section.append(button);
    });
    $('chapters').append(section);
  });
  $('progress-summary').innerHTML = `<div><span class="stat-icon">◷</span><div><strong>${Math.floor(progress.seconds / 60)} min</strong><small>tocando de verdade</small></div></div><div><span class="stat-icon">✦</span><div><strong>${fmt(progress.xp)} XP</strong><small>em sessões com microfone</small></div></div><div><span class="stat-icon">◎</span><div><strong>${progress.dates.length} ${progress.dates.length === 1 ? 'dia' : 'dias'}</strong><small>com prática registrada</small></div></div>`;
  $('progress-table').innerHTML = '<div class="progress-row header"><strong>EXERCÍCIO</strong><span>MELHOR</span><span>ACERTOS</span><span>VEZES</span></div>';
  DRILLS.forEach(d => {
    const saved = progress.drills[d.id]; const row = document.createElement('div'); row.className = 'progress-row';
    row.innerHTML = `<div>${d.title}<small>${saved ? `Melhor acerto a ${Math.round(saved.speed*100)}% da velocidade` : 'Seu primeiro treino está esperando.'}</small></div><span>${saved ? fmt(saved.score) : '—'}</span><span>${saved ? `${Math.round(saved.accuracy)}%` : '—'}</span><span>${saved?.plays || '—'}</span>`;
    $('progress-table').append(row);
  });
}

function openDrill(drill) {
  stopSession(); stopMic(); selected = drill; exploring = false; session = null;
  $('drill-title').textContent = drill.title; $('drill-subtitle').textContent = drill.subtitle;
  $('drill-chapter').textContent = CHAPTERS[drill.chapter].title.toUpperCase(); $('drill-tip').textContent = drill.tip;
  $('speed').value = '1'; $('loop').checked = false;
  $('practice-mode-label').textContent = 'Prática com microfone';
  $('keyboard-hint').hidden = true; $('demo-button').textContent = 'Explorar pelo teclado';
  $('play-button').textContent = '▶ Iniciar com microfone'; $('play-button').disabled = false;
  $('tab-idle').hidden = false; $('game-score').textContent = '0'; $('game-combo').innerHTML = '0<span>×</span>';
  $('pause-button').disabled = true; $('restart-button').disabled = true; $('speed').disabled = false;
  $('session-position').textContent = `0 / ${drill.notes.length} notas`;
  $('bpm-value').textContent = drill.bpm; setFeedback('Vamos começar?');
  showView('practice');
}
$('practice-back').onclick = () => showView('learn');
$('speed').onchange = () => {
  $('bpm-value').textContent = Math.round(selected.bpm * Number($('speed').value));
  if (paused) {
    session = null; paused = false; pausedAt = 0;
    $('tab-idle').hidden = false; $('game-score').textContent = '0'; $('game-combo').innerHTML = '0<span>×</span>';
    $('session-position').textContent = `0 / ${selected.notes.length} notas`;
    $('play-button').textContent = exploring ? '▶ Iniciar exploração' : '▶ Iniciar com microfone';
    setFeedback('Velocidade ajustada', 'Inicie para recomeçar no novo andamento.');
  }
  drawTab();
};

async function getContext() {
  if (!context || context.state === 'closed') {
    const audio = new AudioContext({ latencyHint: 'interactive' });
    context = audio; referenceUntil = 0;
    audio.addEventListener('statechange', () => {
      if (context !== audio || audio.state === 'running' || !(running || starting || stream || micRequest)) return;
      if (running) pauseSession();
      else { cancelSessionStart(); stopMic(); }
      setFeedback('Áudio interrompido', 'Retome quando o dispositivo estiver disponível.');
      toast('O áudio foi interrompido. Confira o dispositivo e clique para continuar.');
    });
  }
  if (context.state !== 'running') await context.resume();
  if (context.state !== 'running') throw new Error('O dispositivo de áudio ainda não está disponível.');
  return context;
}

function releaseCapture(captured, input) {
  try { input?.disconnect(); } catch { /* A disconnected node must not prevent releasing tracks. */ }
  captured?.getTracks().forEach(track => { try { track.stop(); } catch {} });
}

async function startMic() {
  if (stream?.getAudioTracks().some(track => track.readyState === 'live')) return true;
  if (micRequest) return micRequest.promise;
  if (!navigator.mediaDevices?.getUserMedia) { toast('Abra pelo INICIAR.cmd em localhost e use um navegador atualizado para acessar o microfone.'); return false; }
  const request = { generation: ++micGeneration, view, promise: null };
  micRequest = request;
  const current = () => request.generation === micGeneration && request.view === view && !document.hidden;
  request.promise = (async () => {
    let captured = null, input = null;
    try {
      await getContext();
      if (!current()) return false;
      $('mic-status').textContent = 'Aguardando permissão…'; $('tuner-mic').textContent = 'Cancelar solicitação';
      captured = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }, video: false });
      if (!current()) { releaseCapture(captured); return false; }
      if (!captured.getAudioTracks().some(track => track.readyState === 'live')) throw new Error('Nenhuma entrada de áudio ativa foi recebida.');
      input = context.createMediaStreamSource(captured);
      const meter = context.createAnalyser(); meter.fftSize = 4096; meter.smoothingTimeConstant = 0;
      input.connect(meter); // Never route microphone audio to the speakers.
      if (!current()) { releaseCapture(captured, input); return false; }
      captured.getTracks().forEach(track => track.addEventListener('ended', () => {
        if (stream !== captured) return;
        if (running) pauseSession();
        else { cancelSessionStart(); stopMic(); }
        toast('O microfone foi desconectado. Reconecte para continuar.');
      }));
      stream = captured; source = input; analyser = meter; tracker = new AttackTracker();
      $('mic-led').classList.add('on'); $('mic-status').textContent = 'Microfone ativo'; $('tuner-mic').textContent = 'Desligar microfone';
      const samples = new Float32Array(meter.fftSize);
      audioTimer = setInterval(() => analyzeMic(samples), 35);
      return true;
    } catch (error) {
      releaseCapture(captured, input);
      if (stream === captured && captured) { clearInterval(audioTimer); audioTimer = null; stream = null; source = null; analyser = null; }
      if (!current()) return false;
      const errors = { NotAllowedError: 'Permita o microfone no navegador. Você também pode explorar pelo teclado.', NotFoundError: 'Nenhum microfone encontrado. Conecte um microfone ou uma interface de áudio.', NotReadableError: 'O microfone está ocupado ou indisponível. Confira outros aplicativos de áudio.' };
      $('mic-led').classList.remove('on'); $('mic-status').textContent = 'Microfone indisponível'; $('tuner-mic').textContent = 'Ativar microfone';
      toast(errors[error.name] || `Não foi possível iniciar o áudio: ${error.message}`);
      return false;
    } finally {
      if (micRequest === request) micRequest = null;
    }
  })();
  return request.promise;
}

function stopMic() {
  micGeneration++; micRequest = null; clearInterval(audioTimer); audioTimer = null;
  const captured = stream, input = source;
  stream = null; source = null; analyser = null;
  releaseCapture(captured, input);
  micPitch = null; tracker = new AttackTracker();
  $('mic-led').classList.remove('on'); $('mic-status').textContent = 'Microfone desligado'; $('tuner-mic').textContent = 'Ativar microfone';
  $('detected-note').textContent = 'Aguardando uma nota';
}

function analyzeMic(samples) {
  if (!analyser || !context) return;
  analyser.getFloatTimeDomainData(samples);
  let rms = 0;
  for (let i = samples.length - 256; i < samples.length; i++) rms += samples[i] * samples[i];
  rms = Math.sqrt(rms / 256);
  const now = context.currentTime;
  if (now < referenceUntil) { tracker = new AttackTracker(); return; }
  const pitch = detectPitch(samples, context.sampleRate, settings.sensitivity);
  micPitch = pitch;
  const onset = tracker.update(rms, pitch, now, settings.sensitivity);
  if (pitch) {
    silentFrames = 0;
    $('detected-note').textContent = `${pitch.name}${pitch.octave} · ${Math.round(pitch.cents)>0?'+':''}${Math.round(pitch.cents)} cents`;
    if (view === 'tuner') updateTuner(pitch);
    if (view === 'practice' && running && !exploring && onset !== null) submitNote(pitch.midi, onset - startTime - settings.latency / 1000, pitch.cents);
  } else {
    silentFrames++;
    if (silentFrames > 10) {
      $('detected-note').textContent = 'Aguardando uma nota';
      if (view === 'tuner') { $('tuner-note').textContent = '—'; $('tuner-frequency').textContent = 'Toque uma corda e deixe soar.'; $('tuner-feedback').textContent = 'Aguardando som estável'; }
    }
  }
}
function tone(frequency, when = context.currentTime, duration = 0.3, volume = 0.12, type = 'triangle') {
  if (!context || context.state !== 'running') return null;
  const oscillator = context.createOscillator(), gain = context.createGain();
  oscillator.type = type; oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, when); gain.gain.linearRampToValueAtTime(volume, when + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  oscillator.connect(gain); gain.connect(context.destination);
  oscillator.start(when); oscillator.stop(when + duration + 0.02);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); scheduledSounds = scheduledSounds.filter(n => n !== oscillator); };
  scheduledSounds.push(oscillator); return oscillator;
}
function silenceSounds() { scheduledSounds.forEach(sound => { try { sound.stop(); } catch {} }); scheduledSounds = []; }
function elapsed() { return paused ? pausedAt : context ? context.currentTime - startTime : 0; }
function scheduleMetronome() {
  if (!running || !session || !context) return;
  const now = context.currentTime;
  const beatSeconds = session.beatSeconds;
  let next = lastScheduledBeat + 1;
  while (startTime + next * beatSeconds < now + 0.11) {
    const at = startTime + next * beatSeconds;
    if ($('metronome').checked && at >= now && at <= startTime + session.notes.at(-1).time + beatSeconds) tone(next % 4 === 0 ? 1900 : 1450, at, 0.035, next % 4 === 0 ? 0.11 : 0.065, 'sine');
    lastScheduledBeat = next++;
  }
}
function cancelSessionStart() {
  startGeneration++; starting = false;
  if (!running) $('play-button').disabled = false;
}

async function startSession() {
  if (running || starting || view !== 'practice' || document.hidden || document.querySelector('dialog[open]')) return;
  const generation = ++startGeneration, requestedDrill = selected, requestedMode = exploring;
  const current = () => generation === startGeneration && view === 'practice' && selected === requestedDrill && exploring === requestedMode && !document.hidden;
  starting = true;
  clearTimeout(nextLoop); nextLoop = null;
  $('play-button').disabled = true;
  try {
    await getContext();
    if (!current()) return;
    if (!requestedMode && !(await startMic())) return;
    if (!current()) return;
    if (paused && session) {
      startTime = context.currentTime - pausedAt;
      lastScheduledBeat = Math.floor(pausedAt / session.beatSeconds);
      setFeedback('Siga o pulso', 'Vamos continuar de onde você parou.');
    } else {
      session = createSession(selected, Number($('speed').value)); startTime = context.currentTime + 0.16;
      pausedAt = 0; lastScheduledBeat = -1; flash = null;
      $('game-score').textContent = '0'; $('game-combo').innerHTML = '0<span>×</span>';
    }
    tracker = new AttackTracker(); running = true; paused = false;
    $('tab-idle').hidden = true; $('pause-button').disabled = false; $('pause-button').textContent = 'Pausar';
    $('restart-button').disabled = false; $('speed').disabled = true; $('demo-button').disabled = true;
    $('play-button').textContent = 'Em andamento';
    clearInterval(metronomeTimer); metronomeTimer = setInterval(scheduleMetronome, 25); scheduleMetronome();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  } catch (error) {
    if (current()) { stopMic(); toast(`Áudio indisponível: ${error.message}`); }
  } finally {
    if (generation === startGeneration) { starting = false; if (!running) $('play-button').disabled = false; }
  }
}

function pauseSession() {
  if (!running) return;
  pausedAt = elapsed(); paused = true; running = false;
  clearInterval(metronomeTimer); silenceSounds(); cancelAnimationFrame(raf);
  $('play-button').disabled = false; $('play-button').textContent = '▶ Continuar';
  $('pause-button').disabled = true; setFeedback('Em pausa', 'Retome quando estiver confortável.'); drawTab();
  $('speed').disabled = false;
  // Stop capture while paused. Resume explicitly reacquires it.
  stopMic();
}
function stopSession() {
  cancelSessionStart();
  if (micRequest) stopMic();
  $('play-button').disabled = false;
  running = false; paused = false; clearTimeout(nextLoop); nextLoop = null;
  clearInterval(metronomeTimer); silenceSounds(); cancelAnimationFrame(raf);
  $('speed').disabled = false; $('demo-button').disabled = false;
}
function restartSession() {
  stopSession(); session = null; pausedAt = 0; startSession();
}
$('play-button').onclick = startSession;
$('pause-button').onclick = pauseSession;
$('restart-button').onclick = restartSession;
$('demo-button').onclick = () => {
  stopSession(); stopMic(); session = null; pausedAt = 0; exploring = !exploring;
  $('practice-mode-label').textContent = exploring ? 'Exploração · sem XP' : 'Prática com microfone';
  $('keyboard-hint').hidden = !exploring; $('demo-button').textContent = exploring ? 'Voltar ao microfone' : 'Explorar pelo teclado';
  $('play-button').textContent = exploring ? '▶ Iniciar exploração' : '▶ Iniciar com microfone'; $('play-button').disabled = false;
  $('tab-idle').hidden = false; setFeedback(exploring ? 'Experimente pelo teclado' : 'Vamos começar?');
  drawTab();
};
function nextUnplayed(time = elapsed()) {
  if (!session) return null;
  return session.notes.find(note => !note.result && note.time >= time - 0.3) || null;
}
function virtualPick() {
  if (!running || !exploring) return;
  const now = elapsed(), target = nextUnplayed(now);
  if (!target) return;
  tone(frequencyFor(target.midi), context.currentTime, 0.22, 0.12);
  submitNote(target.midi, now, 0);
}
$('virtual-pick').onclick = virtualPick;
document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.repeat || view !== 'practice' || document.querySelector('dialog[open]') || /INPUT|SELECT|BUTTON/.test(event.target.tagName)) return;
  if (exploring && running) { event.preventDefault(); virtualPick(); }
});
function missedMessage(notes) {
  return notes.length ? `${notes.length} ${notes.length === 1 ? 'nota passou' : 'notas passaram'} · combo reiniciado` : '';
}
function submitNote(midi, time, cents) {
  const result = judge(session, midi, time, cents);
  const missed = consumeMisses(session), missing = missedMessage(missed);
  updateScore();
  if (missed.length) { setFeedback('Passou', missing, 'miss'); flash = { at: elapsed(), kind: 'miss' }; }
  if (!result) {
    if (time < 4 * session.beatSeconds) return;
    const nearest = session.notes.filter(n => !n.result).sort((a,b)=>Math.abs(a.time-time)-Math.abs(b.time-time))[0];
    if (nearest && Math.abs(nearest.time-time) < 0.32 && (nearest.midi !== midi || Math.abs(cents)>45)) {
      setFeedback(nearest.midi !== midi ? 'Confira a nota' : 'Confira a afinação', `Ouvi ${noteFor(frequencyFor(midi)).name}${noteFor(frequencyFor(midi)).octave} · alvo ${noteFor(frequencyFor(nearest.midi)).name}${noteFor(frequencyFor(nearest.midi)).octave}, corda ${nearest.string+1}, casa ${nearest.fret}${missing ? ' · '+missing : ''}`, 'miss');
      flash = { at: elapsed(), kind: 'miss' };
    }
    return;
  }
  const labels = { perfect: 'Perfeito!', early: 'Cedo', late: 'Tarde' };
  setFeedback(labels[result.rating], `${result.delta >= 0 ? '+' : ''}${Math.round(result.delta * 1000)} ms · +${result.points} pontos${missing ? ' · '+missing : ''}`, result.rating);
  flash = { at: elapsed(), kind: result.rating };
}
function updateScore() {
  $('game-score').textContent = fmt(session.score);
  $('game-combo').innerHTML = `${session.combo}<span>×</span>`;
  $('session-position').textContent = `${session.notes.filter(n => n.result).length} / ${session.notes.length} notas`;
}
function tick() {
  if (!running || !session) return;
  const time = elapsed();
  // Allow detector and configured input latency to report an onset before expiring it.
  const detectorGrace = exploring ? 0 : 0.08 + Math.max(0, settings.latency / 1000);
  expireNotes(session, time - detectorGrace);
  const missed = consumeMisses(session);
  if (missed.length) { setFeedback('Passou', 'Siga para a próxima nota.', 'miss'); flash = { at: time, kind: 'miss' }; updateScore(); }
  if (time < 4 * session.beatSeconds) {
    const count = Math.max(1, 4 - Math.floor(Math.max(0,time) / session.beatSeconds));
    setFeedback(String(count), 'Prepare-se · conte os pulsos');
  } else if (flash && time - flash.at > 1.0) {
    const next = nextUnplayed(time);
    if (next) setFeedback('Siga o pulso', `${noteFor(frequencyFor(next.midi)).name} · corda ${next.string+1}, casa ${next.fret}`);
    flash = null;
  } else if (!flash && time < 4 * session.beatSeconds + 0.06) setFeedback('Vamos lá!', 'Toque na linha iluminada');
  const next = nextUnplayed(time);
  const key = next ? `${next.string}-${next.fret}-${next.beat}` : '';
  if (key !== lastTargetKey) {
    lastTargetKey = key;
    $('accessible-target').textContent = next ? `Próxima: corda ${next.string+1}, casa ${next.fret}, ${noteFor(frequencyFor(next.midi)).name}` : '';
  }
  drawTab();
  if (time > session.notes.at(-1).time + session.beatSeconds + 0.4) { finishSession(); return; }
  raf = requestAnimationFrame(tick);
}

function drawTab() {
  if (view !== 'practice') return;
  const canvas = $('tablature'), rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(rect.width*dpr) || canvas.height !== Math.round(rect.height*dpr)) { canvas.width = Math.round(rect.width*dpr); canvas.height = Math.round(rect.height*dpr); }
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0);
  const w = rect.width, h = rect.height, top = 48, gap = (h-98)/5, strike = Math.max(84,w*.22);
  const time = running || paused ? elapsed() : 0;
  const beatSeconds = session?.beatSeconds || 60/(selected.bpm*Number($('speed').value));
  // Constant spatial beat width: slower speed literally moves the tablature more slowly.
  const beatWidth = w < 550 ? 80 : 112, pxPerSecond = beatWidth / beatSeconds;
  ctx.clearRect(0,0,w,h);
  const fade = ctx.createLinearGradient(0,0,w,0); fade.addColorStop(0,'#1c3020'); fade.addColorStop(.3,'#17251b'); fade.addColorStop(1,'#111a15');
  ctx.fillStyle=fade; ctx.fillRect(0,0,w,h);
  const firstBeat = Math.floor(time/beatSeconds)-3;
  for(let b=firstBeat;b<(time/beatSeconds)+(w-strike)/beatWidth+3;b++) {
    const x = strike + (b*beatSeconds-time)*pxPerSecond;
    if(x<50||x>w) continue;
    ctx.strokeStyle=b%4===0?'#55704666':'#42543b44';ctx.lineWidth=b%4===0?1.5:1;
    ctx.beginPath();ctx.moveTo(x,top-18);ctx.lineTo(x,top+5*gap+17);ctx.stroke();
    if(b>=4) {ctx.fillStyle='#728468';ctx.font='11px Segoe UI';ctx.textAlign='center';ctx.fillText(String((b-4)%4+1),x,h-13);}
  }
  for(let i=0;i<6;i++) {
    const y=top+i*gap;
    ctx.strokeStyle='#59704b';ctx.lineWidth=.65+i*.25;ctx.beginPath();ctx.moveTo(49,y);ctx.lineTo(w,y);ctx.stroke();
    ctx.fillStyle='#a5b697';ctx.font='600 14px Segoe UI';ctx.textAlign='center';ctx.fillText(STRING_NAMES[i],26,y+5);
  }
  const glow=ctx.createLinearGradient(strike-18,0,strike+18,0);glow.addColorStop(0,'#c3ed9700');glow.addColorStop(.5,'#c3ed9725');glow.addColorStop(1,'#c3ed9700');
  ctx.fillStyle=glow;ctx.fillRect(strike-18,top-22,36,5*gap+44);ctx.fillStyle='#c3ed97';ctx.fillRect(strike-1.5,top-24,3,5*gap+48);
  ctx.font='600 10px Segoe UI';ctx.textAlign='center';ctx.fillText('TOQUE AQUI',strike,20);
  const notes=session?.notes||createSession(selected,Number($('speed').value)).notes;
  for(const note of notes) {
    let x=strike+(note.time-time)*pxPerSecond;
    if(reducedMotion && running && Math.abs(note.time-time)<beatSeconds*1.5) x=Math.round(x/4)*4;
    const y=top+note.string*gap;
    if(x<45||x>w+24)continue;
    const color=note.result==='perfect'?'#c3ed97':note.result==='early'||note.result==='late'?'#efcb83':note.result==='miss'?'#dd9185':note.time-time<beatSeconds*1.1?'#ddf4c3':'#c3b6e8';
    ctx.globalAlpha=note.result==='miss'?.5:note.result?.8:1;
    if(note.result&&note.result!=='miss') {ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,19,0,Math.PI*2);ctx.fill();ctx.fillStyle='#21301c';ctx.font='bold 16px Segoe UI';ctx.textAlign='center';ctx.fillText('✓',x,y+6);}
    else {ctx.fillStyle='#101a13';ctx.fillRect(x-18,y-15,36,30);ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x-16,y-14,32,28,7);ctx.fill();ctx.fillStyle='#20271f';ctx.font='700 16px Segoe UI';ctx.textAlign='center';ctx.fillText(String(note.fret),x,y+6);}
    ctx.globalAlpha=1;
  }
  if(flash && time-flash.at<.3 && !reducedMotion) {
    const alpha=1-(time-flash.at)/.3;
    ctx.strokeStyle=flash.kind==='miss'?`rgba(241,158,146,${alpha})`:`rgba(195,237,151,${alpha})`;
    ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(strike-20-(1-alpha)*20,top-30,40+(1-alpha)*40,5*gap+60,12);ctx.stroke();
  }
}
window.addEventListener('resize', () => { if(!running) drawTab(); });

function finishSession() {
  const completed = session, wasExploring = exploring, speed = Number($('speed').value);
  completed.finished = true;
  const seconds = Math.max(0, elapsed() - 4*completed.beatSeconds);
  stopSession(); stopMic();
  const accuracy = Math.round(completed.hits / completed.notes.length * 100);
  const xp = wasExploring ? 0 : Math.round(completed.score / 10);
  if(!wasExploring) {
    const saved=progress.drills[selected.id];
    progress.drills[selected.id]=mergeDrillProgress(saved,{score:completed.score,accuracy,plays:(saved?.plays||0)+1,speed});
    progress.seconds+=seconds; progress.xp+=xp;
    if(!progress.dates.includes(localDate()))progress.dates.push(localDate());
    persist();renderProgress();
  }
  $('play-button').disabled=false;$('play-button').textContent=exploring?'▶ Explorar novamente':'▶ Praticar novamente';
  $('pause-button').disabled=true;
  const title=wasExploring?'Você encontrou o caminho.':accuracy>=80?'O treino está dando som.':'Cada tentativa é um passo.';
  $('result-content').innerHTML=`<div class="result-icon">${accuracy>=80?'✦':'♫'}</div><p class="eyebrow">${wasExploring?'EXPLORAÇÃO CONCLUÍDA':'DRILL CONCLUÍDO'}</p><h2>${title}</h2><p>${selected.title}</p><div class="result-score">${fmt(completed.score)} <small>pontos</small></div><div class="result-stats"><div><strong>${accuracy}%</strong><small>notas acertadas</small></div><div><strong>${completed.perfect}</strong><small>perfeitos</small></div><div><strong>${completed.bestCombo}×</strong><small>melhor combo</small></div><div><strong>${Math.round(speed*100)}%</strong><small>velocidade</small></div></div><div class="result-detail">${wasExploring?'Modo de exploração: nenhum XP ou progresso foi salvo.':`+${xp} XP · ${accuracy>=80?'Drill marcado como concluído.':'Tente reduzir a velocidade e repetir.'}`}</div>`;
  $('result-next').disabled=DRILLS.indexOf(selected)===DRILLS.length-1;
  if($('loop').checked) {
    toast(wasExploring?'Exploração repetindo em 2 segundos.':'Resultado salvo. Repetindo em 2 segundos.');
    nextLoop=setTimeout(()=>{session=null;startSession();},2000);
  } else $('result-dialog').showModal();
}
$('result-retry').onclick=()=>{$('result-dialog').close();restartSession();};
$('result-next').onclick=()=>{$('result-dialog').close();openDrill(DRILLS[Math.min(DRILLS.length-1,DRILLS.indexOf(selected)+1)]);};
$('result-close').onclick=()=>{$('result-dialog').close();showView('learn');};
$('result-dialog').addEventListener('cancel',()=>{ $('play-button').disabled=false; });

// Tuner uses the same monophonic detector and never saves learning progress.
function renderTunerStrings() {
  $('tuner-strings').replaceChildren();
  const auto=document.createElement('button');auto.className=`string-button ${selectedString===null?'selected':''}`;auto.innerHTML='Auto<small>livre</small>';auto.onclick=()=>{selectedString=null;renderTunerStrings();};$('tuner-strings').append(auto);
  [...STRINGS].reverse().forEach((midi,index)=>{
    const button=document.createElement('button');button.className=`string-button ${selectedString===midi?'selected':''}`;
    const name=noteFor(frequencyFor(midi));button.innerHTML=`${['E','A','D','G','B','e'][index]}<small>${name.name}${name.octave}</small>`;
    button.onclick=async()=>{
      selectedString=midi;renderTunerStrings();
      try {await getContext();referenceUntil=context.currentTime+.9;tone(frequencyFor(midi),context.currentTime,.7,.12);}
      catch(error){toast(`Áudio indisponível: ${error.message}`);}
    };
    $('tuner-strings').append(button);
  });
}
function updateTuner(pitch) {
  const target=selectedString===null?pitch.midi:selectedString;
  const cents=1200*Math.log2(pitch.frequency/frequencyFor(target));
  $('tuner-note').replaceChildren(document.createTextNode(pitch.name));
  const sub=document.createElement('sub');sub.textContent=pitch.octave;$('tuner-note').append(sub);
  $('tuner-frequency').textContent=`${pitch.frequency.toFixed(1)} Hz · ${cents>=0?'+':''}${Math.round(cents)} cents${selectedString!==null?' da corda selecionada':''}`;
  $('tuner-needle').style.left=`${50+Math.max(-50,Math.min(50,cents))}%`;
  $('tuner-needle').style.background=Math.abs(cents)<8?'#c3ed97':'#c8b8ef';
  $('tuner-feedback').textContent=Math.abs(cents)<8?'No ponto. Bom som!':cents<0?'Som grave · aperte um pouco':'Som agudo · solte um pouco';
}
$('tuner-mic').onclick=async()=>{if(stream || micRequest){stopMic();$('tuner-feedback').textContent='Uma corda por vez.';}else await startMic();};

$('latency').value=settings.latency;$('latency-value').textContent=`${settings.latency} ms`;$('sensitivity').value=settings.sensitivity;
function openSettings(){
  clearTimeout(nextLoop);nextLoop=null;
  if(running)pauseSession();
  else if(starting || micRequest){cancelSessionStart();stopMic();}
  $('settings-dialog').showModal();
}
$('settings-open').onclick=openSettings;$('about-settings').onclick=openSettings;
$('latency').oninput=()=>{$('latency-value').textContent=`${$('latency').value} ms`;};
$('settings-dialog').addEventListener('close',()=>{
  if($('settings-dialog').returnValue==='save'){
    settings={latency:Number($('latency').value),sensitivity:Number($('sensitivity').value)};
    try{localStorage.setItem(SETTINGS,JSON.stringify(settings));}catch{toast('Configurações aplicadas nesta sessão. O navegador bloqueou o salvamento.');}
  } else {$('latency').value=settings.latency;$('latency-value').textContent=`${settings.latency} ms`;$('sensitivity').value=settings.sensitivity;}
});
$('export-progress').onclick=()=>{
  const blob=new Blob([JSON.stringify(progress,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=`corda-livre-progresso-${localDate()}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('import-progress').onchange=async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    if(file.size>1024*1024)throw new Error('Use um arquivo de até 1 MB.');
    const imported=sanitizeProgress(JSON.parse(await file.text()));
    // Merge best records; importing the same backup twice cannot inflate XP.
    for(const [id,item]of Object.entries(imported.drills)){
      const saved=progress.drills[id];
      progress.drills[id]=mergeDrillProgress(saved,item);
    }
    progress.seconds=Math.max(progress.seconds,imported.seconds);progress.xp=Math.max(progress.xp,imported.xp);
    progress.dates=[...new Set([...progress.dates,...imported.dates])].sort().slice(-366);
    persist();renderProgress();toast('Progresso importado. Seus melhores resultados foram preservados.');
  }catch(error){toast(`Não foi possível importar: ${error.message}`);}finally{event.target.value='';}
};
$('reset-progress').onclick=()=>$('reset-dialog').showModal();
$('reset-dialog').addEventListener('close',()=>{if($('reset-dialog').returnValue==='confirm'){progress=emptyProgress();persist();renderProgress();toast('Progresso apagado deste navegador.');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(running)pauseSession();else {cancelSessionStart();clearTimeout(nextLoop);nextLoop=null;stopMic();}}});
window.addEventListener('pagehide',()=>{stopSession();stopMic();});
renderProgress();renderTunerStrings();
if(!storageOK)setTimeout(()=>toast('Não foi possível ler o armazenamento local. Exporte o progresso para guardar seus resultados.'),500);

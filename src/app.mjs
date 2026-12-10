import { STRINGS, STRING_NAMES, DRILLS, CHAPTERS, frequencyFor, noteFor, detectPitch, createSession, judge, expireNotes, sanitizeProgress, AttackTracker, mergeDrillProgress, consumeMisses, FINGER_STYLES, tabPresentation, rhythmGuide, tabLayout, measureAt, timingWindow, judgeAssisted } from './music.mjs';
import { SONGS, ARRANGEMENTS, ACTIVITIES, starsFor, filterSongs } from './repertoire.mjs';

import { calibrationPlan, calibrationCapture, appendCalibration, measureCalibration } from './calibration.mjs';

import { customSpeed, practiceSections, practiceActivity, practiceRecordId, practiceRecords, sectionResults } from './practice.mjs';

const PRACTICE_RECORDS=practiceRecords(ACTIVITIES);
const $ = id => document.getElementById(id);
const STORE = 'cordalivre.progress.v1', SETTINGS = 'cordalivre.settings.v1';
const STEEL_SAMPLES = []; // Build embeds the verified local sample bank here.
let steelBank = null;
const emptyProgress = () => ({ version: 1, drills: {}, dates: [], seconds: 0, xp: 0 });
let progress = emptyProgress(), settings = { latency: 0, sensitivity: 0.008, notation: 'fret', subdivisions: 1, motionGuide: true, inputDeviceId: '', preparationSeconds:5 }, storageOK = true;
try {
  const saved = localStorage.getItem(STORE);
  if (saved) progress = sanitizeProgress(JSON.parse(saved),PRACTICE_RECORDS);
  const config = JSON.parse(localStorage.getItem(SETTINGS) || '{}');
  settings.notation = ['fret','letters','solfege'].includes(config.notation) ? config.notation : 'fret';
  settings.subdivisions = [1,2,4].includes(Number(config.subdivisions)) ? Number(config.subdivisions) : 1;
  settings.motionGuide = typeof config.motionGuide === 'boolean' ? config.motionGuide : !matchMedia('(prefers-reduced-motion: reduce)').matches;
  settings.preparationSeconds = Number.isFinite(config.preparationSeconds)?Math.max(0,Math.min(30,Math.round(config.preparationSeconds))):5;
  settings.calibration = config.calibration?.method===1&&Number.isFinite(config.calibration.latency)&&config.calibration.latency>=0&&config.calibration.latency<=400?{method:1,latency:config.calibration.latency,sensitivity:config.calibration.sensitivity,inputDeviceId:String(config.calibration.inputDeviceId||''),confidence:String(config.calibration.confidence||''),spreadMs:Number(config.calibration.spreadMs)||0,measuredAt:String(config.calibration.measuredAt||''),sampleRate:Number(config.calibration.sampleRate)||0}:null;
  settings.inputDeviceId = typeof config.inputDeviceId==='string'&&config.inputDeviceId.length<=512?config.inputDeviceId:'';
  settings.latency = Math.min(400, Math.max(-200, Number(config.latency) || 0));
  settings.sensitivity = [0.001,0.004,0.008,0.018].includes(Number(config.sensitivity)) ? Number(config.sensitivity) : 0.008;
} catch { storageOK = false; }
let baseSelected=DRILLS[0],practiceWait=false,waitingNote=null,lastPracticeSpeed=1;
let view = 'learn', selected = practiceActivity(DRILLS[0]), session = null, exploring = false, previewing = false;
let context = null, stream = null, analyser = null, source = null, audioTimer = null, micGeneration = 0;
let startTime = 0, pausedAt = 0, running = false, paused = false, raf = null, metronomeTimer = null;
let nextPreviewNote = 0, lastScheduledBeat = -1, scheduledSounds = [], tracker = new AttackTracker(), micPitch = null;
let selectedString = null, referenceUntil = 0, flash = null, nextLoop = null, silentFrames = 0;
let micRequest = null, startGeneration = 0, starting = false;
let toastTimer, lastTargetKey = '', lastFeedbackKey = '';
let testingInput=false, inputListGeneration=0, inputStartedAt=0, inputLastDraw=-Infinity;
let inputDescription='', inputPeak=0, acousticCalibration=null, calibrationDraft=null;
const escapeMarkup = value => String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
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
    const active = el.dataset.view === name || (name === 'practice' && el.dataset.view === (selected.kind==='song'?'songs':'learn'));
    el.classList.toggle('active', active);
    active ? el.setAttribute('aria-current','page') : el.removeAttribute('aria-current');
  });
  if (name === 'learn' || name === 'progress') renderProgress();
  if (name === 'songs') renderSongs();
  if (name === 'practice') requestAnimationFrame(drawTab);
  window.scrollTo({ top: 0, behavior: 'instant' });
}
installSongLibrary();

document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
document.querySelector('.brand').addEventListener('click', e => { e.preventDefault(); showView('learn'); });

function formatDuration(seconds){const rounded=Math.round(seconds);return rounded<60?rounded+' s':Math.floor(rounded/60)+'min'+String(rounded%60).padStart(2,'0')+'s';}
function installSongLibrary() {
  const nav=document.querySelector('.sidebar nav'), main=$('conteudo');
  if(!nav||!main)return;
  const button=document.createElement('button');button.className='nav-button';button.dataset.view='songs';button.title='Músicas';
  const icon=document.createElement('span');icon.setAttribute('aria-hidden','true');icon.textContent='♫';
  button.append(icon,document.createTextNode('Músicas'));
  nav.insertBefore(button,nav.querySelector?.('[data-view="tuner"]')||null);
  const section=document.createElement('section');section.id='view-songs';section.className='view';section.hidden=true;
  const eyebrow=document.createElement('p');eyebrow.className='eyebrow';eyebrow.textContent='SEU PRIMEIRO REPERTÓRIO';
  const heading=document.createElement('h1');heading.textContent='Toque algo que você conhece.';
  const intro=document.createElement('p');intro.className='song-intro';intro.textContent='Escolha uma música e um arranjo. Ouça primeiro, toque devagar e volte para conquistar suas estrelas. Melodias em domínio público, em versões para violão de cordas de aço.';
  const filters=document.createElement('div');filters.className='song-filters';
  const searchLabel=document.createElement('label');searchLabel.textContent='Buscar música ou compositor';
  const search=document.createElement('input');search.id='songs-search';search.type='search';search.placeholder='Estrelinha, Für Elise, Beethoven…';search.value='';
  searchLabel.append(search);
  const levelLabel=document.createElement('label');levelLabel.textContent='Dificuldade do arranjo';
  const level=document.createElement('select');level.id='songs-level';
  for(const [value,text]of [['99','Todos os níveis'],...[...new Set(ARRANGEMENTS.map(item=>item.level))].sort((a,b)=>a-b).map(level=>[String(level),'Até nível '+level])]){
    const option=document.createElement('option');option.value=value;option.textContent=text;level.append(option);
  }
  level.value='99';levelLabel.append(level);filters.append(searchLabel,levelLabel);
  const count=document.createElement('p');count.id='songs-count';count.setAttribute('role','status');
  const grid=document.createElement('div');grid.id='songs-grid';grid.className='song-grid';
  const empty=document.createElement('p');empty.id='songs-empty';empty.hidden=true;empty.textContent='Nenhuma música encontrada. Experimente outro nome ou aumente o nível do filtro.';
  const help=document.createElement('p');help.className='song-intro';help.textContent='Nível é a dificuldade deste arranjo, não a sua pontuação. Estrelas: 60%, 80% e 95% de acertos, em qualquer velocidade. Aqui você toca uma nota por vez; os baixos dos níveis maiores são alternados. Versões com acordes simultâneos ainda não estão disponíveis.';
  section.append(eyebrow,heading,intro,filters,count,grid,empty,help);
  main.insertBefore(section,document.querySelector('.footer'));
  search.oninput=renderSongs;level.onchange=renderSongs;
}
function renderSongs() {
  const grid=$('songs-grid');if(!grid)return;
  const max=Number($('songs-level').value)||99;
  const songs=filterSongs($('songs-search').value,max);grid.replaceChildren();
  let variants=0;
  for(const song of songs){
    const arrangements=ARRANGEMENTS.filter(item=>item.songId===song.id&&item.level<=max);variants+=arrangements.length;
    const card=document.createElement('article');card.className='song-card';
    const cover=document.createElement('div');cover.className='song-cover '+song.theme;cover.setAttribute('aria-hidden','true');
    const label=document.createElement('small');label.textContent=song.composer.toLocaleUpperCase('pt-BR');
    const art=document.createElement('span');art.className='song-symbol';art.textContent=song.symbol;
    const badge=document.createElement('span');badge.className='song-level-badge';badge.textContent=String(Math.min(...arrangements.map(item=>item.level)));
    cover.append(label,art,badge);
    const body=document.createElement('div');body.className='song-body';
    const title=document.createElement('h2');title.textContent=song.title;
    const composer=document.createElement('p');composer.className='song-composer';composer.textContent=song.composer+' · violão / guitarra';
    const description=document.createElement('p');description.className='song-description';description.textContent=song.description;
    body.append(title,composer,description);
    for(const activity of arrangements){
      const row=document.createElement('div');row.className='song-arrangement';
      const name=document.createElement('h3');
      const level=document.createElement('span');level.className='song-level';level.textContent=String(activity.level);level.setAttribute('aria-label','Nível '+activity.level);
      name.append(level,document.createTextNode(activity.name));
      const meta=document.createElement('p');meta.className='song-meta';meta.textContent=activity.beatsPerBar+'/'+activity.beatUnit+' · '+activity.bpm+' '+({2:'mínimas',4:'semínimas',8:'colcheias',16:'semicolcheias'})[activity.beatUnit]+'/min · ~'+formatDuration(activity.beats*60/activity.bpm);
      const saved=progress.drills[activity.id],stars=starsFor(saved?.accuracy);
      const results=document.createElement('div');results.title='Estrelas pela melhor precisão; pontos e precisão podem vir de sessões diferentes.';
      const rating=document.createElement('span');rating.className='song-stars';rating.setAttribute('role','img');rating.setAttribute('aria-label',stars+' de 3 estrelas');rating.textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
      const record=document.createElement('span');record.className='song-record';record.textContent=saved?fmt(saved.score)+' pts'+(saved.scoringVersion===2?' · ×'+(saved.scoreSpeed??saved.speed).toLocaleString('pt-BR'):' · placar anterior')+' · '+Math.round(saved.accuracy)+'% · '+Math.round(saved.speed*100)+'% da velocidade':'Sem resultados ainda';
      results.append(rating,record);
      const actions=document.createElement('div');actions.className='song-actions';
      const practice=document.createElement('button');practice.className='primary';practice.textContent='Praticar';practice.dataset.arrangement=activity.id;practice.dataset.action='practice';practice.setAttribute('aria-label','Praticar '+song.title+', '+activity.name+', nível '+activity.level);practice.onclick=()=>openDrill(activity);
      const listen=document.createElement('button');listen.className='secondary';listen.textContent='Ouvir';listen.dataset.arrangement=activity.id;listen.dataset.action='listen';listen.setAttribute('aria-label','Ouvir '+song.title+', '+activity.name+', nível '+activity.level);listen.onclick=()=>{openDrill(activity);$('speed').value='1';$('bpm-value').textContent=activity.bpm;changePracticeMode('preview');return startSession();};
      actions.append(practice,listen);row.append(name,meta,results,actions);body.append(row);
    }
    const source=document.createElement('a');source.className='song-source';source.href=song.source;source.target='_blank';source.rel='noopener noreferrer';source.textContent='Referência de partitura ↗';body.append(source);
    card.append(cover,body);grid.append(card);
  }
  $('songs-count').textContent=songs.length+' '+(songs.length===1?'música':'músicas')+' · '+variants+' '+(variants===1?'arranjo':'arranjos');
  $('songs-empty').hidden=songs.length!==0;
}


function renderProgress() {
  const complete = DRILLS.filter(d => progress.drills[d.id]?.accuracy >= 80).length;
  $('stat-minutes').textContent = `${Math.floor(progress.seconds / 60)} min`;
  document.querySelector('.hero-meta')?.replaceChildren(document.createTextNode(`${DRILLS.length} drills originais · do primeiro toque à constância`));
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
      button.innerHTML = `<span class="drill-icon">${completed ? '✓' : d.chapter === 2 ? '♩' : '♫'}</span><span class="drill-copy"><strong>${escapeMarkup(d.title)}</strong><p>${escapeMarkup(d.subtitle)}</p></span><span class="drill-meta">${d.notes.length} notas · ${d.bpm} BPM<small>${saved ? `${Math.round(saved.accuracy)}% de acertos` : 'Disponível para você'}</small></span><span class="drill-play" aria-hidden="true">▶</span>`;
      button.onclick = () => openDrill(d); section.append(button);
    });
    $('chapters').append(section);
  });
  $('progress-summary').innerHTML = `<div><span class="stat-icon">◷</span><div><strong>${Math.floor(progress.seconds / 60)} min</strong><small>tocando de verdade</small></div></div><div><span class="stat-icon">✦</span><div><strong>${fmt(progress.xp)} XP</strong><small>em sessões com microfone</small></div></div><div><span class="stat-icon">◎</span><div><strong>${progress.dates.length} ${progress.dates.length === 1 ? 'dia' : 'dias'}</strong><small>com prática registrada</small></div></div>`;
  const historyTitle=document.querySelector('.progress-panel h2');if(historyTitle)historyTitle.textContent='Seu histórico de prática';
  const historyHelp=document.querySelector('.progress-panel>p');if(historyHelp)historyHelp.textContent='Recordes de drills e músicas, separados por arranjo. Pontos e precisão podem vir de sessões diferentes.';
  $('progress-table').innerHTML = '<div class="progress-row header"><strong>EXERCÍCIO</strong><span>MELHOR</span><span>ACERTOS</span><span>VEZES</span></div>';
  ACTIVITIES.forEach(d => {
    const saved = progress.drills[d.id]; const row = document.createElement('div'); row.className = 'progress-row';
    row.innerHTML = `<div>${escapeMarkup(d.title)}<small>${saved ? `Melhor acerto a ${Math.round(saved.speed*100)}% da velocidade` : 'Seu primeiro treino está esperando.'}</small></div><span>${saved ? fmt(saved.score) : '—'}</span><span>${saved ? `${Math.round(saved.accuracy)}%` : '—'}</span><span>${saved?.plays || '—'}</span>`;
    $('progress-table').append(row);
  });
}

function openDrill(drill,sectionId='all',keepSpeed=null,guided=false) {
  stopSession(); stopMic();baseSelected=drill;practiceWait=guided;waitingNote=null;selected=practiceActivity(drill,sectionId);drill=selected; exploring = false; previewing = false; session = null;
  $('note-preview').checked = false;
  syncPracticeInstructions();
  lastTargetKey = ''; $('accessible-target').textContent = '';
  $('drill-title').textContent = drill.title; $('drill-subtitle').textContent = drill.subtitle;
  $('drill-chapter').textContent = drill.kind==='song' ? 'MÚSICAS · NÍVEL '+drill.level : CHAPTERS[drill.chapter].title.toUpperCase();
  $('practice-back').textContent = drill.kind==='song' ? '‹ Voltar às músicas' : '‹ Voltar para a trilha';
  $('result-retry').textContent = drill.kind==='song' ? 'Repetir arranjo' : 'Repetir drill';
  $('result-close').textContent = drill.kind==='song' ? 'Voltar às músicas' : 'Voltar à trilha';
  $('result-next').textContent = drill.kind==='song' ? 'Próximo arranjo' : 'Próximo drill'; $('drill-tip').textContent = drill.tip;
  setPracticeSpeed(keepSpeed??drill.practiceSpeed??1); $('loop').checked = false;
  $('practice-mode-label').textContent = 'Prática com microfone';
  $('keyboard-hint').hidden = true; $('demo-button').textContent = 'Explorar pelo teclado';
  $('play-button').textContent = '▶ Iniciar com microfone'; $('play-button').disabled = false;
  $('tab-idle').hidden = false; $('game-score').textContent = previewing ? '—' : '0'; $('game-combo').innerHTML = previewing ? '—' : '0<span>×</span>';
  $('pause-button').disabled = true; $('restart-button').disabled = true; $('speed').disabled = false;
  $('session-position').textContent = `0 / ${drill.notes.length} notas`;
  $('bpm-value').textContent = Math.round(drill.bpm*Number($('speed').value));renderPracticeOptions(); setFeedback('Vamos começar?');
  showView('practice');
}
$('practice-back').onclick = () => showView(selected.kind==='song'?'songs':'learn');
$('speed').onchange = () => {
  lastPracticeSpeed=Number($('speed').value);if($('speed-custom'))$('speed-custom').value=String(Math.round(lastPracticeSpeed*100));
  $('bpm-value').textContent = Math.round(selected.bpm * Number($('speed').value));renderPointMultiplier();
  if (paused) {
    session = null; paused = false; pausedAt = 0;
    $('tab-idle').hidden = false; $('game-score').textContent = previewing ? '—' : '0'; $('game-combo').innerHTML = previewing ? '—' : '0<span>×</span>';
    $('session-position').textContent = `0 / ${selected.notes.length} notas`;
    $('play-button').textContent = previewing ? '▶ Ouvir prévia' : exploring ? '▶ Iniciar exploração' : '▶ Iniciar com microfone';
    setFeedback('Velocidade ajustada', 'Inicie para recomeçar no novo andamento.');
  }
  drawTab();
};

async function getContext() {
  if (!context || context.state === 'closed') {
    const audio = new AudioContext({ latencyHint: 'interactive' });
    context = audio; referenceUntil = 0; steelBank = null;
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
      const deviceId=testingInput?($('input-device')?.value||''):settings.inputDeviceId;
      captured = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1, ...(deviceId?{deviceId:{exact:deviceId}}:{}) }, video: false });
      if (!current()) { releaseCapture(captured); return false; }
      if (!captured.getAudioTracks().some(track => track.readyState === 'live')) throw new Error('Nenhuma entrada de áudio ativa foi recebida.');
      input = context.createMediaStreamSource(captured);
      const meter = context.createAnalyser(); meter.fftSize = context.sampleRate>48000?8192:4096; meter.smoothingTimeConstant = 0;
      input.connect(meter); // Never route microphone audio to the speakers.
      if (!current()) { releaseCapture(captured, input); return false; }
      captured.getTracks().forEach(track => track.addEventListener('ended', () => {
        if (stream !== captured) return;
        if (running) pauseSession();
        else { cancelSessionStart(); stopMic(); }
        toast('O microfone foi desconectado. Reconecte para continuar.');
      }));
      stream = captured; source = input; analyser = meter; tracker = new AttackTracker();
      const track=captured.getAudioTracks()[0];
      inputDescription=(track.label||'Entrada permitida pelo navegador')+' · '+Math.round(context.sampleRate)+' Hz';
      inputStartedAt=context.currentTime;inputLastDraw=-Infinity;inputPeak=0;silentFrames=0;
      if($('input-test'))$('input-test').textContent=testingInput?'Parar teste':'Testar entrada';
      $('input-test')?.setAttribute('aria-pressed',String(testingInput));
      refreshInputDevices();
      $('mic-led').classList.add('on'); $('mic-status').textContent = 'Microfone ativo'; $('tuner-mic').textContent = 'Desligar microfone';
      const samples = new Float32Array(meter.fftSize);
      audioTimer = setInterval(() => {
        try { analyzeMic(samples); }
        catch(error) {
          if(running)pauseSession();else stopMic();
          renderInputState('indisponível','A entrada abriu, mas a leitura do áudio falhou. Tente outra entrada ou reabra o navegador.');
          toast('Falha ao ler a entrada: '+error.message);
        }
      }, 35);
      return true;
    } catch (error) {
      releaseCapture(captured, input);
      if (stream === captured && captured) { clearInterval(audioTimer); audioTimer = null; stream = null; source = null; analyser = null; }
      if (!current()) return false;
      const errors = { NotAllowedError: 'Permita o microfone no navegador. Você também pode explorar pelo teclado.', NotFoundError: 'Nenhum microfone encontrado. Conecte um microfone ou uma interface de áudio.', NotReadableError: 'O microfone está ocupado ou indisponível. Confira outros aplicativos de áudio.', OverconstrainedError: 'A entrada escolhida está indisponível. Abra as configurações e selecione outra entrada.' };
      $('mic-led').classList.remove('on'); $('mic-status').textContent = 'Microfone indisponível'; $('tuner-mic').textContent = 'Ativar microfone';
      const message=errors[error.name] || `Não foi possível iniciar o áudio: ${error.message}`;
      testingInput=false;if($('input-test'))$('input-test').textContent='Testar entrada';
      renderInputState('indisponível',message);toast(message);
      return false;
    } finally {
      if (micRequest === request) micRequest = null;
    }
  })();
  return request.promise;
}

function stopMic() {
  cancelAcousticCalibration();
  micGeneration++; micRequest = null; clearInterval(audioTimer); audioTimer = null;
  const captured = stream, input = source;
  stream = null; source = null; analyser = null;
  releaseCapture(captured, input);
  micPitch = null; tracker = new AttackTracker();testingInput=false;
  if($('input-test')){$('input-test').textContent='Testar entrada';$('input-test').setAttribute('aria-pressed','false');}
  renderInputState('desligada','Entrada desligada. Teste o microfone nas configurações.');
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
  if(acousticCalibration?.capture){
    appendCalibration(acousticCalibration.capture,samples,now);
    if(now>=acousticCalibration.capture.endTime){finishAcousticCalibration(acousticCalibration);return;}
    else renderCalibrationProgress(acousticCalibration,now);
  }
  const floor=testingInput?Number($('sensitivity').value):settings.sensitivity;
  if (now < referenceUntil) { tracker = new AttackTracker();updateInputDiagnostics(samples,null,floor,now,true);return; }
  const pitch = detectPitch(samples, context.sampleRate, floor);
  updateInputDiagnostics(samples,pitch,floor,now);
  micPitch = pitch;
  const onset = tracker.update(rms, pitch, now, floor, samples, context.sampleRate);
  if (pitch) {
    silentFrames = 0;
    $('detected-note').textContent = `${pitch.name}${pitch.octave} · ${Math.round(pitch.cents)>0?'+':''}${Math.round(pitch.cents)} cents`;
    if (view === 'tuner') updateTuner(pitch);
    if (!testingInput && view === 'practice' && running && !exploring && !previewing && onset !== null) submitNote(pitch.midi, onset - startTime - settings.latency / 1000, pitch.cents);
  } else {
    silentFrames++;
    if (silentFrames > 10) {
      $('detected-note').textContent = 'Aguardando uma nota';
      if (view === 'tuner') { $('tuner-note').textContent = '—'; $('tuner-frequency').textContent = 'Toque uma corda e deixe soar.'; $('tuner-feedback').textContent = 'Aguardando som estável'; }
    }
  }
}
async function prepareSteelGuitar(audio, notes) {
  if (!steelBank || steelBank.audio !== audio) steelBank = { audio, buffers: new Map(), pending: new Map() };
  const bank = steelBank;
  const keys = [...new Set(notes.map(note => note.string + ':' + note.fret))];
  await Promise.all(keys.map(key => {
    if (bank.buffers.has(key)) return;
    if (!bank.pending.has(key)) {
      const loading = (async () => {
        const sample = STEEL_SAMPLES.find(item => item.string + ':' + item.fret === key);
        if (!sample) throw new Error('Amostra de violão ausente. Gere o aplicativo pelo INICIAR.cmd.');
        const bytes = Uint8Array.from(atob(sample.data), character => character.charCodeAt(0));
        const buffer = await audio.decodeAudioData(bytes.buffer);
        bank.buffers.set(key, buffer);
      })().finally(() => bank.pending.delete(key));
      bank.pending.set(key, loading);
    }
    return bank.pending.get(key);
  }));
}
function steelNote(note, when, duration) {
  const buffer = steelBank?.audio === context && steelBank.buffers.get(note.string + ':' + note.fret);
  if (!buffer) throw new Error('O som do violão ainda não está pronto. Tente iniciar a prévia novamente.');
  let sound, gain;
  try {
    sound = context.createBufferSource(); gain = context.createGain();
    sound.buffer = buffer; // Exact recorded string and fret; no pitch-shifting.
    const end = when + duration;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + 0.002);
    gain.gain.setValueAtTime(1, Math.max(when + 0.002, end - 0.06));
    gain.gain.linearRampToValueAtTime(0, end);
    sound.connect(gain); gain.connect(context.destination);
    sound.onended = () => { sound.disconnect(); gain.disconnect(); scheduledSounds = scheduledSounds.filter(node => node !== sound); };
    sound.start(when); sound.stop(end); scheduledSounds.push(sound);
  } catch (error) {
    try { sound?.stop(); } catch {}
    sound?.disconnect(); gain?.disconnect();
    throw error;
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
function elapsed() { return waitingNote ? waitingNote.time : paused ? pausedAt : context ? context.currentTime - startTime : 0; }
function scheduleMetronome() {
  if (!running || !session || !context) return;
  const now = context.currentTime;
  const beatSeconds = session.beatSeconds;
  let next = lastScheduledBeat + 1;
  while (startTime + next * beatSeconds < now + 0.11) {
    const at = startTime + next * beatSeconds;
    if ($('metronome').checked && at >= now && at < startTime + session.endTime) tone(measureAt(session,next).boundary ? 1900 : 1450, at, 0.035, measureAt(session,next).boundary ? 0.11 : 0.065, 'sine');
    lastScheduledBeat = next++;
  }
}
function scheduleAudio() {
  if (!running || !session || !context || waitingNote) return;
  try {
    scheduleMetronome();
    if (!previewing) return;
    const now = context.currentTime;
    while (nextPreviewNote < session.notes.length) {
      const note = session.notes[nextPreviewNote], when = startTime + note.time;
      if (when >= now + 0.11) break;
      // A stalled callback must not play old attacks in a burst.
      if (when >= now) steelNote(note, when, note.durationBeats * session.beatSeconds);
      nextPreviewNote++;
    }
  } catch (error) {
    pauseSession();
    setFeedback('Áudio interrompido', 'Confira a saída e clique para continuar.');
    toast('Não foi possível tocar o áudio: ' + error.message);
  }
}
function cancelSessionStart() {
  startGeneration++; starting = false;
  if (!running) {$('play-button').disabled = false;lockPracticeOptions(false);}
}

async function startSession() {
  if (running || starting || view !== 'practice' || document.hidden || document.querySelector('dialog[open]')) return;
  try{
    const typed=customSpeed($('speed-custom').value),preset=Number($('speed').value);
    const chosen=Math.abs(typed-lastPracticeSpeed)>1e-8?typed:preset;
    setPracticeSpeed(chosen);$('bpm-value').textContent=Math.round(selected.bpm*chosen);renderPointMultiplier();
    const preparation=Number($('prep-seconds').value);if(!Number.isFinite(preparation)||preparation<0||preparation>30)throw Error('Use de 0 a 30 segundos de preparação.');
    settings.preparationSeconds=Math.round(preparation);
  }catch(error){toast(error.message);return;}
  const generation = ++startGeneration, requestedDrill = selected, requestedMode = exploring, requestedPreview = previewing;
  const current = () => generation === startGeneration && view === 'practice' && selected === requestedDrill && exploring === requestedMode && previewing === requestedPreview && !document.hidden;
  starting = true;lockPracticeOptions(true);
  clearTimeout(nextLoop); nextLoop = null;
  $('play-button').disabled = true;
  try {
    await getContext();
    if (!current()) return;
    if (requestedPreview) {
      $('play-button').textContent = 'Preparando violão…';
      await prepareSteelGuitar(context, selected.notes);
      if (!current()) return;
    }
    if (!requestedMode && !requestedPreview && !(await startMic())) return;
    if (!current()) return;
    if (paused && session) {
      startTime = context.currentTime - pausedAt;
      lastScheduledBeat = Math.floor(pausedAt / session.beatSeconds);
      nextPreviewNote = session.notes.findIndex(note => note.time >= pausedAt);
      if (nextPreviewNote < 0) nextPreviewNote = session.notes.length;
      setFeedback(previewing ? 'Ouça o pulso' : 'Siga o pulso', 'Vamos continuar de onde você parou.');
    } else {
      session = createSession(selected, Number($('speed').value));waitingNote=null; startTime = context.currentTime + 0.16 + (requestedPreview?0:settings.preparationSeconds);
      pausedAt = 0; lastScheduledBeat = -1; nextPreviewNote = 0; flash = null;
      $('game-score').textContent = previewing ? '—' : '0'; $('game-combo').innerHTML = previewing ? '—' : '0<span>×</span>';
    }
    tracker = new AttackTracker(); running = true; paused = false;
    if (previewing) { updateScore(); $('detected-note').textContent = 'Notas de referência · sem avaliação'; }
    $('tab-idle').hidden = true; $('pause-button').disabled = false; $('pause-button').textContent = 'Pausar';
    $('restart-button').disabled = false; $('speed').disabled = true; $('demo-button').disabled = true;
    $('play-button').textContent = 'Em andamento';
    clearInterval(metronomeTimer); metronomeTimer = setInterval(scheduleAudio, 25); scheduleAudio();
    if (!running) return;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  } catch (error) {
    if (current()) { stopMic(); if (requestedPreview) $('play-button').textContent = '▶ Tentar prévia novamente'; toast(`Áudio indisponível: ${error.message}`); }
  } finally {
    if (generation === startGeneration) { starting = false;lockPracticeOptions(running); if (!running) $('play-button').disabled = false; }
  }
}

function pauseSession() {
  if (!running) return;
  pausedAt = elapsed(); paused = true; running = false;
  clearInterval(metronomeTimer); silenceSounds(); cancelAnimationFrame(raf);
  $('play-button').disabled = false; $('play-button').textContent = '▶ Continuar';
  $('pause-button').disabled = true; setFeedback('Em pausa', 'Retome quando estiver confortável.'); drawTab();
  $('speed').disabled = false;lockPracticeOptions(false);
  // Stop capture while paused. Resume explicitly reacquires it.
  stopMic();
  if (previewing) $('detected-note').textContent = 'Prévia em pausa · sem avaliação';
}
function stopSession() {
  cancelSessionStart();
  if (micRequest) stopMic();
  $('play-button').disabled = false;
  running = false; paused = false;waitingNote=null;lockPracticeOptions(false); clearTimeout(nextLoop); nextLoop = null;
  clearInterval(metronomeTimer); silenceSounds(); cancelAnimationFrame(raf);
  $('speed').disabled = false; $('demo-button').disabled = false;
}
function restartSession() {
  stopSession(); session = null; pausedAt = 0; startSession();
}
$('play-button').onclick = startSession;
$('pause-button').onclick = pauseSession;
$('restart-button').onclick = restartSession;
function syncPracticeInstructions() {
  $('tablature').setAttribute('aria-label', previewing ? 'Tablatura animada: ouça as notas de violão quando chegarem à linha clara. Prévia sem microfone ou avaliação.' : 'Tablatura animada: seis linhas da corda fina para a grossa. Toque a casa indicada quando a nota alcançar a linha de toque.');
  $('instruction-title').textContent = previewing ? 'Ouça e acompanhe a tablatura' : 'Toque no momento certo';
  const guide=document.querySelector('.tab-guide li:last-child');if(guide)guide.textContent='Os números embaixo contam '+(selected.beatsPerBar??4)+' pulsos por compasso. Na anacruse, a melodia começa antes do primeiro compasso completo.';
  const idle = $('tab-idle');
  const title = idle.querySelector?.('strong'), help = idle.querySelector?.('small');
  const permission = idle.querySelector?.('.mic-note');
  if (title) title.textContent = previewing ? 'Ouça o exercício.' : 'Encontre seu ritmo.';
  if (help) help.textContent = previewing ? 'Clique em Ouvir prévia. Depois da contagem de preparação, as notas soam ao chegar à linha clara.' : 'Use o botão Iniciar acima. Depois da contagem de preparação, as notas chegam até a linha de toque.';
  if (permission) permission.hidden = previewing || exploring;
}
function installPreviewControl() {
  const toolbar = document.querySelector('.practice-toolbar');
  if (!toolbar) return;
  const label = document.createElement('label'); label.className = 'check-label';
  label.title = 'Ouça o exercício sem microfone, pontos ou XP. Alternar recomeça o drill.';
  const toggle = document.createElement('input'); toggle.type = 'checkbox'; toggle.id = 'note-preview';
  toggle.onchange = () => changePracticeMode(toggle.checked ? 'preview' : 'microphone');
  label.append(toggle, document.createTextNode('Ouvir notas (prévia)')); toolbar.append(label);
  const about = document.querySelector('#view-about .content-card');
  if (about) {
    const credit = document.createElement('p'); credit.className = 'small-copy';
    credit.append(document.createTextNode('Som de violão de aço: '));
    const link = document.createElement('a'); link.href = 'https://github.com/facebookincubator/Meta-open-sound/tree/514c926efecdb3c7812bf00eedf8e5c8d61dd681/systems/instruments/meta-steel-guitar'; link.textContent = 'Meta Open Sound · CC0 1.0';
    credit.append(link); about.append(credit);
  }
}
function changePracticeMode(mode) {
  stopSession(); stopMic(); session = null; pausedAt = 0; exploring = mode === 'explore'; previewing = mode === 'preview';
  $('note-preview').checked = previewing;
  syncPracticeInstructions();
  lastTargetKey = ''; $('accessible-target').textContent = '';
  $('practice-mode-label').textContent = previewing ? 'Prévia sonora · sem XP' : exploring ? 'Exploração · sem XP' : 'Prática com microfone';
  $('keyboard-hint').hidden = !exploring; $('demo-button').textContent = exploring ? 'Voltar ao microfone' : 'Explorar pelo teclado';
  $('play-button').textContent = previewing ? '▶ Ouvir prévia' : exploring ? '▶ Iniciar exploração' : '▶ Iniciar com microfone'; $('play-button').disabled = false;
  $('tab-idle').hidden = false;
  $('pause-button').disabled = true; $('restart-button').disabled = true;
  $('game-score').textContent = previewing ? '—' : '0';
  $('game-combo').textContent = previewing ? '—' : '0 ×';
  $('session-position').textContent = '0 / ' + selected.notes.length + ' notas';
  $('detected-note').textContent = previewing ? 'Notas de referência · sem avaliação' : 'Aguardando uma nota';
  setFeedback(previewing ? 'Ouça antes de tocar' : exploring ? 'Experimente pelo teclado' : 'Vamos começar?', previewing ? 'Sem microfone ou pontuação. Clique em Ouvir prévia.' : '');
  drawTab();
}
$('demo-button').onclick = () => changePracticeMode(exploring ? 'microphone' : 'explore');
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
  if(practiceWait&&!exploring&&!previewing&&time>=0){
    const target=waitingNote||session.notes.find(note=>!note.result);
    if(target&&(waitingNote||time>target.time+timingWindow(session)||(Math.abs(time-target.time)<=timingWindow(session)&&(midi!==target.midi||Math.abs(cents)>45)))){
      enterNoteWait(target);const assisted=judgeAssisted(session,target,midi,cents);
      if(!assisted)return;waitingNote=null;startTime=context.currentTime-target.time;lastScheduledBeat=Math.floor(target.time/session.beatSeconds);
      setFeedback('Nota encontrada','+'+assisted.points+' pontos · retomando sem avaliar o ritmo dessa nota.','recovered');flash={at:target.time,kind:'assisted'};updateScore();return;
    }
  }
  const result = judge(session, midi, time, cents);
  const missed = consumeMisses(session), missing = missedMessage(missed);
  updateScore();
  if (missed.length) { setFeedback('Passou', missing, 'miss'); flash = { at: elapsed(), kind: 'miss' }; }
  if (!result) {
    if (time < session.countInBeats * session.beatSeconds) return;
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
  if (previewing) {
    $('game-score').textContent = '—'; $('game-combo').textContent = '—';
    $('session-position').textContent = session.notes.filter(note => note.time <= elapsed()).length + ' / ' + session.notes.length + ' notas ouvidas';
    return;
  }
  $('game-score').textContent = fmt(session.score);
  $('game-combo').innerHTML = `${session.combo}<span>×</span>`;
  $('session-position').textContent = `${session.notes.filter(n => n.result).length} / ${session.notes.length} notas`;
}
function tick() {
  if (!running || !session) return;
  const time = elapsed();
  // Allow detector and configured input latency to report an onset before expiring it.
  const detectorGrace = exploring ? 0 : 0.08 + Math.max(0, settings.latency / 1000);
  if(!previewing&&practiceWait&&!exploring){const target=session.notes.find(note=>!note.result);if(target&&time>target.time+timingWindow(session)+detectorGrace)enterNoteWait(target);}
  if (!previewing&&(!practiceWait||exploring)) expireNotes(session, time - detectorGrace);
  else updateScore();
  const missed = consumeMisses(session);
  if (missed.length) { setFeedback('Passou', 'Siga para a próxima nota.', 'miss'); flash = { at: time, kind: 'miss' }; updateScore(); }
  if(waitingNote){setFeedback('Sua vez · sem pressa',noteFor(frequencyFor(waitingNote.midi)).name+' · corda '+(waitingNote.string+1)+', casa '+waitingNote.fret,'waiting');}
  else if(time<0){setFeedback(String(Math.ceil(-time)),'Prepare-se · pegue a palheta e posicione as mãos.','prep');}
  else if (time < session.countInBeats * session.beatSeconds) {
    const count = Math.max(1, session.countInBeats - Math.floor(Math.max(0,time) / session.beatSeconds));
    setFeedback(String(count), 'Prepare-se · conte os pulsos','count');
  } else if (previewing) {
    const note = nextUnplayed(time);
    setFeedback('Ouça o pulso', note ? noteFor(frequencyFor(note.midi)).name + ' · corda ' + (note.string + 1) + ', casa ' + note.fret : 'Últimas notas do exercício.');
  } else if (flash && time - flash.at > 1.0) {
    const next = nextUnplayed(time);
    if (next) setFeedback('Siga o pulso', `${noteFor(frequencyFor(next.midi)).name} · corda ${next.string+1}, casa ${next.fret}`);
    flash = null;
  } else if (!flash && time < session.countInBeats * session.beatSeconds + 0.06) setFeedback(previewing ? 'Ouça o pulso' : 'Vamos lá!', previewing ? 'Acompanhe as notas na linha iluminada.' : 'Toque na linha iluminada');
  const next = nextUnplayed(time);
  const key = next ? `${next.string}-${next.fret}-${next.beat}` : '';
  if (key !== lastTargetKey) {
    lastTargetKey = key;
    $('accessible-target').textContent = next ? `Próxima: corda ${next.string+1}, casa ${next.fret}, ${noteFor(frequencyFor(next.midi)).name}` : '';
  }
  drawTab();
  if (!waitingNote && time > session.endTime + 0.4) { finishSession(); return; }
  raf = requestAnimationFrame(tick);
}

function drawTab() {
  if (view !== 'practice') return;
  const canvas=$('tablature'),rect=canvas.getBoundingClientRect();
  if(!rect.width || !rect.height)return;
  const dpr=window.devicePixelRatio||1;
  if(canvas.width!==Math.round(rect.width*dpr)||canvas.height!==Math.round(rect.height*dpr)){canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
  const w=rect.width,h=rect.height;
  const time=running||paused?elapsed():0;
  const preview=session||createSession(selected,Number($('speed').value));
  const {notes,beatSeconds}=preview;
  const {headWidth,beatWidth,strike,top,gap}=tabLayout(w,h,notes,settings.notation);
  const scale=beatWidth/beatSeconds,at=t=>strike+(t-time)*scale,lane=string=>top+string*gap;
  const bg=ctx.createLinearGradient(0,0,w,0);bg.addColorStop(0,'#1d2c26');bg.addColorStop(.35,'#141e1b');bg.addColorStop(1,'#101714');
  ctx.clearRect(0,0,w,h);ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  ctx.save();ctx.beginPath();ctx.rect(48,0,w-48,h);ctx.clip();
  const first=Math.floor(time/beatSeconds)-2,last=Math.ceil(time/beatSeconds+(w-strike)/beatWidth)+1;
  for(let beat=Math.max(0,first);beat<=last;beat++){
    const x=at(beat*beatSeconds),measure=measureAt(preview,beat).boundary;
    ctx.strokeStyle=measure?'#c5ceca70':'#9facaa40';ctx.lineWidth=measure?2:1;
    ctx.beginPath();ctx.moveTo(x,top-20);ctx.lineTo(x,lane(5)+17);ctx.stroke();
    if(measure&&(x+6>strike+54||x+130<strike-54)){ctx.fillStyle='#aebdb5';ctx.font='12px Segoe UI';ctx.textAlign='left';ctx.fillText(beat<preview.countInBeats?'PREPARAÇÃO':`COMPASSO ${measureAt(preview,beat).number}`,x+6,16);}
    ctx.fillStyle='#c8d1ca';ctx.font='600 14px Segoe UI';ctx.textAlign='center';ctx.fillText(String(measureAt(preview,beat).pulse),x,h-29);
    const syllables=settings.subdivisions===4?['ta','ka','di','mi']:settings.subdivisions===2?['ta','di']:['ta'];
    for(let sub=0;sub<settings.subdivisions;sub++){
      const sx=at((beat+sub/settings.subdivisions)*beatSeconds);
      if(sub){ctx.strokeStyle='#adbbb322';ctx.lineWidth=1;ctx.setLineDash([2,5]);ctx.beginPath();ctx.moveTo(sx,top-16);ctx.lineTo(sx,lane(5)+16);ctx.stroke();ctx.setLineDash([]);}
      ctx.fillStyle='#aabbb0';ctx.font='13px Segoe UI';ctx.fillText(syllables[sub],sx,h-9);
    }
  }
  for(let i=0;i<6;i++){ctx.strokeStyle='#85968d';ctx.globalAlpha=.7;ctx.lineWidth=.8+i*.22;ctx.beginPath();ctx.moveTo(48,lane(i));ctx.lineTo(w,lane(i));ctx.stroke();ctx.globalAlpha=1;}
  ctx.fillStyle='#edf8f00a';ctx.fillRect(strike-24,top-24,48,5*gap+49);
  ctx.fillStyle='#e0f4e4';ctx.fillRect(strike-1.5,top-25,3,5*gap+50);
  // The dotted trajectory and the white guide use the same audio-clock instants as the notes.
  const motion=settings.motionGuide&&!reducedMotion;
  if(motion){
    ctx.strokeStyle='#e1e9e394';ctx.lineWidth=1.5;ctx.setLineDash([1.5,5]);
    for(let i=0;i<notes.length;i++){
      const next=notes[i],prev=i?notes[i-1]:{...next,time:next.time-beatSeconds};
      const x0=at(prev.time),x1=at(next.time),y0=lane(prev.string)-22,y1=lane(next.string)-22;
      if(x1<48||x0>w)continue;
      ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo((x0+x1)/2,Math.min(y0,y1)-20,x1,y1);ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  for(const note of notes){
    const x=at(note.time),y=lane(note.string),appearance=tabPresentation(note,settings.notation);
    const end=at(note.time+appearance.durationBeats*beatSeconds);
    if(end<48||x>w+headWidth)continue;
    ctx.globalAlpha=note.result==='miss'?.4:1;
    // The tail represents the suggested duration, not an assessment of actual sustain.
    ctx.fillStyle=appearance.color;
    if(end>x+headWidth/2){ctx.globalAlpha*=.65;ctx.beginPath();ctx.roundRect(x,y-5,Math.max(1,end-x),10,5);ctx.fill();ctx.globalAlpha=note.result==='miss'?.4:1;ctx.fillRect(end-2,y-8,2,16);}
    ctx.fillStyle=appearance.color;ctx.beginPath();ctx.roundRect(x-headWidth/2,y-13,headWidth,26,9);ctx.fill();
    ctx.strokeStyle=note.result==='miss'?'#ffaea6':note.result==='early'||note.result==='late'?'#ffe3a7':note.result==='perfect'?'#ffffff':'#111a15';
    ctx.lineWidth=note.result?2.5:1;ctx.stroke();
    ctx.fillStyle='#14211c';ctx.font=`700 ${settings.notation==='fret'?17:15}px Segoe UI`;ctx.textAlign='center';ctx.fillText(appearance.label,x,y+6);
    if(appearance.finger){ctx.fillStyle=appearance.color;ctx.font='600 11px Segoe UI';ctx.textAlign='left';ctx.fillText(`D${appearance.finger}`,x+headWidth/2+4,y-10);}
    if(note.result){ctx.fillStyle=note.result==='miss'?'#ffaea6':'#edf8f0';ctx.font='bold 14px Segoe UI';ctx.textAlign='center';ctx.fillText(note.result==='miss'?'×':note.result==='perfect'||note.result==='assisted'?'✓':note.result==='early'?'C':'T',x,y+30);}
    ctx.globalAlpha=1;
  }
  const guide=rhythmGuide(notes,time,beatSeconds);
  if(guide&&settings.motionGuide){
    const {from,to,phase}=guide;
    let y=lane(to.string)-22;
    if(motion){const y0=lane(from.string)-22,y1=lane(to.string)-22,cy=Math.min(y0,y1)-20;y=(1-phase)**2*y0+2*(1-phase)*phase*cy+phase**2*y1;}
    ctx.fillStyle='#ffffff';ctx.shadowColor='#e5fff2';ctx.shadowBlur=motion?13:0;ctx.beginPath();ctx.arc(strike,y,7,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    const nearestNote=notes.reduce((a,b)=>Math.abs(a.time-time)<Math.abs(b.time-time)?a:b);
    const nearest=Math.abs(nearestNote.time-time);
    if(nearest<.09){ctx.strokeStyle=`rgba(239,255,244,${1-nearest/.09})`;ctx.lineWidth=2;ctx.beginPath();ctx.arc(strike,lane(nearestNote.string),18+(nearest/.09)*10,0,Math.PI*2);ctx.stroke();}
  }
  ctx.restore();
  ctx.fillStyle='#16241d';ctx.fillRect(0,0,48,h);
  for(let i=0;i<6;i++){ctx.fillStyle='#d3dfd6';ctx.font='600 15px Segoe UI';ctx.textAlign='center';ctx.fillText(STRING_NAMES[i],25,lane(i)+5);}
  ctx.fillStyle='#15241c';ctx.beginPath();ctx.roundRect(strike-47,0,94,18,5);ctx.fill();ctx.fillStyle='#f1f7f1';ctx.font='600 11px Segoe UI';ctx.textAlign='center';ctx.fillText(previewing?'OUÇA AQUI':'TOQUE AQUI',strike,13);
  if(flash&&time-flash.at<.22){ctx.fillStyle=flash.kind==='miss'?'#ffa69918':'#effff316';ctx.fillRect(strike-22,top-22,44,5*gap+44);}
}

window.addEventListener('resize', () => { if(!running) drawTab(); });

function finishSession() {
  const completed = session, wasExploring = exploring, wasPreview = previewing, speed = Number($('speed').value);
  completed.finished = true;
  const seconds = Math.max(0, elapsed() - completed.countInBeats*completed.beatSeconds);
  stopSession(); stopMic();
  const accuracy = Math.round(completed.hits / completed.notes.length * 100);
  const xp = wasExploring || wasPreview ? 0 : Math.round(completed.score / 10);
  if(!wasExploring && !wasPreview) {
    const id=practiceRecordId(selected,practiceWait),saved=progress.drills[id];
    progress.drills[id]=mergeDrillProgress(saved,{score:completed.score,accuracy,plays:(saved?.plays||0)+1,speed,scoreSpeed:speed,scoringVersion:2});
    if(selected.sectionId==='all')for(const part of sectionResults(baseSelected,completed)){const activity=practiceActivity(baseSelected,part.section.id),key=practiceRecordId(activity,practiceWait),prior=progress.drills[key];progress.drills[key]=mergeDrillProgress(prior,{score:part.score,accuracy:Math.round(part.hits/part.total*100),plays:(prior?.plays||0)+1,speed,scoreSpeed:speed,scoringVersion:2});}
    renderSectionProgress();
    progress.seconds+=seconds; progress.xp+=xp;
    if(!progress.dates.includes(localDate()))progress.dates.push(localDate());
    persist();renderProgress();renderSongs();
  }
  $('play-button').disabled=false;$('play-button').textContent=wasPreview?'▶ Ouvir novamente':exploring?'▶ Explorar novamente':'▶ Praticar novamente';
  $('pause-button').disabled=true;
  const title=wasExploring?'Você encontrou o caminho.':accuracy>=80?'O treino está dando som.':'Cada tentativa é um passo.';
  $('result-content').innerHTML=`<div class="result-icon">${accuracy>=80?'✦':'♫'}</div><p class="eyebrow">${wasExploring?'EXPLORAÇÃO CONCLUÍDA':practiceWait?'TREINO GUIADO CONCLUÍDO':selected.kind==='song'?'ARRANJO CONCLUÍDO':'DRILL CONCLUÍDO'}</p><h2>${title}</h2><p>${escapeMarkup(selected.title)}</p><div class="result-score">${fmt(completed.score)} <small>pontos</small></div><div class="result-stats"><div><strong>${accuracy}%</strong><small>notas acertadas</small></div><div><strong>${completed.perfect}</strong><small>perfeitos</small></div><div><strong>${completed.bestCombo}×</strong><small>melhor combo</small></div><div><strong>${Math.round(speed*100)}%</strong><small>velocidade</small></div></div><div class="result-detail">${wasExploring?'Modo de exploração: nenhum XP ou progresso foi salvo.':`+${xp} XP · ${accuracy>=80?(practiceWait?'Resultado guiado salvo separadamente.':selected.kind==='song'?'Arranjo marcado como concluído.':'Drill marcado como concluído.'):'Tente reduzir a velocidade e repetir.'}`}</div>`;
  if (wasPreview) $('result-content').innerHTML = '<div class="result-icon">♫</div><p class="eyebrow">PRÉVIA CONCLUÍDA</p><h2>Agora você conhece o som.</h2><p>' + escapeMarkup(selected.title) + '</p><p class="result-detail">' + completed.notes.length + ' notas · ' + Math.round(speed * 100) + '% da velocidade. Nenhum microfone, ponto ou XP foi usado. Desligue Ouvir notas (prévia) para praticar.</p>';
  if(!wasPreview){const detail=document.createElement('p');detail.className='result-detail';detail.textContent='Pontos ×'+speed.toLocaleString('pt-BR')+(practiceWait?' · modo Esperar pela nota · '+completed.assisted+' recuperadas sem perfeito de ritmo.':' · modo No ritmo.')+(selected.sectionId!=='all'?' · resultado desta seção.':'');$('result-content').append(detail);}
  $('result-next').disabled=activitySequence().indexOf(baseSelected)===activitySequence().length-1;
  if($('loop').checked) {
    toast(wasPreview?'Prévia repetindo em 2 segundos.':wasExploring?'Exploração repetindo em 2 segundos.':'Resultado salvo. Repetindo em 2 segundos.');
    nextLoop=setTimeout(()=>{session=null;startSession();},2000);
  } else $('result-dialog').showModal();
}
$('result-retry').onclick=()=>{$('result-dialog').close();restartSession();};
$('result-next').onclick=()=>{$('result-dialog').close();const sequence=activitySequence();openDrill(sequence[Math.min(sequence.length-1,sequence.indexOf(baseSelected)+1)]);};
$('result-close').onclick=()=>{$('result-dialog').close();showView(selected.kind==='song'?'songs':'learn');};
function activitySequence(){return selected.kind==='song'?ARRANGEMENTS.filter(item=>item.songId===selected.songId):DRILLS;}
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

function installVisualOptions() {
  const form=$('settings-dialog').querySelector?.('form');
  if(!form)return;
  const group=document.createElement('fieldset');group.id='tab-visual-options';group.className='settings-group';
  
  group.innerHTML=`<legend >Visualização da tablatura</legend>
    <label class="field-label" for="tab-notation">Nas notas, mostrar<select id="tab-notation"><option value="fret">Número da casa</option><option value="letters">Casa + letra · 3 · G</option><option value="solfege">Casa + nome · 3 · Sol</option></select></label>
    <label class="field-label" for="tab-subdivisions">Dividir cada pulso em<select id="tab-subdivisions"><option value="1">1 · pulsos</option><option value="2">2 · ta di</option><option value="4">4 · ta ka di mi</option></select></label>
    <label class="check-label"><input id="tab-motion-guide" type="checkbox">Bolinha-guia com trajetória pontilhada</label>
    <p class="small-copy">As cores indicam os dedos, não as casas. A cauda mostra a duração sugerida; a avaliação atual considera a nota e o momento de começar.</p>`;
  form.insertBefore(group,form.querySelector('button[value="save"]'));
  syncVisualOptions();
  const card=$('tab-wrap').parentElement;
  const legend=document.createElement('div');legend.id='finger-legend';legend.className='finger-legend';
  
  legend.innerHTML='<strong>Cor = dedo</strong>'+FINGER_STYLES.map(item=>`<span class="finger finger-${item.finger}">${item.finger} · ${item.label}</span>`).join('')+'<span>Cauda = duração sugerida · ⚙ muda a leitura</span>';
  card.insertAdjacentElement('afterend',legend);
}
function syncVisualOptions() {
  if(!$('tab-notation'))return;
  $('tab-notation').value=settings.notation;$('tab-subdivisions').value=String(settings.subdivisions);$('tab-motion-guide').checked=settings.motionGuide;
}

$('latency').value=settings.latency;$('latency-value').textContent=`${settings.latency} ms`;$('sensitivity').value=settings.sensitivity;
function openSettings(){
  clearTimeout(nextLoop);nextLoop=null;
  if(running)pauseSession();
  else {cancelSessionStart();stopMic();}
  $('input-device').value=settings.inputDeviceId;refreshInputDevices(settings.inputDeviceId);
  calibrationDraft=settings.calibration||null;showCalibrationSaved();
  $('settings-dialog').returnValue='cancel';
  $('settings-dialog').showModal();
}
$('settings-open').onclick=openSettings;$('about-settings').onclick=openSettings;
$('latency').oninput=()=>{$('latency-value').textContent=`${$('latency').value} ms`;};
$('settings-dialog').addEventListener('close',()=>{
  if(testingInput || micRequest || stream)stopMic();
  inputListGeneration++;
  if($('settings-dialog').returnValue==='save'){
    const calibration=calibrationDraft&&calibrationDraft.inputDeviceId===$('input-device').value&&calibrationDraft.latency===Number($('latency').value)&&calibrationDraft.sensitivity===Number($('sensitivity').value)?calibrationDraft:null;
    settings={...settings,calibration,inputDeviceId:$('input-device').value,latency:Number($('latency').value),sensitivity:Number($('sensitivity').value),notation:$('tab-notation')?.value||settings.notation,subdivisions:Number($('tab-subdivisions')?.value)||settings.subdivisions,motionGuide:$('tab-motion-guide')?.checked??settings.motionGuide};
    try{localStorage.setItem(SETTINGS,JSON.stringify(settings));}catch{toast('Configurações aplicadas nesta sessão. O navegador bloqueou o salvamento.');}
  } else {$('latency').value=settings.latency;$('latency-value').textContent=`${settings.latency} ms`;$('sensitivity').value=settings.sensitivity;syncVisualOptions();$('input-device').value=settings.inputDeviceId;}
  drawTab();
});
$('export-progress').onclick=()=>{
  const blob=new Blob([JSON.stringify(progress,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=`corda-livre-progresso-${localDate()}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('import-progress').onchange=async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    if(file.size>1024*1024)throw new Error('Use um arquivo de até 1 MB.');
    const imported=sanitizeProgress(JSON.parse(await file.text()),PRACTICE_RECORDS);
    // Merge best records; importing the same backup twice cannot inflate XP.
    for(const [id,item]of Object.entries(imported.drills)){
      const saved=progress.drills[id];
      progress.drills[id]=mergeDrillProgress(saved,item);
    }
    progress.seconds=Math.max(progress.seconds,imported.seconds);progress.xp=Math.max(progress.xp,imported.xp);
    progress.dates=[...new Set([...progress.dates,...imported.dates])].sort().slice(-366);
    persist();renderProgress();renderSongs();toast('Progresso importado. Seus melhores resultados foram preservados.');
  }catch(error){toast(`Não foi possível importar: ${error.message}`);}finally{event.target.value='';}
};
$('reset-progress').onclick=()=>{$('reset-dialog').returnValue='cancel';$('reset-dialog').showModal();};
$('reset-dialog').addEventListener('close',()=>{if($('reset-dialog').returnValue==='confirm'){progress=emptyProgress();persist();renderProgress();renderSongs();toast('Progresso apagado deste navegador.');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(running)pauseSession();else {cancelSessionStart();clearTimeout(nextLoop);nextLoop=null;stopMic();}}});
window.addEventListener('pagehide',()=>{stopSession();stopMic();});
renderProgress();renderSongs();renderTunerStrings();installVisualOptions();installPreviewControl();installInputControls();installCalibrationControls();installPracticeOptions();
if(!storageOK)setTimeout(()=>toast('Não foi possível ler o armazenamento local. Exporte o progresso para guardar seus resultados.'),500);


function inputWidget(prefix){
  const panel=document.createElement('div');panel.className='input-diagnostics';panel.id=prefix+'-panel';
  const title=document.createElement('strong');title.textContent='Sinal da entrada';
  const meter=document.createElement('meter');meter.id=prefix+'-meter';meter.min=-90;meter.max=0;meter.value=-90;meter.setAttribute('aria-label','Nível da entrada em dBFS');
  const status=document.createElement('p');status.id=prefix+'-status';
  const detail=document.createElement('small');detail.id=prefix+'-detail';
  const settingsButton=document.createElement('button');settingsButton.type='button';settingsButton.className='text-button';settingsButton.textContent='Escolher / testar entrada';settingsButton.onclick=openSettings;
  panel.append(title,meter,status,detail);if(prefix!=='input-settings')panel.append(settingsButton);return panel;
}
function installInputControls(){
  const group=document.createElement('fieldset');group.id='audio-input-options';group.className='settings-group';
  const legend=document.createElement('legend');legend.textContent='Entrada de áudio';
  const label=document.createElement('label');label.className='field-label';label.textContent='Microfone ou interface';
  const select=document.createElement('select');select.id='input-device';label.append(select);
  const button=document.createElement('button');button.id='input-test';button.type='button';button.className='secondary';button.textContent='Testar entrada';
  const help=document.createElement('p');help.className='small-copy';help.textContent='Escolha a entrada e teste antes de tocar. Permita o microfone para mostrar os nomes. O teste é local, sem gravação ou pontuação. Use Pronto para guardar a escolha.';
  group.append(legend,label,button,help,inputWidget('input-settings'));
  const sensitivity=$('sensitivity'),form=$('settings-dialog').querySelector?.('form'),heading=form?.querySelector('.dialog-heading');if(heading)heading.insertAdjacentElement('afterend',group);else sensitivity.insertAdjacentElement?.('afterend',group);
  const tunerPanel=inputWidget('input-tuner'),practicePanel=inputWidget('input-practice');
  if($('tuner-mic').insertAdjacentElement)$('tuner-mic').insertAdjacentElement('afterend',tunerPanel);else $('view-tuner').append(tunerPanel);
  const card=$('tab-wrap').closest?.('.game-card');if(card)card.insertAdjacentElement('afterend',practicePanel);else $('view-practice').append(practicePanel);
  select.onchange=()=>{inputListGeneration++;if(testingInput||micRequest)stopMic();};
  const verySensitive=document.createElement('option');verySensitive.value='0.001';verySensitive.textContent='Muito alta · entrada bem baixa';sensitivity.append(verySensitive);
  button.onclick=async()=>{
    if(testingInput||micRequest){stopMic();return;}
    testingInput=true;button.textContent='Cancelar solicitação';
    renderInputState('aguardando','Permita a entrada no navegador para iniciar o teste.');
    await startMic();
  };
  navigator.mediaDevices?.addEventListener?.('devicechange',()=>{if($('settings-dialog').open)refreshInputDevices();});
  refreshInputDevices(settings.inputDeviceId);renderInputState('desligada','Entrada desligada. Teste o microfone nas configurações.');
}
async function refreshInputDevices(preferred){
  const select=$('input-device');if(!select)return;
  const generation=++inputListGeneration,wanted=preferred??select.value??settings.inputDeviceId??'';
  let devices=[];
  try{devices=(await navigator.mediaDevices?.enumerateDevices?.()||[]).filter(device=>device.kind==='audioinput');}
  catch{if(generation===inputListGeneration)$('input-settings-detail').textContent='Não foi possível listar entradas. Confira as permissões do navegador.';}
  if(generation!==inputListGeneration)return;
  select.replaceChildren();
  const option=(value,text)=>{const item=document.createElement('option');item.value=value;item.textContent=text;select.append(item);};
  option('','Padrão do navegador');
  const seen=new Set(['']);for(const device of devices){if(seen.has(device.deviceId))continue;seen.add(device.deviceId);option(device.deviceId,device.label||'Entrada '+seen.size);}
  if(wanted&&!seen.has(wanted))option(wanted,'Entrada salva indisponível · escolha outra');
  select.value=wanted;
}
function renderInputState(state,message,db=-90,detail=''){
  for(const prefix of ['input-settings','input-tuner','input-practice']){
    const meter=$(prefix+'-meter'),status=$(prefix+'-status'),info=$(prefix+'-detail');
    if(meter)meter.value=db;
    if(status){status.textContent=prefix==='input-settings'&&state==='desligada'?'Clique em Testar entrada e toque uma corda solta.':message;status.dataset.state=state;}
    if(info)info.textContent=detail;
  }
}
function updateInputDiagnostics(samples,pitch,floor,now,reference=false){
  let energy=0,peak=0;for(const value of samples){energy+=value*value;peak=Math.max(peak,Math.abs(value));}
  inputPeak=Math.max(inputPeak,peak);if(now-inputLastDraw<.12)return;inputLastDraw=now;
  const rms=Math.sqrt(energy/samples.length),db=rms>0?Math.max(-90,Math.min(0,20*Math.log10(rms))):-90;
  let state,message;
  if(now-inputStartedAt<.3){state='iniciando';message='Entrada aberta · aguardando sinal…';}
  else if(peak<1e-6){state='sem-sinal';message='Nenhum sinal está chegando. Confira a entrada selecionada e o mute no Windows/navegador.';}
  else if(inputPeak>=.98){state='saturado';message='Sinal saturando. Reduza o ganho da entrada ou afaste o microfone.';}
  else if(reference){state='referência';message='Aguardando a referência sonora terminar.';}
  else if(rms<floor){state='baixo';message='Som recebido, mas abaixo da sensibilidade. Aproxime o microfone ou aumente a sensibilidade.';}
  else if(pitch){state='nota';message='Nota reconhecida: '+pitch.name+pitch.octave;}
  else{state='som';message='Som recebido, sem nota estável. Toque uma corda por vez e deixe soar.';}
  renderInputState(state,message,db,inputDescription+' · nível '+Math.round(db)+' dBFS · piso '+Math.round(20*Math.log10(floor))+' dBFS');
  inputPeak=0;
}


function installCalibrationControls(){
  const button=document.createElement('button');button.id='calibrate-input';button.type='button';button.className='secondary';button.textContent='Calibrar automaticamente';
  const help=document.createElement('p');help.className='small-copy';help.textContent='Use os alto-falantes em volume moderado e deixe o ambiente em silêncio por cerca de 6 segundos. O PC tocará 5 sinais curtos e medirá o retorno pelo microfone. Com fones ou interface direta, o sinal pode não voltar.';
  const output=document.createElement('p');output.id='calibration-status';output.setAttribute('role','status');output.textContent='A calibração ajusta atraso e sensibilidade. A afinação do violão continua no afinador.';
  $('audio-input-options').append(button,help,output);button.onclick=()=>acousticCalibration?stopMic():startAcousticCalibration();
}
function showCalibrationSaved(){
  const output=$('calibration-status');if(!output)return;
  output.textContent=calibrationDraft?'Última calibração: '+calibrationDraft.latency+' ms. Refaça se trocar entrada, saída, volume ou posição do microfone.':'A calibração ajusta atraso e sensibilidade. A afinação do violão continua no afinador.';
}
function releaseCalibrationSounds(job){for(const sound of job.sounds||[]){try{sound.stop();}catch{}try{sound.disconnect();}catch{}}job.sounds=[];}
function unlockCalibration(){
  for(const id of ['input-device','sensitivity','latency'])if($(id))$(id).disabled=false;
  if($('calibrate-input')){$('calibrate-input').textContent='Calibrar automaticamente';$('calibrate-input').setAttribute('aria-busy','false');}
}
function cancelAcousticCalibration(){
  const job=acousticCalibration;if(!job)return;acousticCalibration=null;releaseCalibrationSounds(job);unlockCalibration();
  if($('calibration-status'))$('calibration-status').textContent='Calibração cancelada. Nenhum ajuste foi aplicado.';
}
async function startAcousticCalibration(){
  stopMic();const job={sounds:[],capture:null,finishing:false};acousticCalibration=job;testingInput=true;
  $('calibrate-input').textContent='Cancelar calibração';$('calibrate-input').setAttribute('aria-busy','true');$('calibration-status').dataset.state='busy';$('calibration-status').textContent='Abrindo a entrada selecionada…';
  for(const id of ['input-device','sensitivity','latency'])$(id).disabled=true;
  try{
    const started=await startMic();if(acousticCalibration!==job)return;
    if(!started){acousticCalibration=null;unlockCalibration();$('calibration-status').textContent='Não foi possível abrir a entrada. Confira a permissão e o dispositivo.';return;}
    const plan=calibrationPlan(context.currentTime,context.sampleRate);job.capture=calibrationCapture(plan);
    const buffer=context.createBuffer(1,plan.pulse.length,context.sampleRate);buffer.getChannelData(0).set(plan.pulse);
    for(const when of plan.emissions){const sound=context.createBufferSource();sound.buffer=buffer;job.sounds.push(sound);sound.connect(context.destination);sound.start(when);sound.stop(when+plan.pulse.length/context.sampleRate);}
    $('calibration-status').textContent='Medindo o ruído ambiente… Fique em silêncio.';
  }catch(error){if(acousticCalibration!==job)return;stopMic();$('calibration-status').textContent='Falha na calibração: '+error.message+'. Os ajustes anteriores foram mantidos.';}
}
function renderCalibrationProgress(job,now){
  const count=job.capture.emissions.filter(when=>when<=now).length;
  const message=count?'Ouvindo o retorno · sinal '+count+' de 5. Não toque o instrumento.':'Medindo o ruído ambiente… Fique em silêncio.';
  if($('calibration-status').textContent!==message)$('calibration-status').textContent=message;
}
function finishAcousticCalibration(job){
  if(acousticCalibration!==job||job.finishing)return;job.finishing=true;
  let result;
  try{result=measureCalibration(job.capture);}catch(error){result={ok:false,reason:'analysis'};}
  acousticCalibration=null;releaseCalibrationSounds(job);unlockCalibration();stopMic();
  if(!result.ok){
    const messages={'not-heard':'Não ouvimos os sinais com confiança. Use alto-falantes ou ajuste manualmente; com fones/interface direta o retorno pode não existir.',coverage:'A captura teve interrupções. Mantenha a aba aberta e tente novamente.',unstable:'O atraso variou demais entre os sinais. Tente sem Bluetooth e com menos eco.',range:'O atraso medido excede 400 ms, fora do ajuste disponível. Tente uma conexão com fio.',analysis:'Não foi possível analisar o retorno.'};
    $('calibration-status').dataset.state='erro';$('calibration-status').textContent=(messages[result.reason]||'Calibração sem resultado confiável.')+' Nenhum ajuste foi aplicado.';return;
  }
  $('latency').value=String(result.latency);$('latency-value').textContent=result.latency+' ms';$('sensitivity').value=String(result.sensitivity);
  calibrationDraft={method:1,latency:result.latency,sensitivity:result.sensitivity,inputDeviceId:$('input-device').value,confidence:result.confidence,spreadMs:result.spreadMs,measuredAt:new Date().toISOString(),sampleRate:context.sampleRate};
  $('calibration-status').dataset.state='ok';$('calibration-status').textContent='Resultado: atraso acústico ~'+Math.round(result.delayMs)+' ms · confiança '+result.confidence+' · variação '+Math.round(result.spreadMs)+' ms. Sensibilidade ajustada pelo ruído ambiente.'+(result.noisy?' Há bastante ruído; aproxime a entrada e repita.':'')+' Use Pronto para guardar. Refaça se mudar o equipamento; o ritmo ainda pode precisar de ajuste fino.';
}


function enterNoteWait(note){
  if(waitingNote===note)return;waitingNote=note;session.combo=0;clearTimeout(nextLoop);nextLoop=null;silenceSounds();
  setFeedback('Sua vez · sem pressa',noteFor(frequencyFor(note.midi)).name+' · corda '+(note.string+1)+', casa '+note.fret,'waiting');updateScore();
}
function setPracticeSpeed(speed){
  lastPracticeSpeed=speed;const select=$('speed'),value=String(speed);const existing=Array.from(select.options||select.children).some(option=>option.value===value);
  if(!existing){const option=document.createElement('option');option.value=value;option.textContent=Math.round(speed*100)+'% · personalizado';select.append(option);}select.value=value;
  if($('speed-custom'))$('speed-custom').value=String(Math.round(speed*100));
}
function lockPracticeOptions(locked){for(const id of ['speed-custom','prep-seconds','wait-for-note','practice-section'])if($(id))$(id).disabled=locked;}
function installPracticeOptions(){
  const panel=document.createElement('div');panel.id='practice-options';panel.className='practice-options';panel.setAttribute('role','group');panel.setAttribute('aria-label','Opções de treino');
  const field=(text,input)=>{const label=document.createElement('label');label.className='practice-field';label.textContent=text;label.append(input);panel.append(label);};
  const preparation=document.createElement('input');preparation.id='prep-seconds';preparation.type='number';preparation.min='0';preparation.max='30';preparation.step='1';preparation.value=String(settings.preparationSeconds);field('Preparar (s)',preparation);
  const speed=document.createElement('input');speed.id='speed-custom';speed.type='number';speed.min='10';speed.max='200';speed.step='1';speed.value='100';field('Velocidade (%)',speed);
  const section=document.createElement('select');section.id='practice-section';field('Parte',section);
  const wait=document.createElement('input');wait.title='Esperar pela nota atua na prática com microfone; prévia e exploração são modos separados.';wait.id='wait-for-note';wait.type='checkbox';field('Esperar nota',wait);
  const points=document.createElement('small');points.id='score-multiplier';points.className='small-copy';const bpm=document.querySelector('.bpm-display');(bpm||panel).append(points);
  const toolbar=document.querySelector('.practice-toolbar');if(toolbar.insertAdjacentElement)toolbar.insertAdjacentElement('afterend',panel);else toolbar.append(panel);
  const results=document.createElement('div');results.id='section-progress';results.className='section-progress';const practiceView=$('view-practice'),inputPanel=$('input-practice-panel'),fingerLegend=$('finger-legend');if(inputPanel&&practiceView.insertBefore){if(fingerLegend)practiceView.insertBefore(fingerLegend,inputPanel);practiceView.insertBefore(results,inputPanel);}else practiceView.append(results);
  preparation.onchange=()=>{const value=Number(preparation.value);if(!Number.isFinite(value)||value<0||value>30){toast('Use de 0 a 30 segundos de preparação.');preparation.value=String(settings.preparationSeconds);return;}settings.preparationSeconds=Math.round(value);preparation.value=String(settings.preparationSeconds);try{localStorage.setItem(SETTINGS,JSON.stringify(settings));}catch{}};
  speed.oninput=()=>{const value=Number(speed.value);if(Number.isFinite(value)&&value>=10&&value<=200){setPracticeSpeed(customSpeed(value));$('speed').onchange();}};
  speed.onchange=()=>{try{setPracticeSpeed(customSpeed(speed.value));$('speed').onchange();}catch(error){toast(error.message);speed.value=String(Math.round(Number($('speed').value)*100));}};
  section.onchange=()=>openDrill(baseSelected,section.value,Number($('speed').value),practiceWait);
  wait.onchange=()=>openDrill(baseSelected,selected.sectionId??'all',Number($('speed').value),wait.checked);
  renderPracticeOptions();
}
function renderPracticeOptions(){
  const select=$('practice-section');if(!select)return;select.replaceChildren();
  const all=document.createElement('option');all.value='all';all.textContent='Exercício / arranjo inteiro';select.append(all);
  for(const section of practiceSections(baseSelected)){const option=document.createElement('option');option.value=section.id;const record=progress.drills[practiceRecordId(practiceActivity(baseSelected,section.id),practiceWait)];option.textContent=section.name+' · compassos '+section.firstBar+'–'+section.lastBar+(record?' · '+Math.round(record.accuracy)+'%':' · sem resultado');select.append(option);}
  select.value=selected.sectionId??'all';$('wait-for-note').checked=practiceWait;$('speed-custom').value=String(Math.round(Number($('speed').value)*100));
  $('practice-mode-label').textContent=practiceWait?'Esperar pela nota · resultados guiados':'Prática com microfone';renderPointMultiplier();renderSectionProgress();
}
function renderSectionProgress(){
  const panel=$('section-progress');if(!panel)return;panel.replaceChildren();
  for(const section of practiceSections(baseSelected)){
    const activity=practiceActivity(baseSelected,section.id),saved=progress.drills[practiceRecordId(activity,practiceWait)];
    const row=document.createElement('button');row.type='button';row.className='section-chip';row.dataset.section=section.id;row.dataset.state=saved?(saved.accuracy>=80?'done':'practice'):'untrained';if(practiceWait)row.dataset.mode='guided';if(selected.sectionId===section.id)row.setAttribute('aria-current','true');
    const label=document.createElement('strong');label.textContent=section.name+(selected.sectionId===section.id?' · selecionada':'');
    const record=document.createElement('small');record.textContent=saved?Math.round(saved.accuracy)+'% · '+fmt(saved.score)+' pts · '+Math.round(saved.speed*100)+'% da velocidade'+(saved.scoringVersion!==2?' · placar anterior':'')+(practiceWait?' · guiado':' · no ritmo'):'Ainda não treinada';
    row.title='Treinar somente '+section.name;row.setAttribute('aria-label','Treinar '+section.name+' · '+record.textContent);row.onclick=()=>openDrill(baseSelected,section.id,Number($('speed').value),practiceWait);
    row.append(label,record);panel.append(row);
  }
}


function renderPointMultiplier(){
  const info=$('score-multiplier');if(!info)return;const speed=Number($('speed').value);
  info.textContent='Pontos ×'+speed.toLocaleString('pt-BR')+' · perfeito '+Math.round(100*speed)+' · cedo/tarde '+Math.round(60*speed)+(practiceWait?' · recuperada '+Math.round(50*speed):'');
}

import { STRINGS, STRING_NAMES, DRILLS, CHAPTERS, frequencyFor, noteFor, detectPitch, createSession, judge, expireNotes, sanitizeProgress, AttackTracker, mergeDrillProgress, consumeMisses, FINGER_STYLES, tabPresentation, rhythmGuide, tabLayout, measureAt, timingWindow, judgeAssisted } from './music.mjs';
import { SONGS, ARRANGEMENTS, ACTIVITIES, starsFor, filterSongs } from './repertoire.mjs';

import { calibrationPlan, calibrationCapture, appendCalibration, measureCalibration } from './calibration.mjs';

import { customSpeed, practiceSections, practiceActivity, practiceRecordId, practiceRecords, sectionResults } from './practice.mjs';
import {IMPORT_LIMITS,inspectMusicXML,readMusicXML,readScoreFile} from './score-reader.mjs';
import {PERSONAL_STORE,validatePersonalLibrary,createPersonalEntry,readPersonalBackup,mergePersonalEntries,personalBackup,personalCatalog} from './personal-library.mjs';

let personalLibrary=[],personalLibraryIssue='';
try{const library=localStorage.getItem(PERSONAL_STORE);if(library)personalLibrary=validatePersonalLibrary(JSON.parse(library));}catch{personalLibraryIssue='Não foi possível ler sua biblioteca pessoal. O catálogo original está disponível; restaure um backup JSON da biblioteca.';}
let personalData=personalCatalog(personalLibrary);
let importQueue=[],importXML=null,importMeta=null,importCurrentFile=null,importPrepared=[],importGeneration=0,importWorking=false;
const allSongs=()=>[...SONGS,...personalData.songs],allArrangements=()=>[...ARRANGEMENTS,...personalData.arrangements],allActivities=()=>[...ACTIVITIES,...personalData.arrangements];
let PRACTICE_RECORDS=practiceRecords(allActivities());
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
let focusActive = false, focusHomes = [], focusInert = [], feedbackTimer = null;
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
  clearTimeout(feedbackTimer);
  $('game-feedback').classList.remove('focus-faded');
  if (['perfect','early','late','miss','recovered'].includes(kind)) feedbackTimer=setTimeout(()=>$('game-feedback').classList.add('focus-faded'),900);
}
function showView(name) {
  if (name !== 'practice' && focusActive) setPracticeFocus(false);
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
  syncFocusHud();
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
  const intro=document.createElement('p');intro.className='song-intro';intro.textContent='Ouça primeiro e pratique no seu ritmo. O catálogo inicial usa melodias em domínio público; você também pode importar partituras para sua biblioteca pessoal.';
  const filters=document.createElement('div');filters.className='song-filters';
  const searchLabel=document.createElement('label');searchLabel.textContent='Buscar música ou compositor';
  const search=document.createElement('input');search.id='songs-search';search.type='search';search.placeholder='Estrelinha, Für Elise, Beethoven…';search.value='';
  searchLabel.append(search);
  const levelLabel=document.createElement('label');levelLabel.textContent='Dificuldade do arranjo';
  const level=document.createElement('select');level.id='songs-level';
  for(const [value,text]of [['99','Todos os níveis'],...[...new Set(allArrangements().map(item=>item.level))].sort((a,b)=>a-b).map(level=>[String(level),'Até nível '+level])]){
    const option=document.createElement('option');option.value=value;option.textContent=text;level.append(option);
  }
  level.value='99';levelLabel.append(level);filters.append(searchLabel,levelLabel);
  const count=document.createElement('p');count.id='songs-count';count.setAttribute('role','status');
  const grid=document.createElement('div');grid.id='songs-grid';grid.className='song-grid';
  const empty=document.createElement('p');empty.id='songs-empty';empty.hidden=true;empty.textContent='Nenhuma música encontrada. Experimente outro nome ou aumente o nível do filtro.';
  const help=document.createElement('p');help.className='song-intro';help.textContent='Nível é a dificuldade deste arranjo, não a sua pontuação. Estrelas: 60%, 80% e 95% de acertos, em qualquer velocidade. Aqui você toca uma nota por vez; os baixos dos níveis maiores são alternados. Versões com acordes simultâneos ainda não estão disponíveis.';
  section.append(eyebrow,heading,intro,filters,count,grid,empty,help);
  main.insertBefore(section,document.querySelector('.footer'));
  installPersonalImport(section,filters);
  search.oninput=renderSongs;level.onchange=renderSongs;
}
function renderSongs() {
  const grid=$('songs-grid');if(!grid)return;
  const max=Number($('songs-level').value)||99;
  const songs=filterSongs($('songs-search').value,max,allSongs(),allArrangements());grid.replaceChildren();
  let variants=0;
  for(const song of songs){
    const arrangements=allArrangements().filter(item=>item.songId===song.id&&item.level<=max);variants+=arrangements.length;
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
    if(song.personal){
      const credit=document.createElement('p');credit.className='personal-credit';credit.textContent='Importada por você · '+(song.credit||'Arquivo pessoal, salvo somente neste navegador.');body.append(credit);
      const details=document.createElement('p');details.className='personal-report';details.textContent=personalAdaptationSummary(personalLibrary.find(entry=>entry.id+'-song'===song.id));body.append(details);
    }else{const source=document.createElement('a');source.className='song-source';source.href=song.source;source.target='_blank';source.rel='noopener noreferrer';source.textContent='Referência de partitura ↗';body.append(source);}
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
  allActivities().forEach(d => {
    const saved = progress.drills[d.id]; const row = document.createElement('div'); row.className = 'progress-row';
    row.innerHTML = `<div>${escapeMarkup(d.title)}<small>${saved ? `Melhor acerto a ${Math.round(saved.speed*100)}% da velocidade` : 'Seu primeiro treino está esperando.'}</small></div><span>${saved ? fmt(saved.score) : '—'}</span><span>${saved ? `${Math.round(saved.accuracy)}%` : '—'}</span><span>${saved?.plays || '—'}</span>`;
    $('progress-table').append(row);
  });
}

function personalAdaptationSummary(entry){
  if(!entry)return '';const report=entry.report||{};
  return entry.notes.length+' notas · '+entry.beatsPerBar+'/'+entry.beatUnit+' · '+entry.bpm+' pulsos/min · ~'+formatDuration(entry.beats*60/entry.bpm)+'\n'+(report.chordsReduced||0)+' notas de acordes retiradas · '+(report.octaveFolds||0)+' ajustes de oitava · '+(report.graceNotesOmitted||0)+' ornamentos omitidos · '+(report.overlapsShortened||0)+' durações encurtadas'+(report.tiesUnmatched?' · '+report.tiesUnmatched+' ligações não resolvidas':'')+'\nPauta '+(report.staff||1)+' · transposição '+(report.transposition||0)+' semitons. Melodia monofônica; não representa acordes completos.';
}
function installPersonalImport(section,before){
  const make=(tag,id,text)=>{const node=document.createElement(tag);if(id)node.id=id;if(text)node.textContent=text;return node;};
  const panel=make('section','personal-import');panel.setAttribute('aria-labelledby','personal-import-title');
  const heading=make('div');heading.className='personal-import-heading';heading.append(make('h2','personal-import-title','Suas músicas, seus exercícios'));
  const backup=make('button','music-library-export','Exportar minha biblioteca');backup.type='button';backup.className='secondary';backup.disabled=!personalLibrary.length;backup.onclick=()=>{
    const blob=new Blob([JSON.stringify(personalBackup(personalLibrary))],{type:'application/json'}),url=URL.createObjectURL(blob),link=make('a');link.href=url;link.download='corda-livre-biblioteca.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };heading.append(backup);
  const drop=make('label','music-dropzone');drop.className='music-dropzone';drop.append(make('strong',null,'Arraste suas partituras para cá'),make('span',null,'ou clique para escolher · MusicXML, MXL e backup JSON · até 4 MiB por arquivo'));
  const files=make('input','music-files');files.type='file';files.multiple=true;files.accept='.musicxml,.xml,.mxl,.json';files.setAttribute('aria-label','Importar partituras ou backup da biblioteca');drop.append(files);
  const status=make('p','music-import-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const form=make('div','music-import-form');form.hidden=true;form.setAttribute('role','group');form.setAttribute('aria-label','Adaptar partitura para violão');
  const field=(label,id,tag='input')=>{const wrapper=make('label',null,label),control=make(tag,id);wrapper.append(control);form.append(wrapper);return control;};
  const title=field('Título','music-import-title');title.type='text';title.maxLength=160;
  const composer=field('Compositor','music-import-composer');composer.type='text';composer.maxLength=160;
  const part=field('Parte / instrumento da partitura','music-import-part','select');
  const staff=field('Pauta','music-import-staff','select');
  const bpm=field('Andamento (pulsos/min)','music-import-bpm');bpm.type='number';bpm.min='20';bpm.max='300';bpm.step='any';
  const transpose=field('Transposição antes de adaptar','music-import-transpose','select');
  for(const [value,text]of [['0','Manter altura real'],['-12','Uma oitava abaixo'],['12','Uma oitava acima']]){const option=make('option',null,text);option.value=value;transpose.append(option);}transpose.value='0';
  const level=field('Nível sugerido por você (1–10)','music-import-level');level.type='number';level.min='1';level.max='10';level.step='1';level.value='2';
  const credit=field('Origem / créditos (opcional)','music-import-credit');credit.type='text';credit.maxLength=1000;
  part.onchange=()=>{populatePersonalStaves();return refreshPersonalPreview(true);};staff.onchange=()=>refreshPersonalPreview(true);
  for(const control of [title,composer,bpm,transpose,level,credit])control.onchange=()=>refreshPersonalPreview();
  const summary=make('p','music-import-summary');summary.hidden=true;
  const actions=make('div');actions.className='music-import-actions';
  const save=make('button','music-import-save','Adicionar à minha biblioteca');save.type='button';save.className='primary';save.hidden=true;save.onclick=savePersonalImport;
  const skip=make('button','music-import-next','Pular para o próximo arquivo');skip.type='button';skip.className='secondary';skip.hidden=true;skip.onclick=loadNextPersonalFile;
  const cancel=make('button','music-import-cancel','Cancelar seleção');cancel.type='button';cancel.className='text-button';cancel.hidden=true;cancel.onclick=()=>{importGeneration++;importQueue=[];importXML=null;importMeta=null;importPrepared=[];importCurrentFile=null;setPersonalBusy(false);form.hidden=true;summary.hidden=true;save.hidden=true;skip.hidden=true;cancel.hidden=true;personalImportStatus('Seleção cancelada. Sua biblioteca foi preservada.');};
  actions.append(save,skip,cancel);
  const help=make('p',null,'A importação acontece neste PC. Confira parte, pauta e andamento antes de adicionar. Acordes viram uma melodia; o relatório mostra as adaptações. Notas novas na prévia podem usar gravações locais transpostas. A biblioteca fica neste navegador/endereço: exporte uma cópia para guardar as músicas. Para guardar pontos e XP, exporte também em Meu progresso. PDF, MP3, Guitar Pro e links ainda não são aceitos.');help.className='music-import-help';
  panel.append(heading,drop,status,form,summary,actions,help);section.insertBefore(panel,before);
  files.onchange=async()=>{await queuePersonalFiles(files.files);files.value='';};
  drop.addEventListener('dragover',event=>{event.preventDefault();if(!importWorking)drop.dataset.dragging='true';});
  drop.addEventListener('dragleave',()=>drop.dataset.dragging='false');
  drop.addEventListener('drop',event=>{event.preventDefault();drop.dataset.dragging='false';return queuePersonalFiles(event.dataTransfer?.files);});
  personalImportStatus(personalLibraryIssue||'Sua biblioteca pessoal: '+personalLibrary.length+' / 20 músicas. Selecione um arquivo para começar.',personalLibraryIssue?'error':'');
}
function personalImportStatus(message,state=''){$('music-import-status').textContent=message;$('music-import-status').dataset.state=state;}
function setPersonalBusy(busy){
  importWorking=busy;$('personal-import').setAttribute('aria-busy',String(busy));
  for(const id of ['music-files','music-import-save','music-import-next','music-import-title','music-import-composer','music-import-part','music-import-staff','music-import-bpm','music-import-transpose','music-import-level','music-import-credit'])$(id).disabled=busy;
}
async function queuePersonalFiles(list){
  if(importWorking){personalImportStatus('Aguarde a leitura do arquivo atual.');return;}
  const files=Array.from(list||[]);if(!files.length)return;
  if(files.length>20){personalImportStatus('Selecione até 20 arquivos por vez.','error');return;}
  importQueue=files;return loadNextPersonalFile();
}
async function loadNextPersonalFile(){
  if(importWorking||!importQueue.length)return;
  const generation=++importGeneration,file=importQueue.shift();importCurrentFile=file;importXML=null;importMeta=null;importPrepared=[];
  $('music-import-form').hidden=true;$('music-import-summary').hidden=true;$('music-import-save').hidden=true;$('music-import-cancel').hidden=false;$('music-import-next').hidden=!importQueue.length;
  setPersonalBusy(true);personalImportStatus('Lendo '+file.name+'…'+(importQueue.length?' '+importQueue.length+' na fila.':''));
  try{
    if(file.size>IMPORT_LIMITS.fileBytes)throw Error('Arquivo maior que 4 MiB. Exporte um trecho menor.');
    if(/\.json$/i.test(file.name)){
      const entries=await readPersonalBackup(JSON.parse(await file.text()));if(generation!==importGeneration)return;
      importPrepared=entries;$('music-import-summary').textContent=entries.length+' música(s) válidas no backup:\n'+entries.map(entry=>entry.title+' · '+entry.notes.length+' notas').join('\n');$('music-import-summary').hidden=false;$('music-import-save').textContent='Adicionar '+entries.length+' música(s)';$('music-import-save').hidden=!entries.length;
      personalImportStatus('Backup lido. Confira a lista e adicione à biblioteca.');
    }else{
      const xml=await readScoreFile(file);if(generation!==importGeneration)return;
      const meta=inspectMusicXML(xml);importXML=xml;importMeta=meta;
      const select=$('music-import-part');select.replaceChildren();for(const part of meta.parts){const option=document.createElement('option');option.value=part.id;option.textContent=part.name+' ('+part.id+')';select.append(option);}select.value=meta.parts[0].id;populatePersonalStaves();
      $('music-import-title').value=meta.title==='Sem título'?file.name.replace(/\.[^.]+$/,''):meta.title;$('music-import-composer').value=meta.composer;$('music-import-credit').value=meta.rights;$('music-import-transpose').value='0';$('music-import-level').value='2';$('music-import-form').hidden=false;
      setPersonalBusy(false);return refreshPersonalPreview(true);
    }
  }catch(error){if(generation===importGeneration)personalImportStatus(file.name+': '+error.message,'error');}
  finally{if(generation===importGeneration)setPersonalBusy(false);}
}
function populatePersonalStaves(){
  const select=$('music-import-staff'),part=importMeta.parts.find(item=>item.id===$('music-import-part').value);select.replaceChildren();
  for(const staff of part.staves){const option=document.createElement('option');option.value=String(staff);option.textContent='Pauta '+staff;select.append(option);}select.value=String(part.staves[0]);
}
async function refreshPersonalPreview(resetTempo=false){
  if(!importXML)return;const generation=++importGeneration;setPersonalBusy(true);$('music-import-save').hidden=true;
  try{
    const score=readMusicXML(importXML,{partId:$('music-import-part').value,staff:Number($('music-import-staff').value)});
    if(resetTempo)$('music-import-bpm').value=String(Math.round((score.tempos[0]?.quarterBpm??60)*score.measures[0].beatUnit/4*1000)/1000);
    const entry=await createPersonalEntry(score,{title:$('music-import-title').value.trim(),composer:$('music-import-composer').value,credit:$('music-import-credit').value,bpm:Number($('music-import-bpm').value),transpose:Number($('music-import-transpose').value),level:Number($('music-import-level').value),fileName:importCurrentFile.name});
    if(generation!==importGeneration)return;importPrepared=[entry];$('music-import-summary').textContent=personalAdaptationSummary(entry)+(score.tempos.length?'':'\nA fonte não informa andamento: usamos 60 semínimas/min; ajuste se necessário.');$('music-import-summary').hidden=false;$('music-import-save').textContent='Adicionar à minha biblioteca';$('music-import-save').hidden=false;
    personalImportStatus('Confira a adaptação de '+importCurrentFile.name+'.'+(importQueue.length?' Depois: '+importQueue.length+' arquivo(s) na fila.':''));
  }catch(error){if(generation===importGeneration){importPrepared=[];$('music-import-summary').hidden=true;personalImportStatus(error.message,'error');}}
  finally{if(generation===importGeneration)setPersonalBusy(false);}
}
async function savePersonalImport(){
  if(importWorking)return;
  if(importXML){const file=importCurrentFile,pending=refreshPersonalPreview(),generation=importGeneration;await pending;if(generation!==importGeneration||file!==importCurrentFile)return;}if(importWorking||!importPrepared.length)return;
  try{
    const result=mergePersonalEntries(personalLibrary,importPrepared);
    try{localStorage.setItem(PERSONAL_STORE,JSON.stringify(personalBackup(result.entries)));}catch{throw Error('O navegador não conseguiu salvar a biblioteca (armazenamento bloqueado ou cheio). Nenhuma música foi adicionada. Preserve seus arquivos e tente liberar espaço.');}
    personalLibrary=result.entries;personalData=personalCatalog(personalLibrary);PRACTICE_RECORDS=practiceRecords(allActivities());personalLibraryIssue='';
    const levels=$('songs-level');levels.replaceChildren();for(const value of [99,...[...new Set(allArrangements().map(item=>item.level))].sort((a,b)=>a-b)]){const option=document.createElement('option');option.value=String(value);option.textContent=value===99?'Todos os níveis':'Até nível '+value;levels.append(option);}levels.value='99';$('songs-search').value='';
    $('music-library-export').disabled=false;renderSongs();renderProgress();
    importXML=null;importMeta=null;importPrepared=[];$('music-import-form').hidden=true;$('music-import-summary').hidden=true;$('music-import-save').hidden=true;$('music-import-cancel').hidden=!importQueue.length;
    personalImportStatus(result.added+' música(s) adicionada(s) · '+result.duplicates+' já estava(m) na biblioteca · '+personalLibrary.length+' / 20 músicas pessoais.','success');
    if(importQueue.length)return loadNextPersonalFile();$('music-import-next').hidden=true;
  }catch(error){personalImportStatus(error.message,'error');}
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
  if (!steelBank || steelBank.audio !== audio) steelBank = { audio, buffers: new Map(), pending: new Map(), rates:new Map() };
  const bank = steelBank;
  const keys = [...new Set(notes.map(note => note.string + ':' + note.fret))];
  await Promise.all(keys.map(key => {
    if (bank.buffers.has(key)) return;
    if (!bank.pending.has(key)) {
      const loading = (async () => {
        const [string,fret]=key.split(':').map(Number),midi=STRINGS[string]+fret;
        const sample = STEEL_SAMPLES.find(item => item.string + ':' + item.fret === key)||STEEL_SAMPLES.reduce((best,item)=>!best||Math.abs(item.midi-midi)+(item.string===string?0:1.5)<Math.abs(best.midi-midi)+(best.string===string?0:1.5)?item:best,null);
        if (!sample) throw new Error('Amostra de violão ausente. Gere o aplicativo pelo INICIAR.cmd.');
        const bytes = Uint8Array.from(atob(sample.data), character => character.charCodeAt(0));
        const buffer = await audio.decodeAudioData(bytes.buffer);
        bank.buffers.set(key, buffer);
        bank.rates.set(key,2**((midi-sample.midi)/12));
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
    sound.buffer = buffer; // Original catalog stays exact; personal imports may transpose a local recording.
    sound.playbackRate.value=steelBank.rates.get(note.string+':'+note.fret)??1;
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
    if (generation === startGeneration) { starting = false;lockPracticeOptions(running); if (!running) $('play-button').disabled = false;else if(focusActive&&exploring){$('tablature').tabIndex=0;$('tablature').focus();} }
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
    syncFocusHud();
    return;
  }
  $('game-score').textContent = fmt(session.score);
  $('game-combo').innerHTML = `${session.combo}<span>×</span>`;
  $('session-position').textContent = `${session.notes.filter(n => n.result).length} / ${session.notes.length} notas`;
  syncFocusHud();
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
  else if(time<0){setFeedback(String(Math.ceil(-time)),'Pegue a palheta e posicione a mão · depois: contagem de '+session.countInBeats.toLocaleString('pt-BR')+' pulsos.','prep');}
  else if (time < session.countInBeats * session.beatSeconds) {
    const count = Math.max(1, Math.ceil(session.countInBeats - Math.max(0,time) / session.beatSeconds));
    setFeedback(String(count), 'Conte os pulsos · primeira nota após '+session.countInBeats.toLocaleString('pt-BR')+' pulsos'+(session.pickupBeats?' · entrada em anacruse.':'.'),'count');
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
  syncFocusHud();drawSectionMinis();
  const canvas=$('tablature'),rect=canvas.getBoundingClientRect();
  if(!rect.width || !rect.height)return;
  const dpr=window.devicePixelRatio||1;
  if(canvas.width!==Math.round(rect.width*dpr)||canvas.height!==Math.round(rect.height*dpr)){canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
  const w=rect.width,h=rect.height,time=Math.max(0,running||paused?elapsed():0);
  const preview=session||createSession(selected,Number($('speed').value));
  const {notes,beatSeconds}=preview;
  const {headWidth:size,beatWidth,strike,top,gap}=tabLayout(w,h,notes,settings.notation);
  const scale=beatWidth/beatSeconds,at=t=>strike+(t-time)*scale,lane=string=>top+string*gap;
  ctx.clearRect(0,0,w,h);ctx.fillStyle='#121d17';ctx.fillRect(0,0,w,h);
  ctx.save();ctx.beginPath();ctx.rect(42,0,w-42,h);ctx.clip();
  const first=Math.floor(time/beatSeconds)-2,last=Math.ceil(time/beatSeconds+(w-strike)/beatWidth)+1;
  for(let beat=Math.max(0,first);beat<=last;beat++){
    const x=at(beat*beatSeconds),bar=measureAt(preview,beat);
    ctx.strokeStyle=bar.boundary?'#bccbc15c':'#9facaa28';ctx.lineWidth=bar.boundary?2:1;
    ctx.beginPath();ctx.moveTo(x,8);ctx.lineTo(x,h-35);ctx.stroke();
    if(bar.boundary&&Math.abs(x-strike)>65){ctx.fillStyle='#aebdb5';ctx.font='11px Segoe UI';ctx.textAlign='left';ctx.fillText(beat<preview.countInBeats?'contagem':`c. ${bar.number}`,x+6,14);}
    ctx.fillStyle='#c8d1ca';ctx.font='600 12px Segoe UI';ctx.textAlign='center';ctx.fillText(String(bar.pulse),x,h-21);
    const syllables=settings.subdivisions===4?['ta','ka','di','mi']:settings.subdivisions===2?['ta','di']:['ta'];
    for(let sub=0;sub<settings.subdivisions;sub++){
      const sx=at((beat+sub/settings.subdivisions)*beatSeconds);
      if(sub){ctx.strokeStyle='#adbbb322';ctx.lineWidth=1;ctx.setLineDash([2,5]);ctx.beginPath();ctx.moveTo(sx,top-16);ctx.lineTo(sx,lane(5)+16);ctx.stroke();ctx.setLineDash([]);}
      ctx.fillStyle='#8fa496';ctx.font='10px Segoe UI';ctx.fillText(syllables[sub],sx,h-6);
    }
  }
  for(let i=0;i<6;i++){ctx.strokeStyle=i<3?'#94a59b':'#a9a68e';ctx.lineWidth=1+i*.48;ctx.beginPath();ctx.moveTo(42,lane(i));ctx.lineTo(w,lane(i));ctx.stroke();}
  ctx.fillStyle='#c3ed970b';ctx.fillRect(strike-23,0,46,h-35);
  ctx.fillStyle='#c3ed97';ctx.shadowColor='#c3ed97';ctx.shadowBlur=reducedMotion?0:10;ctx.fillRect(strike-1,0,2,h-35);ctx.shadowBlur=0;
  for(const note of notes){
    const x=at(note.time),y=lane(note.string),appearance=tabPresentation(note,settings.notation),end=at(note.time+appearance.durationBeats*beatSeconds);
    if(end<42||x>w+size)continue;
    const alpha=note.result==='miss'?.35:1;
    // Fill always means finger, including scored notes. Duration is suggested, not measured.
    ctx.fillStyle=appearance.color;ctx.globalAlpha=alpha*.55;
    if(end>x+size/2){ctx.fillRect(x,y-5,Math.max(1,end-x),10);ctx.globalAlpha=alpha;ctx.fillRect(end-1.5,y-9,3,18);}
    ctx.globalAlpha=alpha;ctx.beginPath();ctx.roundRect(x-size/2,y-size/2,size,size,size*.28);ctx.fill();
    const resultColor=note.result==='miss'?'#f19e92':note.result==='early'||note.result==='late'?'#efcb83':note.result==='assisted'?'#9abcf5':'#c3ed97';
    if(note.result){ctx.strokeStyle=resultColor;ctx.lineWidth=2.5;ctx.setLineDash(note.result==='miss'?[4,3]:[]);ctx.stroke();ctx.setLineDash([]);}
    ctx.fillStyle='#14211c';ctx.font=`700 ${Math.min(18,size*.48)}px Segoe UI`;ctx.textAlign='center';ctx.fillText(String(note.fret),x,y+size*.17);
    if(appearance.finger){ctx.fillStyle=appearance.color;ctx.font='600 10px Segoe UI';ctx.fillText(`D${appearance.finger}`,x,y-size/2-6);}
    if(settings.notation!=='fret'){ctx.fillStyle='#edf2ea';ctx.font='600 11px Segoe UI';ctx.textAlign='left';ctx.fillText(appearance.label.split(' · ')[1]||'',x+size/2+4,y-10);}
    if(note.result){ctx.globalAlpha=1;ctx.fillStyle=resultColor;ctx.font='bold 12px Segoe UI';ctx.textAlign='center';ctx.fillText(note.result==='miss'?'×':note.result==='early'||note.result==='late'?'~':'✓',x+size/2+8,y+size/2);}
    ctx.globalAlpha=1;
  }
  const guide=rhythmGuide(notes,time,beatSeconds),motion=settings.motionGuide&&!reducedMotion;
  if(guide&&settings.motionGuide){
    const {from,to,phase}=guide,offset=size/2+12;
    let y=lane(to.string)-offset;
    if(motion)y=lane(from.string)+(lane(to.string)-lane(from.string))*phase-offset-Math.sin(Math.PI*phase)*Math.min(38,gap*.75);
    y=Math.max(14,y); // Keep the pick inside short landscape tracks.
    ctx.fillStyle='#c3ed97';ctx.beginPath();ctx.moveTo(strike,y+10);ctx.bezierCurveTo(strike-15,y-4,strike-10,y-13,strike,y-12);ctx.bezierCurveTo(strike+10,y-13,strike+15,y-4,strike,y+10);ctx.fill();
    const landed=Math.abs(to.time-time)<=.09?to:Math.abs(from.time-time)<=.09?from:null;
    if(landed){ctx.strokeStyle='#c3ed97';ctx.lineWidth=1;ctx.beginPath();ctx.arc(strike,lane(landed.string),size*.7,0,Math.PI*2);ctx.stroke();}
  }
  ctx.restore();
  // Letter plates stay in front of all notes and the guide; no simulated neck/texture.
  ctx.fillStyle='#121d17';ctx.fillRect(0,0,42,h);
  for(let i=0;i<6;i++){ctx.fillStyle='#0c1510';ctx.beginPath();ctx.roundRect(5,lane(i)-11,28,22,5);ctx.fill();ctx.fillStyle=i<3?'#d3dfd6':'#cbc7b2';ctx.font='600 13px Segoe UI';ctx.textAlign='center';ctx.fillText(STRING_NAMES[i],19,lane(i)+4);}
  ctx.fillStyle='#c3ed97';ctx.font='600 10px Segoe UI';ctx.textAlign='left';ctx.fillText(previewing?'OUÇA':'TOQUE',strike+14,12);
}

function drawSectionMinis(){
  const panel=$('section-progress');if(!panel)return;
  for(const button of panel.children){
    const canvas=button.children?.[0];if(!canvas||canvas.className!=='section-mini')continue;
    const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)continue;
    const dpr=window.devicePixelRatio||1,identity=baseSelected.id+'|'+button.dataset.section+'|'+rect.width+'|'+rect.height+'|'+dpr;
    if(canvas.dataset.rendered===identity)continue;canvas.dataset.rendered=identity;
    canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
    const section=practiceSections(baseSelected).find(part=>part.id===button.dataset.section);
    for(const note of baseSelected.notes){if(note.beat<section.from||note.beat>=section.to)continue;ctx.fillStyle=tabPresentation(note).color;const x=(note.beat-section.from)/(section.to-section.from)*rect.width,y=2+note.string*(rect.height-6)/5;ctx.fillRect(x,y,Math.max(1,(note.durationBeats??1)/(section.to-section.from)*rect.width-1),2);}
  }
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
function activitySequence(){return selected.kind==='song'?allArrangements().filter(item=>item.songId===selected.songId):DRILLS;}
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
    <label class="check-label"><input id="tab-motion-guide" type="checkbox">Palheta-guia de ritmo (sem rastro)</label>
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
renderProgress();renderSongs();renderTunerStrings();installVisualOptions();installPreviewControl();installInputControls();installCalibrationControls();installPracticeOptions();installPracticeFocus();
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
function lockPracticeOptions(locked){for(const id of ['speed-custom','prep-seconds','wait-for-note','practice-section'])if($(id))$(id).disabled=locked;syncFocusHud();}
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
  section.onchange=()=>openPracticeSection(section.value);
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
    const label=document.createElement('strong');label.textContent=(saved?(saved.accuracy>=80?'✓ ':'↻ '):'○ ')+section.name;
    const record=document.createElement('small');record.textContent=saved?(saved.accuracy>=80?'Concluída · ':'Treinar · ')+Math.round(saved.accuracy)+'% · '+fmt(saved.score)+' pts'+(saved.scoringVersion!==2?' · placar anterior':' · ×'+(saved.scoreSpeed??saved.speed).toLocaleString('pt-BR'))+(practiceWait?' · guiado':' · no ritmo'):'Ainda não treinada';
    row.title='Treinar somente '+section.name+(saved?' · melhor precisão a '+Math.round(saved.speed*100)+'% da velocidade; o placar pode vir de outra sessão.':'');row.setAttribute('aria-label','Treinar '+section.name+' · '+record.textContent);row.onclick=()=>openPracticeSection(section.id);
    const mini=document.createElement('canvas');mini.className='section-mini';mini.setAttribute('aria-hidden','true');
    row.append(mini,label,record);panel.append(row);
  }
  const playhead=document.createElement('span');playhead.id='section-playhead';playhead.setAttribute('aria-hidden','true');playhead.hidden=!practiceSections(baseSelected).length;panel.append(playhead);
  if(playhead.hidden){const single=document.createElement('small');single.textContent='Trecho único · sem divisões';panel.append(single);}drawSectionMinis();syncFocusHud();
}
function openPracticeSection(id){
  const mode=previewing?'preview':exploring?'explore':null,loop=$('loop').checked;
  openDrill(baseSelected,id,Number($('speed').value),practiceWait);
  if(mode)changePracticeMode(mode);$('loop').checked=loop;syncFocusHud();drawTab();
}


function renderPointMultiplier(){
  const info=$('score-multiplier');if(!info)return;const speed=Number($('speed').value);
  info.textContent='Pontos ×'+speed.toLocaleString('pt-BR')+' · perfeito '+Math.round(100*speed)+' · cedo/tarde '+Math.round(60*speed)+(practiceWait?' · recuperada '+Math.round(50*speed):'');
  syncFocusHud();
}

// Temporary, scoped presentation bridge. Proposed extraction: docs/practice-focus-contract.md.
// Do not also install this HUD in the HTML: existing controls are moved, never cloned.
function installPracticeFocus(){
  const make=(tag,id,cls='')=>{const el=document.createElement(tag);if(id)el.id=id;el.className=cls;return el;};
  const button=(id,text,label)=>{const el=make('button',id,'focus-round');el.type='button';el.textContent=text;el.setAttribute('aria-label',label);return el;};
  const toggle=button('focus-toggle','Modo foco','Entrar no modo foco');toggle.className='secondary';toggle.setAttribute('aria-pressed','false');toggle.onclick=()=>setPracticeFocus(!focusActive);document.querySelector('.practice-toolbar').append(toggle);
  const hud=make('header','focus-hud','focus-hud');hud.hidden=true;hud.setAttribute('role','group');
  const transport=make('div','focus-transport','focus-transport');
  const title=make('div',null,'focus-title-block');title.append(make('strong','focus-title'),make('div','focus-mode-slot'),make('small','focus-part'));
  const speed=make('div',null,'focus-speed');speed.setAttribute('role','group');speed.setAttribute('aria-label','Velocidade: pause antes de mudar; alterar reinicia o trecho');
  const down=button('focus-speed-down','−','Diminuir velocidade em 5%'),up=button('focus-speed-up','+','Aumentar velocidade em 5%');
  const value=make('div',null,'focus-speed-readout');value.append(make('output','focus-speed-value'),make('small','focus-factor'));speed.append(down,value,up);
  const change=delta=>{if(running||starting)return;setPracticeSpeed(customSpeed(Math.max(10,Math.min(200,Math.round(Number($('speed').value)*100)+delta))));$('speed').onchange();};
  down.onclick=()=>change(-5);up.onclick=()=>change(5);
  const metric=make('div','focus-score-slot','focus-score');const caption=make('small');caption.textContent='pontos';metric.append(caption);
  const combo=make('div','focus-combo-slot','focus-combo');combo.title='Sequência de acertos; o anel completa a cada 5. Não é multiplicador de pontos.';
  const ring=make('span','focus-combo-ring');ring.setAttribute('aria-hidden','true');combo.append(ring);
  const full=button('focus-fullscreen','⛶','Alternar tela cheia');full.onclick=async()=>{try{const target=$('view-practice');if(document.fullscreenElement===target)await document.exitFullscreen();else if(target.requestFullscreen)await target.requestFullscreen();else toast('Tela cheia indisponível neste navegador. O modo foco continua ativo.');}catch{toast('Não foi possível abrir tela cheia. O modo foco continua ativo.');}syncFocusHud();};
  hud.append(transport,title,speed,metric,combo,full);
  const cue=make('div','focus-cue');cue.hidden=true;
  const footer=make('footer','focus-footer');footer.hidden=true;
  const repeat=button('focus-repeat','↻','Repetir o exercício ou parte selecionada');repeat.onclick=()=>{$('loop').checked=!$('loop').checked;syncFocusHud();};
  footer.append(repeat,make('div','focus-map-slot'),make('div','focus-legend-slot'));
  $('view-practice').append(hud,footer);const wrap=$('tab-wrap');wrap.parentNode?.insertBefore(cue,wrap);
  const style=make('style','practice-focus-styles');
  style.textContent=`
#section-progress .section-mini{display:none}
#view-practice.focus{position:fixed;inset:0;z-index:50;background:radial-gradient(ellipse at 20% 0%,#1e3226,#121c17 60%,#0c1310);display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding:0;overflow:hidden;color:#edf2ea}
#view-practice.focus> :not(#focus-hud):not(.game-card):not(#focus-footer):not(.sr-only){display:none!important}
#view-practice.focus .game-card{grid-row:2;display:flex;flex-direction:column;min-height:0;border:0;border-radius:0;margin:0;background:transparent;overflow:hidden}
#view-practice.focus .game-top{display:none}#view-practice.focus #tab-wrap{flex:1;min-height:0;height:auto;max-height:none;border:0;border-radius:0;aspect-ratio:auto}
#view-practice.focus #tablature{height:100%;width:100%}#view-practice.focus .game-bottom{padding:3px 18px;min-height:23px;font-size:.7rem;gap:12px;flex-wrap:nowrap}
#view-practice.focus .tab-idle{background:#0d1814e8;padding:10px}#view-practice.focus .tab-idle>span{display:none}#view-practice.focus .tab-idle strong{font-size:1.2rem}#view-practice.focus .tab-idle small{max-width:620px}
#view-practice.focus #focus-hud{display:flex;align-items:center;gap:18px;padding:12px 20px 6px;min-width:0}
#view-practice.focus .focus-transport{display:flex;align-items:center;gap:6px}#view-practice.focus .focus-transport button{min-height:42px;white-space:nowrap;padding:8px 13px;font-size:.8rem}
#view-practice.focus #pause-button:disabled{display:none}
#view-practice.focus #focus-toggle{font-size:0;width:42px;padding:0}#view-practice.focus #focus-toggle::before{content:'‹';font-size:24px}
#view-practice.focus .focus-title-block{flex:1;min-width:0}#view-practice.focus #focus-title{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:1rem}
#view-practice.focus #practice-mode-label{font-size:.65rem;padding:2px 7px;display:inline-block;margin-top:4px}#view-practice.focus #focus-part{display:block;font-size:.7rem;margin-top:3px}
#view-practice.focus .focus-speed{display:flex;align-items:center;gap:3px;border:1px solid #3d5142;border-radius:30px;padding:3px;background:#1a261f;flex:none}#view-practice.focus .focus-speed-readout{text-align:center;min-width:72px}
#view-practice.focus .focus-speed-readout output{font-size:.9rem;font-weight:600}#view-practice.focus #focus-factor{display:block;font-size:.64rem}
#view-practice.focus .focus-round{color:inherit;background:#1f2d25;border:1px solid #3d5142;border-radius:50%;width:40px;height:40px;flex:none;padding:0}
#view-practice.focus .focus-speed .focus-round{border:0;width:34px;height:34px;font-size:1.2rem}
#view-practice.focus .focus-round[aria-pressed=true]{background:#31462b;border-color:#c3ed97;color:#c3ed97}
#view-practice.focus .focus-score{display:flex;flex-direction:column-reverse;align-items:flex-end;min-width:50px}#view-practice.focus #game-score{font-size:1.5rem;line-height:1.2}#view-practice.focus .focus-score small{font-size:.7rem}
#view-practice.focus .focus-combo{position:relative;width:50px;height:50px;flex:none;display:grid;place-items:center}#view-practice.focus #focus-combo-ring{position:absolute;inset:0;border-radius:50%;background:conic-gradient(#c3ed97 var(--combo-angle,0deg),#2c3a31 0);mask:radial-gradient(transparent 57%,black 60%)}
#view-practice.focus #game-combo{font-size:.95rem}#view-practice.focus #focus-cue{height:66px;flex:none;position:relative;display:flex;align-items:center;padding:0 24px 0 23%;overflow:hidden}
#view-practice.focus #game-feedback{position:static;display:block;text-align:left;font-size:1rem;min-width:0;line-height:1.25;max-width:100%;transition:opacity .2s}
#view-practice.focus #game-feedback small{font-size:.75rem;display:block;max-width:none;line-height:1.3}#view-practice.focus #game-feedback.prep,#view-practice.focus #game-feedback.count{display:flex;align-items:center;gap:18px;font-size:2rem;white-space:nowrap}
#view-practice.focus #game-feedback.prep small,#view-practice.focus #game-feedback.count small{font-weight:400;color:#e4eedf;white-space:normal;font-size:.8rem;max-width:580px}
#view-practice.focus #game-feedback.prep,#view-practice.focus #game-feedback.count{flex-direction:row;min-height:0;margin:0;padding:0}
#view-practice.focus #game-feedback.focus-faded{opacity:0}
#view-practice.focus #focus-footer{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:14px;padding:8px 20px 12px}
#view-practice.focus #section-progress{display:flex;gap:5px;margin:0;position:relative;min-width:0}#view-practice.focus #section-progress>.section-chip{min-width:0;flex:1 1 0;padding:5px 8px;gap:2px;border-radius:10px;overflow:hidden;white-space:nowrap;min-height:74px}
#view-practice.focus #section-progress>.section-chip::before{display:none}#view-practice.focus .section-chip strong{font-size:.73rem}#view-practice.focus .section-chip small{font-size:.65rem;overflow:hidden;text-overflow:ellipsis;max-width:100%}
#view-practice.focus .section-mini{display:block;width:100%;height:23px;order:-1}#view-practice.focus #section-playhead{position:absolute;top:-4px;bottom:-4px;width:2px;background:#edf2ea;box-shadow:0 0 6px #fff8;pointer-events:none}
#view-practice.focus #finger-legend{display:flex;margin:0;padding:0;border:0;gap:5px;font-size:.65rem}#view-practice.focus #finger-legend>span{font-size:0}#view-practice.focus #finger-legend>span::first-letter{font-size:.8rem}#view-practice.focus #finger-legend>strong{font-size:.7rem}
#view-practice.focus #finger-legend>span:not(.finger){display:none}
#view-practice.focus #finger-legend>.finger{display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:6px;color:#14201a;font-weight:700}
${FINGER_STYLES.map(item=>`#view-practice.focus #finger-legend>.finger-${item.finger}{background:${item.color}}`).join('\n')}
@media(max-width:700px){#view-practice.focus #focus-hud{gap:7px;padding:8px}#view-practice.focus #focus-part,#view-practice.focus #practice-mode-label,#view-practice.focus #focus-legend-slot{display:none}#view-practice.focus #focus-title{font-size:.8rem}#view-practice.focus #focus-footer{grid-template-columns:auto minmax(0,1fr);padding:7px}#view-practice.focus .focus-speed-readout{min-width:54px}#view-practice.focus #focus-fullscreen{display:none}#view-practice.focus .focus-transport button{padding:7px;font-size:.7rem}#view-practice.focus #focus-toggle{width:32px}#view-practice.focus .focus-score{min-width:30px}}
@media(max-height:520px){#view-practice.focus #focus-hud{gap:10px;padding:5px 12px}#view-practice.focus #focus-part,#view-practice.focus #practice-mode-label,#view-practice.focus .focus-score small,#view-practice.focus #focus-legend-slot{display:none}#view-practice.focus #focus-footer{grid-template-columns:auto minmax(0,1fr);padding:4px 12px 7px;gap:8px}#view-practice.focus #section-progress>.section-chip{min-height:34px;padding:4px 8px;gap:0}#view-practice.focus .section-mini{display:none}#view-practice.focus .section-chip small{font-size:.6rem}#view-practice.focus #focus-cue{height:42px}#view-practice.focus #game-feedback.prep,#view-practice.focus #game-feedback.count{font-size:1.6rem}#view-practice.focus .focus-combo{width:40px;height:40px}#view-practice.focus .game-bottom{min-height:20px;font-size:.65rem}#view-practice.focus .focus-transport button{min-height:36px}#view-practice.focus #focus-title{font-size:.9rem}}
@media(prefers-reduced-motion:reduce){#view-practice.focus #game-feedback{transition:none}}
@media(max-width:450px){#view-practice.focus #focus-hud{gap:5px}#view-practice.focus .focus-title-block{display:none}#view-practice.focus .focus-speed .focus-round{width:28px}#view-practice.focus .focus-combo{width:38px;height:38px}#view-practice.focus #play-button,#view-practice.focus #pause-button{font-size:0;width:36px;padding:0}#view-practice.focus #play-button::before{content:'▶';font-size:1rem}#view-practice.focus #pause-button::before{content:'Ⅱ';font-size:1rem}}
`;
  // Keep this bridge in the classic bundle, including file://. No fetched stylesheet.
  $('view-practice').append(style);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&focusActive&&!document.fullscreenElement&&!document.querySelector('dialog[open]')){event.preventDefault();setPracticeFocus(false);}});
  document.addEventListener('fullscreenchange',syncFocusHud);
}
function setPracticeFocus(active){
  if(active===focusActive||active&&view!=='practice')return;
  focusActive=active;const target=$('view-practice');target.classList.toggle('focus',active);
  if(active){
    const moves=[['focus-toggle','focus-transport'],['pause-button','focus-transport'],['play-button','focus-transport'],['practice-mode-label','focus-mode-slot'],['game-score','focus-score-slot'],['game-combo','focus-combo-slot'],['game-feedback','focus-cue'],['section-progress','focus-map-slot'],['finger-legend','focus-legend-slot']];
    focusHomes=moves.map(([id,slot])=>{const node=$(id),home=document.createElement('span');home.hidden=true;node.parentNode?.insertBefore(home,node);const parent=node.parentNode;$(slot).append(node);return {node,home,parent};});
    focusInert=['.sidebar','.topbar','.footer'].map(selector=>document.querySelector(selector)).filter(Boolean).map(node=>{const was=node.inert,hidden=node.hidden;node.inert=true;node.hidden=true;return {node,was,hidden};});
  }else{
    for(const {node,home,parent}of focusHomes){if(parent){parent.insertBefore(node,home);home.remove();}}focusHomes=[];
    for(const {node,was,hidden}of focusInert){node.inert=was;node.hidden=hidden;}focusInert=[];
    $('play-button').hidden=false;
    $('play-button').removeAttribute('aria-label');$('pause-button').removeAttribute('aria-label');
    if(document.fullscreenElement===target)document.exitFullscreen?.().catch(()=>{});
  }
  for(const id of ['focus-hud','focus-footer','focus-cue'])$(id).hidden=!active;
  const toggle=$('focus-toggle');toggle.textContent=active?'Sair do foco':'Modo foco';toggle.setAttribute('aria-label',active?'Sair do modo foco':'Entrar no modo foco');toggle.setAttribute('aria-pressed',String(active));
  if(!active&&session)updateScore();syncFocusHud();drawTab();
  if(active){if(running&&exploring){$('tablature').tabIndex=0;$('tablature').focus?.();}else $('play-button').disabled?$('pause-button').focus?.():$('play-button').focus?.();}else toggle.focus?.();
}
function syncFocusHud(){
  if(!$('focus-hud'))return;
  const text=(id,value)=>{const node=$(id);if(node.textContent!==value)node.textContent=value;};
  const speed=Number($('speed').value)||1,unscored=previewing||exploring;
  text('focus-title',baseSelected.title);text('focus-part',selected.sectionId==='all'?'Arranjo / exercício inteiro':'Treinando '+practiceSections(baseSelected).find(part=>part.id===selected.sectionId)?.name);
  text('focus-speed-value',Math.round(speed*100)+'%');text('focus-factor',unscored?'não pontua':'pontos × '+speed.toLocaleString('pt-BR'));
  $('focus-speed-down').disabled=running||starting||speed<=.1;$('focus-speed-up').disabled=running||starting||speed>=2;
  for(const id of ['focus-speed-down','focus-speed-up'])$(id).title=running?'Pause para alterar a velocidade. Alterar reinicia o trecho.':'Alterar a velocidade reinicia o trecho.';
  $('focus-repeat').setAttribute('aria-pressed',String(!!$('loop').checked));$('focus-fullscreen').setAttribute('aria-pressed',String(document.fullscreenElement===$('view-practice')));
  if(!focusActive)return;
  const mode=previewing?'Ouvir · não pontua':exploring?'Explorar · não pontua':practiceWait?'Praticar · espera a nota':'Praticar · pontua no ritmo';
  text('practice-mode-label',mode);$('focus-hud').setAttribute('aria-label',baseSelected.title+' · '+mode);
  $('play-button').hidden=running;
  $('play-button').setAttribute('aria-label',$('play-button').textContent.replace(/^[▶\s]+/,''));$('pause-button').setAttribute('aria-label','Pausar');
  const combo=unscored?0:session?.combo||0;
  text('game-combo',unscored?'—':String(combo));$('game-combo').setAttribute('aria-label',unscored?'Sem sequência: modo sem pontuação':combo+' acertos em sequência');
  $('focus-combo-ring').style.setProperty('--combo-angle',(combo?((combo%5)||5)*72:0)+'deg');
  text('game-score',unscored?'—':fmt(session?.score||0));
  const sections=practiceSections(baseSelected),part=sections.find(section=>section.id===selected.sectionId),localBeat=session?Math.max(0,(running||paused?elapsed():session.finished?session.endTime:0)/session.beatSeconds-session.countInBeats):0,beat=(part?.from||0)+localBeat;
  const meter=$('section-playhead');if(meter)meter.style.left=Math.max(0,Math.min(100,beat/baseSelected.beats*100))+'%';
  const active=part||((running||paused)&&sections.find(section=>beat>=section.from&&beat<section.to));
  for(const row of $('section-progress').children){if(!row.dataset.section)continue;active?.id===row.dataset.section?row.setAttribute('aria-current','step'):row.removeAttribute('aria-current');}
  if(active&&!part)text('focus-part',active.name+' · arranjo / exercício inteiro');
}

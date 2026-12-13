import {STRINGS} from './music.mjs';
import {adaptScore} from './score-adapter.mjs';
import {IMPORT_LIMITS} from './score-reader.mjs';

export const PERSONAL_STORE='cordalivre.library.v1';
const libraryText=(value,max,fallback='')=>typeof value==='string'?value.trim().slice(0,max):fallback;
function libraryNumber(value,min,max,name,integer=false){if(!Number.isFinite(value)||value<min||value>max||integer&&!Number.isInteger(value))throw Error(name+' inválido na música importada.');return value;}
export function validatePersonalEntry(raw,{allowMissingId=false}={}){
  if(!raw||typeof raw!=='object'||!allowMissingId&&!/^user-[a-f0-9]{32}$/.test(raw.id))throw Error('Identificador de música pessoal inválido.');
  const title=libraryText(raw.title,160);if(!title)throw Error('Informe o título da música.');
  const entry={id:raw.id,title,composer:libraryText(raw.composer,160,'Não informado'),credit:libraryText(raw.credit,1000),fileName:libraryText(raw.fileName,160),name:libraryText(raw.name,80,'Melodia importada')||'Melodia importada',level:libraryNumber(raw.level,1,10,'Nível',true),bpm:libraryNumber(raw.bpm,20,300,'Andamento'),beats:libraryNumber(raw.beats,.001,12000,'Duração'),beatsPerBar:libraryNumber(raw.beatsPerBar,1,12,'Compasso',true),beatUnit:raw.beatUnit,practiceSpeed:raw.practiceSpeed??.65,pickupBeats:raw.pickupBeats??0};
  if(![2,4,8,16].includes(entry.beatUnit)||![.5,.65,.8,1,1.25,1.5].includes(entry.practiceSpeed)||entry.beats*60/entry.bpm>7200)throw Error('Compasso, velocidade ou duração fora do suporte.');
  libraryNumber(entry.pickupBeats,0,entry.beatsPerBar-.000000001,'Anacruse');
  if(!Array.isArray(raw.notes)||!raw.notes.length||raw.notes.length>IMPORT_LIMITS.notes)throw Error('Use de 1 a 4000 notas por música.');
  let previous=-1;
  entry.notes=raw.notes.map(note=>{
    if(!note||typeof note!=='object')throw Error('Nota inválida.');
    const string=libraryNumber(note.string,0,5,'Corda',true),fret=libraryNumber(note.fret,0,12,'Casa',true),finger=libraryNumber(note.finger,0,4,'Dedo',true),beat=libraryNumber(note.beat,0,entry.beats,'Posição'),durationBeats=libraryNumber(note.durationBeats,.000000001,entry.beats,'Duração da nota');
    if(note.midi!==STRINGS[string]+fret||beat<=previous||beat+durationBeats>entry.beats+1e-7||fret===0&&finger!==0||fret>0&&finger===0)throw Error('Nota, digitação ou sequência inválida.');
    previous=beat;return {string,fret,finger,midi:note.midi,beat,durationBeats};
  });
  for(let i=0;i<entry.notes.length-1;i++)if(entry.notes[i].beat+entry.notes[i].durationBeats>entry.notes[i+1].beat+1e-7)throw Error('O exercício precisa ser monofônico, sem notas sobrepostas.');
  entry.report={};for(const key of ['chordsReduced','octaveFolds','graceNotesOmitted','tiesUnmatched','overlapsShortened','tiesMerged'])entry.report[key]=Number.isInteger(raw.report?.[key])&&raw.report[key]>=0?Math.min(100000,raw.report[key]):0;
  entry.report.transposition=Number.isInteger(raw.report?.transposition)&&Math.abs(raw.report.transposition)<=48?raw.report.transposition:0;
  entry.report.staff=Number.isInteger(raw.report?.staff)&&raw.report.staff>=1&&raw.report.staff<=16?raw.report.staff:1;
  return entry;
}
async function personalId(entry){
  if(!globalThis.crypto?.subtle)throw Error('Este navegador não oferece identificação segura de arquivos. Abra o app pelo INICIAR.cmd em localhost.');
  const canonical=JSON.stringify([entry.bpm,entry.beats,entry.beatsPerBar,entry.beatUnit,entry.pickupBeats,entry.notes.map(note=>[note.string,note.fret,note.finger,note.midi,note.beat,note.durationBeats])]);
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical)));return 'user-'+Array.from(hash.slice(0,16),byte=>byte.toString(16).padStart(2,'0')).join('');
}
export async function createPersonalEntry(score,options){
  const {arrangement,report}=adaptScore(score,{id:'pending-personal',songId:'pending-song',name:'Melodia importada',level:options.level??2,transpose:options.transpose??0,minMidi:40,maxMidi:76,maxFret:12,maxNotes:IMPORT_LIMITS.notes,bpm:options.bpm,practiceSpeed:.65});
  const entry=validatePersonalEntry({...arrangement,id:'',title:options.title||score.title||'Minha música',composer:options.composer||score.composer||'Não informado',credit:options.credit||score.rights||'',fileName:options.fileName||'',report},{allowMissingId:true});
  entry.id=await personalId(entry);return entry;
}
export function validatePersonalLibrary(raw){
  if(raw?.format!=='cordalivre-library'||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>IMPORT_LIMITS.library)throw Error('Use um backup de biblioteca do Corda Livre com até 20 músicas.');
  const entries=raw.entries.map(entry=>validatePersonalEntry(entry));if(new Set(entries.map(entry=>entry.id)).size!==entries.length)throw Error('Backup contém músicas duplicadas.');
  if(entries.reduce((sum,entry)=>sum+entry.notes.length,0)>30000)throw Error('Biblioteca excede 30000 notas.');return entries;
}
export async function readPersonalBackup(raw){
  let entries;
  if(raw?.version===1&&raw.song&&raw.arrangement){const a=raw.arrangement;entries=[validatePersonalEntry({...a,id:'',title:raw.song.title,composer:raw.song.composer,credit:raw.source?.attribution||raw.source?.license||'',report:raw.report},{allowMissingId:true})];}
  else entries=validatePersonalLibrary(raw);
  for(const entry of entries)entry.id=await personalId(entry);
  return entries;
}
export function mergePersonalEntries(existing,incoming){
  const entries=[...existing],seen=new Set(entries.map(entry=>entry.id));let added=0;
  for(const raw of incoming){const entry=validatePersonalEntry(raw);if(seen.has(entry.id))continue;seen.add(entry.id);entries.push(entry);added++;}
  if(entries.length>IMPORT_LIMITS.library)throw Error('Sua biblioteca comporta até 20 músicas pessoais.');
  if(entries.reduce((total,entry)=>total+entry.notes.length,0)>30000)throw Error('A biblioteca pessoal excede 30000 notas.');
  return {entries,added,duplicates:incoming.length-added};
}
export function personalBackup(entries){return {format:'cordalivre-library',version:1,entries:entries.map(entry=>validatePersonalEntry(entry))};}
export function personalCatalog(entries){
  return {songs:entries.map(entry=>({id:entry.id+'-song',title:entry.title,composer:entry.composer,aliases:'importada pessoal '+entry.fileName,theme:'stars',symbol:'♫',description:'Sua biblioteca · melodia adaptada para violão.',personal:true,credit:entry.credit})),arrangements:entries.map(entry=>({...entry,songId:entry.id+'-song',kind:'song',personal:true,imported:true,title:entry.title+' · '+entry.name,subtitle:'Nível '+entry.level+' · '+entry.beatsPerBar+'/'+entry.beatUnit+' · '+entry.bpm+' pulsos/min · uma nota por vez',tip:'Melodia importada por você. Acordes foram reduzidos e registros podem mudar de oitava. Comece devagar; confira o relatório de adaptação na biblioteca.'}))};
}

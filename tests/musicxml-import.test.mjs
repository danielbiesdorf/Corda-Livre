import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,mkdir,rm,cp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,basename,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {adaptScore,unfoldMeasures,mapGuitar} from '../scripts/lib/adapt-score.mjs';
import {STRINGS,createSession} from '../src/music.mjs';
import {ARRANGEMENTS} from '../src/repertoire.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const hasPwsh=spawnSync('pwsh',['-NoProfile','-NonInteractive','-Command','exit 0'],{windowsHide:true}).status===0;
const integration={skip:hasPwsh?false:'Leitura XML/MXL opcional requer PowerShell 7; testes puros continuam ativos.'};
const note=(midi,at=0,duration=1,extra={})=>({midi,at,duration,voice:'1',tieStart:false,tieStop:false,...extra});
const measure=(number,notes=[note(64)],extra={})=>({number:String(number),notes,quarters:4,beatsPerBar:4,beatUnit:4,endingStart:[],repeatTimes:2,...extra});
const score=measures=>({measures,unsupported:[],unpitchedOmitted:0,graceNotesOmitted:0,tempos:[{quarterBpm:72}],staff:1,rights:'CC0'});
const job={id:'test-piece',songId:'test-song',name:'Melodia',level:2,transpose:0,minMidi:48,maxMidi:76,maxFret:12};
async function temporary(fn){
  const folder=await mkdtemp(join(tmpdir(),'corda-import-'));
  try{return await fn(folder);}finally{
    const full=resolve(folder);if(!full.startsWith(resolve(tmpdir())+sep)||!basename(full).startsWith('corda-import-'))throw Error('Unsafe test cleanup');
    await rm(full,{recursive:true,force:true});
  }
}
const xml=body=>`<?xml version="1.0"?><score-partwise version="4.0"><work><work-title>Owned &amp; Licensed</work-title></work><identification><rights>CC0</rights></identification><part-list><score-part id="P1"><part-name>Test</part-name></score-part></part-list><part id="P1">${body}</part></score-partwise>`;
const attributes='<attributes><divisions>12</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>';
const pitch=(step,octave,duration,extra='')=>`<note>${extra}<pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration><voice>1</voice><staff>1</staff></note>`;
const owned=xml(`<measure number="1">${attributes}<direction><sound tempo="72"/></direction>${pitch('E',4,12)}${pitch('G',4,12)}<backup><duration>24</duration></backup><note><rest/><duration>24</duration><staff>2</staff></note></measure>`);
function parse(path){return JSON.parse(execFileSync('pwsh',['-NoProfile','-NonInteractive','-File',join(root,'scripts/read-musicxml.ps1'),'-InputPath',path],{encoding:'utf8',windowsHide:true}));}

test('repeat expansion plays first and second endings once, without duplicating the first ending',()=>{
  const measures=[measure(0,[],{repeatStart:true}),measure(1,[],{endingStart:[1],endingEnd:true,repeatEnd:true}),measure(2,[],{endingStart:[2],endingEnd:true}),measure(3)];
  assert.deepEqual(unfoldMeasures(measures).map(m=>m.number),['0','1','0','2','3']);
  assert.throws(()=>unfoldMeasures([measure(0,[],{repeatStart:true}),measure(1,[],{repeatStart:true})]),/aninhadas/);
  assert.throws(()=>unfoldMeasures([measure(0,[],{repeatStart:true})]),/fechamento/);
});

test('onsets, written durations, rests and tuplet fractions survive adaptation independently',()=>{
  const result=adaptScore(score([measure(1,[note(64,0,.5),note(65,2,1/3)])]),job).arrangement;
  assert.equal(result.notes[0].durationBeats,.5);assert.equal(result.notes[1].beat,2);
  assert.ok(Math.abs(result.notes[1].durationBeats-1/3)<1e-8);assert.equal(result.beats,4);
});

test('chord reduction chooses the highest pitch before merging ties, not a lower chord note as a new attack',()=>{
  const input=score([measure(1,[note(67,0,1,{tieStart:true}),note(60,0,1)],{quarters:1}),measure(2,[note(67,0,1,{tieStop:true}),note(60,0,1)],{quarters:1})]);
  const result=adaptScore(input,job);
  assert.equal(result.arrangement.notes.length,1);assert.equal(result.arrangement.notes[0].midi,67);
  assert.equal(result.arrangement.notes[0].durationBeats,2);assert.equal(result.report.chordsReduced,2);assert.equal(result.report.tiesMerged,1);
});

test('guitar mapping preserves pitch class and assigns fingers from hand position',()=>{
  const input=[note(96),note(60,1),note(76,2),note(69,3)];
  const result=mapGuitar(input,{transpose:0,minMidi:48,maxMidi:76,maxFret:12});
  assert.equal(result.octaveFolds,2);
  for(const [index,n]of result.notes.entries()){
    assert.equal(n.midi,STRINGS[n.string]+n.fret);assert.equal(n.midi%12,input[index].midi%12);
    assert.equal(n.finger,n.fret===0?0:n.fret-n.position+1);assert.ok(n.finger>=0&&n.finger<=4);
  }
});

test('unsupported meter/tempo changes and jumps fail explicitly instead of flattening the score',()=>{
  const mixed=score([measure(1),measure(2,[],{beatsPerBar:3})]);assert.throws(()=>adaptScore(mixed,job),/compasso/);
  const tempos=score([measure(1)]);tempos.tempos.push({quarterBpm:90});assert.throws(()=>adaptScore(tempos,job),/andamento/);
  const jumps=score([measure(1)]);jumps.unsupported=['D.C.'];assert.throws(()=>adaptScore(jumps,job),/D.C./);
});

test('editorial corrections are explicit, source-bound and retain the original pitch in the audit',()=>{
  const input=score([measure(22,[note(62,.75,.25)])]);
  const result=adaptScore(input,{...job,corrections:[{measure:'22',atQuarter:.75,from:62,to:64,reason:'Reference edition'}]});
  assert.equal(result.report.editorialCorrections,1);assert.equal(result.arrangement.notes[0].sourceMidi,62);assert.equal(result.arrangement.notes[0].editedMidi,64);
  assert.equal(input.measures[0].notes[0].midi,62);
  assert.throws(()=>adaptScore(input,{...job,corrections:[{measure:'22',atQuarter:0,from:62,to:64,reason:'No match'}]}),/corresponde/);
});

test('complete Fur Elise covers every source measure, both repeats and the ending, with its own ID',async()=>{
  const imported=JSON.parse(await readFile(new URL('../content/imported/song-elise-completa.json',import.meta.url),'utf8'));
  const item=ARRANGEMENTS.find(a=>a.id==='song-elise-completa'),report=imported.report;
  assert.equal(report.sourceMeasures,106);assert.equal(report.playedMeasures,127);assert.equal(item.notes.length,551);
  const visits=new Map();for(const part of report.measureMap)visits.set(part.source,(visits.get(part.source)||0)+1);
  for(let index=0;index<=105;index++)assert.ok(visits.has(String(index)),'source measure '+index);
  assert.equal(visits.get('0'),2);assert.equal(visits.get('10'),2);assert.equal(visits.get('8'),1);assert.equal(visits.get('9'),1);assert.equal(visits.get('23'),1);assert.equal(visits.get('24'),1);
  assert.equal(item.notes.at(-1).sourceMeasure,'105');assert.equal(item.notes.at(-1).midi,57);assert.equal(report.editorialCorrections,5);
  assert.equal(item.beats,375);assert.equal(report.seconds,234.375);assert.equal(item.level,5);
  const session=createSession(item);assert.equal(session.countInBeats,2);assert.equal(session.endTime,377*60/96);
  const bytes=await readFile(new URL('../content/sources/fur-elise-openscore.musicxml',import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),imported.source.sha256);
});

test('native XML reader respects backup, staff selection and entity-safe text',integration,async()=>temporary(async folder=>{
  const file=join(folder,'owned.musicxml');await writeFile(file,owned);
  const parsed=parse(file);assert.equal(parsed.title,'Owned & Licensed');assert.equal(parsed.measures[0].notes.length,2);
  assert.equal(parsed.measures[0].notes[1].at,1);assert.equal(parsed.measures[0].quarters,2);assert.equal(parsed.tempos[0].quarterBpm,72);
}));

function zipStored(files){
  const crc=bytes=>{let value=0xffffffff;for(const byte of bytes){value^=byte;for(let bit=0;bit<8;bit++)value=(value>>>1)^((value&1)?0xedb88320:0);}return(value^0xffffffff)>>>0;};
  const local=[],central=[];let offset=0;
  for(const [name,text]of Object.entries(files)){
    const path=Buffer.from(name),data=Buffer.from(text),header=Buffer.alloc(30),directory=Buffer.alloc(46),sum=crc(data);
    header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt32LE(sum,14);header.writeUInt32LE(data.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(path.length,26);
    directory.writeUInt32LE(0x02014b50);directory.writeUInt16LE(20,4);directory.writeUInt16LE(20,6);directory.writeUInt32LE(sum,16);directory.writeUInt32LE(data.length,20);directory.writeUInt32LE(data.length,24);directory.writeUInt16LE(path.length,28);directory.writeUInt32LE(offset,42);
    local.push(header,path,data);central.push(directory,path);offset+=header.length+path.length+data.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,directory,end]);
}

test('MXL reader follows container.xml without extracting archive paths to the filesystem',integration,async()=>temporary(async folder=>{
  const file=join(folder,'owned.mxl');
  await writeFile(file,zipStored({'META-INF/container.xml':'<container><rootfiles><rootfile full-path="scores/main.musicxml"/></rootfiles></container>','scores/main.musicxml':owned}));
  assert.equal(parse(file).measures[0].notes.length,2);
}));

test('entity declarations are rejected without disclosing local file contents',integration,async()=>temporary(async folder=>{
  const file=join(folder,'entity.musicxml');await writeFile(file,'<!DOCTYPE score-partwise [<!ENTITY stolen SYSTEM "file:///C:/Windows/win.ini">]>'+owned.replace(/<\?xml[^>]+>/,''));
  const child=spawnSync('pwsh',['-NoProfile','-NonInteractive','-File',join(root,'scripts/read-musicxml.ps1'),'-InputPath',file],{encoding:'utf8',windowsHide:true});
  assert.notEqual(child.status,0);assert.doesNotMatch(child.stdout,/\[fonts\]|\[extensions\]/i);
}));

test('batch CLI imports two local files and activation is explicit and reproducible',integration,async()=>temporary(async folder=>{
  await writeFile(join(folder,'one.musicxml'),owned);await writeFile(join(folder,'two.musicxml'),owned.replace('Owned &amp; Licensed','Second work'));
  const jobs=[1,2].map(index=>({...job,id:'owned-'+index,songId:'work-'+index,file:index===1?'one.musicxml':'two.musicxml',sourceUrl:'https://example.org/owned-'+index,license:'CC0-1.0',attribution:'Original test score',reviewed:true}));
  const manifest=join(folder,'collection.json'),out=join(folder,'out'),catalog=join(folder,'catalog.mjs');await writeFile(manifest,JSON.stringify({version:1,jobs}));
  const args=[join(root,'scripts/import-musicxml.mjs'),'--manifest',manifest,'--out',out,'--catalog',catalog];
  execFileSync(process.execPath,args,{windowsHide:true});await assert.rejects(readFile(catalog),/ENOENT/);
  execFileSync(process.execPath,[...args,'--activate'],{windowsHide:true});
  const first=await readFile(catalog,'utf8');assert.match(first,/owned-1/);assert.match(first,/owned-2/);
  execFileSync(process.execPath,[...args,'--activate'],{windowsHide:true});assert.equal(await readFile(catalog,'utf8'),first);
}));

test('a failing file in a batch preserves the previous active catalog and reports each item',integration,async()=>temporary(async folder=>{
  await writeFile(join(folder,'good.musicxml'),owned);await writeFile(join(folder,'bad.musicxml'),'<invalid/>');
  const jobs=['good','bad'].map(name=>({...job,id:'owned-'+name,songId:'work-'+name,file:name+'.musicxml',sourceUrl:'https://example.org/'+name,license:'CC0-1.0',attribution:'Original test',reviewed:true}));
  const manifest=join(folder,'collection.json'),catalog=join(folder,'catalog.mjs'),out=join(folder,'out');await writeFile(manifest,JSON.stringify({version:1,jobs}));await writeFile(catalog,'preserved');
  const child=spawnSync(process.execPath,[join(root,'scripts/import-musicxml.mjs'),'--manifest',manifest,'--out',out,'--catalog',catalog,'--activate'],{encoding:'utf8',windowsHide:true});
  assert.notEqual(child.status,0);assert.equal(await readFile(catalog,'utf8'),'preserved');
  const report=JSON.parse(await readFile(join(out,'report.json'),'utf8'));assert.deepEqual(report.results.map(item=>item.ok),[true,false]);
}));

test('unreviewed imports cannot replace an active catalog',integration,async()=>temporary(async folder=>{
  await writeFile(join(folder,'owned.musicxml'),owned);const catalog=join(folder,'catalog.mjs'),manifest=join(folder,'collection.json');await writeFile(catalog,'preserved');
  await writeFile(manifest,JSON.stringify({version:1,jobs:[{...job,file:'owned.musicxml',sourceUrl:'https://example.org/owned',license:'CC0-1.0',attribution:'Original test',reviewed:false}]}));
  const child=spawnSync(process.execPath,[join(root,'scripts/import-musicxml.mjs'),'--manifest',manifest,'--out',join(folder,'out'),'--catalog',catalog,'--activate'],{windowsHide:true,encoding:'utf8'});
  assert.notEqual(child.status,0);assert.equal(await readFile(catalog,'utf8'),'preserved');
}));


test('invalid mapping ranges fail promptly instead of hanging the batch',()=>{
  for(const bounds of [{minMidi:Infinity,maxMidi:Infinity},{minMidi:NaN},{maxFret:2.5},{transpose:1000000}])assert.throws(()=>mapGuitar([note(64)],bounds),/inválida/);
});

test('duplicate staged arrangement IDs cannot replace an active catalog',integration,async()=>temporary(async folder=>{
  await writeFile(join(folder,'owned.musicxml'),owned);
  const manifest=join(folder,'collection.json'),out=join(folder,'out'),catalog=join(folder,'catalog.mjs');
  await writeFile(manifest,JSON.stringify({version:1,jobs:[{...job,file:'owned.musicxml',sourceUrl:'https://example.org/owned',license:'CC0-1.0',attribution:'Original test',reviewed:true}]}));
  const args=[join(root,'scripts/import-musicxml.mjs'),'--manifest',manifest,'--out',out,'--catalog',catalog];
  execFileSync(process.execPath,args,{windowsHide:true});
  await writeFile(join(out,'duplicate.json'),await readFile(join(out,job.id+'.json')));await writeFile(catalog,'preserved');
  const child=spawnSync(process.execPath,[...args,'--activate'],{windowsHide:true,encoding:'utf8'});
  assert.notEqual(child.status,0);assert.match(child.stderr,/duplicado/);assert.equal(await readFile(catalog,'utf8'),'preserved');
}));

test('imported text with replacement tokens and script tags survives the standalone build safely',async()=>temporary(async folder=>{
  await cp(join(root,'src'),join(folder,'src'),{recursive:true});
  await cp(join(root,'assets'),join(folder,'assets'),{recursive:true});await mkdir(join(folder,'scripts'));
  await writeFile(join(folder,'scripts/build.mjs'),await readFile(join(root,'scripts/build.mjs')));
  const catalog=join(folder,'src/imported-repertoire.mjs');
  const payload="External $& $"+String.fromCharCode(96)+" $' </script><img src=x onerror=alert(1)>";
  await writeFile(catalog,(await readFile(catalog,'utf8')).replace('"title":"Für Elise"',()=> '"title":'+JSON.stringify(payload)));
  execFileSync(process.execPath,[join(folder,'scripts/build.mjs')],{windowsHide:true});
  const html=await readFile(join(folder,'dist/index.html'),'utf8'),inline=html.match(/<script id="corda-app">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(inline);new Script(inline);assert.ok(inline.includes("External $&"));assert.equal((html.match(/<script\b/g)||[]).length,1);
  assert.ok(inline.includes('<\\/script><img'));assert.doesNotMatch(html,/<\/script><img/);
}));

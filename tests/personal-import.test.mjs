import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {deflateRawSync} from 'node:zlib';
import {inspectMusicXML,readMusicXML,readScoreFile,unpackMXL,IMPORT_LIMITS} from '../src/score-reader.mjs';
import {createPersonalEntry,personalBackup,validatePersonalLibrary,mergePersonalEntries,readPersonalBackup,personalCatalog,PERSONAL_STORE} from '../src/personal-library.mjs';
import {startApp} from './helpers/app-harness.mjs';
import {adaptScore} from '../src/score-adapter.mjs';
const xml=await readFile(new URL('./fixtures/personal-exercise.musicxml',import.meta.url),'utf8');
const file=(name,text)=>({name,size:Buffer.byteLength(text),text:async()=>text,arrayBuffer:async()=>Uint8Array.from(Buffer.from(text)).buffer});
const entry=await createPersonalEntry(readMusicXML(xml),{title:'Minha música',level:2,bpm:72,fileName:'personal-exercise.musicxml'});
const walk=node=>[node,...(node.children||[]).filter(child=>typeof child!=='string').flatMap(walk)];
function appWithImport(options={}){const app=startApp('http:',options);Object.assign(app.sandbox,{crypto:webcrypto,TextEncoder,TextDecoder,structuredClone,Blob,DecompressionStream});app.navigate('songs');return app;}
async function choose(app,files){const input=app.elements.get('music-files');input.files=files;await input.onchange();}
const activeElements=app=>id=>app.document.getElementById(id);

test('browser reader keeps real onsets, rests, holds, metadata and explicit part selection',async()=>{
  const meta=inspectMusicXML(xml);assert.equal(meta.title,'Meu primeiro exercício');assert.deepEqual(meta.parts.map(part=>part.id),['P1','P2']);
  const score=readMusicXML(xml);assert.deepEqual(score.measures[0].notes.map(note=>[note.midi,note.at,note.duration]),[[64,0,1],[65,1,.5],[67,2,2]]);assert.equal(score.measures[0].quarters,4);assert.equal(score.tempos[0].quarterBpm,72);
  const other=readMusicXML(xml,{partId:'P2'});assert.equal(other.measures[0].notes[0].midi,48);assert.equal(other.measures[0].beatsPerBar,3);assert.throws(()=>readMusicXML(xml,{partId:'missing'}),/Parte/);
  assert.equal(await readScoreFile(file('owned.musicxml',xml)),xml);await assert.rejects(readScoreFile(file('recording.mp3','noise')),/PDF, MP3/);
});
test('browser reader recognizes namespaces and common external DOCTYPE without resolving it; rejects entities and broken XML',()=>{
  const namespaced=xml.replace('<score-partwise version="4.0">','<!DOCTYPE score-partwise PUBLIC "MusicXML" "https://example.invalid/never-fetch"><score-partwise xmlns="http://www.musicxml.org/ns/musicxml" version="4.0">');assert.equal(readMusicXML(namespaced).measures.length,2);
  for(const text of ['<!DOCTYPE score-partwise [<!ENTITY x SYSTEM "file:///secret">]>'+xml,xml.replace('</note>','</other>'),'<score-timewise/>',xml.replace('<duration>4</duration>','<duration>-4</duration>')])assert.throws(()=>readMusicXML(text));
  assert.throws(()=>readMusicXML(' '.repeat(IMPORT_LIMITS.xmlBytes+1)),/8 MiB/);
});
test('browser adaptation preserves tuplets, tie chains and simple repeats and refuses unsupported tempo changes',async()=>{
  const tied=xml.replace('<duration>4</duration><staff>1</staff>','<duration>4</duration><tie type="start"/><staff>1</staff>').replace('<step>F</step>','<step>E</step>').replace('<duration>2</duration><staff>1</staff>','<duration>2</duration><tie type="stop"/><staff>1</staff>');
  const adapted=await createPersonalEntry(readMusicXML(tied),{title:'Tied',level:2});assert.equal(adapted.notes[0].durationBeats,1.5);assert.equal(adapted.report.tiesMerged,1);
  const repeated=xml.replace('<measure number="1">','<measure number="1"><barline><repeat direction="forward"/></barline>').replace('</part>','<measure number="3"><note><rest/><duration>16</duration></note><barline><repeat direction="backward"/></barline></measure></part>');
  assert.equal((await createPersonalEntry(readMusicXML(repeated),{title:'Repeat',level:2})).notes.length,10);
  const changed=xml.replace('<measure number="2">','<measure number="2"><direction><sound tempo="90"/></direction>');await assert.rejects(createPersonalEntry(readMusicXML(changed),{title:'Changed',level:2}),/andamento/);
  const tuplet=readMusicXML(xml.replace('<duration>2</duration>','<duration>1</duration>'));assert.equal(tuplet.measures[0].notes[1].duration,.25);
});

function mxl(files,compressed=false){
  const crc=bytes=>{let value=0xffffffff;for(const byte of bytes){value^=byte;for(let i=0;i<8;i++)value=value>>>1^((value&1)?0xedb88320:0);}return(value^0xffffffff)>>>0;};
  const local=[],central=[];let offset=0;
  for(const [name,text]of Object.entries(files)){const path=Buffer.from(name),raw=Buffer.from(text),data=compressed?deflateRawSync(raw):raw,header=Buffer.alloc(30),directory=Buffer.alloc(46),sum=crc(raw),method=compressed?8:0;
    header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(method,8);header.writeUInt32LE(sum,14);header.writeUInt32LE(data.length,18);header.writeUInt32LE(raw.length,22);header.writeUInt16LE(path.length,26);
    directory.writeUInt32LE(0x02014b50);directory.writeUInt16LE(20,4);directory.writeUInt16LE(20,6);directory.writeUInt16LE(method,10);directory.writeUInt32LE(sum,16);directory.writeUInt32LE(data.length,20);directory.writeUInt32LE(raw.length,24);directory.writeUInt16LE(path.length,28);directory.writeUInt32LE(offset,42);
    local.push(header,path,data);central.push(directory,path);offset+=header.length+path.length+data.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);return new Uint8Array(Buffer.concat([...local,directory,end]));
}
const container='<container><rootfiles><rootfile full-path="scores/score.musicxml" media-type="application/vnd.recordare.musicxml+xml"/></rootfiles></container>';
test('stored and deflated MXL use the declared rootfile and reject paths, corrupt CRC and expansion bombs',async()=>{
  for(const compressed of [false,true])assert.equal(await unpackMXL(mxl({'META-INF/container.xml':container,'scores/score.musicxml':xml},compressed)),xml);
  await assert.rejects(unpackMXL(mxl({'META-INF/container.xml':container,'../unsafe':xml})),/Caminho/);
  const bad=mxl({'META-INF/container.xml':container,'scores/score.musicxml':xml});bad[30+'META-INF/container.xml'.length]^=1;await assert.rejects(unpackMXL(bad),/corrompido/);
  const bomb=mxl({'META-INF/container.xml':container,'scores/score.musicxml':xml},true);for(let i=0;i<bomb.length-46;i++)if(new DataView(bomb.buffer).getUint32(i,true)===0x02014b50){new DataView(bomb.buffer).setUint32(i+24,100000000,true);break;}await assert.rejects(unpackMXL(bomb),/limite/);
});
test('personal IDs are stable across exports and metadata changes; backups are validated and merge is atomic',async()=>{
  const again=await createPersonalEntry(readMusicXML(xml),{title:'New title',level:5,bpm:72});assert.equal(again.id,entry.id);
  const backup=personalBackup([entry]);assert.equal(validatePersonalLibrary(backup)[0].id,entry.id);assert.equal((await readPersonalBackup(backup))[0].id,entry.id);assert.equal(mergePersonalEntries([entry],[again]).added,0);
  assert.throws(()=>validatePersonalLibrary({...backup,entries:[{...entry,id:'primeiro-pulso'}]}),/Identificador/);
  for(const mutation of [{...entry,bpm:Infinity},{...entry,notes:[{...entry.notes[0],midi:99}]},{...entry,notes:[entry.notes[0],entry.notes[0]]}])assert.throws(()=>validatePersonalLibrary({...backup,entries:[mutation]}));
  const before=JSON.stringify(backup);assert.throws(()=>mergePersonalEntries([entry],[{...entry,id:'bad'}]));assert.equal(JSON.stringify(backup),before);
});
test('the in-app file picker stages before saving, persists across boot, and prevents duplicate cards in HTTP and file mode',async()=>{
  let saved;const app=appWithImport({setItem:(key,value)=>{if(key===PERSONAL_STORE)saved=JSON.parse(value);}}),get=activeElements(app);
  await choose(app,[file('mine.musicxml',xml)]);assert.equal(get('music-import-save').hidden,false);assert.equal(saved,undefined);assert.match(get('music-import-summary').textContent,/5 notas/);await get('music-import-save').click();assert.equal(saved.entries.length,1);
  assert.equal(walk(get('songs-grid')).filter(node=>node.dataset.action==='practice'&&node.dataset.arrangement?.startsWith('user-')).length,1);
  await choose(app,[file('same.musicxml',xml)]);await get('music-import-save').click();assert.equal(saved.entries.length,1);assert.match(get('music-import-status').textContent,/1 já estava/);
  for(const protocol of ['http:','file:']){const reboot=startApp(protocol,{library:saved});reboot.navigate('songs');assert.deepEqual(reboot.errors,[]);assert.ok(walk(reboot.elements.get('songs-grid')).some(node=>node.dataset.arrangement===saved.entries[0].id));}
});
test('drop handler and backup restoration share validation, with clear errors and no replacement on quota failure',async()=>{
  const app=appWithImport({setItem:()=>{throw Error('quota');}}),get=activeElements(app);let prevented=false;
  await get('music-dropzone').listeners.drop({preventDefault(){prevented=true;},dataTransfer:{files:[file('backup.json',JSON.stringify(personalBackup([entry])))]}});assert.equal(prevented,true);assert.equal(get('music-import-save').hidden,false);
  await get('music-import-save').click();assert.match(get('music-import-status').textContent,/Nenhuma música foi adicionada/);assert.ok(!walk(get('songs-grid')).some(node=>node.dataset.arrangement===entry.id));
  await choose(app,[file('broken.xml','<broken>')]);assert.equal(get('music-import-save').hidden,true);assert.equal(get('music-import-status').dataset.state,'error');
});
test('personal exercises use the existing practice engine and save their own progress IDs; preview never captures',async()=>{
  const writes=[],app=appWithImport({library:personalBackup([entry]),setItem:(key,value)=>writes.push([key,JSON.parse(value)])});
  const grid=app.elements.get('songs-grid');walk(grid).find(node=>node.dataset.arrangement===entry.id&&node.dataset.action==='practice').click();assert.match(app.elements.get('drill-title').textContent,/Minha música/);
  await app.elements.get('play-button').click();app.context.currentTime=200;[...app.frames.values()].at(-1)();assert.ok(writes.find(([key])=>key==='cordalivre.progress.v1')[1].drills[entry.id]);
  const preview=appWithImport({library:personalBackup([entry])});await walk(preview.elements.get('songs-grid')).find(node=>node.dataset.arrangement===entry.id&&node.dataset.action==='listen').click();assert.equal(preview.requests.length,0);assert.equal(preview.elements.get('play-button').disabled,true);assert.deepEqual(preview.errors,[]);preview.elements.get('pause-button').click();
});
test('the browser reader reproduces every note and duration of the existing complete Für Elise when given the same editorial job',async()=>{
  const source=await readFile(new URL('../content/sources/fur-elise-openscore.musicxml',import.meta.url),'utf8'),job=JSON.parse(await readFile(new URL('../content/collection.json',import.meta.url),'utf8')).jobs[0];
  const expected=JSON.parse(await readFile(new URL('../content/imported/song-elise-completa.json',import.meta.url),'utf8'));
  const actual=adaptScore(readMusicXML(source,{partId:job.part,staff:job.staff}),job);assert.deepEqual(actual.arrangement.notes,expected.arrangement.notes);assert.equal(actual.arrangement.beats,expected.arrangement.beats);assert.equal(actual.report.playedMeasures,127);
});
test('a new guitar position previews using a local recording at the correct playback rate without microphone or oscillators',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../assets/steel-guitar/manifest.json',import.meta.url),'utf8'));let target;
  for(let string=0;string<6&&!target;string++)for(let fret=1;fret<=12;fret++)if(!manifest.samples.some(sample=>sample.string===string&&sample.fret===fret)){target={string,fret,finger:1,midi:[64,59,55,50,45,40][string]+fret,beat:0,durationBeats:1};break;}
  assert.ok(target);const custom={...entry,notes:[target],beats:4},app=appWithImport({library:personalBackup([custom])});
  await walk(app.elements.get('songs-grid')).find(node=>node.dataset.arrangement===custom.id&&node.dataset.action==='listen').click();app.context.currentTime=.16+4*60/custom.bpm-.04;for(const callback of app.intervals.values())callback();
  const sample=manifest.samples.reduce((best,item)=>!best||Math.abs(item.midi-target.midi)+(item.string===target.string?0:1.5)<Math.abs(best.midi-target.midi)+(best.string===target.string?0:1.5)?item:best,null),sound=app.context.bufferSources[0];
  assert.ok(sound);assert.equal(sound.buffer.encodedLength,sample.bytes);assert.equal(sound.playbackRate.value,2**((target.midi-sample.midi)/12));assert.equal(app.requests.length,0);assert.equal(app.context.oscillators.length,0);app.elements.get('pause-button').click();
});
test('a multi-file selection is reviewed one at a time, with a downloadable, restorable compact backup',async()=>{
  let saved,download;const app=appWithImport({setItem:(key,value)=>{if(key===PERSONAL_STORE)saved=JSON.parse(value);}}),get=activeElements(app);
  app.sandbox.URL={createObjectURL:blob=>(download=blob,'blob:test'),revokeObjectURL(){}};
  await choose(app,[file('one.xml',xml),file('two.xml',xml.replace('<step>E</step>','<step>D</step>').replace('Meu primeiro exercício','Meu segundo exercício'))]);
  await get('music-import-save').click();assert.equal(saved.entries.length,1);assert.equal(get('music-import-save').hidden,false);assert.match(get('music-import-status').textContent,/two.xml/);
  await get('music-import-save').click();assert.equal(saved.entries.length,2);get('music-library-export').click();const backup=JSON.parse(await download.text());assert.equal(validatePersonalLibrary(backup).length,2);assert.ok(download.size<IMPORT_LIMITS.fileBytes);
});
test('cancelling an asynchronous save cannot accidentally commit a replacement file selection',async()=>{
  const writes=[],app=appWithImport({setItem:(key,value)=>{if(key===PERSONAL_STORE)writes.push(value);}}),get=activeElements(app);await choose(app,[file('one.xml',xml)]);
  let resolve;app.sandbox.crypto={subtle:{digest:()=>new Promise(done=>resolve=done)}};
  const pending=get('music-import-save').click();await app.flush();get('music-import-cancel').click();app.sandbox.crypto=webcrypto;
  await choose(app,[file('two.xml',xml.replace('<step>E</step>','<step>D</step>'))]);resolve(new Uint8Array(32).buffer);await pending;
  assert.equal(writes.length,0);assert.equal(get('music-import-save').hidden,false);await get('music-import-save').click();assert.equal(writes.length,1);
});
test('UTF-16 MusicXML exported on Windows decodes without changing its pitches or timing',async()=>{
  const bytes=Buffer.concat([Buffer.from([255,254]),Buffer.from(xml.replace('UTF-8','UTF-16'),'utf16le')]),file={name:'windows.musicxml',size:bytes.length,arrayBuffer:async()=>Uint8Array.from(bytes).buffer};
  assert.deepEqual(readMusicXML(await readScoreFile(file)).measures,readMusicXML(xml).measures);
});

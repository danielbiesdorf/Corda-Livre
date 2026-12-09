import test from 'node:test';
import assert from 'node:assert/strict';
import {DRILLS,STRINGS,createSession,measureAt,sanitizeProgress} from '../src/music.mjs';
import {SONGS,ARRANGEMENTS,ACTIVITIES,starsFor,filterSongs} from '../src/repertoire.mjs';
import {startApp} from './helpers/app-harness.mjs';
import {readFile} from 'node:fs/promises';
const manifest=JSON.parse(await readFile(new URL('../assets/steel-guitar/manifest.json',import.meta.url),'utf8'));
function walk(node){return [node,...(node.children||[]).filter(child=>typeof child==='object').flatMap(walk)];}
function action(app,id,type){return walk(app.elements.get('songs-grid')).find(node=>node.dataset?.arrangement===id&&node.dataset.action===type);}

test('catalog has stable separate arrangement IDs, real note durations and no simultaneous targets',()=>{
  assert.equal(SONGS.length,3);assert.equal(ARRANGEMENTS.length,7);
  assert.equal(new Set(ACTIVITIES.map(item=>item.id)).size,ACTIVITIES.length);
  for(const activity of ARRANGEMENTS){
    assert.ok(SONGS.some(song=>song.id===activity.songId));assert.ok(activity.level>=1);
    for(const [index,note]of activity.notes.entries()){
      assert.equal(note.midi,STRINGS[note.string]+note.fret);assert.ok(note.durationBeats>0);
      assert.ok(note.beat+note.durationBeats<=activity.beats+1e-8);
      if(index){const previous=activity.notes[index-1];assert.ok(note.beat>previous.beat);assert.ok(previous.beat+previous.durationBeats<=note.beat+1e-8);}
    }
  }
});

test('Twinkle retains 42 melody notes, twelve bars and the final two-beat hold',()=>{
  const item=ARRANGEMENTS.find(a=>a.id==='song-estrelinha-melodia');
  assert.equal(item.notes.length,42);assert.equal(item.beats,48);
  assert.deepEqual(item.notes.slice(0,7).map(n=>n.midi),[60,60,67,67,69,69,67]);
  assert.deepEqual(item.notes.slice(0,7).map(n=>n.durationBeats),[1,1,1,1,1,1,2]);
  assert.equal(item.notes.at(-1).durationBeats,2);
  const session=createSession(item);assert.equal(session.endTime,52*60/72);
  assert.equal(session.endTime,session.notes.at(-1).time+2*session.beatSeconds);
});

test('Fur Elise has sixteenths, explicit rests and a pickup before a correctly aligned 3/8 bar',()=>{
  const item=ARRANGEMENTS.find(a=>a.id==='song-elise-tema'),session=createSession(item);
  assert.equal(item.notes.length,35);assert.equal(item.beats,24);
  assert.deepEqual(item.notes.slice(0,9).map(n=>n.midi),[64,63,64,63,64,59,62,60,57]);
  assert.equal(session.countInBeats,2);assert.equal(session.beatsPerBar,3);assert.equal(session.beatUnit,8);
  assert.equal(measureAt(session,2).pulse,3);assert.equal(measureAt(session,3).boundary,true);assert.equal(measureAt(session,3).number,1);
  assert.equal(measureAt(session,4).pulse,2);assert.equal(measureAt(session,5).pulse,3);
  assert.equal(measureAt(session,6).number,2);
  const gap=item.notes.findIndex((n,i)=>item.notes[i+1]?.beat>n.beat+n.durationBeats);
  assert.ok(gap>=0);assert.equal(item.notes[gap+1].beat-(item.notes[gap].beat+item.notes[gap].durationBeats),.5);
});

test('Ode to Joy preserves dotted long-short endings and bass arrangements leave real gaps',()=>{
  const melody=ARRANGEMENTS.find(a=>a.id==='song-alegria-melodia');
  assert.equal(melody.beats,32);assert.deepEqual(melody.notes.slice(12,15).map(n=>n.durationBeats),[1.5,.5,2]);
  const bass=ARRANGEMENTS.find(a=>a.id==='song-alegria-baixos');assert.ok(bass.notes.length>melody.notes.length);
  for(const note of melody.notes)assert.ok(bass.notes.some(candidate=>candidate.beat===note.beat&&candidate.midi===note.midi));
  assert.ok(bass.notes.some((note,index)=>bass.notes[index+1]?.beat>note.beat+note.durationBeats));
});

test('difficulty, star thresholds and accent-insensitive search have independent meanings',()=>{
  assert.deepEqual([0,59.9,60,79.9,80,94.9,95,100].map(starsFor),[0,0,1,1,2,2,3,3]);
  assert.equal(filterSongs('fur elisa')[0].id,'fur-elise');assert.equal(filterSongs('BEETHOVEN').length,2);
  assert.equal(filterSongs('',1).length,2);assert.equal(filterSongs('elise',1).length,0);
  assert.equal(filterSongs('ausente').length,0);
});

test('old backups stay valid and catalog-aware imports preserve each song arrangement independently',()=>{
  const backup={version:1,drills:{'primeiro-pulso':{accuracy:80,score:900,plays:1,speed:1},'song-elise-tema':{accuracy:96,score:3500,plays:2,speed:.5},'song-elise-motivo':{accuracy:65,score:700,plays:1,speed:1},unknown:{accuracy:100}},dates:[],seconds:15,xp:400};
  const saved=sanitizeProgress(backup,ACTIVITIES);assert.equal(saved.drills['song-elise-tema'].accuracy,96);assert.equal(saved.drills['song-elise-motivo'].accuracy,65);assert.equal(saved.drills.unknown,undefined);
  assert.equal(saved.drills['primeiro-pulso'].score,900);assert.equal(saved.xp,400);
  assert.equal(sanitizeProgress(backup).drills['song-elise-tema'],undefined);
});

test('music navigation, filtering and practice buttons are wired in HTTP and standalone boots',()=>{
  for(const protocol of ['file:','http:']){
    const app=startApp(protocol);assert.deepEqual(app.errors,[]);app.navigate('songs');
    assert.equal(app.elements.get('view-songs').hidden,false);assert.equal(app.elements.get('view-learn').hidden,true);
    assert.equal(app.elements.get('songs-grid').children.length,3);
    const search=app.elements.get('songs-search');search.value='elise';search.oninput();assert.equal(app.elements.get('songs-grid').children.length,1);
    action(app,'song-elise-tema','practice').click();assert.equal(app.elements.get('drill-title').textContent,'Für Elise · Tema inicial · melodia');
    assert.equal(app.elements.get('result-retry').textContent,'Repetir arranjo');assert.equal(app.elements.get('practice-back').textContent,'‹ Voltar às músicas');assert.equal(app.requests.length,0);
    app.elements.get('practice-back').click();assert.equal(app.elements.get('view-songs').hidden,false);
  }
});

test('every arrangement previews exact recorded notes with count-in and duration at slow and fast speeds',async()=>{
  for(const item of ARRANGEMENTS)for(const speed of [.5,1.5]){
    const app=startApp('http:');app.navigate('songs');action(app,item.id,'practice').click();
    const toggle=app.elements.get('note-preview');toggle.checked=true;toggle.onchange();app.elements.get('speed').value=String(speed);app.elements.get('metronome').checked=false;
    await app.elements.get('play-button').click();const session=createSession(item,speed);
    for(const [index,note]of session.notes.entries()){
      app.context.currentTime=.16+note.time-.04;for(const callback of app.intervals.values())callback();
      const sound=app.context.bufferSources[index];assert.ok(sound,item.id+' note '+index);
      const sample=manifest.samples.find(sample=>sample.string===note.string&&sample.fret===note.fret);
      assert.equal(sound.buffer.encodedLength,sample.bytes);assert.ok(Math.abs(sound.startedAt-(.16+note.time))<1e-8);
      assert.ok(Math.abs(sound.stops[0]-sound.startedAt-note.durationBeats*session.beatSeconds)<1e-8);
    }
    assert.equal(app.context.bufferSources.length,session.notes.length);assert.equal(app.requests.length,0);
  }
});

test('listen actions never save scores and the final note is not cut before its full duration',async()=>{
  const app=startApp('http:'),writes=[];app.sandbox.localStorage.setItem=(...args)=>writes.push(args);app.navigate('songs');app.elements.get('metronome').checked=false;
  await action(app,'song-estrelinha-melodia','listen').click();const session=createSession(ARRANGEMENTS[0]);
  app.context.currentTime=.16+session.notes.at(-1).time+1.5*session.beatSeconds;[...app.frames.values()].at(-1)();
  assert.notEqual(app.elements.get('result-dialog').open,true);
  app.context.currentTime=.16+session.endTime+.5;[...app.frames.values()].at(-1)();
  assert.equal(app.elements.get('result-dialog').open,true);assert.deepEqual(writes,[]);
  app.elements.get('result-close').click();assert.equal(app.elements.get('view-songs').hidden,false);
});

test('real-practice controller saves song ID, while preview and exploration remain unscored',async()=>{
  const app=startApp('http:'),writes=[];app.sandbox.localStorage.setItem=(key,value)=>writes.push(JSON.parse(value));
  app.navigate('songs');action(app,'song-elise-motivo','practice').click();await app.elements.get('play-button').click();
  app.context.currentTime=20;[...app.frames.values()].at(-1)();
  assert.match(app.elements.get('result-content').innerHTML,/ARRANJO CONCLUÍDO/);assert.equal(writes.length,1);assert.equal(writes[0].drills['song-elise-motivo'].plays,1);
  assert.equal(writes[0].drills['song-elise-motivo'].accuracy,0);assert.equal(writes[0].drills['primeiro-pulso'],undefined);
  assert.equal(app.elements.get('result-next').disabled,false);app.elements.get('result-next').click();
  assert.equal(app.elements.get('drill-title').textContent,'Für Elise · Tema inicial · melodia');
});

test('imported arrangement records render stars and points without inflating repeated backups',async()=>{
  const app=startApp('http:'),writes=[];app.sandbox.localStorage.setItem=(key,value)=>writes.push(JSON.parse(value));
  const file={size:500,text:async()=>JSON.stringify({version:1,drills:{'song-elise-tema':{accuracy:96,score:3456,plays:2,speed:.5}},dates:[],xp:300,seconds:60})};
  const event={target:{files:[file],value:'backup'}};
  await app.elements.get('import-progress').onchange(event);await app.elements.get('import-progress').onchange(event);
  assert.equal(writes.at(-1).xp,300);assert.equal(writes.at(-1).drills['song-elise-tema'].plays,2);
  const row=walk(app.elements.get('songs-grid')).find(node=>node.textContent==='3.456 pts · placar anterior · 96% · 50% da velocidade');assert.ok(row);
  assert.ok(walk(app.elements.get('songs-grid')).some(node=>node.attributes['aria-label']==='3 de 3 estrelas'));
});


test('complete-piece practice starts slower while catalog listening uses the study arrangement tempo',async()=>{
  const app=startApp('http:');app.navigate('songs');
  action(app,'song-elise-completa','practice').click();
  assert.equal(app.elements.get('speed').value,'0.65');assert.equal(app.elements.get('bpm-value').textContent,62);
  assert.equal(app.elements.get('note-preview').checked,false);assert.equal(app.requests.length,0);
  app.elements.get('practice-back').click();await action(app,'song-elise-completa','listen').click();
  assert.equal(app.elements.get('speed').value,'1');assert.equal(app.elements.get('bpm-value').textContent,96);
  assert.equal(app.elements.get('note-preview').checked,true);assert.equal(app.requests.length,0);
});

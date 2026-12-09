import test from 'node:test';
import assert from 'node:assert/strict';
import {DRILLS} from '../src/music.mjs';
import {readFile} from 'node:fs/promises';
const manifest=JSON.parse(await readFile(new URL('../assets/steel-guitar/manifest.json',import.meta.url),'utf8'));
import {startApp,fakeContext,fakeStream,deferred} from './helpers/app-harness.mjs';

function openPreview(options={},id='primeiro-pulso',speed=1) {
  const app=startApp('http:',options),drill=DRILLS.find(d=>d.id===id);
  const card=app.elements.get('chapters').children.flatMap(section=>section.children).find(button=>button.innerHTML?.includes(drill.title));
  assert.ok(card);card.click();
  const toggle=app.elements.get('note-preview');assert.ok(toggle);
  toggle.checked=true;toggle.onchange();
  app.elements.get('metronome').checked=false;app.elements.get('speed').value=String(speed);
  app.schedule=()=>[...app.intervals.values()].forEach(callback=>callback());
  app.frame=()=>[...app.frames.values()].at(-1)?.();
  app.toggle=toggle;return app;
}

test('preview control boots in both file and HTTP mode and is off by default',()=>{
  for(const protocol of ['file:','http:']){
    const app=startApp(protocol);assert.deepEqual(app.errors,[]);
    assert.equal(app.document.documentElement.dataset.appReady,'true');
    assert.equal(app.elements.get('note-preview').type,'checkbox');
    assert.notEqual(app.elements.get('note-preview').checked,true);assert.equal(app.requests.length,0);
  }
});

test('all preview notes use their exact recorded string/fret, audio-clock attacks and scaled durations exactly once',async()=>{
  for(const drill of DRILLS)for(const speed of [.5,1,1.5]){
    const app=openPreview({},drill.id,speed),context=app.context,beatSeconds=60/(drill.bpm*speed);
    await app.elements.get('play-button').click();
    assert.equal(app.requests.length,0);assert.equal(context.bufferSources.length,0,'no notes during preparation');
    for(const [index,note]of drill.notes.entries()){
      const when=.16+(note.beat+4)*beatSeconds;
      context.currentTime=when-.04;app.schedule();app.schedule();
      assert.equal(context.bufferSources.length,index+1,drill.id+' schedules each attack once');
      const sound=context.bufferSources[index];
      const asset=manifest.samples.find(sample=>sample.string===note.string&&sample.fret===note.fret);
      assert.equal(asset.midi,note.midi);assert.equal(sound.buffer.encodedLength,asset.bytes);
      assert.ok(Math.abs(sound.startedAt-when)<1e-9);
      const duration=note.durationBeats*beatSeconds;
      assert.ok(Math.abs(sound.stops[0]-(when+duration))<1e-9);
    }
    app.elements.get('pause-button').click();
  }
});

test('preview can keep metronome pulses separate from the expected guitar notes',async()=>{
  const app=openPreview();app.elements.get('metronome').checked=true;
  await app.elements.get('play-button').click();
  app.context.currentTime=.1;app.schedule();
  assert.equal(app.context.oscillators.length,1);
  assert.equal(app.context.oscillators[0].type,'sine');
  assert.equal(app.context.oscillators[0].frequency.value,1900);
  app.context.currentTime=4.12;app.schedule();
  assert.equal(app.context.bufferSources.length,1);
});

test('pausing cancels queued sounds and resuming preserves position without replaying an old attack',async()=>{
  const app=openPreview({},'cordas-agudas');await app.elements.get('play-button').click();
  app.context.currentTime=4.12;app.schedule();const first=app.context.bufferSources[0];
  app.context.currentTime=4.5;app.elements.get('pause-button').click();
  assert.ok(first.stops.includes(undefined));assert.equal(app.intervals.size,0);
  app.context.currentTime=50;await app.elements.get('play-button').click();
  assert.equal(app.context.bufferSources.length,1);
  app.context.currentTime=50.62;app.schedule();
  assert.equal(app.context.bufferSources.length,2);
  assert.equal(app.context.bufferSources[1].buffer.encodedLength,manifest.samples.find(sample=>sample.string===1&&sample.fret===0).bytes);
  assert.ok(Math.abs(app.context.bufferSources[1].startedAt-50.66)<1e-9);
  assert.equal(app.requests.length,0);
});

test('a delayed scheduler skips old notes instead of playing a burst',async()=>{
  const app=openPreview();await app.elements.get('play-button').click();
  app.context.currentTime=5.12;app.schedule();
  assert.equal(app.context.bufferSources.length,1);
  assert.equal(app.context.bufferSources[0].startedAt,5.16);
  app.context.currentTime=100;app.schedule();assert.equal(app.context.bufferSources.length,1);
});

test('preview completion neither judges missed notes nor writes points or progress',async()=>{
  const app=openPreview(),writes=[];
  app.sandbox.localStorage.setItem=(key,value)=>writes.push([key,value]);
  await app.elements.get('play-button').click();
  app.context.currentTime=4.2;app.frame();
  app.elements.get('virtual-pick').click();
  assert.equal(app.elements.get('game-score').textContent,'—');
  app.context.currentTime=20;app.frame();
  assert.deepEqual(writes,[]);assert.equal(app.requests.length,0);
  const result=app.elements.get('result-content').innerHTML;
  assert.match(result,/PRÉVIA CONCLUÍDA/);assert.doesNotMatch(result,/notas acertadas|perfeitos|melhor combo|result-score/);
  assert.equal(app.elements.get('result-dialog').open,true);
});

test('switching from a pending microphone request to preview releases a late permission result',async()=>{
  const permission=deferred(),capture=fakeStream(),app=startApp('http:',{getUserMedia:()=>permission.promise});
  app.elements.get('continue-button').click();
  const oldStart=app.elements.get('play-button').click();await app.flush();
  const toggle=app.elements.get('note-preview');toggle.checked=true;toggle.onchange();
  app.elements.get('metronome').checked=false;
  await app.elements.get('play-button').click();permission.resolve(capture);await oldStart;
  assert.equal(capture.track.readyState,'ended');assert.equal(app.requests.length,1);
  assert.equal(app.elements.get('practice-mode-label').textContent,'Prévia sonora · sem XP');
  assert.equal(app.elements.get('play-button').textContent,'Em andamento');assert.equal(app.intervals.size,1);
});

test('leaving preview stops playback and restores ordinary microphone practice',async()=>{
  const app=openPreview();await app.elements.get('play-button').click();
  app.context.currentTime=4.12;app.schedule();const sound=app.context.bufferSources[0];
  app.toggle.checked=false;app.toggle.onchange();
  assert.ok(sound.stops.includes(undefined));assert.equal(app.intervals.size,0);
  assert.equal(app.elements.get('practice-mode-label').textContent,'Prática com microfone');
  await app.elements.get('play-button').click();assert.equal(app.requests.length,1);
});

test('hiding the tab cancels preview sounds and requires explicit resume',async()=>{
  const app=openPreview();await app.elements.get('play-button').click();
  app.context.currentTime=4.12;app.schedule();app.hidden(true);
  assert.ok(app.context.bufferSources[0].stops.includes(undefined));
  assert.equal(app.intervals.size,0);assert.equal(app.elements.get('play-button').textContent,'▶ Continuar');
});

test('an audio output failure pauses preview and shows a useful recovery message',async()=>{
  const app=openPreview({context:fakeContext({bufferError:new Error('output unavailable')})});
  await app.elements.get('play-button').click();app.context.currentTime=4.12;
  assert.doesNotThrow(()=>app.schedule());
  assert.equal(app.intervals.size,0);assert.match(app.elements.get('toast').textContent,/Não foi possível tocar o áudio/);
  assert.equal(app.elements.get('play-button').disabled,false);
});

test('preview exits preparation even if rendering skips the exact first-attack frame',async()=>{
  const app=openPreview();await app.elements.get('play-button').click();
  app.context.currentTime=3.5;app.frame();
  app.context.currentTime=4.8;app.frame();
  assert.match(app.elements.get('game-feedback').textContent,/Ouça o pulso/);
  assert.doesNotMatch(app.elements.get('game-feedback').textContent,/Passou/);
});

test('repeating preview never writes progress and retains listening mode',async()=>{
  const app=openPreview(),writes=[];app.sandbox.localStorage.setItem=(...entry)=>writes.push(entry);
  app.elements.get('loop').checked=true;await app.elements.get('play-button').click();
  app.context.currentTime=20;app.frame();
  for(const callback of [...app.timeouts.values()])callback();await app.flush();
  assert.equal(app.elements.get('play-button').textContent,'Em andamento');
  assert.equal(app.requests.length,0);assert.deepEqual(writes,[]);
  assert.equal(app.toggle.checked,true);
});

test('speed changes while paused restart preview at the new tempo with no score',async()=>{
  const app=openPreview();await app.elements.get('play-button').click();
  app.context.currentTime=1;app.elements.get('pause-button').click();
  const speed=app.elements.get('speed');speed.value='.5';speed.onchange();
  assert.equal(app.elements.get('play-button').textContent,'▶ Ouvir prévia');
  assert.equal(app.elements.get('game-score').textContent,'—');
  await app.elements.get('play-button').click();
  app.context.currentTime=9.12;app.schedule();
  assert.ok(Math.abs(app.context.bufferSources[0].startedAt-9.16)<1e-9);
  assert.equal(app.requests.length,0);
});

test('navigation during sample decoding cancels a stale preview start',async()=>{
  const decoding=deferred();
  const app=openPreview({context:fakeContext({decodeAudioData:()=>decoding.promise})});
  const start=app.elements.get('play-button').click();await app.flush();
  app.navigate('learn');app.elements.get('continue-button').click();
  decoding.resolve({duration:20});await start;
  assert.equal(app.elements.get('play-button').textContent,'▶ Iniciar com microfone');
  assert.equal(app.elements.get('pause-button').disabled,true);assert.equal(app.intervals.size,0);
  assert.equal(app.context.bufferSources.length,0);assert.equal(app.requests.length,0);
});

test('sample decoding failures show recovery and can be retried',async()=>{
  let fail=true;
  const app=openPreview({context:fakeContext({decodeAudioData:async bytes=>{
    if(fail)throw new Error('codec unavailable');return {duration:20,encodedLength:bytes.byteLength};
  }})});
  await app.elements.get('play-button').click();
  assert.match(app.elements.get('toast').textContent,/Áudio indisponível/);
  assert.equal(app.elements.get('play-button').disabled,false);assert.equal(app.intervals.size,0);
  fail=false;await app.elements.get('play-button').click();
  assert.equal(app.elements.get('play-button').textContent,'Em andamento');assert.equal(app.requests.length,0);
});

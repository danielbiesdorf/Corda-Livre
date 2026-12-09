import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp, deferred, fakeStream, fakeContext } from './helpers/app-harness.mjs';

test('a failed audio graph connection releases the already granted microphone',async()=>{
  const capture=fakeStream();
  const app=startApp('http:',{context:fakeContext({connectError:new Error('connection failed')}),getUserMedia:async()=>capture});
  app.navigate('tuner');await app.elements.get('tuner-mic').click();
  assert.equal(capture.track.readyState,'ended');assert.equal(capture.track.stops,1);
  assert.equal(app.intervals.size,0);assert.equal(app.elements.get('mic-status').textContent,'Microfone indisponível');
});

test('a second tuner click cancels a pending permission request without requesting again',async()=>{
  const permission=deferred(),capture=fakeStream();
  const app=startApp('http:',{getUserMedia:()=>permission.promise});
  app.navigate('tuner');const first=app.elements.get('tuner-mic').click();await app.flush();
  const second=app.elements.get('tuner-mic').click();await app.flush();
  permission.resolve(capture);await Promise.all([first,second]);
  assert.equal(app.requests.length,1);
  assert.equal(capture.track.readyState,'ended');assert.equal(app.intervals.size,0);
  assert.equal(app.elements.get('tuner-mic').textContent,'Ativar microfone');
});

test('leaving the view releases a late permission result and cannot start a drill',async()=>{
  const permission=deferred(),capture=fakeStream();
  const app=startApp('http:',{getUserMedia:()=>permission.promise});
  app.elements.get('continue-button').click();const first=app.elements.get('play-button').click();await app.flush();
  app.navigate('learn');app.elements.get('continue-button').click();
  permission.resolve(capture);await first;
  assert.equal(capture.track.readyState,'ended');assert.equal(app.intervals.size,0);
  assert.equal(app.elements.get('pause-button').disabled,true);assert.equal(app.elements.get('play-button').disabled,false);
});

test('hiding and returning during a deferred audio resume cancels an old start',async()=>{
  const resume=deferred(),context=fakeContext({state:'suspended',resume:()=>resume.promise});
  const app=startApp('http:',{context});
  app.elements.get('continue-button').click();app.elements.get('demo-button').click();
  const first=app.elements.get('play-button').click();await app.flush();
  app.hidden(true);app.hidden(false);resume.resolve();await first;
  assert.equal(app.elements.get('pause-button').disabled,true);
  assert.equal(app.elements.get('play-button').disabled,false);assert.equal(app.intervals.size,0);
});

test('duplicate start calls share one pending capture and do not start twice',async()=>{
  const permission=deferred(),capture=fakeStream();
  const app=startApp('http:',{getUserMedia:()=>permission.promise});
  app.elements.get('continue-button').click();const first=app.elements.get('play-button').click();
  const second=app.elements.get('play-button').click();await app.flush();
  assert.equal(app.requests.length,1);
  permission.resolve(capture);await Promise.all([first,second]);
  assert.equal(app.elements.get('play-button').textContent,'Em andamento');assert.equal(app.intervals.size,2);
  app.elements.get('pause-button').click();assert.equal(capture.track.readyState,'ended');
});

test('an interrupted audio context pauses a running session and releases capture',async()=>{
  const capture=fakeStream(),context=fakeContext(),app=startApp('http:',{context,getUserMedia:async()=>capture});
  app.elements.get('continue-button').click();await app.elements.get('play-button').click();
  context.currentTime=3;context.changeState('suspended');
  assert.equal(app.elements.get('play-button').textContent,'▶ Continuar');
  assert.equal(app.elements.get('pause-button').disabled,true);assert.equal(app.intervals.size,0);
  assert.equal(capture.track.readyState,'ended');
});

test('permission denial leaves controls usable for another attempt',async()=>{
  let attempts=0;const capture=fakeStream();
  const app=startApp('http:',{getUserMedia:async()=>{if(++attempts===1)throw Object.assign(new Error('denied'),{name:'NotAllowedError'});return capture;}});
  app.elements.get('continue-button').click();await app.elements.get('play-button').click();
  assert.equal(app.elements.get('play-button').disabled,false);
  await app.elements.get('play-button').click();
  assert.equal(app.elements.get('play-button').textContent,'Em andamento');assert.equal(attempts,2);
  app.elements.get('pause-button').click();
});

test('a stale permission result cannot stop a newer active microphone',async()=>{
  const oldPermission=deferred(),newPermission=deferred(),oldCapture=fakeStream(),newCapture=fakeStream();let calls=0;
  const app=startApp('http:',{getUserMedia:()=>++calls===1?oldPermission.promise:newPermission.promise});
  app.navigate('tuner');const oldStart=app.elements.get('tuner-mic').click();await app.flush();
  await app.elements.get('tuner-mic').click();const newStart=app.elements.get('tuner-mic').click();await app.flush();
  newPermission.resolve(newCapture);await newStart;
  oldPermission.resolve(oldCapture);await oldStart;
  assert.equal(oldCapture.track.readyState,'ended');assert.equal(newCapture.track.readyState,'live');
  assert.equal(app.elements.get('mic-status').textContent,'Microfone ativo');assert.equal(app.intervals.size,1);
  await app.elements.get('tuner-mic').click();assert.equal(newCapture.track.readyState,'ended');
});

test('a disconnected input pauses transport and leaves a usable resume control',async()=>{
  const capture=fakeStream(),app=startApp('http:',{getUserMedia:async()=>capture});
  app.elements.get('continue-button').click();await app.elements.get('play-button').click();capture.track.end();
  assert.equal(app.elements.get('play-button').textContent,'▶ Continuar');assert.equal(app.intervals.size,0);
  assert.equal(app.elements.get('mic-status').textContent,'Microfone desligado');
});

test('a failed tuner reference produces a useful message instead of an unhandled rejection',async()=>{
  const context=fakeContext({state:'suspended',resume:async()=>{throw new Error('device busy');}}),app=startApp('http:',{context});
  app.navigate('tuner');
  await assert.doesNotReject(()=>app.elements.get('tuner-strings').children[1].click());
  assert.match(app.elements.get('toast').textContent,/Áudio indisponível/);assert.equal(app.requests.length,0);
});

test('opening settings cancels a pending start before its microphone permission resolves',async()=>{
  const permission=deferred(),capture=fakeStream(),app=startApp('http:',{getUserMedia:()=>permission.promise});
  app.elements.get('continue-button').click();const first=app.elements.get('play-button').click();await app.flush();
  app.elements.get('settings-open').click();permission.resolve(capture);await first;
  assert.equal(app.elements.get('settings-dialog').open,true);assert.equal(capture.track.readyState,'ended');
  assert.equal(app.intervals.size,0);assert.equal(app.elements.get('play-button').disabled,false);
});

test('a loop cannot start behind the settings dialog',async()=>{
  const app=startApp('http:');app.elements.get('continue-button').click();app.elements.get('demo-button').click();
  app.elements.get('loop').checked=true;await app.elements.get('play-button').click();
  app.context.currentTime=20;[...app.frames.values()].at(-1)();
  app.elements.get('settings-open').click();
  for(const callback of [...app.timeouts.values()])callback();await app.flush();
  assert.equal(app.elements.get('settings-dialog').open,true);assert.equal(app.intervals.size,0);
  assert.equal(app.elements.get('pause-button').disabled,true);
});

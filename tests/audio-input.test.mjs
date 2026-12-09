import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {startApp,fakeContext,fakeStream,deferred} from './helpers/app-harness.mjs';
import {detectPitch,createSession,judge,STRINGS} from '../src/music.mjs';
import {renderPerformance} from './helpers/attack-sim.mjs';

function captureContext(sampleRate=48000){
  const context=fakeContext();context.sampleRate=sampleRate;
  let fill=buffer=>buffer.fill(0);const meters=[];
  context.createAnalyser=()=>{const meter={fftSize:4096,getFloatTimeDomainData(buffer){fill(buffer);}};meters.push(meter);return meter;};
  return {context,meters,setFill:fn=>{fill=fn;}};
}
function closeSettings(app,result='cancel'){const dialog=app.elements.get('settings-dialog');dialog.returnValue=result;dialog.close();dialog.listeners.close();}
async function testInput(app){app.elements.get('settings-open').click();await app.flush();await app.elements.get('input-test').click();}
function frame(app,time){app.context.currentTime=time;for(const callback of app.intervals.values())callback();}

test('active permission with digital silence is reported as no signal, separately from low sound and unstable audio',async()=>{
  const input=captureContext(),app=startApp('http:',input);await testInput(app);frame(app,1);
  assert.equal(app.elements.get('mic-status').textContent,'Microfone ativo');
  const status=app.elements.get('input-settings-status');assert.equal(status.dataset.state,'sem-sinal');assert.match(status.textContent,/Nenhum sinal/);
  input.setFill(buffer=>buffer.fill(.0005));frame(app,1.2);assert.equal(status.dataset.state,'baixo');
  input.setFill(buffer=>{for(let i=0;i<buffer.length;i++)buffer[i]=.04*Math.sin(i*i*1.234);});frame(app,1.4);assert.equal(status.dataset.state,'som');
  input.setFill(buffer=>{for(let i=0;i<buffer.length;i++)buffer[i]=.15*Math.sin(2*Math.PI*329.63*i/48000);});frame(app,1.6);assert.equal(status.dataset.state,'nota');
  assert.match(status.textContent,/Mi4/);assert.ok(app.elements.get('input-settings-meter').value>-30);
  input.setFill(buffer=>buffer.fill(1));frame(app,1.8);assert.equal(status.dataset.state,'saturado');
  closeSettings(app);assert.equal(app.intervals.size,0);assert.equal(status.dataset.state,'desligada');
});

test('a selected input is exact, permission enumeration never starts capture, and cancel restores the saved choice',async()=>{
  const app=startApp('http:'),writes=[];app.sandbox.localStorage.setItem=(...args)=>writes.push(args);
  app.sandbox.navigator.mediaDevices.enumerateDevices=async()=>[{kind:'audioinput',deviceId:'usb-interface',label:'Interface USB'}];
  app.elements.get('settings-open').click();await app.flush();assert.equal(app.requests.length,0);
  const select=app.elements.get('input-device');select.value='usb-interface';select.onchange();await app.elements.get('input-test').click();
  assert.equal(app.requests[0].audio.deviceId.exact,'usb-interface');closeSettings(app,'save');
  assert.equal(JSON.parse(writes.at(-1)[1]).inputDeviceId,'usb-interface');
  app.elements.get('settings-open').click();await app.flush();select.value='';select.onchange();await app.elements.get('input-test').click();await app.flush();
  assert.equal(app.requests.at(-1).audio.deviceId,undefined);assert.equal(select.value,'');
  closeSettings(app);app.elements.get('settings-open').click();await app.flush();assert.equal(select.value,'usb-interface');
  assert.equal(writes.length,1);
});

test('closing settings or hiding the page cancels a late diagnostic permission and does not capture in the background',async()=>{
  for(const action of ['close','hide']){
    const permission=deferred(),capture=fakeStream();const app=startApp('http:',{getUserMedia:()=>permission.promise});
    app.elements.get('settings-open').click();const request=app.elements.get('input-test').click();await app.flush();
    if(action==='close')closeSettings(app);else app.hidden(true);
    permission.resolve(capture);await request;
    assert.equal(capture.track.readyState,'ended');assert.equal(app.intervals.size,0);assert.equal(app.elements.get('input-test').textContent,'Testar entrada');
  }
});

test('changing the diagnostic input cancels the previous stream and requests the new source explicitly',async()=>{
  const captures=[];const app=startApp('http:',{getUserMedia:async()=>{const capture=fakeStream();captures.push(capture);return capture;}});
  await testInput(app);app.elements.get('input-device').value='second';app.elements.get('input-device').onchange();
  assert.equal(captures[0].track.readyState,'ended');assert.equal(app.intervals.size,0);
  await app.elements.get('input-test').click();assert.equal(app.requests.at(-1).audio.deviceId.exact,'second');closeSettings(app);
});

test('unavailable explicit inputs show a useful error without silently capturing another device',async()=>{
  const app=startApp('http:',{getUserMedia:async()=>{throw Object.assign(new Error('missing'),{name:'OverconstrainedError'});}});
  app.elements.get('settings-open').click();app.elements.get('input-device').value='missing';app.elements.get('input-device').onchange();await app.elements.get('input-test').click();
  assert.equal(app.requests.length,1);assert.equal(app.requests[0].audio.deviceId.exact,'missing');assert.equal(app.intervals.size,0);
  assert.match(app.elements.get('input-settings-status').textContent,/entrada escolhida está indisponível/);assert.equal(app.elements.get('input-test').textContent,'Testar entrada');
});

test('the app analyser uses a longer buffer at 96 kHz and diagnostic capture writes no progress',async()=>{
  for(const rate of [44100,48000,96000]){
    const input=captureContext(rate),app=startApp('http:',input),writes=[];app.sandbox.localStorage.setItem=(...args)=>writes.push(args);
    await testInput(app);frame(app,1);assert.equal(input.meters[0].fftSize,rate>48000?8192:4096);closeSettings(app);assert.deepEqual(writes,[]);
  }
});

test('real controller analysis passes buffers to the tracker and counts repeated attacks without RMS resets',async()=>{
  const input=captureContext(),app=startApp('http:',input);
  app.elements.get('continue-button').click();await app.elements.get('play-button').click();
  const rate=48000,signal=renderPerformance(Array.from({length:8},(_,i)=>({time:4.16+i,midi:64,string:0})),{sampleRate:rate,tail:1});
  input.setFill(buffer=>{const at=Math.floor(input.context.currentTime*rate),from=Math.max(0,at-buffer.length);buffer.fill(0);buffer.set(signal.subarray(from,at),buffer.length-(at-from));});
  for(let time=.1;time<12.1;time+=.035)frame(app,time);
  assert.equal(app.elements.get('session-position').textContent,'8 / 12 notas');assert.ok(Number(app.elements.get('game-score').textContent)>=800);
  app.elements.get('pause-button').click();
});

test('accepted onsets cannot be reused to steal an adjacent repeated note within an overlapping judgment window',()=>{
  const session=createSession({bpm:96,beats:1,notes:[{midi:64,beat:0},{midi:64,beat:.25}]});
  const first=session.notes[0].time;assert.ok(judge(session,64,first));assert.equal(judge(session,64,first),null);
  assert.equal(session.hits,1);assert.equal(session.notes[1].result,null);assert.ok(judge(session,64,session.notes[1].time));assert.equal(session.hits,2);
});

test('recorded steel-guitar fundamentals retain their octave in the five review regressions',async()=>{
  const fixture=JSON.parse(await readFile(new URL('./fixtures/recorded-pitch-frames.json',import.meta.url),'utf8'));
  const manifest=JSON.parse(await readFile(new URL('../assets/steel-guitar/manifest.json',import.meta.url),'utf8'));
  assert.equal(fixture.frames.length,5);
  for(const item of fixture.frames){
    assert.equal(manifest.samples.find(s=>s.file===item.file)?.sha256,item.sourceSha256);
    const bytes=Buffer.from(item.pcmS16LE,'base64'),pcm=Float32Array.from({length:bytes.length/2},(_,i)=>bytes.readInt16LE(i*2)/32768);
    assert.equal(detectPitch(pcm,item.sampleRate,.004)?.midi,item.midi,item.file+' at '+item.time);
  }
});


test('analyser read failures stop capture and expose a useful message instead of leaving a false active state',async()=>{
  const input=captureContext(),capture=fakeStream();const app=startApp('http:',{...input,getUserMedia:async()=>capture});
  await testInput(app);input.setFill(()=>{throw Error('device read failed');});frame(app,1);
  assert.equal(capture.track.readyState,'ended');assert.equal(app.intervals.size,0);assert.equal(app.elements.get('input-test').textContent,'Testar entrada');
  assert.match(app.elements.get('input-settings-status').textContent,/leitura do áudio falhou/);assert.match(app.elements.get('toast').textContent,/device read failed/);
});

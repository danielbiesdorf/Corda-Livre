import test from 'node:test';import assert from 'node:assert/strict';
import {calibrationPulse,calibrationPlan,calibrationCapture,appendCalibration,measureCalibration} from '../src/calibration.mjs';
import {startApp,fakeContext,fakeStream,deferred} from './helpers/app-harness.mjs';
function loopCapture({rate=48000,delay=.08,delays=null,noise=.0005,echo=0,missing=[],constant=false}={}){
  const plan=calibrationPlan(0,rate),capture=calibrationCapture(plan);let seed=123;
  for(let i=0;i<capture.pcm.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;capture.pcm[i]=noise*(seed/4294967296*2-1)+(constant?.02*Math.sin(2*Math.PI*440*i/rate):0);capture.covered[i]=1;}
  plan.emissions.forEach((when,index)=>{if(missing.includes(index)||constant)return;const at=Math.round((when+(delays?.[index]??delay))*rate);
    for(let i=0;i<plan.pulse.length;i++){capture.pcm[at+i]+=.4*plan.pulse[i];if(echo&&at+i+Math.round(.04*rate)<capture.pcm.length)capture.pcm[at+i+Math.round(.04*rate)]+=echo*plan.pulse[i];}});
  return capture;
}
test('chirp calibration estimates known acoustic delays across sample rates with noise and a quieter echo',()=>{
  for(const rate of [22050,44100,48000,96000])for(const delay of [.015,.083,.176,.327]){
    const result=measureCalibration(loopCapture({rate,delay,echo:.08}));assert.equal(result.ok,true,JSON.stringify(result));assert.ok(Math.abs(result.delayMs-delay*1000)<1);assert.equal(result.matches.length,5);
  }
});
test('silence, constant tones and too few returns cannot overwrite the previous calibration',()=>{
  for(const options of [{missing:[0,1,2,3,4]},{constant:true},{missing:[1,3]}])assert.equal(measureCalibration(loopCapture(options)).ok,false);
});
test('inconsistent or out-of-range delay fails explicitly; one lost return remains usable',()=>{
  assert.equal(measureCalibration(loopCapture({delays:[.02,.12,.22,.32,.39]})).reason,'unstable');
  assert.equal(measureCalibration(loopCapture({delay:.48})).reason,'range');
  assert.equal(measureCalibration(loopCapture({missing:[2]})).ok,true);
});
test('capture preserves a continuous waveform with overlapping buffers and rejects missing coverage',()=>{
  const full=loopCapture(),assembled=calibrationCapture(calibrationPlan(0,48000));
  for(let end=4096;end<full.pcm.length+4096;end+=1680){const limit=Math.min(full.pcm.length,end),buffer=new Float32Array(4096),from=Math.max(0,limit-4096);buffer.set(full.pcm.subarray(from,limit),4096-(limit-from));appendCalibration(assembled,buffer,limit/48000);}
  assert.equal(measureCalibration(assembled).ok,true);assembled.covered.fill(0,0,48000);assert.equal(measureCalibration(assembled).reason,'coverage');
});
function audioContext(){const context=fakeContext();context.createBuffer=(channels,length,rate)=>{const data=new Float32Array(length);return {sampleRate:rate,length,duration:length/rate,getChannelData:()=>data};};return context;}
test('closing or hiding during calibration permission cancels playback and leaves adjustments intact',async()=>{
  for(const action of ['close','hide']){
    const permission=deferred(),capture=fakeStream(),context=audioContext(),app=startApp('http:',{context,getUserMedia:()=>permission.promise});
    app.elements.get('settings-open').click();app.elements.get('latency').value='120';const pending=app.elements.get('calibrate-input').click();await app.flush();
    if(action==='close'){app.elements.get('settings-dialog').close();app.elements.get('settings-dialog').listeners.close();}else app.hidden(true);
    permission.resolve(capture);await pending;assert.equal(capture.track.readyState,'ended');assert.equal(context.bufferSources.length,0);assert.equal(app.intervals.size,0);
    assert.equal(app.elements.get('calibrate-input').textContent,'Calibrar automaticamente');
  }
});
test('calibration schedules five signals, cancels all of them, and does not save automatically',async()=>{
  const context=audioContext(),app=startApp('http:',{context}),writes=[];app.sandbox.localStorage.setItem=(...args)=>writes.push(args);
  app.elements.get('settings-open').click();await app.elements.get('calibrate-input').click();assert.equal(context.bufferSources.length,5);
  assert.ok(context.bufferSources.every(source=>source.startedAt>=1.4));assert.equal(app.elements.get('input-device').disabled,true);
  await app.elements.get('calibrate-input').click();assert.ok(context.bufferSources.every(source=>source.stops.length>=2));assert.equal(app.elements.get('input-device').disabled,false);
  assert.deepEqual(writes,[]);assert.match(app.elements.get('calibration-status').textContent,/cancelada/);
});
test('a loopback result fills fields but only Pronto persists metadata; a failed run preserves the fields',async()=>{
  for(const hears of [true,false]){
    const context=audioContext(),app=startApp('http:',{context}),loop=loopCapture(hears?{delay:.083}:{missing:[0,1,2,3,4]}),writes=[];
    context.createAnalyser=()=>({fftSize:4096,getFloatTimeDomainData(buffer){const end=Math.floor(context.currentTime*48000),from=Math.max(0,end-buffer.length);buffer.fill(0);buffer.set(loop.pcm.subarray(from,Math.min(end,loop.pcm.length)),buffer.length-(Math.min(end,loop.pcm.length)-from));}});
    app.sandbox.localStorage.setItem=(...args)=>writes.push(args);app.elements.get('settings-open').click();app.elements.get('latency').value='120';app.elements.get('sensitivity').value='.008';
    await app.elements.get('calibrate-input').click();for(let time=.035;time<loop.endTime+.06;time+=.035){context.currentTime=time;for(const callback of app.intervals.values())callback();}
    assert.equal(app.intervals.size,0);assert.deepEqual(writes,[]);
    if(hears){assert.equal(Number(app.elements.get('latency').value),80);assert.match(app.elements.get('calibration-status').textContent,/confiança/);const dialog=app.elements.get('settings-dialog');dialog.returnValue='save';dialog.close();dialog.listeners.close();assert.equal(JSON.parse(writes[0][1]).calibration.method,1);}
    else {assert.equal(app.elements.get('latency').value,'120');assert.match(app.elements.get('calibration-status').textContent,/Nenhum ajuste/);}
  }
});

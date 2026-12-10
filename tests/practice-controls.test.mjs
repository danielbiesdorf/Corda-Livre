import test from 'node:test';import assert from 'node:assert/strict';
import {practiceSections,practiceActivity,practiceRecords,practiceRecordId,customSpeed,sectionResults} from '../src/practice.mjs';
import {ARRANGEMENTS,ACTIVITIES} from '../src/repertoire.mjs';
import {DRILLS,createSession,judge,judgeAssisted,mergeDrillProgress,sanitizeProgress} from '../src/music.mjs';
import {startApp,fakeContext} from './helpers/app-harness.mjs';
const elise=ARRANGEMENTS.find(item=>item.id==='song-elise-completa');
function tick(app,time){app.context.currentTime=time;[...app.frames.values()].at(-1)?.();}
function openSong(app,id=elise.id){app.navigate('songs');const walk=node=>[node,...(node.children||[]).flatMap(walk)];walk(app.elements.get('songs-grid')).find(node=>node.dataset?.arrangement===id&&node.dataset.action==='practice').click();}

test('four training sections cover every full-piece attack once, with measure-aligned boundaries and clipped tails',()=>{
  const sections=practiceSections(elise);assert.equal(sections.length,4);const seen=[];
  for(const section of sections){const activity=practiceActivity(elise,section.id);seen.push(...activity.notes.map(note=>note.originIndex));assert.equal(activity.id,elise.id+'--'+section.id);assert.ok(activity.notes.every(n=>n.beat>=0&&n.beat+n.durationBeats<=activity.beats+1e-8));if(section.from)assert.equal((section.from-elise.pickupBeats)%elise.beatsPerBar,0);}
  assert.deepEqual(seen,elise.notes.map((_,index)=>index));assert.throws(()=>practiceActivity(elise,'missing'),/indisponível/);
});
test('custom percentages and points use the same speed multiplier, including combo bonuses',()=>{
  assert.equal(customSpeed('73'),.73);assert.equal(customSpeed(10),.1);assert.equal(customSpeed(200),2);
  for(const value of ['',0,9,201,NaN,Infinity])assert.throws(()=>customSpeed(value));
  for(const speed of [.25,.5,.73,1,1.5,2]){
    const session=createSession(DRILLS[0],speed);for(const note of session.notes.slice(0,5))judge(session,note.midi,note.time);
    assert.equal(session.score,4*Math.round(100*speed)+Math.round(110*speed));assert.equal(session.notes[0].points,Math.round(100*speed));
  }
});
test('a recovered guided note has weighted half points, no rhythm perfect and no combo bonus',()=>{
  const session=createSession(DRILLS[0],.5),note=session.notes[0];assert.equal(judgeAssisted(session,note,59),null);
  const result=judgeAssisted(session,note,note.midi);assert.equal(result.rating,'assisted');assert.equal(result.points,25);assert.equal(session.perfect,0);assert.equal(session.combo,0);assert.equal(session.bestCombo,0);assert.deepEqual(session.errors,[]);assert.equal(judgeAssisted(session,note,note.midi),null);
});
test('new weighted records preserve legacy scores without comparing incomparable maxima or inflating backup totals',()=>{
  const previous={score:2000,accuracy:90,plays:3,speed:.5},incoming={score:800,accuracy:85,plays:4,speed:.73,scoreSpeed:.73,scoringVersion:2};
  const saved=mergeDrillProgress(previous,incoming);assert.equal(saved.score,800);assert.equal(saved.legacyScore,2000);assert.equal(saved.accuracy,90);assert.equal(saved.scoreSpeed,.73);
  assert.deepEqual(mergeDrillProgress(saved,incoming),saved);assert.equal(mergeDrillProgress(saved,previous).score,800);
  const key=practiceRecordId(practiceActivity(elise,'s03'),true),backup={version:1,drills:{[key]:{...incoming,speed:.25}},dates:[],xp:100,seconds:30};
  assert.equal(sanitizeProgress(backup,practiceRecords(ACTIVITIES)).drills[key].speed,.25);assert.equal(sanitizeProgress(backup,ACTIVITIES).drills[key],undefined);
});
test('preparation waits before the musical count and a pause preserves the remaining preparation',async()=>{
  const app=startApp('http:',{settings:{preparationSeconds:5}});app.elements.get('continue-button').click();await app.elements.get('play-button').click();tick(app,2);
  assert.equal(app.elements.get('game-feedback').textContent,'4');assert.match(app.elements.get('game-feedback').className,/prep/);assert.equal(app.elements.get('speed-custom').disabled,true);
  app.elements.get('pause-button').click();app.context.currentTime=20;await app.elements.get('play-button').click();tick(app,20);assert.equal(app.elements.get('game-feedback').textContent,'4');assert.match(app.elements.get('game-feedback').className,/prep/);
  tick(app,24);assert.doesNotMatch(app.elements.get('game-feedback').className,/prep/);app.elements.get('pause-button').click();
});
test('custom speed controls keep transport, BPM and pause restart in sync',async()=>{
  const app=startApp('http:');app.elements.get('continue-button').click();const custom=app.elements.get('speed-custom');custom.value='73';custom.onchange();assert.equal(app.elements.get('speed').value,'0.73');assert.equal(app.elements.get('bpm-value').textContent,44);
  custom.value='300';custom.onchange();assert.equal(custom.value,'73');assert.match(app.elements.get('toast').textContent,/10% e 200%/);
  await app.elements.get('play-button').click();app.elements.get('pause-button').click();custom.value='25';custom.onchange();assert.equal(app.elements.get('speed').value,'0.25');assert.equal(app.elements.get('play-button').textContent,'▶ Iniciar com microfone');
});
test('guided practice holds an unplayed target beyond the end, keeps capture, then resumes only on the correct pitch',async()=>{
  const context=fakeContext();let midi=null;
  context.createAnalyser=()=>({fftSize:4096,getFloatTimeDomainData(buffer){for(let i=0;i<buffer.length;i++)buffer[i]=midi===null?0:.15*Math.sin(2*Math.PI*440*2**((midi-69)/12)*i/context.sampleRate);}});
  const app=startApp('http:',{context});app.elements.get('continue-button').click();const wait=app.elements.get('wait-for-note');wait.checked=true;wait.onchange();await app.elements.get('play-button').click();
  tick(app,30);assert.notEqual(app.elements.get('result-dialog').open,true);assert.match(app.elements.get('game-feedback').textContent,/Sua vez/);assert.equal(app.elements.get('game-score').textContent,'0');assert.equal(app.requests.length,1);
  midi=59;for(let t=30;t<30.2;t+=.035){context.currentTime=t;for(const callback of app.intervals.values())callback();}assert.equal(app.elements.get('game-score').textContent,'0');
  midi=64;for(let t=30.2;t<30.5;t+=.035){context.currentTime=t;for(const callback of app.intervals.values())callback();}
  assert.equal(app.elements.get('game-score').textContent,'50');assert.match(app.elements.get('game-feedback').textContent,/Nota encontrada/);assert.equal(app.elements.get('session-position').textContent,'1 / 12 notas');app.elements.get('pause-button').click();
});
test('section practice saves only its own result, while a full run also records its sections without extra XP',async()=>{
  for(const section of ['s03','all']){
    const app=startApp('http:'),writes=[];app.sandbox.localStorage.setItem=(key,value)=>{if(key==='cordalivre.progress.v1')writes.push(JSON.parse(value));};openSong(app);
    if(section!=='all'){app.elements.get('practice-section').value=section;app.elements.get('practice-section').onchange();assert.match(app.elements.get('drill-title').textContent,/Parte 03/);}
    await app.elements.get('play-button').click();tick(app,2000);const saved=writes.at(-1);assert.ok(saved);assert.equal(saved.xp,0);
    if(section==='s03'){assert.ok(saved.drills[elise.id+'--s03']);assert.equal(saved.drills[elise.id],undefined);assert.equal(saved.drills[elise.id+'--s01'],undefined);}
    else {assert.ok(saved.drills[elise.id]);for(const part of practiceSections(elise))assert.ok(saved.drills[elise.id+'--'+part.id]);}
  }
});


test('transport commits a typed percentage even when an accessibility value change did not fire blur',async()=>{
  const app=startApp('http:');app.elements.get('continue-button').click();app.elements.get('speed-custom').value='73';
  await app.elements.get('play-button').click();assert.equal(app.elements.get('speed').value,'0.73');assert.equal(app.elements.get('bpm-value').textContent,44);app.elements.get('pause-button').click();
});
test('cancelling a pending permission unlocks the new practice controls immediately',async()=>{
  let resolve;const permission=new Promise(done=>resolve=done),app=startApp('http:',{getUserMedia:()=>permission});
  app.elements.get('continue-button').click();const pending=app.elements.get('play-button').click();await app.flush();assert.equal(app.elements.get('speed-custom').disabled,true);
  app.elements.get('settings-open').click();assert.equal(app.elements.get('speed-custom').disabled,false);resolve({getTracks:()=>[],getAudioTracks:()=>[]});await pending;
});

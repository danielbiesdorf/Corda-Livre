import test from 'node:test';
import assert from 'node:assert/strict';
import { DRILLS, STRINGS, frequencyFor, noteFor, detectPitch, createSession, judge, expireNotes, sanitizeProgress, AttackTracker } from '../src/music.mjs';

const samplesFor = (frequency, sampleRate, harmonics = false, volume = 0.2) => Float32Array.from({length:4096},(_,i) => {
  const phase = 2*Math.PI*frequency*i/sampleRate;
  return volume*(Math.sin(phase)+(harmonics?0.65*Math.sin(2*phase)+0.35*Math.sin(3*phase):0));
});
test('all open guitar strings and fretted drill pitches are detected at 44.1 and 48 kHz',()=>{
  const notes = new Set(DRILLS.flatMap(d=>d.notes.map(n=>n.midi)));
  for(const sampleRate of [44100,48000])for(const midi of notes)for(const harmonics of [false,true]){
    const pitch=detectPitch(samplesFor(frequencyFor(midi),sampleRate,harmonics),sampleRate);
    assert.ok(pitch,`missing ${midi} at ${sampleRate}`);
    assert.equal(pitch.midi,midi,`wrong fundamental for ${midi} at ${sampleRate}`);
    assert.ok(Math.abs(pitch.cents)<5,`${midi} was ${pitch.cents} cents out`);
  }
});
test('detector measures detuning and rejects silence and deterministic noise',()=>{
  const pitch=detectPitch(samplesFor(frequencyFor(64)*2**(23/1200),48000),48000);
  assert.equal(pitch.midi,64);assert.ok(Math.abs(pitch.cents-23)<2);
  assert.equal(detectPitch(new Float32Array(4096),48000),null);
  assert.equal(detectPitch(samplesFor(440,48000,false,.001),48000),null);
  let seed=19;
  const noise=Float32Array.from({length:4096},()=>{seed=(seed*16807)%2147483647;return(seed/2147483647-.5)*.3;});
  assert.equal(detectPitch(noise,48000),null);
  assert.equal(detectPitch(new Float32Array(50),48000),null);
});
test('all drills have valid tabs, ascending timestamps and independent sessions',()=>{
  assert.equal(new Set(DRILLS.map(d=>d.id)).size,DRILLS.length);
  for(const d of DRILLS){
    assert.ok(d.notes.length>=8);
    for(let i=0;i<d.notes.length;i++){
      const n=d.notes[i];assert.ok(n.string>=0&&n.string<=5);assert.ok(n.fret>=0&&n.fret<=24);assert.ok(Number.isInteger(n.finger)&&n.finger>=0&&n.finger<=4);assert.ok(n.durationBeats>0);
      assert.equal(n.midi,STRINGS[n.string]+n.fret);
      if(i)assert.ok(n.beat>d.notes[i-1].beat);
    }
    const a=createSession(d),b=createSession(d);a.notes[0].result='miss';assert.equal(b.notes[0].result,null);
    assert.equal(d.notes[0].result,undefined);
  }
});
test('timing: correct note, octave, cents, early, late, perfect and single scoring',()=>{
  const s=createSession(DRILLS[0]),n=s.notes[0];
  assert.equal(judge(s,n.midi-12,n.time),null);
  assert.equal(judge(s,n.midi,n.time,46),null);
  assert.equal(judge(s,n.midi,n.time-.31),null);
  assert.equal(judge(s,n.midi,n.time-.19).rating,'early');
  assert.equal(judge(s,n.midi,n.time),null);
  assert.equal(judge(s,s.notes[1].midi,s.notes[1].time+.18).rating,'late');
  assert.equal(judge(s,s.notes[2].midi,s.notes[2].time+.04).rating,'perfect');
  assert.equal(s.score,220);assert.equal(s.combo,3);assert.equal(s.perfect,1);
});
test('speed changes timestamps and scales non-overlapping timing windows',()=>{
  const drill=DRILLS.find(d=>d.id==='colcheias');const slow=createSession(drill,.5),fast=createSession(drill,1.5);
  assert.equal(slow.notes[0].time,8);assert.ok(Math.abs(fast.notes[0].time-8/3)<.0001);
  const n=fast.notes[0];assert.equal(judge(fast,n.midi,n.time-.31),null);
  assert.equal(judge(fast,n.midi,n.time).rating,'perfect');
  assert.equal(fast.notes[1].result,null);
});
test('misses reset combo, and bonus/score reflect actual note outcomes',()=>{
  const s=createSession(DRILLS[0]);
  for(const n of s.notes.slice(0,5))judge(s,n.midi,n.time);
  assert.equal(s.score,510);assert.equal(s.bestCombo,5);
  assert.equal(expireNotes(s,s.notes[5].time+.31).length,1);
  assert.equal(s.combo,0);assert.equal(s.notes[5].result,'miss');
  judge(s,s.notes[6].midi,s.notes[6].time);assert.equal(s.combo,1);assert.equal(s.score,610);
  s.finished=true;assert.equal(judge(s,s.notes[7].midi,s.notes[7].time),null);
});
test('attack tracking does not grade a sustained note repeatedly',()=>{
  const tracker=new AttackTracker(),pitch={midi:64};
  let attacks=0;
  for(let i=0;i<50;i++)if(tracker.update(.1,pitch,i*.035)!==null)attacks++;
  assert.equal(attacks,1);
  for(let i=50;i<57;i++)tracker.update(0,null,i*.035);
  assert.equal(tracker.update(.1,pitch,2.1),null);
  assert.notEqual(tracker.update(.1,pitch,2.17),null);
});
test('repeated plucks and string changes produce separate attacks',()=>{
  const tracker=new AttackTracker();
  assert.equal(tracker.update(.12,{midi:64},0),null);
  assert.notEqual(tracker.update(.12,{midi:64},.07),null);
  for(let i=3;i<15;i++)tracker.update(.04,{midi:64},i*.035);
  assert.equal(tracker.update(.13,{midi:64},.56),null);
  assert.notEqual(tracker.update(.13,{midi:64},.63),null);
  assert.notEqual(tracker.update(.1,{midi:59},.95),null);
});
test('progress import excludes unknown drills and clamps untrusted values',()=>{
  assert.throws(()=>sanitizeProgress({version:2,drills:{}}));
  const p=sanitizeProgress({version:1,drills:{'primeiro-pulso':{score:-3,accuracy:999,plays:3.8,speed:8},'<script>':{score:999}},dates:['x','2026-12-09','2026-12-09'],seconds:-20,xp:Infinity});
  assert.deepEqual(p.drills['primeiro-pulso'],{score:0,accuracy:100,plays:3,speed:1.5});
  assert.equal(Object.keys(p.drills).length,1);assert.equal(p.seconds,0);assert.equal(p.xp,1e9);
  assert.deepEqual(p.dates,['2026-12-09']);
});
test('reference frequency and note names',()=>{
  assert.equal(frequencyFor(69),440);assert.equal(noteFor(440).name,'Lá');assert.equal(noteFor(440).octave,4);
  assert.equal(noteFor(0),null);assert.equal(noteFor(Infinity),null);
});

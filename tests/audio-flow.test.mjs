import test from 'node:test';
import assert from 'node:assert/strict';
import { DRILLS, frequencyFor, detectPitch, createSession, judge, expireNotes, AttackTracker } from '../src/music.mjs';

// End-to-end DSP simulation: a moving microphone buffer with damped plucks,
// harmonic partials and the same 35 ms analysis cadence as the UI.
function renderPlucks(session, now, sampleRate) {
  const buffer = new Float32Array(4096);
  for (const note of session.notes) {
    if (note.time > now || now - note.time > 0.48) continue;
    const frequency = frequencyFor(note.midi);
    for (let i = 0; i < buffer.length; i++) {
      const age = now - (buffer.length - 1 - i) / sampleRate - note.time;
      if (age < 0 || age > 0.34) continue;
      const phase = 2*Math.PI*frequency*age;
      const envelope = Math.min(1,age/0.003)*Math.exp(-age*9);
      buffer[i] += .16*envelope*(Math.sin(phase)+.4*Math.sin(2*phase)+.18*Math.sin(3*phase));
    }
  }
  return buffer;
}
test('streaming synthetic guitar plucks reach the scoring engine in time',()=>{
  for(const id of ['primeiro-pulso','cordas-agudas','colcheias']) {
    const drill=DRILLS.find(d=>d.id===id),session=createSession(drill,1.5),tracker=new AttackTracker();
    const sampleRate=48000;
    for(let now=0;now<session.notes.at(-1).time+.6;now+=.035) {
      const samples=renderPlucks(session,now,sampleRate);
      let rms=0;for(let i=samples.length-256;i<samples.length;i++)rms+=samples[i]**2;
      rms=Math.sqrt(rms/256);
      const pitch=detectPitch(samples,sampleRate);
      const onset=tracker.update(rms,pitch,now);
      if(pitch&&onset!==null)judge(session,pitch.midi,onset,pitch.cents);
      expireNotes(session,now-.08);
    }
    assert.equal(session.hits,session.notes.length,`${id}: ${session.hits}/${session.notes.length}, missed beats: ${session.notes.filter(n=>n.result==='miss').map(n=>n.beat).join(', ')}`);
    assert.ok(session.perfect>=session.notes.length*.9,`${id}: ${session.perfect} perfects`);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { DRILLS, FINGER_STYLES, tabPresentation, rhythmGuide, tabLayout, createSession, sanitizeProgress } from '../src/music.mjs';

test('finger color follows the authored finger across position shifts, not the fret',()=>{
  const drill=DRILLS.find(d=>d.id==='posicoes'),pink=FINGER_STYLES[4].color;
  assert.equal(tabPresentation(drill.notes[3]).color,pink); // fret 4, finger 4
  assert.equal(tabPresentation(drill.notes[7]).color,pink); // fret 6, finger 4
  assert.notEqual(tabPresentation(drill.notes[5]).color,pink); // fret 4, finger 2
  const arpeggio=DRILLS.find(d=>d.id==='arpejo-em');
  assert.equal(arpeggio.notes[1].fret,arpeggio.notes[2].fret);
  assert.notEqual(tabPresentation(arpeggio.notes[1]).color,tabPresentation(arpeggio.notes[2]).color);
});
test('labels support fret, fret plus letter and fret plus written note without changing pitch',()=>{
  const note=DRILLS.find(d=>d.id==='posicoes').notes[7],original={...note};
  assert.equal(tabPresentation(note,'fret').label,'6');
  assert.equal(tabPresentation(note,'letters').label,'6 · A♯');
  assert.equal(tabPresentation(note,'solfege').label,'6 · Lá♯');
  assert.deepEqual(note,original);
});
test('duration metadata represents shorter notes and leaves an actual gap for rests',()=>{
  const eighths=DRILLS.find(d=>d.id==='colcheias');assert.ok(eighths.notes.every(n=>n.durationBeats===.5));
  const rests=DRILLS.find(d=>d.id==='pausas');const index=rests.notes.findIndex((n,i)=>rests.notes[i+1]?.beat-n.beat>1);
  assert.ok(index>=0);assert.ok(rests.notes[index].beat+rests.notes[index].durationBeats<rests.notes[index+1].beat);
  const session=createSession(eighths,.5);assert.equal(session.notes[0].durationBeats*session.beatSeconds,1);
});
test('the guide meets a note exactly at its audio-clock attack, including across strings',()=>{
  const session=createSession(DRILLS.find(d=>d.id==='cordas-agudas'),1.5);
  for(const note of session.notes){const guide=rhythmGuide(session.notes,note.time,session.beatSeconds);assert.equal(guide.to,note);assert.equal(guide.phase,1);}
  const middle=(session.notes[0].time+session.notes[1].time)/2;
  assert.ok(Math.abs(rhythmGuide(session.notes,middle,session.beatSeconds).phase-.5)<1e-8);
  assert.equal(rhythmGuide([],0,1),null);
});
test('longer notation labels get enough horizontal space at half-beat intervals',()=>{
  const notes=DRILLS.find(d=>d.id==='colcheias').notes;
  for(const mode of ['fret','letters','solfege'])for(const width of [320,1000]){
    const layout=tabLayout(width,264,notes,mode);
    assert.ok(layout.beatWidth*.5>=layout.headWidth+24);
    assert.ok(layout.strike<width/2);
  }
});
test('old progress remains valid without a result for the new position drill',()=>{
  const old={version:1,drills:{'primeiro-pulso':{score:800,accuracy:90,plays:3,speed:1}},dates:['2026-12-09'],xp:80,seconds:120};
  const progress=sanitizeProgress(old);assert.equal(progress.xp,80);assert.equal(progress.drills['primeiro-pulso'].plays,3);assert.equal(progress.drills.posicoes,undefined);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as music from '../src/music.mjs';

test('a missed note breaks the combo before the next hit even when rendering is delayed',()=>{
  const session=music.createSession(music.DRILLS[0]);
  for(const note of session.notes.slice(0,4))music.judge(session,note.midi,note.time);
  const next=session.notes[5],hit=music.judge(session,next.midi,next.time);
  assert.equal(session.notes[4].result,'miss');assert.equal(hit.points,100);
  assert.equal(session.combo,1);assert.equal(session.bestCombo,4);
});

test('render cadence does not change the final score or combo',()=>{
  const direct=music.createSession(music.DRILLS[0]),rendered=music.createSession(music.DRILLS[0]);
  for(const index of [0,1,2,3,5,6,8,9]){
    const note=direct.notes[index];music.judge(direct,note.midi,note.time);
    music.expireNotes(rendered,note.time);music.judge(rendered,note.midi,note.time);
  }
  assert.equal(direct.score,rendered.score);assert.equal(direct.combo,rendered.combo);
  assert.deepEqual(direct.notes.map(n=>n.result),rendered.notes.map(n=>n.result));
});

test('a faster equal-accuracy result updates the best speed without losing records',()=>{
  const saved={score:1200,accuracy:100,plays:3,speed:.5},incoming={score:1100,accuracy:100,plays:4,speed:1.25};
  assert.deepEqual(music.mergeDrillProgress(saved,incoming),{score:1200,accuracy:100,plays:4,speed:1.25});
  assert.equal(saved.speed,.5);
});

test('backup merge preserves better accuracy and cannot inflate plays by repeated import',()=>{
  const saved={score:1200,accuracy:100,plays:4,speed:1.25},backup={score:1300,accuracy:80,plays:3,speed:1.5};
  const merged=music.mergeDrillProgress(saved,backup);
  assert.deepEqual(merged,{score:1300,accuracy:100,plays:4,speed:1.25});
  assert.deepEqual(music.mergeDrillProgress(merged,backup),merged);
});

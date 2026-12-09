import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, DRILLS, judge, expireNotes, consumeMisses } from '../src/music.mjs';
import { startApp } from './helpers/app-harness.mjs';

test('losses registered by judgment remain available once even after the render expires nothing',()=>{
 const session=createSession(DRILLS[0]);
 for(const note of session.notes.slice(0,4))judge(session,note.midi,note.time);
 judge(session,session.notes[5].midi,session.notes[5].time);
 assert.equal(expireNotes(session,session.notes[5].time).length,0);
 assert.deepEqual(consumeMisses(session),[session.notes[4]]);assert.deepEqual(consumeMisses(session),[]);
});
test('a wrong attack also preserves the prior loss event',()=>{
 const session=createSession(DRILLS[0]);
 assert.equal(judge(session,20,session.notes[1].time),null);
 assert.equal(consumeMisses(session).length,1);
});
test('the visible hit feedback explains a previous miss without running an animation frame',async()=>{
 const app=startApp('http:');app.elements.get('continue-button').click();app.elements.get('demo-button').click();
 await app.elements.get('play-button').click();
 for(const index of [0,1,2,3,5]){app.context.currentTime=4.16+index;app.elements.get('virtual-pick').click();}
 const feedback=app.elements.get('game-feedback');
 assert.match(feedback.children[1].textContent,/1 nota passou.*combo reiniciado/);
 assert.match(app.elements.get('game-combo').innerHTML,/1<span/);
 assert.equal(app.elements.get('session-position').textContent,'6 / 12 notas');
 app.elements.get('pause-button').click();
});

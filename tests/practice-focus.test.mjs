import test from 'node:test';
import assert from 'node:assert/strict';
import {startApp} from './helpers/app-harness.mjs';
import {DRILLS,tabLayout,FINGER_STYLES} from '../src/music.mjs';
import {ARRANGEMENTS} from '../src/repertoire.mjs';
import {practiceSections} from '../src/practice.mjs';

const walk=node=>[node,...(node.children||[]).filter(child=>typeof child!=='string').flatMap(walk)];
const tick=(app,time)=>{app.context.currentTime=time;[...app.frames.values()].at(-1)?.();};
function openSong(app){app.navigate('songs');walk(app.elements.get('songs-grid')).find(el=>el.dataset?.arrangement==='song-elise-completa'&&el.dataset.action==='practice').click();}
const enter=app=>app.elements.get('focus-toggle').click();
function recordingCanvas(app,width=1366,height=520){
  const operations=[],state={globalAlpha:1},context=new Proxy(state,{get:(target,key)=>key in target?target[key]:(...args)=>{if(key==='beginPath')state.rectangle=null;if(key==='roundRect')state.rectangle=args;if(key==='setLineDash')state.dash=args[0];operations.push({op:key,args,rectangle:state.rectangle,color:state.fillStyle,stroke:state.strokeStyle,alpha:state.globalAlpha,dash:state.dash});},set:(target,key,value)=>(target[key]=value,true)});
  const canvas=app.elements.get('tablature');canvas.getBoundingClientRect=()=>({width,height});canvas.getContext=()=>context;return operations;
}

test('focus relocates the original controls and restores their identity and homes in HTTP and file mode',()=>{
  for(const protocol of ['http:','file:']){
    const app=startApp(protocol);app.elements.get('continue-button').click();
    const ids=['play-button','pause-button','game-score','game-combo','game-feedback','section-progress','practice-mode-label','finger-legend','focus-toggle'];
    const homes=ids.map(id=>({id,node:app.elements.get(id),parent:app.elements.get(id).parentNode}));
    enter(app);assert.equal(app.elements.get('view-practice').classList.contains('focus'),true);
    assert.equal(app.elements.get('play-button').parentNode.id,'focus-transport');assert.equal(app.elements.get('game-feedback').parentNode.id,'focus-cue');
    for(const {id,node}of homes)assert.equal(app.document.getElementById(id),node);
    enter(app);assert.equal(app.elements.get('view-practice').classList.contains('focus'),false);
    for(const {node,parent}of homes)assert.equal(node.parentNode,parent);
    assert.equal(app.elements.get('focus-hud').hidden,true);assert.equal(app.elements.get('play-button').hidden,false);assert.deepEqual(app.errors,[]);
  }
});
test('focus speed uses the real custom factor, respects limits and resets a paused session honestly',async()=>{
  const app=startApp('http:');app.elements.get('continue-button').click();enter(app);
  const custom=app.elements.get('speed-custom');custom.value='73';custom.onchange();
  assert.equal(app.elements.get('focus-factor').textContent,'pontos × 0,73');app.elements.get('focus-speed-up').click();assert.equal(custom.value,'78');
  await app.elements.get('play-button').click();assert.equal(app.elements.get('focus-speed-up').disabled,true);assert.equal(app.elements.get('play-button').hidden,true);
  // Calling the handler also guards against shortcuts firing while a button is disabled.
  app.elements.get('focus-speed-down').click();assert.equal(custom.value,'78');app.elements.get('pause-button').click();
  assert.equal(app.elements.get('play-button').hidden,false);app.elements.get('focus-speed-down').click();assert.equal(custom.value,'73');assert.match(app.elements.get('game-feedback').textContent,/Velocidade ajustada/);
  for(const value of ['10','200']){custom.value=value;custom.onchange();assert.equal(app.elements.get(value==='10'?'focus-speed-down':'focus-speed-up').disabled,true);}
});
test('focus preview remains unscored and section selection preserves preview and repeat without starting capture',async()=>{
  const app=startApp('http:');openSong(app);const preview=app.elements.get('note-preview');preview.checked=true;preview.onchange();enter(app);
  app.elements.get('focus-repeat').click();await app.elements.get('play-button').click();tick(app,4);
  assert.equal(app.requests.length,0);assert.equal(app.elements.get('game-score').textContent,'—');assert.equal(app.elements.get('game-combo').textContent,'—');assert.equal(app.elements.get('focus-factor').textContent,'não pontua');
  app.elements.get('section-progress').children.find(row=>row.dataset.section==='s03').click();
  assert.equal(preview.checked,true);assert.equal(app.elements.get('loop').checked,true);assert.equal(app.elements.get('practice-section').value,'s03');assert.equal(app.requests.length,0);assert.equal(app.elements.get('play-button').disabled,false);
  const active=app.elements.get('section-progress').children.find(row=>row.dataset.section==='s03');assert.equal(active.attributes['aria-current'],'step');assert.equal(active.children[0].attributes['aria-hidden'],'true');
});
test('part map exposes only real stored records, separates guided results, and follows the full-session position',async()=>{
  const activity=ARRANGEMENTS.find(item=>item.id==='song-elise-completa'),app=startApp('http:',{progress:{version:1,dates:[],xp:0,seconds:0,drills:{[activity.id+'--s01']:{score:340,accuracy:90,plays:1,speed:.65,scoreSpeed:.65,scoringVersion:2},[activity.id+'--s02']:{score:100,accuracy:30,plays:1,speed:.5}}}});
  openSong(app);enter(app);const rows=()=>app.elements.get('section-progress').children.filter(row=>row.dataset.section);
  assert.deepEqual(rows().map(row=>row.dataset.state),['done','practice','untrained','untrained']);assert.match(rows()[0].children.at(-1).textContent,/90% · 340 pts · ×0,65/);assert.equal(rows()[2].children.at(-1).textContent,'Ainda não treinada');
  await app.elements.get('play-button').click();const part=practiceSections(activity)[2],beatSeconds=60/(activity.bpm*.65);tick(app,.16+(part.from+2)*beatSeconds);
  assert.equal(rows()[2].attributes['aria-current'],'step');assert.ok(parseFloat(app.document.getElementById('section-playhead').style.left)>40);
  app.elements.get('pause-button').click();const wait=app.elements.get('wait-for-note');wait.checked=true;wait.onchange();assert.ok(rows().every(row=>row.dataset.state==='untrained'));
});
test('Escape and navigation restore focus without leaving a hidden transport; fullscreen failure stays usable',async()=>{
  const app=startApp('http:');app.elements.get('continue-button').click();enter(app);
  app.elements.get('view-practice').requestFullscreen=async()=>{throw Error('not allowed');};await app.elements.get('focus-fullscreen').click();assert.match(app.elements.get('toast').textContent,/modo foco continua/);
  app.dispatch('keydown',{key:'Escape',preventDefault(){}});assert.equal(app.elements.get('focus-toggle').attributes['aria-pressed'],'false');
  enter(app);app.document.fullscreenElement=app.elements.get('view-practice');let exits=0;app.document.exitFullscreen=async()=>{exits++;app.document.fullscreenElement=null;};app.navigate('tuner');
  assert.equal(exits,1);assert.equal(app.elements.get('focus-hud').hidden,true);assert.equal(app.elements.get('view-tuner').hidden,false);
});
test('focus keeps keyboard exploration playable and never presents simulated points as earned points',async()=>{
  const app=startApp('http:');app.elements.get('continue-button').click();app.elements.get('demo-button').click();enter(app);await app.elements.get('play-button').click();
  assert.equal(app.elements.get('tablature').focused,true);tick(app,4.16);app.dispatch('keydown',{code:'Space',repeat:false,target:{tagName:'CANVAS'},preventDefault(){}});
  assert.match(app.elements.get('session-position').textContent,/1 \/ 12/);assert.equal(app.elements.get('game-score').textContent,'—');assert.equal(app.requests.length,0);app.elements.get('pause-button').click();
});
test('preparation and count are in the reserved strip, not painted over notes, with the real pickup count',async()=>{
  const app=startApp('http:',{settings:{preparationSeconds:5}});openSong(app);enter(app);await app.elements.get('play-button').click();tick(app,1);
  assert.equal(app.elements.get('game-feedback').parentNode.id,'focus-cue');assert.match(app.elements.get('game-feedback').className,/prep/);assert.match(app.elements.get('game-feedback').children.at(-1).textContent,/contagem de 2 pulsos/);
  tick(app,5.3);assert.match(app.elements.get('game-feedback').className,/count/);assert.match(app.elements.get('game-feedback').children.at(-1).textContent,/anacruse/);app.elements.get('pause-button').click();
});
test('canvas preserves square finger heads, independent duration bars, plate labels and non-trailing pick',()=>{
  const app=startApp();app.elements.get('continue-button').click();const ops=recordingCanvas(app);enter(app);
  const squares=ops.filter(op=>op.op==='fill'&&op.rectangle&&op.rectangle[2]===op.rectangle[3]);assert.ok(squares.length);assert.ok(squares.every(op=>FINGER_STYLES.some(style=>style.color===op.color)));
  assert.ok(ops.some(op=>op.op==='fillRect'&&op.args[2]===3&&op.args[3]===18));assert.ok(ops.some(op=>op.op==='fillText'&&op.args[0]==='TOQUE'));assert.ok(ops.some(op=>op.op==='bezierCurveTo'));assert.ok(!ops.some(op=>op.op==='quadraticCurveTo'));
});
test('geometry fits the six strings at both requested sizes and keeps the strike shared with the guide',()=>{
  for(const [width,height]of [[1366,520],[812,190],[320,300]])for(const mode of ['fret','letters','solfege']){
    const layout=tabLayout(width,height,DRILLS[0].notes,mode);assert.equal(layout.strike,Math.max(80,width*.18));assert.ok(layout.headWidth>=26&&layout.headWidth<=40);assert.ok(layout.top-layout.headWidth/2>=0);assert.ok(layout.top+5*layout.gap+layout.headWidth/2<height-15);
  }
});
test('a missed head keeps its finger fill and receives a dashed outline and symbol',async()=>{
  const app=startApp('http:');app.elements.get('continue-button').click();const ops=recordingCanvas(app);enter(app);await app.elements.get('play-button').click();ops.length=0;tick(app,4.8);
  assert.ok(ops.some(op=>op.op==='fill'&&op.rectangle?.[2]===op.rectangle?.[3]&&op.color===FINGER_STYLES[0].color&&op.alpha===.35));
  assert.ok(ops.some(op=>op.op==='stroke'&&op.stroke==='#f19e92'&&op.dash?.length===2));assert.ok(ops.some(op=>op.op==='fillText'&&op.args[0]==='×'));app.elements.get('pause-button').click();
});
test('reduced motion uses a static target pick, and a result fades after 900ms without clearing accessible text',async()=>{
  const app=startApp('http:',{reducedMotion:true,settings:{motionGuide:true}});app.elements.get('continue-button').click();const ops=recordingCanvas(app);enter(app);await app.elements.get('play-button').click();
  tick(app,4.4);const first=ops.filter(op=>op.op==='moveTo').at(-1).args;ops.length=0;tick(app,4.7);const next=ops.filter(op=>op.op==='moveTo').at(-1).args;assert.deepEqual(next,first);
  const feedback=app.elements.get('game-feedback');assert.match(feedback.textContent,/Passou/);const original=feedback.textContent;[...app.timeouts.values()].at(-1)();assert.equal(feedback.classList.contains('focus-faded'),true);assert.equal(feedback.textContent,original);app.elements.get('pause-button').click();assert.equal(feedback.classList.contains('focus-faded'),false);
});

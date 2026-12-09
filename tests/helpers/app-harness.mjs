import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const page = await readFile(new URL('../../dist/index.html', import.meta.url), 'utf8');
const inline = page.match(/<script id="corda-app">([\s\S]*?)<\/script>/)?.[1];

export function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

class Element {
  constructor(id='') {
    this.id=id; this.dataset={}; this.hidden=false; this.disabled=false;
    this.children=[]; this.listeners={}; this.attributes={}; this.style={};
    this.classList={add(){},remove(){},toggle(){}};
  }
  append(...items){this.children.push(...items);}
  insertBefore(item,reference){const index=this.children.indexOf(reference);this.children.splice(index<0?this.children.length:index,0,item);}
  replaceChildren(...items){this.children=[...items];this.textContent=items.map(x=>typeof x==='string'?x:x.textContent||'').join('');}
  addEventListener(name,callback){this.listeners[name]=callback;}
  setAttribute(name,value){this.attributes[name]=value;}
  removeAttribute(name){delete this.attributes[name];}
  showModal(){this.open=true;}
  close(){this.open=false;}
  getBoundingClientRect(){return {width:0,height:0};}
  click(){return this.onclick ? this.onclick() : this.listeners.click?.({preventDefault(){}});}
}

export function fakeStream() {
  const listeners={};
  const track={readyState:'live',stops:0,addEventListener:(event,fn)=>listeners[event]=fn,
    stop(){this.readyState='ended';this.stops++;},
    end(){this.readyState='ended';listeners.ended?.();}};
  return {track,getTracks:()=>[track],getAudioTracks:()=>[track]};
}

export function fakeContext(options={}) {
  const listeners={},oscillators=[],bufferSources=[];
  return {
    oscillators,bufferSources,
    async decodeAudioData(bytes){if(options.decodeAudioData)return options.decodeAudioData(bytes);return {duration:20,encodedLength:bytes.byteLength};},
    createBufferSource(){if(options.bufferError)throw options.bufferError;const source={stops:[],connect(){},start(time){this.startedAt=time;},stop(time){this.stops.push(time);},disconnect(){this.disconnected=true;}};bufferSources.push(source);return source;},
    state:options.state||'running',currentTime:0,sampleRate:48000,
    addEventListener:(name,fn)=>listeners[name]=fn,
    changeState(state){this.state=state;listeners.statechange?.();},
    async resume(){await options.resume?.();this.changeState('running');},
    createMediaStreamSource(){return {disconnects:0,connect(){if(options.connectError)throw options.connectError;},disconnect(){this.disconnects++;}};},
    createAnalyser(){return {fftSize:4096,getFloatTimeDomainData(buffer){buffer.fill(0);}};},
    createOscillator(){if(options.oscillatorError)throw options.oscillatorError;const oscillator={frequency:{value:0},stops:[],connect(){},start(time){this.startedAt=time;},stop(time){this.stops.push(time);},disconnect(){this.disconnected=true;}};oscillators.push(oscillator);return oscillator;},
    createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}
  };
}

export function startApp(protocol='file:',options={}) {
  const elements=new Map([...page.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element(m[1])]));
  const navigation=['learn','tuner','progress','about'].map(name=>{const element=new Element();element.dataset.view=name;return element;});
  const toolbar=new Element(),created=[],menu=new Element();menu.children=navigation;
  const errors=[],events={},intervals=new Map(),timeouts=new Map(),frames=new Map();
  let nextId=0;
  const context=options.context||fakeContext(),requests=[];
  const document={documentElement:{dataset:{}},hidden:false,
    getElementById:id=>elements.get(id)||created.find(el=>el.id===id),createElement:()=>{const el=new Element();created.push(el);return el;},createTextNode:text=>text,
    querySelector:selector=>selector==='.sidebar nav'?menu:selector==='.practice-toolbar'?toolbar:selector==='.brand'?new Element():selector==='dialog[open]'?[...elements.values()].find(el=>el.open)||null:null,
    querySelectorAll:selector=>selector==='[data-view]'||selector==='.nav-button'?navigation:selector==='.view'?[...new Set([...elements.values(),...created])].filter(el=>el.id.startsWith('view-')):[],
    addEventListener:(name,fn)=>events[name]=fn};
  const sandbox={document,location:{protocol},window:{addEventListener(){},scrollTo(){}},matchMedia:()=>({matches:false}),
    atob:value=>Buffer.from(value,'base64').toString('binary'),
    localStorage:{getItem:key=>key==='cordalivre.settings.v1'?JSON.stringify({preparationSeconds:0,...options.settings}):null,setItem(){}},
    navigator:{mediaDevices:{getUserMedia(constraints){requests.push(constraints);return options.getUserMedia ? options.getUserMedia(constraints) : Promise.resolve(fakeStream());}}},
    AudioContext:function(){return context;},
    setTimeout(fn){const id=++nextId;timeouts.set(id,fn);return id;},clearTimeout:id=>timeouts.delete(id),
    setInterval(fn){const id=++nextId;intervals.set(id,fn);return id;},clearInterval:id=>intervals.delete(id),
    requestAnimationFrame(fn){const id=++nextId;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),
    console:{error:(...args)=>errors.push(args)}};
  runInNewContext(inline,sandbox);
  for(const element of created)if(element.id)elements.set(element.id,element);
  const navigate=name=>navigation.find(el=>el.dataset.view===name).click();
  return {document,elements,navigation,errors,sandbox,context,requests,intervals,timeouts,frames,navigate,
    hidden(value){document.hidden=value;events.visibilitychange?.();},
    async flush(){for(let i=0;i<10;i++)await Promise.resolve();}};
}

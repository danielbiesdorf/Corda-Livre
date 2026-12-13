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
    this.children=[]; this.listeners={}; this.attributes={}; this.style={setProperty(name,value){this[name]=value;}};this.className='';this.parentNode=null;
    const classes=()=>new Set(this.className.split(/\s+/).filter(Boolean));
    this.classList={add:(...names)=>{this.className=[...new Set([...classes(),...names])].join(' ');},remove:(...names)=>{this.className=[...classes()].filter(name=>!names.includes(name)).join(' ');},contains:name=>classes().has(name),toggle:(name,force)=>{const next=force??!classes().has(name);next?this.classList.add(name):this.classList.remove(name);return next;}};
  }
  append(...items){for(const item of items){if(typeof item!=='string'){item.remove();item.parentNode=this;}this.children.push(item);}}
  insertBefore(item,reference){item.remove();const index=this.children.indexOf(reference);this.children.splice(index<0?this.children.length:index,0,item);item.parentNode=this;}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(child=>child!==this);this.parentNode=null;}}
  replaceChildren(...items){for(const item of this.children)if(typeof item!=='string')item.parentNode=null;this.children=[];this.append(...items);this.textContent=items.map(x=>typeof x==='string'?x:x.textContent||'').join('');}
  focus(){this.focused=true;}
  get parentElement(){return this.parentNode;}
  matches(selector){return selector.startsWith('.')?this.classList.contains(selector.slice(1)):selector.startsWith('#')?this.id===selector.slice(1):this.tagName===selector.toUpperCase();}
  querySelector(selector){for(const child of this.children){if(typeof child==='string')continue;if(child.matches(selector))return child;const found=child.querySelector(selector);if(found)return found;}return null;}
  closest(selector){return this.matches(selector)?this:this.parentNode?.closest(selector);}
  insertAdjacentElement(position,node){if(position==='afterend'&&this.parentNode){const next=this.parentNode.children[this.parentNode.children.indexOf(this)+1];this.parentNode.insertBefore(node,next);}else if(position==='beforebegin'&&this.parentNode)this.parentNode.insertBefore(node,this);else if(position==='afterbegin')this.insertBefore(node,this.children[0]);else this.append(node);}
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
    createBufferSource(){if(options.bufferError)throw options.bufferError;const source={playbackRate:{value:1},stops:[],connect(){},start(time){this.startedAt=time;},stop(time){this.stops.push(time);},disconnect(){this.disconnected=true;}};bufferSources.push(source);return source;},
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
  const initialIds=new Set(elements.keys());
  const navigation=['learn','tuner','progress','about'].map(name=>{const element=new Element();element.dataset.view=name;return element;});
  const toolbar=new Element(),created=[],menu=new Element();menu.children=navigation;
  // A small real tree makes relocation/restoration testable; it is not a CSS/layout engine.
  const root=new Element('root'),stack=[root];
  const template=page.split('<script id="corda-app">')[0].replace(/<style>[\s\S]*?<\/style>/g,'');
  for(const match of template.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi)){
    const [,closing,tag,attrs]=match;if(closing){if(stack.length>1)stack.pop();continue;}
    const id=attrs.match(/\bid="([^"]+)"/)?.[1],node=id?elements.get(id):new Element();node.tagName=tag.toUpperCase();node.className=attrs.match(/\bclass="([^"]+)"/)?.[1]||'';stack.at(-1).append(node);
    if(!['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'].includes(tag.toLowerCase()))stack.push(node);
  }
  const walk=node=>[node,...node.children.filter(child=>typeof child!=='string').flatMap(walk)];
  const byClass=selector=>walk(root).find(node=>node.classList.contains(selector.slice(1)));
  const errors=[],events={},intervals=new Map(),timeouts=new Map(),frames=new Map();
  let nextId=0;
  const context=options.context||fakeContext(),requests=[];
  const document={documentElement:{dataset:{}},hidden:false,
    getElementById:id=>initialIds.has(id)?elements.get(id):created.findLast(el=>el.id===id),createElement:tag=>{const el=new Element();el.tagName=tag.toUpperCase();created.push(el);return el;},createTextNode:text=>text,
    querySelector:selector=>selector==='.sidebar nav'?menu:selector==='.practice-toolbar'?(byClass(selector)||toolbar):selector==='.brand'?(byClass(selector)||new Element()):selector==='dialog[open]'?[...elements.values()].find(el=>el.open)||null:/^\.[\w-]+$/.test(selector)?byClass(selector):null,
    querySelectorAll:selector=>selector==='[data-view]'||selector==='.nav-button'?navigation:selector==='.view'?[...new Set([...elements.values(),...created])].filter(el=>el.id.startsWith('view-')):[],
    addEventListener:(name,fn)=>{const previous=events[name];events[name]=previous?event=>{previous(event);fn(event);}:fn;}};
  const sandbox={document,location:{protocol},window:{addEventListener(){},scrollTo(){}},matchMedia:()=>({matches:!!options.reducedMotion}),
    atob:value=>Buffer.from(value,'base64').toString('binary'),
    localStorage:{getItem:key=>key==='cordalivre.settings.v1'?JSON.stringify({preparationSeconds:0,...options.settings}):key==='cordalivre.progress.v1'&&options.progress?JSON.stringify(options.progress):key==='cordalivre.library.v1'&&options.library?JSON.stringify(options.library):null,setItem:options.setItem||(()=>{})},
    navigator:{mediaDevices:{getUserMedia(constraints){requests.push(constraints);return options.getUserMedia ? options.getUserMedia(constraints) : Promise.resolve(fakeStream());}}},
    AudioContext:function(){return context;},
    setTimeout(fn){const id=++nextId;timeouts.set(id,fn);return id;},clearTimeout:id=>timeouts.delete(id),
    setInterval(fn){const id=++nextId;intervals.set(id,fn);return id;},clearInterval:id=>intervals.delete(id),
    requestAnimationFrame(fn){const id=++nextId;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),
    console:{error:(...args)=>errors.push(args)}};
  runInNewContext(inline,sandbox);
  for(const element of created)if(element.id)elements.set(element.id,element);
  const navigate=name=>navigation.find(el=>el.dataset.view===name).click();
  return {document,elements,navigation,errors,sandbox,context,requests,intervals,timeouts,frames,navigate,dispatch:(name,event)=>events[name]?.(event),
    hidden(value){document.hidden=value;events.visibilitychange?.();},
    async flush(){for(let i=0;i<10;i++)await Promise.resolve();}};
}

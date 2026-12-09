import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script, runInNewContext } from 'node:vm';

const html = await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const inline = html.match(/<script id="corda-app">([\s\S]*?)<\/script>/)?.[1];

class Element {
  constructor(id='') { this.id=id;this.dataset={};this.hidden=false;this.children=[];this.listeners={};this.attributes={};this.style={};this.classList={add(){},remove(){},toggle(){}}; }
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=[...items];}
  addEventListener(name,callback){this.listeners[name]=callback;}
  setAttribute(name,value){this.attributes[name]=value;}
  removeAttribute(name){delete this.attributes[name];}
  showModal(){this.open=true;}
  close(){this.open=false;}
  getBoundingClientRect(){return {width:0,height:0};}
  click(){if(this.onclick)this.onclick();if(this.listeners.click)this.listeners.click({preventDefault(){}});}
}
function startApp(protocol='file:') {
  const elements = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element(m[1])]));
  const navigation = ['learn','tuner','progress','about'].map(name=>{const e=new Element();e.dataset.view=name;return e;});
  const brand=new Element(),errors=[];
  const document = {
    documentElement:{dataset:{}},
    getElementById:id=>elements.get(id),
    createElement:()=>new Element(),createTextNode:text=>text,
    querySelector:selector=>selector==='.brand'?brand:null,
    querySelectorAll:selector=>selector==='[data-view]'||selector==='.nav-button'?navigation:selector==='.view'?[...elements.values()].filter(e=>e.id.startsWith('view-')):[],
    addEventListener(){}
  };
  const sandbox={document,location:{protocol},window:{addEventListener(){},scrollTo(){}},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},console:{error:(...args)=>errors.push(args)}};
  runInNewContext(inline,sandbox);
  return {document,elements,navigation,errors,sandbox};
}
test('single HTML has no external script, module, stylesheet or icon dependency',async()=>{
  assert.ok(inline);new Script(inline);
  assert.doesNotMatch(html,/<script[^>]+(?:src=|type="module")/i);
  assert.doesNotMatch(html,/<link[^>]+href="\.\//i);
  assert.doesNotMatch(inline,/^\s*(?:import|export)\s/m);
  assert.equal(await readFile(new URL('../dist/Corda Livre.html',import.meta.url),'utf8'),html);
});
test('classic script initializes and wires the three reported buttons without HTTP or module loading',()=>{
  for(const protocol of ['file:','http:']){
    const {document,elements,navigation,errors}=startApp(protocol);
    assert.deepEqual(errors,[]);assert.equal(document.documentElement.dataset.appReady,'true');
    assert.equal(elements.get('boot-status').hidden,true);
    assert.equal(elements.get('file-mode').hidden,protocol!=='file:');
    assert.equal(elements.get('chapters').children.length,4);
    navigation.find(n=>n.dataset.view==='tuner').click();
    assert.equal(elements.get('view-tuner').hidden,false);assert.equal(elements.get('view-learn').hidden,true);
    elements.get('settings-open').click();assert.equal(elements.get('settings-dialog').open,true);
    elements.get('continue-button').click();assert.equal(elements.get('view-practice').hidden,false);
    assert.equal(elements.get('drill-title').textContent,'Encontre o pulso');
  }
});
test('startup errors surface a visible message instead of leaving silently dead controls',()=>{
  const {elements,sandbox}=startApp();
  delete sandbox.matchMedia;
  runInNewContext(inline,sandbox);
  assert.equal(elements.get('boot-status').hidden,false);
  assert.match(elements.get('boot-status').textContent,/não conseguiu iniciar/);
});

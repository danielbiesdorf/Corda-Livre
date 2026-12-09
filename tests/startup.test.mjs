import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script, runInNewContext } from 'node:vm';
import { startApp } from './helpers/app-harness.mjs';

const html = await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const inline = html.match(/<script id="corda-app">([\s\S]*?)<\/script>/)?.[1];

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

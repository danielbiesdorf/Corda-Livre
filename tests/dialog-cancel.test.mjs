import test from 'node:test';
import assert from 'node:assert/strict';
import {startApp} from './helpers/app-harness.mjs';

test('Escape after an earlier save restores settings instead of reusing the old dialog result',()=>{
  const {elements,sandbox}=startApp();
  const writes=[];
  sandbox.localStorage.setItem=(key,value)=>writes.push([key,value]);
  const dialog=elements.get('settings-dialog'),latency=elements.get('latency');
  elements.get('settings-open').click();
  latency.value='100';dialog.returnValue='save';dialog.close();dialog.listeners.close();
  assert.equal(writes.length,1);assert.equal(JSON.parse(writes[0][1]).latency,100);
  elements.get('settings-open').click();
  latency.value='200';
  // Native Escape closes without replacing returnValue. Only a save button may set it to save.
  dialog.close();dialog.listeners.close();
  assert.equal(writes.length,1);
  assert.equal(latency.value,100);
});

test('Escape after an earlier reset cannot reuse confirmation and erase subsequent progress',()=>{
  const {elements,sandbox}=startApp();
  const writes=[];
  sandbox.localStorage.setItem=(key,value)=>writes.push([key,value]);
  const dialog=elements.get('reset-dialog');
  elements.get('reset-progress').click();dialog.returnValue='confirm';dialog.close();dialog.listeners.close();
  assert.equal(writes.length,1);
  elements.get('reset-progress').click();dialog.close();dialog.listeners.close();
  assert.equal(writes.length,1);
});

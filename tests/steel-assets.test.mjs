import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ACTIVITIES} from '../src/repertoire.mjs';

test('every activity string/fret has a licensed, checksum-verified recording embedded in the standalone HTML',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../assets/steel-guitar/manifest.json',import.meta.url),'utf8'));
  assert.equal(manifest.license,'CC0-1.0');assert.match(manifest.commit,/^[a-f0-9]{40}$/);
  const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
  const embedded=JSON.parse(html.match(/const STEEL_SAMPLES = (\[[^\n]+\]);/)[1]);
  assert.equal(embedded.length,manifest.samples.length);
  for(const sample of manifest.samples){
    const bytes=await readFile(new URL('../assets/steel-guitar/'+sample.file,import.meta.url));
    assert.equal(bytes.subarray(0,4).toString(),'OggS');assert.equal(bytes.length,sample.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sample.sha256);
    const entry=embedded.find(item=>item.string===sample.string&&item.fret===sample.fret);
    assert.equal(entry.midi,sample.midi);assert.deepEqual(Buffer.from(entry.data,'base64'),bytes);
  }
  for(const note of ACTIVITIES.flatMap(drill=>drill.notes))assert.ok(manifest.samples.some(sample=>sample.string===note.string&&sample.fret===note.fret&&sample.midi===note.midi));
  assert.match(html,/CC0 1.0 Universal/);
});

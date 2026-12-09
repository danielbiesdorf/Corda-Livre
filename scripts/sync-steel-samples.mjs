import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ACTIVITIES} from '../src/repertoire.mjs';
const base=new URL('../assets/steel-guitar/',import.meta.url),path=new URL('manifest.json',base);
const manifest=JSON.parse(await readFile(path,'utf8'));
const notes=[...new Map(ACTIVITIES.flatMap(item=>item.notes).map(note=>[`${note.string}:${note.fret}`,note])).values()];
const missing=notes.filter(note=>!manifest.samples.some(sample=>sample.string===note.string&&sample.fret===note.fret));
if(!process.argv.includes('--download')){console.log(JSON.stringify({missing:missing.map(note=>({string:note.string,fret:note.fret,midi:note.midi})),command:'npm run samples:sync -- --download'},null,2));process.exit(0);}
const strings=['HighE','B','G','D','A','LowE'],names=['C','Cs','D','Ds','E','F','Fs','G','Gs','A','As','B'];
const added=[];
// Download assets only; never execute external code or fetch during ordinary build/use.
for(const note of missing){
  if(note.string<0||note.string>5||!Number.isInteger(note.midi))throw Error('Invalid sample target.');
  const name=names[note.midi%12]+(Math.floor(note.midi/12)-1),file=`INSGuitarSteel_String${strings[note.string]}_Vel02_${name}_01.ogg`;
  const url=`https://raw.githubusercontent.com/facebookincubator/Meta-open-sound/${manifest.commit}/${manifest.sourceDirectory}/${file}`;
  const response=await fetch(url);if(!response.ok)throw Error('Sample unavailable: '+file+' ('+response.status+')');
  const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>1024*1024||bytes.subarray(0,4).toString()!=='OggS')throw Error('Invalid Ogg file.');
  await writeFile(new URL(file,base),bytes);
  added.push({string:note.string,fret:note.fret,midi:note.midi,file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
manifest.samples.push(...added);await writeFile(path,JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({added:added.length,total:manifest.samples.length,bytes:manifest.samples.reduce((sum,item)=>sum+item.bytes,0)}));

import {readFile,writeFile,mkdir,readdir,rename,stat} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {adaptScore} from './lib/adapt-score.mjs';

const args=process.argv.slice(2),option=name=>{const index=args.indexOf(name);return index>=0?args[index+1]:null;};
const root=fileURLToPath(new URL('../',import.meta.url));
if(!option('--manifest')){console.log('Uso: node scripts/import-musicxml.mjs --manifest content/collection.json [--fetch] [--activate]\nLê .musicxml/.xml/.mxl em lote, gera relatórios e arranjos monofônicos. --activate exige reviewed=true em cada item.');process.exit(args.includes('--help')?0:1);}
const manifestPath=resolve(option('--manifest')),base=dirname(manifestPath);
const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
if(manifest.version!==1||!Array.isArray(manifest.jobs)||manifest.jobs.length>100)throw Error('Manifesto inválido (máximo 100 itens).');
const outDir=resolve(option('--out')||join(root,'content/imported'));
await mkdir(outDir,{recursive:true});
const results=[],seen=new Set();
const atomic=async(path,text)=>{const temp=path+'.tmp';await writeFile(temp,text,'utf8');await rename(temp,path);};
for(const job of manifest.jobs){
  try {
    if(!/^[a-z0-9][a-z0-9-]{1,79}$/.test(job.id)||!/^[a-z0-9][a-z0-9-]{1,79}$/.test(job.songId)||seen.has(job.id))throw Error('ID inválido ou duplicado.');seen.add(job.id);
    if(!job.license||!job.attribution||!job.sourceUrl)throw Error('Informe licença, crédito e fonte por arquivo.');
    const url=new URL(job.sourceUrl);if(url.protocol!=='https:'||url.username||url.password)throw Error('A fonte precisa ser HTTPS sem credenciais.');
    if(!Number.isInteger(job.level)||job.level<1||job.level>10||!job.name)throw Error('Nome ou nível inválido.');
    const expectedHash=job.sha256?.toLowerCase();
    if(expectedHash&&!/^[a-f0-9]{64}$/.test(expectedHash))throw Error('SHA-256 inválido.');
    const input=resolve(base,job.file);if(!/\.(musicxml|xml|mxl)$/i.test(input))throw Error('Formato não suportado; use MusicXML ou MXL.');
    let bytes;
    try {if((await stat(input)).size>10*1024*1024)throw Error('Arquivo excede 10 MB.');bytes=await readFile(input);}catch(error){
      if(error.code!=='ENOENT'||!args.includes('--fetch'))throw error;
      const response=await fetch(url);if(!response.ok)throw Error('Falha no download: '+response.status);
      if(Number(response.headers.get('content-length'))>10*1024*1024)throw Error('Arquivo remoto excede 10 MB.');
      const chunks=[];let total=0;
      for await(const chunk of response.body){total+=chunk.length;if(total>10*1024*1024)throw Error('Arquivo excede 10 MB.');chunks.push(chunk);}
      bytes=Buffer.concat(chunks);
      if(!expectedHash)throw Error('Download exige SHA-256 fixado no manifesto.');
      if(createHash('sha256').update(bytes).digest('hex')!==expectedHash)throw Error('SHA-256 diferente do esperado.');
      await mkdir(dirname(input),{recursive:true});await writeFile(input,bytes);
    }
    const hash=createHash('sha256').update(bytes).digest('hex');
    if(expectedHash&&expectedHash!==hash)throw Error('SHA-256 diferente do esperado.');
    const shell=process.env.CORDA_POWERSHELL||'pwsh';
    const raw=execFileSync(shell,['-NoProfile','-NonInteractive','-File',join(root,'scripts/read-musicxml.ps1'),'-InputPath',input,'-PartId',job.part||'P1','-Staff',String(job.staff??1)],{encoding:'utf8',maxBuffer:32*1024*1024,windowsHide:true});
    const score=JSON.parse(raw.replace(/^\uFEFF/,''));
    const {arrangement,report}=adaptScore(score,job);
    const song={id:job.songId,title:job.title||score.title,composer:job.composer||score.composer,aliases:job.aliases||'',theme:['stars','elise','joy'].includes(job.theme)?job.theme:'elise',symbol:job.symbol||'♫',description:job.description||'Arranjo de melodia importado de partitura.',source:job.sourceUrl};
    const imported={version:1,reviewed:job.reviewed===true,song,arrangement,source:{url:job.sourceUrl,sha256:hash,license:job.license,attribution:job.attribution},report};
    await atomic(join(outDir,job.id+'.json'),JSON.stringify(imported,null,2)+'\n');
    results.push({id:job.id,ok:true,notes:report.notes,sourceMeasures:report.sourceMeasures,playedMeasures:report.playedMeasures,seconds:report.seconds,reviewed:imported.reviewed});
  } catch(error){results.push({id:job.id||'invalid',ok:false,error:error.code==='ENOENT'&&String(error.path).includes('pwsh')?'Importação requer PowerShell 7 (pwsh) ou CORDA_POWERSHELL apontando para ele. O app não precisa dele.':error.message});}
}
await atomic(join(outDir,'report.json'),JSON.stringify({version:1,results},null,2)+'\n');
if(args.includes('--activate')){
  if(results.some(item=>!item.ok))throw Error('Há falhas no lote; catálogo ativo preservado. Veja report.json.');
  const sources=[],activeIds=new Set();
  for(const file of (await readdir(outDir)).filter(file=>file.endsWith('.json')&&file!=='report.json').sort()){
    const item=JSON.parse(await readFile(join(outDir,file),'utf8'));
    if(item.version!==1||!item.song?.id||!item.arrangement?.id||item.arrangement.songId!==item.song.id||activeIds.has(item.arrangement.id))throw Error('Dados inválidos ou ID duplicado em '+file+'; catálogo ativo preservado.');
    activeIds.add(item.arrangement.id);
    if(item.reviewed!==true)throw Error('Revise '+file+' e marque reviewed=true antes de ativar.');
    sources.push(item);
  }
  const songs=[...new Map(sources.map(item=>[item.song.id,item.song])).values()];
  const arrangements=sources.map(item=>({...item.arrangement,provenance:item.source}));
  const target=resolve(option('--catalog')||join(root,'src/imported-repertoire.mjs'));
  await atomic(target,'// Generated by scripts/import-musicxml.mjs; edit the source manifest, not this file.\nexport const IMPORTED_SONGS = '+JSON.stringify(songs)+';\nexport const IMPORTED_ARRANGEMENTS = '+JSON.stringify(arrangements)+';\n');
}
console.log(JSON.stringify(results,null,2));if(results.some(item=>!item.ok))process.exitCode=1;

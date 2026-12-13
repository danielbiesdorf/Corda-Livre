// Local, bounded MusicXML reader. Never evaluates XML, resolves entities or fetches URLs.
export const IMPORT_LIMITS=Object.freeze({fileBytes:4*1024*1024,xmlBytes:8*1024*1024,nodes:100000,notes:4000,library:20});

function xmlText(value){
  return value.replace(/&([^;\s]+);/g,(_,entity)=>{
    const basic={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};if(Object.hasOwn(basic,entity))return basic[entity];
    const numeric=/^#x[0-9a-f]+$/i.test(entity)?parseInt(entity.slice(2),16):/^#[0-9]+$/.test(entity)?Number(entity.slice(1)):NaN;
    if(!Number.isInteger(numeric)||numeric<1||numeric>0x10ffff||numeric>=0xd800&&numeric<=0xdfff)throw Error('Entidade XML não suportada.');return String.fromCodePoint(numeric);
  });
}
function xmlTree(text){
  if(typeof text!=='string'||text.length>IMPORT_LIMITS.xmlBytes)throw Error('Partitura excede 8 MiB.');
  if(/<!ENTITY|<!DOCTYPE[^>]*\[/i.test(text))throw Error('Declarações de entidades XML não são permitidas.');
  text=text.replace(/^\uFEFF/,'').replace(/<\?xml[^?]*\?>/,'').replace(/<!DOCTYPE[^>]*>/i,'');
  const root={name:'#document',children:[],text:'',attributes:{}},stack=[root];let at=0,count=0;
  while(at<text.length){
    if(text.startsWith('<!--',at)){const end=text.indexOf('-->',at+4);if(end<0)throw Error('Comentário XML incompleto.');at=end+3;continue;}
    if(text.startsWith('<?',at)){const end=text.indexOf('?>',at+2);if(end<0)throw Error('Instrução XML incompleta.');at=end+2;continue;}
    if(text.startsWith('<![CDATA[',at)){const end=text.indexOf(']]>',at+9);if(end<0)throw Error('CDATA incompleto.');stack.at(-1).text+=text.slice(at+9,end);at=end+3;continue;}
    if(text[at]!=='<'){const end=text.indexOf('<',at),stop=end<0?text.length:end;stack.at(-1).text+=xmlText(text.slice(at,stop));at=stop;continue;}
    const token=/^<\s*(\/?)\s*([A-Za-z_][\w:.-]*)(\s[^<>]*?|\s*)(\/?)>/.exec(text.slice(at));
    if(!token)throw Error('XML inválido ou declaração não suportada.');
    const [,closing,qualified,attributes,selfClosing]=token,name=qualified.split(':').at(-1);
    if(closing){if(stack.length===1||stack.at(-1).qualified!==qualified||attributes.trim()||selfClosing)throw Error('Fechamento XML inválido.');stack.pop();}
    else{
      if(++count>IMPORT_LIMITS.nodes||stack.length>64)throw Error('Partitura complexa demais; importe um trecho menor.');
      const attrs=Object.create(null);let rest=attributes;
      while(rest.trim()){
        const attribute=/^\s+([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(rest);if(!attribute)throw Error('Atributo XML inválido.');
        if(Object.hasOwn(attrs,attribute[1]))throw Error('Atributo XML duplicado.');attrs[attribute[1]]=xmlText(attribute[2]??attribute[3]);rest=rest.slice(attribute[0].length);
      }
      const node={name,qualified,attributes:attrs,children:[],text:''};stack.at(-1).children.push(node);if(!selfClosing)stack.push(node);
    }
    at+=token[0].length;
  }
  if(stack.length!==1||root.children.length!==1||root.text.trim())throw Error('Documento XML incompleto.');return root.children[0];
}
const kids=(node,name)=>node.children.filter(child=>child.name===name);
const kid=(node,name)=>node?.children.find(child=>child.name===name);
function atPath(node,path){for(const name of path.split('/'))node=kid(node,name);return node;}
const value=(node,path,fallback='')=>atPath(node,path)?.text.trim()||fallback;
function numeric(node,path,fallback=0){const text=value(node,path);if(!text)return fallback;const number=Number(text);if(!Number.isFinite(number))throw Error('Número inválido na partitura.');return number;}
function descendants(node,name){return node.children.flatMap(child=>[...(child.name===name?[child]:[]),...descendants(child,name)]);}
function documentScore(text){const root=xmlTree(text);if(root.name!=='score-partwise')throw Error('Use MusicXML score-partwise; PDF, áudio e score-timewise não são suportados.');return root;}
function scoreMetadata(root){return {title:value(root,'work/work-title',value(root,'movement-title','Sem título')),composer:kids(atPath(root,'identification')||{children:[]},'creator').find(node=>node.attributes.type==='composer')?.text.trim()||'',rights:value(root,'identification/rights')};}
export function inspectMusicXML(text){
  const root=documentScore(text),names=new Map(kids(atPath(root,'part-list')||{children:[]},'score-part').map(part=>[part.attributes.id,value(part,'part-name',part.attributes.id)]));
  const parts=kids(root,'part').map(part=>({id:part.attributes.id,name:names.get(part.attributes.id)||part.attributes.id,staves:[...new Set([1,...descendants(part,'staff').map(node=>Number(node.text))])].filter(n=>Number.isInteger(n)&&n>=1&&n<=16).sort((a,b)=>a-b)}));
  if(!parts.length||parts.length>32||parts.some(part=>!part.id))throw Error('Partitura sem partes válidas (máximo 32).');
  return {...scoreMetadata(root),parts};
}
export function readMusicXML(text,{partId,staff=1}={}){
  const root=documentScore(text),parts=kids(root,'part'),part=parts.find(node=>node.attributes.id===(partId??parts[0]?.attributes.id));if(!part)throw Error('Parte não encontrada.');
  if(!Number.isInteger(staff)||staff<1||staff>16)throw Error('Pauta inválida.');
  const measures=kids(part,'measure');if(!measures.length||measures.length>1500)throw Error('Use uma partitura com até 1500 compassos.');
  let divisions=1,beats=4,unit=4,transpose=0,graces=0,unpitched=0,noteCount=0;
  const results=[],tempos=[],unsupported=[],steps={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  const sound=(node,measure,cursor)=>{if(node.attributes.tempo!==undefined){const tempo=Number(node.attributes.tempo);if(!(tempo>0&&Number.isFinite(tempo)))throw Error('Andamento inválido.');tempos.push({quarterBpm:tempo,measure,at:cursor});}for(const key of ['dacapo','dalsegno','tocoda','fine'])if(node.attributes[key]!==undefined)unsupported.push('Salto '+key);};
  for(const measure of measures){
    let cursor=0,extent=0,lastStart=0;const notes=[];
    for(const item of measure.children){
      if(item.name==='attributes'){
        divisions=numeric(item,'divisions',divisions);if(!(divisions>0&&divisions<=1000000))throw Error('Divisões inválidas.');
        if(kid(item,'time')){const beatText=value(item,'time/beats');if(!/^\d+$/.test(beatText))throw Error('Compasso aditivo não suportado.');beats=Number(beatText);unit=numeric(item,'time/beat-type',4);}
        if(kid(item,'transpose'))transpose=numeric(item,'transpose/chromatic')+12*numeric(item,'transpose/octave-change');
      }else if(item.name==='backup'){cursor-=numeric(item,'duration')/divisions;if(cursor<-.000001)throw Error('Backup antes do compasso.');cursor=Math.max(0,cursor);}
      else if(item.name==='forward'){const duration=numeric(item,'duration')/divisions;if(duration<0)throw Error('Duração inválida.');cursor+=duration;extent=Math.max(extent,cursor);}
      else if(item.name==='direction'){
        const sounds=descendants(item,'sound');for(const node of sounds)sound(node,measure.attributes.number,cursor);
        if(!sounds.some(node=>node.attributes.tempo!==undefined))for(const mark of descendants(item,'metronome')){
          const units={whole:4,half:2,quarter:1,eighth:.5,'16th':.25},base=units[value(mark,'beat-unit')],rate=numeric(mark,'per-minute',0),dots=kids(mark,'beat-unit-dot').length;
          if(base&&rate>0)tempos.push({quarterBpm:base*rate*(2-2**(-dots)),measure:measure.attributes.number,at:cursor});
        }
      }else if(item.name==='sound')sound(item,measure.attributes.number,cursor);
      else if(item.name==='note'){
        const selectedStaff=numeric(item,'staff',1);if(kid(item,'grace')){if(selectedStaff===staff)graces++;continue;}
        const duration=numeric(item,'duration')/divisions;if(!(duration>0))throw Error('Nota/pausa sem duração positiva.');
        const start=kid(item,'chord')?lastStart:cursor;if(!kid(item,'chord')){lastStart=start;cursor+=duration;}extent=Math.max(extent,start+duration);
        if(selectedStaff!==staff||kid(item,'rest'))continue;
        if(kid(item,'unpitched')){unpitched++;continue;}
        const step=value(item,'pitch/step'),alter=numeric(item,'pitch/alter'),octave=numeric(item,'pitch/octave',NaN);
        if(!Object.hasOwn(steps,step)||!Number.isInteger(alter)||!Number.isInteger(octave))throw Error('Altura inválida ou microtonal.');
        const midi=12*(octave+1)+steps[step]+alter+transpose;if(!Number.isInteger(midi)||midi<0||midi>127)throw Error('Nota fora da faixa MIDI.');
        const ties=kids(item,'tie').map(node=>node.attributes.type);notes.push({midi,at:start,duration,voice:value(item,'voice','1'),tieStart:ties.includes('start'),tieStop:ties.includes('stop')});
        if(++noteCount>12000)throw Error('Partitura excede 12000 notas na pauta; importe um trecho.');
      }
    }
    if(!(extent>0&&extent<=256))throw Error('Compasso vazio ou duração fora do suporte.');
    if(['measure-repeat','beat-repeat','multiple-rest'].some(name=>descendants(measure,name).length))unsupported.push('Compassos condensados');
    const barlines=kids(measure,'barline'),repeats=barlines.flatMap(line=>kids(line,'repeat')),endings=barlines.flatMap(line=>kids(line,'ending'));
    const backward=repeats.find(node=>node.attributes.direction==='backward'),ending=endings.find(node=>node.attributes.type==='start');
    const endingStart=ending?String(ending.attributes.number||'').split(',').map(Number):[];if(endingStart.some(n=>!Number.isInteger(n)||n<1||n>8))throw Error('Casa de repetição inválida.');
    results.push({number:measure.attributes.number||String(results.length+1),quarters:extent,beatsPerBar:beats,beatUnit:unit,notes,repeatStart:repeats.some(node=>node.attributes.direction==='forward'),repeatEnd:!!backward,repeatTimes:backward?.attributes.times===undefined?2:Number(backward.attributes.times),endingStart,endingEnd:endings.some(node=>['stop','discontinue'].includes(node.attributes.type))});
  }
  return {version:1,...scoreMetadata(root),parts:parts.map(node=>node.attributes.id),part:part.attributes.id,staff,graceNotesOmitted:graces,unpitchedOmitted:unpitched,tempos,unsupported,measures:results};
}

function crc32(bytes){let value=0xffffffff;for(const byte of bytes){value^=byte;for(let bit=0;bit<8;bit++)value=value>>>1^((value&1)?0xedb88320:0);}return (value^0xffffffff)>>>0;}
function scoreBytesText(bytes){
  let encoding=bytes[0]===255&&bytes[1]===254||bytes[0]===60&&bytes[1]===0?'utf-16le':bytes[0]===254&&bytes[1]===255||bytes[0]===0&&bytes[1]===60?'utf-16be':'utf-8';
  if(encoding==='utf-8'){const declaration=String.fromCharCode(...bytes.subarray(0,256)).match(/<\?xml[^?]*encoding\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();if(['utf-8','iso-8859-1','windows-1252'].includes(declaration))encoding=declaration;}
  try{return new TextDecoder(encoding,{fatal:true}).decode(bytes);}catch{throw Error('Codificação da partitura inválida. Exporte novamente em MusicXML UTF-8.');}
}
export async function unpackMXL(bytes){
  if(bytes.byteLength>IMPORT_LIMITS.fileBytes||bytes.byteLength<22)throw Error('MXL inválido ou maior que 4 MiB.');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let end=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(view.getUint32(i,true)===0x06054b50&&i+22+view.getUint16(i+20,true)===bytes.length){end=i;break;}
  if(end<0||view.getUint16(end+4,true)||view.getUint16(end+6,true))throw Error('MXL/ZIP inválido ou dividido.');
  const count=view.getUint16(end+10,true),offset=view.getUint32(end+16,true),size=view.getUint32(end+12,true);if(count>200||count!==view.getUint16(end+8,true)||offset+size>end)throw Error('Índice MXL inválido.');
  const entries=new Map();let at=offset,total=0;
  for(let i=0;i<count;i++){
    if(at+46>offset+size||view.getUint32(at,true)!==0x02014b50)throw Error('Índice MXL incompleto.');
    const flags=view.getUint16(at+8,true),method=view.getUint16(at+10,true),length=view.getUint32(at+20,true),expanded=view.getUint32(at+24,true),nameLength=view.getUint16(at+28,true),extra=view.getUint16(at+30,true),comment=view.getUint16(at+32,true),local=view.getUint32(at+42,true);
    if(at+46+nameLength+extra+comment>offset+size||flags&1||![0,8].includes(method)||local===0xffffffff)throw Error('MXL criptografado ou formato ZIP não suportado.');
    const name=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(at+46,at+46+nameLength));
    if(!name||name.startsWith('/')||name.includes('\\')||name.includes('\0')||name.includes(':')||name.split('/').includes('..')||entries.has(name))throw Error('Caminho MXL inválido ou duplicado.');
    total+=expanded;if(expanded>IMPORT_LIMITS.xmlBytes||total>2*IMPORT_LIMITS.xmlBytes)throw Error('MXL expandido excede o limite.');
    entries.set(name,{flags,method,length,expanded,local,crc:view.getUint32(at+16,true)});at+=46+nameLength+extra+comment;
  }
  const extract=async name=>{
    const entry=entries.get(name);if(!entry)throw Error('Arquivo ausente no MXL.');const p=entry.local;
    if(p+30>offset||view.getUint32(p,true)!==0x04034b50)throw Error('Cabeçalho MXL inválido.');
    const nameLength=view.getUint16(p+26,true),extra=view.getUint16(p+28,true),start=p+30+nameLength+extra;
    if(view.getUint16(p+8,true)!==entry.method||start+entry.length>offset||new TextDecoder().decode(bytes.subarray(p+30,p+30+nameLength))!==name)throw Error('Entrada MXL inconsistente.');
    const input=bytes.subarray(start,start+entry.length);let output;
    if(entry.method===0)output=input;else{
      let decoder;try{decoder=new DecompressionStream('deflate-raw');}catch{throw Error('Este navegador não descompacta MXL. Exporte MusicXML (.musicxml/.xml) no editor de partituras.');}
      const reader=new Blob([input]).stream().pipeThrough(decoder).getReader(),chunks=[];let length=0;
      try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>entry.expanded||length>IMPORT_LIMITS.xmlBytes)throw Error('MXL expandido excede o limite.');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
      output=new Uint8Array(length);let cursor=0;for(const chunk of chunks){output.set(chunk,cursor);cursor+=chunk.length;}
    }
    if(output.length!==entry.expanded||crc32(output)!==entry.crc)throw Error('Arquivo MXL corrompido.');return scoreBytesText(output);
  };
  const container=entries.get('META-INF/container.xml');if(!container||container.expanded>65536)throw Error('MXL sem container.xml válido.');
  const tree=xmlTree(await extract('META-INF/container.xml')),roots=descendants(tree,'rootfile'),root=roots.find(node=>node.attributes['media-type']==='application/vnd.recordare.musicxml+xml')||roots[0];
  if(!root)throw Error('MXL sem partitura principal.');return extract(root.attributes['full-path']);
}
export async function readScoreFile(file){
  if(!file||!Number.isFinite(file.size)||file.size>IMPORT_LIMITS.fileBytes)throw Error('Escolha um arquivo de até 4 MiB.');
  if(/\.mxl$/i.test(file.name))return unpackMXL(new Uint8Array(await file.arrayBuffer()));
  if(!/\.(musicxml|xml)$/i.test(file.name))throw Error('Use MusicXML (.musicxml/.xml), MXL ou backup JSON do Corda Livre. PDF, MP3, Guitar Pro e links ainda não são importados.');
  return scoreBytesText(new Uint8Array(await file.arrayBuffer()));
}

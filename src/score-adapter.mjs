import { STRINGS } from './music.mjs';
const round=value=>Math.round(value*1e9)/1e9;

export function unfoldMeasures(measures) {
  if(!Array.isArray(measures)||!measures.length||measures.length>5000)throw Error('Partitura sem compassos válidos.');
  const regions=new Map();let start=null,ending=[];
  const tagged=measures.map((measure,index)=>{
    if(measure.repeatStart){if(start!==null)throw Error('Repetições aninhadas ainda não são suportadas.');start=index;}
    if(measure.repeatEnd){const from=start??0,times=measure.repeatTimes??2;if(!Number.isInteger(times)||times<1||times>8)throw Error('Número de repetições inválido.');regions.set(from,{end:index,times});start=null;}
    if(measure.endingStart?.length)ending=measure.endingStart;
    const result={...measure,endings:[...ending]};if(measure.endingEnd)ending=[];
    return result;
  });
  if(start!==null)throw Error('Repetição sem fechamento.');
  const played=[];let index=0,lastPass=1;
  while(index<tagged.length){
    const region=regions.get(index);
    if(region){
      for(let pass=1;pass<=region.times;pass++)for(let cursor=index;cursor<=region.end;cursor++){
        const measure=tagged[cursor];if(!measure.endings.length||measure.endings.includes(pass))played.push({...measure,pass});
      }
      lastPass=region.times;index=region.end+1;
    } else {
      const measure=tagged[index++];if(!measure.endings.length||measure.endings.includes(lastPass))played.push({...measure,pass:lastPass});
    }
    if(played.length>10000)throw Error('Expansão excede 10000 compassos.');
  }
  return played;
}

export function mapGuitar(notes,{transpose=-12,minMidi=48,maxMidi=76,maxFret=12}={}) {
  if(!Number.isInteger(transpose)||Math.abs(transpose)>48||!Number.isInteger(minMidi)||!Number.isInteger(maxMidi)||minMidi<0||maxMidi>127||minMidi>maxMidi||!Number.isInteger(maxFret)||maxFret<0||maxFret>20)throw Error('Faixa/transposição inválida.');
  let folds=0;const pitches=notes.map(note=>{
    let midi=note.midi+transpose;
    while(midi<minMidi){midi+=12;folds++;}while(midi>maxMidi){midi-=12;folds++;}
    if(midi<minMidi)throw Error('Faixa menor que uma oitava não comporta a nota.');
    return midi;
  });
  // Global path through hand positions; color follows the chosen finger, not fret % 4.
  const layers=[];
  for(let index=0;index<pitches.length;index++){
    const candidates=[];
    for(let string=0;string<6;string++){
      const fret=pitches[index]-STRINGS[string];if(fret<0||fret>maxFret)continue;
      for(let position=1;position<=Math.max(1,maxFret-3);position++){
        const finger=fret===0?0:fret-position+1;if(fret!==0&&(finger<1||finger>4))continue;
        let cost=position*.035+fret*.012+(fret===0?0:.03),previous=-1;
        if(index){let best=Infinity;const before=layers[index-1];
          for(let cursor=0;cursor<before.length;cursor++){
            const prior=before[cursor];
            const movement=Math.abs(prior.position-position)*1.35+Math.abs(prior.string-string)*.22;
            const value=prior.cost+movement;if(value<best){best=value;previous=cursor;}
          }cost+=best;
        }
        candidates.push({string,fret,finger,position,cost,previous});
      }
    }
    if(!candidates.length)throw Error('Sem posição de violão para MIDI '+pitches[index]);
    layers.push(candidates);
  }
  if(!layers.length)throw Error('Nenhuma nota para adaptar.');
  let selected=layers.at(-1).reduce((best,state,index,array)=>state.cost<array[best].cost?index:best,0);
  const result=Array(notes.length);
  for(let index=notes.length-1;index>=0;index--){
    const state=layers[index][selected];
    result[index]={string:state.string,fret:state.fret,finger:state.finger,position:state.position,midi:pitches[index],beat:round(notes[index].at),durationBeats:round(notes[index].duration),sourceMeasure:notes[index].measure,sourceMidi:notes[index].originalMidi??notes[index].midi,editedMidi:notes[index].midi};
    selected=state.previous;
  }
  return {notes:result,octaveFolds:folds};
}

export function adaptScore(score,job) {
  if(score.unsupported?.length)throw Error('Notação não suportada: '+score.unsupported.join(', '));
  if(score.unpitchedOmitted)throw Error('A pauta contém percussão sem altura definida.');
  const first=score.measures[0],unit=first.beatUnit,beatsPerBar=first.beatsPerBar;
  if(![2,4,8,16].includes(unit)||beatsPerBar<1||beatsPerBar>12)throw Error('Compasso fora do suporte inicial.');
  if(score.measures.some(m=>m.beatUnit!==unit||m.beatsPerBar!==beatsPerBar))throw Error('Mudanças de compasso exigem revisão manual.');
  const tempoValues=[...new Set(score.tempos.map(t=>t.quarterBpm))];
  if(tempoValues.length>1)throw Error('Mudanças de andamento ainda não são suportadas.');
  const practiceSpeed=job.practiceSpeed??1;
  if(![.5,.65,.8,1,1.25,1.5].includes(practiceSpeed))throw Error('Velocidade inicial inválida.');
  const bpm=job.bpm??((tempoValues[0]??60)*unit/4);
  if(!(bpm>=20&&bpm<=300))throw Error('Andamento inválido.');
  const measures=structuredClone(score.measures);let editorialCorrections=0;
  for(const edit of job.corrections??[]){
    const measure=measures.find(item=>item.number===String(edit.measure));
    const matches=measure?.notes.filter(note=>note.midi===edit.from&&Math.abs(note.at-edit.atQuarter)<1e-8)??[];
    if(matches.length!==1||!Number.isInteger(edit.to)||!edit.reason)throw Error('Correção editorial não corresponde à fonte: '+edit.measure);
    matches[0].originalMidi=matches[0].midi;matches[0].midi=edit.to;editorialCorrections++;
  }
  const played=unfoldMeasures(measures),factor=unit/4;
  let at=0;const events=[],measureMap=[];
  for(const measure of played){
    measureMap.push({source:measure.number,pass:measure.pass,beat:round(at)});
    for(const note of measure.notes){
      if(!Number.isInteger(note.midi)||note.midi<0||note.midi>127||!(note.duration>0)||note.at<0)throw Error('Nota inválida na fonte.');
      events.push({...note,at:round(at+note.at*factor),duration:round(note.duration*factor),measure:measure.number});
    }
    at+=measure.quarters*factor;
  }
  if(events.length>100000)throw Error('Partitura excede limite de notas.');
  events.sort((a,b)=>a.at-b.at||b.midi-a.midi);
  const leaders=[];let chordsReduced=0,tiesMerged=0,tiesUnmatched=0;
  for(const note of events){if(leaders.length&&Math.abs(leaders.at(-1).at-note.at)<1e-7){chordsReduced++;continue;}leaders.push(note);}
  const melody=[];
  for(const note of leaders){
    const previous=melody.at(-1);
    if(note.tieStop&&previous&&previous.midi===note.midi&&previous.tieStart&&Math.abs(previous.at+previous.duration-note.at)<1e-7){previous.duration=round(previous.duration+note.duration);previous.tieStart=note.tieStart;tiesMerged++;continue;}
    if(note.tieStop)tiesUnmatched++;
    melody.push({...note});
  }
  let overlapsShortened=0;
  for(let index=0;index<melody.length-1;index++){
    const note=melody[index],gap=melody[index+1].at-note.at;
    if(note.duration>gap+1e-7){note.duration=round(gap);overlapsShortened++;}
  }
  if(melody.length>(job.maxNotes??100000))throw Error('A adaptação excede o limite de '+job.maxNotes+' notas. Importe um trecho menor.');
  const mapped=mapGuitar(melody,job);
  const pickupBeats=first.quarters*factor<beatsPerBar?round(first.quarters*factor):0;
  const arrangement={id:job.id,songId:job.songId,kind:'song',name:job.name,level:job.level,bpm,practiceSpeed,beats:round(at),beatsPerBar,beatUnit:unit,pickupBeats,notes:mapped.notes,tip:job.tip??'Arranjo de melodia extraído da pauta escolhida. Acordes reduzidos à nota mais aguda e registros adaptados ao violão. Comece devagar.',imported:true};
  const report={sourceMeasures:score.measures.length,playedMeasures:played.length,measureMap,notes:arrangement.notes.length,quarterBpmInSource:tempoValues[0]??null,arrangementBpm:bpm,beatUnit:unit,beatsPerBar,pickupBeats,seconds:round(at*60/bpm),chordsReduced,tiesMerged,tiesUnmatched,editorialCorrections,overlapsShortened,graceNotesOmitted:score.graceNotesOmitted,octaveFolds:mapped.octaveFolds,transposition:job.transpose??-12,staff:score.staff,sourceRights:score.rights};
  return {arrangement,report};
}

export function customSpeed(percent){const value=Number(percent);if(!Number.isFinite(value)||value<10||value>200)throw Error('Escolha uma velocidade entre 10% e 200%.');return Math.round(value)/100;}
export function practiceSections(activity){
  const bar=activity.beatsPerBar??4,pickup=activity.pickupBeats??0,boundaries=[0];
  for(let beat=pickup||bar;beat<activity.beats-1e-8;beat+=bar)boundaries.push(beat);
  boundaries.push(activity.beats);const bars=boundaries.length-1,count=Math.min(4,Math.floor(bars/2));if(count<2)return [];
  const sections=[];for(let i=0;i<count;i++){
    const first=Math.round(i*bars/count),last=Math.round((i+1)*bars/count),from=boundaries[first],to=boundaries[last];
    if(!activity.notes.some(note=>note.beat>=from&&note.beat<to))continue;
    sections.push({id:'s'+String(i+1).padStart(2,'0'),name:'Parte '+String(i+1).padStart(2,'0'),from,to,firstBar:first+1,lastBar:last});
  }
  return sections;
}
export function practiceActivity(activity,sectionId='all'){
  const section=practiceSections(activity).find(item=>item.id===sectionId);
  if(sectionId!=='all'&&!section)throw Error('Seção indisponível.');
  const from=section?.from??0,to=section?.to??activity.beats;
  return {...activity,id:section?activity.id+'--'+section.id:activity.id,baseId:activity.id,sectionId:section?.id??'all',title:activity.title+(section?' · '+section.name:''),beats:to-from,pickupBeats:from===0?(activity.pickupBeats??0):0,notes:activity.notes.map((note,originIndex)=>({...note,originIndex})).filter(note=>note.beat>=from&&note.beat<to).map(note=>({...note,beat:note.beat-from,durationBeats:Math.min(note.durationBeats??1,to-note.beat)}))};
}
export const practiceRecordId=(activity,guided=false)=>activity.id+(guided?'--guided':'');
export function practiceRecords(activities){return activities.flatMap(activity=>[practiceActivity(activity),...practiceSections(activity).map(section=>practiceActivity(activity,section.id))].flatMap(item=>[item,{...item,id:practiceRecordId(item,true)}]));}
export function sectionResults(activity,completed){
  return practiceSections(activity).map(section=>{
    const indices=new Set(activity.notes.map((note,index)=>note.beat>=section.from&&note.beat<section.to?index:-1).filter(index=>index>=0));
    const notes=completed.notes.filter(note=>indices.has(note.originIndex));
    return {section,notes,total:notes.length,hits:notes.filter(note=>note.result&&note.result!=='miss').length,score:notes.reduce((sum,note)=>sum+(note.points||0),0)};
  }).filter(result=>result.total);
}

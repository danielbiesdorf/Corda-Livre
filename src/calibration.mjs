// Acoustic loop calibration only. No microphone audio is persisted or uploaded.
const calMedian=values=>{const sorted=[...values].sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;};
export function calibrationPulse(sampleRate){
  if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)throw Error('Taxa de áudio inválida.');
  const duration=.08,data=new Float32Array(Math.round(duration*sampleRate)),slope=(1800-400)/duration;
  for(let i=0;i<data.length;i++){const time=i/sampleRate,envelope=Math.min(1,time/.005,(duration-time)/.005);data[i]=.14*Math.max(0,envelope)*Math.sin(2*Math.PI*(400*time+.5*slope*time*time));}
  return data;
}
export function calibrationPlan(startTime,sampleRate){
  const emissions=Array.from({length:5},(_,i)=>startTime+1.4+i*.9),endTime=emissions.at(-1)+.8;
  return {startTime,sampleRate,emissions,endTime,pulse:calibrationPulse(sampleRate)};
}
export function calibrationCapture(plan){
  const length=Math.ceil((plan.endTime-plan.startTime)*plan.sampleRate);
  return {...plan,pcm:new Float32Array(length),covered:new Uint8Array(length),lastEnd:0};
}
export function appendCalibration(capture,samples,endTime){
  const end=Math.round((endTime-capture.startTime)*capture.sampleRate),start=end-samples.length;
  const from=Math.max(0,start,capture.lastEnd),to=Math.min(end,capture.pcm.length);
  for(let index=from;index<to;index++){capture.pcm[index]=samples[index-start];capture.covered[index]=1;}
  capture.lastEnd=Math.max(capture.lastEnd,to);
}
function calibrationReduce(samples,covered,rate,target=6000){
  const length=Math.floor(samples.length*target/rate),pcm=new Float64Array(length),valid=new Uint8Array(length);
  for(let i=0;i<length;i++){const from=Math.floor(i*rate/target),to=Math.max(from+1,Math.floor((i+1)*rate/target));let sum=0,ok=true;
    for(let j=from;j<to;j++){sum+=samples[j];if(covered&&!covered[j])ok=false;}pcm[i]=sum/(to-from);valid[i]=ok?1:0;}
  return {pcm,valid,rate:target};
}
export function measureCalibration(capture){
  const {pcm,valid,rate}=calibrationReduce(capture.pcm,capture.covered,capture.sampleRate);
  const reference=calibrationReduce(capture.pulse,null,capture.sampleRate).pcm;
  const mean=reference.reduce((sum,x)=>sum+x,0)/reference.length;for(let i=0;i<reference.length;i++)reference[i]-=mean;
  const refEnergy=reference.reduce((sum,x)=>sum+x*x,0),energy=new Float64Array(pcm.length+1),sum=new Float64Array(pcm.length+1),coverage=new Uint32Array(pcm.length+1);
  for(let i=0;i<pcm.length;i++){energy[i+1]=energy[i]+pcm[i]*pcm[i];sum[i+1]=sum[i]+pcm[i];coverage[i+1]=coverage[i]+valid[i];}
  const rmsWindows=[];
  for(let at=Math.round(.3*rate);at<rate;at+=Math.round(.02*rate)){const end=Math.min(pcm.length,at+Math.round(.02*rate));if(coverage[end]-coverage[at]>=end-at)rmsWindows.push(Math.sqrt((energy[end]-energy[at])/(end-at)));}
  if(rmsWindows.length<20)return {ok:false,reason:'coverage',matches:[]};
  const noiseRms=calMedian(rmsWindows),matches=[];
  for(const emission of capture.emissions){
    const begin=Math.round((emission-capture.startTime)*rate),last=Math.min(begin+Math.round(.6*rate),pcm.length-reference.length),scores=[];let best=null;
    for(let at=begin;at<=last;at++){
      const end=at+reference.length;if(coverage[end]-coverage[at]<reference.length)continue;
      const total=sum[end]-sum[at],power=Math.max(0,energy[end]-energy[at]-total*total/reference.length);
      if(Math.sqrt(power/reference.length)<Math.max(1e-5,noiseRms*2.5))continue;
      let dot=0;for(let j=0;j<reference.length;j++)dot+=reference[j]*pcm[at+j];
      const correlation=Math.abs(dot)/Math.sqrt(power*refEnergy),item={at,correlation};scores.push(item);
      if(!best||correlation>best.correlation)best=item;
    }
    if(!best||best.correlation<.45)continue;
    const competitor=scores.reduce((maximum,item)=>Math.abs(item.at-best.at)>rate*.012?Math.max(maximum,item.correlation):maximum,0);
    if(competitor&&best.correlation/competitor<1.12)continue;
    matches.push({delayMs:(best.at-begin)*1000/rate,correlation:best.correlation});
  }
  if(matches.length<4)return {ok:false,reason:'not-heard',noiseRms,matches};
  const delayMs=calMedian(matches.map(item=>item.delayMs)),spreadMs=calMedian(matches.map(item=>Math.abs(item.delayMs-delayMs)));
  if(spreadMs>8||matches.some(item=>Math.abs(item.delayMs-delayMs)>25))return {ok:false,reason:'unstable',noiseRms,matches,delayMs,spreadMs};
  if(delayMs>400)return {ok:false,reason:'range',noiseRms,matches,delayMs,spreadMs};
  const sensitivity=[.001,.004,.008,.018].find(value=>value>=noiseRms*3)??.018;
  const correlation=calMedian(matches.map(item=>item.correlation));
  return {ok:true,delayMs,latency:Math.round(delayMs/10)*10,spreadMs,correlation,confidence:matches.length===5&&spreadMs<=3&&correlation>=.65?'alta':'moderada',noiseRms,noiseDb:noiseRms>0?20*Math.log10(noiseRms):-90,sensitivity,noisy:noiseRms*3>.018,matches};
}

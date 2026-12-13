import { DRILLS, STRINGS } from './music.mjs';
import { IMPORTED_SONGS, IMPORTED_ARRANGEMENTS } from './imported-repertoire.mjs';

// Public-domain melodies, newly mapped to standard-tuned guitar by Corda Livre.
// Durations and gaps are authored explicitly, not inferred from the next attack.
const SONG_POSITIONS = {48:[4,3,3],50:[3,0,0],52:[3,2,2],53:[3,3,3],55:[2,0,0],56:[2,1,1],57:[2,2,2],59:[1,0,0],60:[1,1,1],62:[1,3,3],63:[1,4,4],64:[0,0,0],65:[0,1,1],67:[0,3,3],69:[0,5,3],41:[5,1,1],43:[5,3,3]};
function tab(midi, beat, durationBeats, fingerOverride) {
  const [string,fret,finger] = SONG_POSITIONS[midi] || [];
  if (string === undefined || STRINGS[string]+fret!==midi) throw new Error('Missing guitar position: '+midi);
  return {string,fret,midi,beat,durationBeats,finger:fingerOverride??finger};
}
function sequence(events) {
  let beat=0; const notes=[];
  for (const [midi,duration] of events) {
    if(midi!==null)notes.push(tab(midi,beat,duration));
    beat+=duration;
  }
  return {notes,beats:beat};
}
const phrase = pitches => pitches.map((pitch,index)=>[pitch,index===pitches.length-1?2:1]);
const twinkleA=[...phrase([60,60,67,67,69,69,67]),...phrase([65,65,64,64,62,62,60])];
const twinkleB=phrase([67,67,65,65,64,64,62]);
const twinkle=sequence([...twinkleA,...twinkleB,...twinkleB,...twinkleA]);
const joy=sequence([
  [64,1],[64,1],[65,1],[67,1], [67,1],[65,1],[64,1],[62,1],
  [60,1],[60,1],[62,1],[64,1], [64,1.5],[62,.5],[62,2],
  [64,1],[64,1],[65,1],[67,1], [67,1],[65,1],[64,1],[62,1],
  [60,1],[60,1],[62,1],[64,1], [62,1.5],[60,.5],[60,2]
]);
// Mutopia 931: right-hand opening, octave lowered for guitar, first ending.
// Unit = eighth note. The two initial sixteenths form a one-eighth pickup.
const sixteenths = pitches => pitches.map(midi=>[midi,.5]);
const elise=sequence([
  ...sixteenths([64,63]),
  ...sixteenths([64,63,64,59,62,60]),
  [57,1],[null,.5],...sixteenths([48,52,57]),
  [59,1],[null,.5],...sixteenths([52,56,59]),
  [60,1],[null,.5],...sixteenths([52,64,63]),
  ...sixteenths([64,63,64,59,62,60]),
  [57,1],[null,.5],...sixteenths([48,52,57]),
  [59,1],[null,.5],...sixteenths([52,60,59]),
  [57,2]
]);
const eliseMotif=sequence([...sixteenths([64,63,64,63,64,59,62,60]),[57,1],[null,2]]);
// Original, monophonic bass-alternation arrangements. Melody attacks stay put;
// shorten its release explicitly to make room for one bass note, never chords.
function alternatingBass(melody, roots) {
  const notes=[];
  for(const note of melody.notes) {
    if(note.durationBeats<1) {notes.push({...note,durationBeats:note.durationBeats*.85});continue;}
    const bassAt=note.beat+note.durationBeats-.5;
    notes.push({...note,durationBeats:note.durationBeats-.6});
    notes.push(tab(roots[Math.floor(note.beat/4)%roots.length],bassAt,.4));
  }
  return {notes:notes.sort((a,b)=>a.beat-b.beat),beats:melody.beats};
}
function arrangement(id,songId,name,level,bpm,melody,extra={}) {
  return {id,songId,kind:'song',name,level,bpm,...melody,beatsPerBar:4,beatUnit:4,pickupBeats:0,...extra};
}
export const SONGS = [
  {id:'estrelinha',title:'Brilha, Brilha, Estrelinha',composer:'Tradicional',aliases:'twinkle twinkle little star ah vous dirai je maman',theme:'stars',symbol:'✧',description:'A melodia inteira, em Dó maior. Notas longas fecham cada frase.',source:'https://www.pianoscales.org/pdf/Twinkle%20Twinkle%20Little%20Star.pdf'},
  {id:'fur-elise',title:'Für Elise',composer:'Ludwig van Beethoven',aliases:'fur elisa para elisa beethoven',theme:'elise',symbol:'♮',description:'Motivo, tema inicial e forma completa, em versões de melodia adaptadas ao violão.',source:'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=931'},
  {id:'alegria',title:'Ode à Alegria',composer:'Ludwig van Beethoven',aliases:'hino alegria ode to joy beethoven nona sinfonia',theme:'joy',symbol:'♫',description:'O tema inicial em Dó maior, com o ritmo longo–curto no fim das frases.',source:'https://noctavepiano.com/en/sheet-music/beethoven-hymne-a-la-joie/'}
];
export const ARRANGEMENTS = [
  arrangement('song-estrelinha-melodia','estrelinha','Melodia',1,72,twinkle,{tip:'Uma nota por vez. Segure as notas com cauda longa por dois pulsos. A casa 5 usa o anelar com mudança de posição; a cor continua indicando o dedo.'}),
  arrangement('song-estrelinha-baixos','estrelinha','Melodia e baixos alternados',3,64,alternatingBass(twinkle,[48,48,53,48,43,43,43,43,48,48,53,48]),{tip:'Melodia e baixo se alternam, sem soar juntos. Abafe a nota anterior antes de tocar o baixo. As pausas pequenas fazem parte deste arranjo próprio.'}),
  arrangement('song-elise-motivo','fur-elise','Motivo inicial',2,112,eliseMotif,{beatsPerBar:3,beatUnit:8,pickupBeats:1,tip:'Comece com Mi–Ré♯ em duas semicolcheias de anacruse. O Lá final soa um pulso e é seguido por silêncio. É um recorte de estudo, sem repetir a peça inteira.'}),
  arrangement('song-elise-tema','fur-elise','Tema inicial · melodia',3,120,elise,{beatsPerBar:3,beatUnit:8,pickupBeats:1,tip:'Conte três colcheias por compasso. As notas rápidas valem meio pulso; respeite os silêncios depois de Lá, Si e Dó. Tema da mão direita, sem acompanhamento de piano.'}),
  arrangement('song-alegria-melodia','alegria','Tema · melodia',1,80,joy,{tip:'No fim das frases, a nota pontuada vale um pulso e meio; a seguinte vale meio. Não transforme as duas em notas iguais.'}),
  arrangement('song-alegria-baixos','alegria','Tema e baixos alternados',3,68,alternatingBass(joy,[48,43,48,43,48,43,48,48]),{tip:'Toque o tema e os baixos separadamente. O baixo entra perto do fim da nota de melodia; abafe antes de mudar de corda.'})
];
for(const song of IMPORTED_SONGS)if(!SONGS.some(item=>item.id===song.id))SONGS.push(song);
ARRANGEMENTS.push(...IMPORTED_ARRANGEMENTS);
for(const item of ARRANGEMENTS) {
  const song=SONGS.find(song=>song.id===item.songId);
  item.title=song.title+' · '+item.name;
  item.subtitle=`Nível ${item.level} · ${item.beatsPerBar}/${item.beatUnit} · ${({2:'mínima',4:'semínima',8:'colcheia',16:'semicolcheia'})[item.beatUnit]} = ${item.bpm} · uma nota por vez`;
}
export const ACTIVITIES = [...DRILLS,...ARRANGEMENTS];
export function starsFor(accuracy=0) {return accuracy>=95?3:accuracy>=80?2:accuracy>=60?1:0;}
export function filterSongs(query='',maxLevel=99,songs=SONGS,arrangements=ARRANGEMENTS) {
  const fold=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return songs.filter(song=>fold(song.title+' '+song.composer+' '+song.aliases).includes(fold(query.trim()))&&arrangements.some(item=>item.songId===song.id&&item.level<=maxLevel));
}

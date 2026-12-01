import { createGame, apply } from '../js/engine.js';
import { aiAction, aiFree } from '../js/ai.js';
function run(n, settings={}) {
  const seats = Array.from({length:n},(_,i)=>({name:'AI'+i,kind:'ai'}));
  const st = createGame(seats, settings);
  let steps=0;
  while(!st.result && steps<5000){
    steps++;
    const f = aiFree(st, ()=>true);
    if (f){ const r=apply(st,f.seat,f.action); if(!r.ok) throw new Error('free '+JSON.stringify(f)+r.msg); continue; }
    const a = aiAction(st, st.pending.seat);
    if(!a) throw new Error('no action '+JSON.stringify(st.pending));
    const r = apply(st, st.pending.seat, a);
    if(!r.ok) throw new Error(st.pending.type+' '+JSON.stringify(a)+' '+r.msg);
    // invariants
    const all=[...st.journey,...st.stockpile,...st.wayside,...st.wreckage,...st.removed,...st.visited,...st.seats.flatMap(s=>s.hand)];
    if(st.location) all.push(st.location); if(st.encounter) all.push(st.encounter.card); 
    const set=new Set(all);
    if(all.length!==52||set.size!==52) throw new Error('card count '+all.length+' '+set.size+' at '+st.pending?.type);
  }
  if(!st.result) throw new Error('stuck');
  return st;
}
for (const n of [1,2,3,4]) {
  let w=0, chron=0, score=0, N=2000;
  for(let k=0;k<N;k++){ const st=run(n); if(st.result.win){w++; score+=st.result.score.total;} chron+=Object.keys(st.chronicle).length; }
  console.log(`${n}인: 승률 ${(w/N*100).toFixed(1)}%  평균연대기 ${(chron/N).toFixed(2)}  승리시 평균점수 ${(score/Math.max(1,w)).toFixed(1)}`);
}

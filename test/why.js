import { createGame, apply } from '../js/engine.js';
import { aiAction, aiFree } from '../js/ai.js';
const n=+process.argv[2]||4; const causes={}; let N=1500;
for(let k=0;k<N;k++){
  const st=createGame(Array.from({length:n},(_,i)=>({name:'A'+i,kind:'ai'})));
  let lastM=null, flees=0, hides=0;
  while(!st.result){ const f=aiFree(st,()=>true); if(f){apply(st,f.seat,f.action);continue;}
    if(st.encounter) lastM=st.encounter.card;
    const a=aiAction(st,st.pending.seat); if(a.type==='flee')flees++; if(a.type==='hide')hides++; apply(st,st.pending.seat,a);}
  if(!st.result.win){ const key=lastM+' left'+st.journey.length; const m=lastM; causes[m]=(causes[m]||0)+1; }
}
console.log(Object.entries(causes).sort((a,b)=>b[1]-a[1]).slice(0,10));

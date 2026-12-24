// Planung mit erfundenen Prüfungen: node tests/plan.mjs
import * as P from '../js/plan.js';
let bad=0; const ok=(n,c,i='')=>{ if(!c) bad++; console.log((c?'✓ ':'✗ ')+n,c?'':i); };
const settings=()=>({cap:{0:4,1:4,2:4,3:4,4:4,5:4,6:6},dayStart:'09:00',dayEnd:'22:00',hours:{1:8,2:12,3:18},examDayH:2,eveFactor:.6,breakMin:10});
const state=(exams,o={})=>({settings:settings(),dayEx:[],blockers:[],topics:[],sr:[],log:[],plan:null,groups:[],exams:exams.map(([id,date,imp=2,diff=2,x={}])=>({id,name:'Fach '+id,subj:id,date,time:'',imp,diff,budget:'',doneBy:'',...x})),...o});
const sum=a=>a.reduce((x,b)=>x+b.min,0), of=(S,id)=>S.plan.blocks.filter(b=>b.ex===id&&!b.dropped), learn=b=>['learn','rev','alt'].includes(b.kind), miss=(S,id)=>sum(S.plan.over.filter(o=>!id||o.ex===id));
// Regeln, die immer gelten müssen
function rules(S,from,now=0){
  const e=[], by={}; for(const b of S.plan.blocks) if(!b.dropped&&b.d>=from) (by[b.d]=by[b.d]||[]).push(b);
  for(const d in by){ const inf=P.dayInfo(S,d,d===from?now:0);
    if(sum(by[d])>inf.capMin) e.push(d+' überfüllt'); if(new Set(by[d].filter(b=>b.kind!=='sr').map(b=>b.subj)).size>3) e.push(d+' mehr als 3 Fächer');
    const t=by[d].filter(b=>b.start!=null).sort((a,b)=>a.start-b.start); if(t.length<by[d].length) e.push(d+' ohne Uhrzeit'); t.forEach((b,i)=>{ if(i&&t[i-1].start+t[i-1].min>b.start) e.push(d+' überlappt'); });
    for(const b of by[d]){ const x=P.exById(S,b.ex); if(b.d>=x.date||learn(b)&&(b.d>P.doneBy(x)||inf.revOnly)) e.push(d+' zu spät: '+x.name); if(b.min<15) e.push(d+' Mini-Block '+b.min); } }
  for(const x of S.exams) if(x.date>from&&P.doneBy(x)>=from){ const w=P.examWork(S,x), all=w.learn+w.rev+w.alt-w.topics.reduce((a,t)=>a+(t.st>=2?t.h*60:0),0), got=sum(of(S,x.id).filter(learn))+miss(S,x.id); if(Math.abs(all-got)>20) e.push(x.name+': Stunden stimmen nicht '+all+'/'+got); }
  return e;
}
const T='2027-03-01';
{ const S=state([['a','2027-03-20',3,3]]); P.generate(S,T); ok('Eine Prüfung: alles untergebracht',!miss(S)&&!rules(S,T).length,rules(S,T));
  const days=new Set(of(S,'a').filter(learn).map(b=>b.d)); ok('… und auf viele Tage verteilt',days.size>=9,days.size); }
{ const S=state([['a','2027-08-01']]); P.generate(S,T); const f=of(S,'a').map(b=>b.d).sort()[0]; ok('Weit entfernte Prüfung: Beginn erst rund sechs Wochen vorher',P.diffD(f,'2027-08-01')<=42&&!miss(S),f); }
{ const S=state([['a','2027-03-06',3,3],['b','2027-03-06',1,3]]); P.generate(S,T); ok('Zu wenig Zeit: Wichtiges geht vor',miss(S,'b')>0&&miss(S,'a')<miss(S,'b')&&sum(of(S,'b').filter(learn))<sum(of(S,'a').filter(learn)),[miss(S,'a'),miss(S,'b')]); }
{ const S=state([['a','2027-03-12',1,3],['b','2027-03-13',3,3],['c','2027-03-14',3,3]]); P.generate(S,T); ok('Wichtiges mit späterer Frist geht unwichtigem mit früher Frist vor',miss(S,'a')>0&&miss(S,'b')+miss(S,'c')<=30,JSON.stringify(S.plan.over)); }
{ const S=state([['a','2027-03-06',2,3],['b','2027-03-06',2,3]]); P.generate(S,T); ok('Gleich wichtig: Fehlbetrag geteilt',Math.abs(miss(S,'a')-miss(S,'b'))<=90,[miss(S,'a'),miss(S,'b')]); }
{ const h=d=>{const S=state([['a','2027-04-20',2,d]]);P.generate(S,T);return sum(of(S,'a').filter(learn));}; ok('Schwierigkeit bestimmt die Stunden',h(1)===480&&h(2)===720&&h(3)===1080,[h(1),h(2),h(3)]); }
{ const S=state([['a','2027-03-20'],['b','2027-03-21']]); P.generate(S,T); const b=S.plan.blocks.find(b=>b.d===T); P.checkBlock(S,b,T,true); P.generate(S,P.addD(T,1)); ok('Erledigtes bleibt und zählt',S.plan.blocks.some(x=>x.id===b.id&&x.done)&&!rules(S,P.addD(T,1)).length); }
{ const S=state([['a','2027-03-20']]), s=P.signature(S); S.exams[0].name='X'; const t=P.signature(S); S.exams[0].imp=3; ok('Kennung ändert sich nur bei Planungsangaben',s===t&&P.signature(S)!==s); }
// Zufällige Prüfungsphasen, gleiche Zufallsfolge bei jedem Lauf
let r=7; const rnd=n=>(r=(r*48271)%2147483647)%n; let worst=0, errs=[], lost=0; const t0=Date.now();
for(let i=0;i<250;i++){
  const S=state(Array.from({length:1+rnd(8)},(_,k)=>['e'+k,P.addD(T,1+rnd(75)),1+rnd(3),1+rnd(3)]));
  for(let k=0;k<rnd(6);k++) S.dayEx.push({id:'d'+k,d:P.addD(T,rnd(60)),h:rnd(4),until:'',revOnly:rnd(3)===0,note:''});
  for(let k=0;k<rnd(5);k++) S.blockers.push({id:'k'+k,d:P.addD(T,rnd(60)),from:'10:00',to:'1'+(1+rnd(8))+':00',note:''});
  if(rnd(2)) for(let k=0;k<rnd(9);k++) S.topics.push({id:'t'+k,subj:'e0',title:'Thema '+k,h:1+rnd(5)/2,st:rnd(4),scope:null});
  const now=rnd(2)?rnd(1300):0, a=Date.now(); P.generate(S,T,{nowMin:now}); worst=Math.max(worst,Date.now()-a);
  const e=rules(S,T,now); if(e.length) errs.push(i+': '+e.slice(0,3).join('; '));
  // Freie Zeit darf nicht übrig bleiben, wenn etwas fehlt
  for(const o of S.plan.over){ const x=P.exById(S,o.ex); let f=0; for(let d=T;d<=o.deadline&&d<x.date;d=P.addD(d,1)){ const inf=P.dayInfo(S,d,d===T?now:0); if(inf.learnOK) f+=Math.max(0,inf.capMin-sum(S.plan.blocks.filter(b=>b.d===d))); } if(f>=240&&o.min>=120) lost++; }
}
ok('250 zufällige Prüfungsphasen halten alle Regeln ein',!errs.length,errs.slice(0,8));
ok('Fehlbeträge nur, wenn die Zeit wirklich fehlt',lost<=5,lost);
ok('Schnell genug ('+worst+' ms im schlechtesten Fall)',worst<400);
console.log(bad?bad+' Fehler':'✓ Planung in Ordnung ('+(Date.now()-t0)+' ms)'); process.exit(bad?1:0);

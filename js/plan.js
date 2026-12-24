// Planlogik ohne Oberfläche, im Browser und in Node verwendbar.
// Verteilt den Lernstoff auf die Tage bis zu den Prüfungen. S ist der ganze Stand (siehe state.js).
const pad = n => String(n).padStart(2,'0');
function addD(iso,n){const p=iso.split('-').map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2]+n)).toISOString().slice(0,10);}
function dow(iso){const p=iso.split('-').map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2])).getUTCDay();}
function diffD(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);}
const VIE = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function vienna(now){ // {d:'YYYY-MM-DD', min: Minuten seit Mitternacht} in Europe/Vienna
  const o={}; for(const p of VIE.formatToParts(now||new Date())) o[p.type]=p.value;
  return {d:o.year+'-'+o.month+'-'+o.day, min:(+o.hour)*60+(+o.minute)};
}
const tm = s => {if(!s)return 0;const p=String(s).split(':').map(Number);return p[0]*60+(p[1]||0);};
const fmtT = m => pad(Math.floor(m/60))+':'+pad(Math.round(m%60));
const r5 = m => Math.round(m/5)*5;
const f5 = m => Math.floor(m/5)*5;
let _n=0; const uid = p => (p||'x')+Date.now().toString(36).slice(-5)+(_n++).toString(36)+Math.random().toString(36).slice(2,5);

/* ---------- Abfragen ---------- */
const exById = (S,id) => S.exams.find(e=>e.id===id);
const doneBy = e => e.doneBy || addD(e.date,-2);
const lvl = v => [1,2,3].includes(+v)?+v:2;
const W = e => lvl(e.imp);          // Wichtigkeit 1 bis 3
const D3 = e => lvl(e.diff);        // Schwierigkeit 1 bis 3
const suggested = (S,diff) => +S.settings.hours[lvl(diff)]||0;
function examTopics(S,e){
  const same=S.exams.filter(x=>x.subj===e.subj);
  const ts=S.topics.filter(t=>t.subj===e.subj);
  if(same.length<2||!e.scope) return ts;
  return ts.filter(t=>t.scope==='both'||t.scope===e.scope);
}
function topicExams(S,t){
  return S.exams.filter(e=>e.subj===t.subj && examTopics(S,e).includes(t)).sort((a,b)=>a.date<b.date?-1:1);
}
function learnExam(S,t,from){ // welche Prüfung trägt das Erarbeiten eines Themas
  const xs=topicExams(S,t); if(!xs.length) return null;
  return xs.find(e=>doneBy(e)>=from) || xs[xs.length-1];
}
function examWork(S,e){
  const ts=examTopics(S,e);
  if(ts.length){
    const base=ts.reduce((a,t)=>a+(+t.h||0)*60,0);
    return {mode:'topics',topics:ts,learn:r5(base),rev:r5(base*25/60),alt:r5(base*15/60)};
  }
  const h=(e.budget!==''&&e.budget!=null&&!isNaN(+e.budget))?+e.budget:suggested(S,D3(e));
  const B=h*60;
  return {mode:'budget',topics:[],learn:r5(B*.6),rev:r5(B*.25),alt:r5(B*.15)};
}
function blockersOn(S,d){return S.blockers.filter(b=>b.d===d&&b.from&&b.to&&tm(b.to)>tm(b.from));}

function dayInfo(S,d,nowMin){
  const st=S.settings, ex=S.dayEx.find(x=>x.d===d);
  const base=+st.cap[dow(d)]||0;
  const examsToday=S.exams.filter(e=>e.date===d);
  const examsTom=S.exams.filter(e=>e.date===addD(d,1));
  let h, revOnly=!!(ex&&ex.revOnly);
  if(ex) h=+ex.h||0;
  else { h=base; if(examsToday.length) h=Math.min(h,+st.examDayH);
    if(examsTom.length) h=Math.min(h,Math.round(base*(+st.eveFactor)*2)/2); }
  if(examsTom.length) revOnly=true;
  const start=tm(st.dayStart), until=(ex&&ex.until)?tm(ex.until):tm(st.dayEnd);
  // freie Intervalle
  let iv=[[Math.max(start,nowMin||0),until]];
  for(const b of blockersOn(S,d)){const a=tm(b.from),z=tm(b.to);const n=[];
    for(const [s,e] of iv){ if(z<=s||a>=e){n.push([s,e]);continue;} if(a>s)n.push([s,a]); if(z<e)n.push([z,e]); }
    iv=n;}
  iv=iv.filter(([s,e])=>e-s>=15);
  const win=iv.reduce((a,[s,e])=>a+(e-s),0);
  const eff=f5(win*60/(60+(+st.breakMin||0)));
  const blockMin=blockersOn(S,d).reduce((a,b)=>a+tm(b.to)-tm(b.from),0);
  const capMin=Math.max(0,Math.min(f5(h*60),eff));
  let type='normal';
  if(h<=0) type='block'; else if(examsToday.length) type='exam'; else if(revOnly) type='rev';
  return {d,h,capMin,revOnly,learnOK:!revOnly&&capMin>0,examsToday,examsTom,ex,start,until,iv,type,blockMin,note:ex?ex.note:''};
}

// Dichte Phasen: mindestens drei Prüfungen, höchstens zwei Tage Abstand
function hotspots(S){
  const xs=[...S.exams].sort((a,b)=>a.date<b.date?-1:1), out=[]; let g=[];
  const flush=()=>{ if(g.length>=3) out.push({from:g[0].date,to:g[g.length-1].date,exams:g.map(e=>e.id)}); };
  for(const e of xs){ if(g.length&&diffD(g[g.length-1].date,e.date)>2){flush();g=[];} g.push(e);} flush();
  return out;
}

/* ---------- erledigte / reservierte Minuten ---------- */
function topicDoneMin(S,t){let s=0;for(const b of (S.plan?S.plan.blocks:[]))if(b.done&&b.item==='T:'+t.id)s+=b.min;return s;}

function buildItems(S,from,reserved){
  // reserved: Minuten pro item, die schon erledigt oder fest verplant sind
  const items={};
  for(const e of S.exams) items[e.id]=[];
  const srMin={}; for(const s of S.sr) srMin[s.ex]=(srMin[s.ex]||0)+(+s.min||20);
  for(const e of S.exams){
    const w=examWork(S,e), list=items[e.id];
    if(w.mode==='topics'){
      for(const t of w.topics){ if(learnExam(S,t,from)!==e) continue;
        const rem=(+t.st>=2)?0:Math.max(0,(+t.h||0)*60-(reserved['T:'+t.id]||0));
        if(rem>0) list.push({id:'T:'+t.id,kind:'learn',rem:r5(rem),label:t.title,topic:t.id});
      }
    } else {
      const rem=w.learn-(reserved['L:'+e.id]||0); if(rem>0) list.push({id:'L:'+e.id,kind:'learn',rem,label:'Erarbeiten'});
    }
    const rr=w.rev-(reserved['R:'+e.id]||0)-(srMin[e.id]||0); if(rr>0) list.push({id:'R:'+e.id,kind:'rev',rem:r5(rr),label:'Wiederholen'});
    const ar=w.alt-(reserved['A:'+e.id]||0); if(ar>0) list.push({id:'A:'+e.id,kind:'alt',rem:r5(ar),label:'Altklausur / Fallübung'});
  }
  return items;
}
function chunk(rem){ if(rem<=90) return rem; const n=Math.ceil(rem/90); return Math.max(60,r5(rem/n)); }

/* ---------- Planer ---------- */
const MIN=15;            // kleinere Reste zählen nicht als Fehlbetrag
// Ein Durchgang. lead: so viele Tage vor der Prüfung darf neuer Stoff frühestens beginnen.
// pace: nur so viel pro Tag, dass alles mit etwas Luft fertig wird. Ohne pace werden die Tage voll ausgenützt.
function build(S,from,nowMin,lead,pace){
  const old=S.plan?S.plan.blocks:[], keep=[], examIds=new Set(S.exams.map(e=>e.id));
  for(const b of old){
    if(!examIds.has(b.ex)) continue;
    if(b.done||b.dropped||b.d<from||(b.pin&&b.kind!=='sr'&&b.d<exById(S,b.ex).date)) keep.push(b);
  }
  const lastExam=S.exams.reduce((a,e)=>e.date>a?e.date:a,from);
  const days=[]; for(let d=from; d<lastExam; d=addD(d,1)) days.push(d);
  const info={}; for(const d of days) info[d]=dayInfo(S,d,d===from?nowMin||0:0);
  const used={}, subj={};
  const addUse=b=>{ if(b.dropped||!info[b.d]) return; used[b.d]=(used[b.d]||0)+b.min;
    if(b.kind!=='sr') (subj[b.d]=subj[b.d]||new Set()).add(b.subj); };
  keep.forEach(addUse);
  const reserved={}; for(const b of keep) if(!b.dropped||b.done) reserved[b.item]=(reserved[b.item]||0)+b.min;
  const items=buildItems(S,from,reserved);
  for(const k in items) items[k]=items[k].filter(x=>x.rem>=MIN);
  const out=[...keep];
  const mk=(d,e,it,kind,min,label,topic)=>{const b={id:uid('b'),d,ex:e.id,subj:e.subj,item:it,kind,min,label,topic:topic||null,start:null,done:false,dropped:false,pin:false};out.push(b);addUse(b);};
  const free=d=>Math.max(0,(info[d]?info[d].capMin:0)-(used[d]||0));

  // 1) Kurzwiederholungen gelernter Themen
  const srPlanned=new Set(out.filter(b=>b.kind==='sr'&&!b.dropped).map(b=>b.item));
  let unSR=0;
  for(const s of [...S.sr].sort((a,b)=>a.due<b.due?-1:1)){
    if(srPlanned.has('S:'+s.id)) continue;
    const e=exById(S,s.ex), t=S.topics.find(x=>x.id===s.topic); if(!e||!t) continue;
    let ok=false;
    for(let d=s.due<from?from:s.due; d<e.date&&info[d]; d=addD(d,1))
      if(free(d)>=(+s.min||20)){ mk(d,e,'S:'+s.id,'sr',+s.min||20,t.title,t.id); ok=true; break; }
    if(!ok) unSR++;
  }
  // 2) Letzte Wiederholung zwischen „fertig gelernt“ und Prüfung
  for(const d of days){
    const todo=S.exams.filter(e=>doneBy(e)<d&&d<e.date&&!out.some(b=>b.d===d&&b.item==='F:'+e.id&&!b.dropped)).sort((a,b)=>a.date<b.date?-1:1);
    todo.forEach((e,i)=>{
      const s=subj[d]||new Set(); if(!s.has(e.subj)&&s.size>=3) return;
      const m=Math.min(90,f5(free(d)/(todo.length-i))); if(m>=30) mk(d,e,'F:'+e.id,'final',m,e.name);
    });
  }
  // 3) Wer bekommt wie viel, wenn die Zeit nicht für alles reicht? Wichtigeres zuerst, gleich Wichtiges anteilig.
  const learnDays=days.filter(d=>info[d].learnOK), idx={}; learnDays.forEach((d,i)=>idx[d]=i);
  const pre=[0]; for(const d of learnDays) pre.push(pre[pre.length-1]+free(d));
  const upTo=dl=>{ let lo=0,hi=learnDays.length; while(lo<hi){const m=(lo+hi)>>1; if(learnDays[m]<=dl) lo=m+1; else hi=m;} return lo; };
  const remOf=id=>items[id].reduce((a,x)=>a+(x.rem>=MIN?x.rem:0),0), need={}; for(const e of S.exams) need[e.id]=e.date>from?remOf(e.id):0;
  // Auslastung der Tage, an denen mit diesem Vorlauf gelernt werden darf
  const usable=learnDays.filter(d=>S.exams.some(e=>need[e.id]>0&&d<=doneBy(e)&&diffD(d,e.date)<=lead)).reduce((a,d)=>a+free(d),0);
  const dense=S.exams.reduce((a,e)=>a+need[e.id],0)/Math.max(1,usable);
  const quota={}; for(const e of S.exams) quota[e.id]=0;
  const dls=[...new Set(S.exams.map(doneBy))].sort();
  const room=(q,from)=>dls.filter(x=>x>=from).reduce((m,dl)=>Math.min(m,pre[upTo(dl)]-S.exams.reduce((a,e)=>a+(doneBy(e)<=dl?q[e.id]:0),0)),Infinity);
  for(const lvl of [3,2,1]){
    const g=S.exams.filter(e=>W(e)===lvl&&need[e.id]>0).sort((a,b)=>doneBy(a)<doneBy(b)?-1:1); if(!g.length) continue;
    const at=f=>({...quota,...Object.fromEntries(g.map(e=>[e.id,need[e.id]*f]))});
    let lo=0,hi=1; if(room(at(1),'')>=0) lo=1; else for(let i=0;i<12;i++){const m=(lo+hi)/2; if(room(at(m),'')>=0) lo=m; else hi=m;}
    Object.assign(quota,at(lo));
    for(const e of g) quota[e.id]+=Math.max(0,Math.min(need[e.id]-quota[e.id],room(quota,doneBy(e))));
  }
  // 4) Hauptverteilung: früheste Frist zuerst, höchstens drei Fächer pro Tag. Zweiter Durchgang nützt übrige Lücken.
  for(const phase of [1,2]){
    const left=id=>phase===1?Math.min(quota[id],remOf(id)):remOf(id);
    for(const d of learnDays){
      const s=subj[d]=subj[d]||new Set(), today={}, exhausted=new Set(); let guard=0, put=0;
      const active=()=>S.exams.filter(e=>e.date>d&&doneBy(e)>=d&&left(e.id)>=MIN&&diffD(d,e.date)<=lead).sort((a,b)=>doneBy(a)<doneBy(b)?-1:1);
      const before=dl=>pre[upTo(dl)]-pre[idx[d]+1];        // Platz an den Tagen danach bis zur Frist
      let target=free(d);
      if(pace&&phase===1){ let cum=0, r=0; for(const e of active()){ cum+=left(e.id); r=Math.max(r,cum/Math.max(1,.8*(free(d)+before(doneBy(e))))); }
        target=Math.min(target,Math.max(60,f5(target*Math.min(1,r)))); }
      while(free(d)>=30&&put<target-10&&guard++<60){
        const act=active(), slack={}; let cum=0;
        for(const e of act){ cum+=left(e.id); slack[doneBy(e)]=free(d)+before(doneBy(e))-cum; }
        let best=null,bestSc=-1,bestSafe=false;
        for(const e of act){
          if(exhausted.has(e.id)||(!s.has(e.subj)&&s.size>=3)) continue;
          const rem=left(e.id), it=items[e.id].find(x=>x.rem>=MIN), sz=Math.min(chunk(it.rem),f5(free(d)));
          let safe=true; for(const dl in slack) if(dl<doneBy(e)&&slack[dl]<sz){safe=false;break;}
          const p=rem/Math.max(1,free(d)+before(doneBy(e)));
          let sc=p*W(e)/(1+(today[e.id]||0)/90); if(p>=.95) sc+=1000*p;
          if((safe&&!bestSafe)||(safe===bestSafe&&sc>bestSc)){bestSc=sc;best=e;bestSafe=safe;}
        }
        if(!best) break;
        const it=items[best.id].find(x=>x.rem>=MIN), fr=f5(free(d)), max=phase===1?Math.max(MIN,r5(left(best.id))):Infinity;
        let size=Math.min(chunk(it.rem),fr,max);
        if(size<Math.min(45,it.rem)){exhausted.add(best.id);continue;}
        const rest=it.rem-size;
        if(rest>0&&rest<30){ if(fr>=it.rem) size=it.rem; else if(it.rem-30>=45) size=Math.min(size,it.rem-30); }
        mk(d,best,it.id,it.kind,size,it.topic?it.label:best.name,it.topic);
        it.rem-=size; quota[best.id]-=size; put+=size; today[best.id]=(today[best.id]||0)+size; s.add(best.subj);
      }
    }
  }
  const over=S.exams.map(e=>({ex:e.id,min:remOf(e.id),deadline:doneBy(e)})).filter(o=>o.min>=MIN&&exById(S,o.ex).date>from).sort((a,b)=>a.deadline<b.deadline?-1:1);
  return {blocks:out,from,at:new Date().toISOString(),over,unSR,miss:over.reduce((a,o)=>a+o.min,0),days,dense};
}
// Rechnet mehrere Varianten und nimmt die erste ohne Fehlbetrag: gleichmäßig in den letzten drei bis sechs Wochen, sonst früher beginnen, sonst volle Tage.
// Kurzer Vorlauf nur, wenn die Tage dabei höchstens halb voll sind.
function generate(S,from,opts){
  const now=opts&&opts.nowMin||0; let best=null;
  for(const [lead,pace] of [[21,true],[30,true],[42,true],[70,true],[112,true],[9999,true],[9999,false]]){
    const p=build(S,from,now,lead,pace); if(lead<42&&p.dense>.5) continue; if(!best||p.miss<best.miss) best=p; if(!best.miss) break;
  }
  const {days,miss,dense,...plan}=best; S.plan={...plan,sig:signature(S)};
  for(const d of days) assignTimes(S,d,d===from?now:0);
  return S.plan;
}
// Kurzfassung aller Angaben, von denen der Plan abhängt. Stimmt sie nach einem Abgleich nicht mehr, wird neu gerechnet.
function signature(S){
  const s=S.settings, by=(a,f)=>a.map(f).sort().join('|');
  const t=[by(S.exams,e=>[e.id,e.date,e.doneBy,W(e),D3(e),e.budget,e.subj,e.scope]),by(S.topics,x=>[x.id,x.subj,x.h,+x.st>=2,x.scope]),by(S.dayEx,x=>[x.d,x.h,x.until,!!x.revOnly]),by(S.blockers,b=>[b.d,b.from,b.to]),by(S.sr,x=>x.id),
    JSON.stringify([s.cap,s.dayStart,s.dayEnd,s.hours,s.examDayH,s.eveFactor,s.breakMin].map(x=>x&&typeof x==='object'?Object.entries(x).sort():x))].join('#');
  let h=5381; for(let i=0;i<t.length;i++) h=(h*33^t.charCodeAt(i))>>>0; return h.toString(36)+t.length.toString(36);
}

function assignTimes(S,d,nowMin){
  const inf=dayInfo(S,d,nowMin||0);
  const bl=S.plan.blocks.filter(b=>b.d===d&&!b.dropped);
  const occ=blockersOn(S,d).map(b=>[tm(b.from),tm(b.to)]);
  for(const b of bl) if(b.done&&b.start!=null) occ.push([b.start,b.start+b.min]);
  const order={sr:0,final:1,learn:2,rev:3,alt:4};
  const open=bl.filter(b=>!b.done||b.start==null).sort((a,b)=>(order[a.kind]-order[b.kind]));
  let cur=Math.max(inf.start,nowMin?Math.ceil(nowMin/15)*15:0);
  const brk=+S.settings.breakMin||0;
  for(const b of open){
    let t=cur, ok=false;
    for(let g=0;g<200;g++){
      const hit=occ.find(([s,e])=>t<e&&t+b.min>s);
      if(!hit){ok=true;break;} t=hit[1];
    }
    if(ok && t+b.min<=inf.until){ b.start=t; occ.push([t,t+b.min]); cur=t+b.min+brk; }
    else b.start=null;
  }
}

/* ---------- Aktionen ---------- */
function backlog(S,today){ return (S.plan?S.plan.blocks:[]).filter(b=>b.d<today&&!b.done&&!b.dropped); }
function redistribute(S,today,nowMin){
  for(const b of backlog(S,today)) b.dropped='neu';
  for(const b of S.plan?S.plan.blocks:[]) if(b.d>=today&&!b.done) b.pin=false;
  return generate(S,today,{nowMin});
}
function skipToday(S,today){
  for(const b of (S.plan?S.plan.blocks:[])) if(b.d===today&&!b.done&&!b.dropped) b.dropped='skip';
  return generate(S,addD(today,1));
}
function createSR(S,t,today){
  const xs=topicExams(S,t);
  for(const n of [1,4,10]){ const due=addD(today,n); const e=xs.find(x=>x.date>due); if(!e) continue;
    S.sr.push({id:uid('s'),topic:t.id,ex:e.id,due,n,min:20}); }
}
function removeSR(S,t){
  const ids=new Set(S.sr.filter(s=>s.topic===t.id).map(s=>s.id));
  const doneIds=new Set((S.plan?S.plan.blocks:[]).filter(b=>b.done&&b.kind==='sr').map(b=>b.item.slice(2)));
  S.sr=S.sr.filter(s=>!(ids.has(s.id)&&!doneIds.has(s.id)));
  if(S.plan) S.plan.blocks=S.plan.blocks.filter(b=>!(b.kind==='sr'&&!b.done&&ids.has(b.item.slice(2))&&!doneIds.has(b.item.slice(2))));
}
function setTopicStatus(S,t,st,today){
  const prev=+t.st||0; t.st=st;
  if(prev<2&&st>=2){t.doneAt=today;createSR(S,t,today);}
  if(prev>=2&&st<2){t.doneAt=null;removeSR(S,t);}
}
function checkBlock(S,b,today,on){
  if(on){
    b.done=true; b.doneAt=today;
    if(!(b.timerMin>0)){const id=uid('l'); S.log.push({id,d:today,ex:b.ex,min:b.min,src:'check'}); b.logId=id;}
    if(b.topic&&b.kind==='learn'){ const t=S.topics.find(x=>x.id===b.topic);
      if(t){ if((+t.st||0)<1) t.st=1; if((+t.st||0)<2 && topicDoneMin(S,t)>=(+t.h||0)*60) setTopicStatus(S,t,2,today); } }
  } else {
    b.done=false; b.doneAt=null; if(b.logId){S.log=S.log.filter(l=>l.id!==b.logId); b.logId=null;}
  }
}
function moveBlock(S,b,dir,today,nowMin){
  const to=addD(b.d,dir); const e=exById(S,b.ex);
  if(b.done) return 'Erledigte Blöcke bleiben, wo sie sind.';
  if(to<today||b.d<today) return 'Vergangene Tage sind fix.';
  if(to>=e.date) return 'Nicht nach der Prüfung ('+e.name+').';
  if(['learn','rev','alt'].includes(b.kind)&&to>doneBy(e)) return 'Nach „fertig gelernt" ('+fmtD(doneBy(e))+') nur Wiederholung.';
  if(b.kind==='final'&&to<=doneBy(e)) return 'Schlusswiederholung gehört ins Fenster vor der Prüfung.';
  const inf=dayInfo(S,to);
  if(['learn','rev','alt'].includes(b.kind)&&!inf.learnOK) return 'Am '+fmtD(to)+' nur Wiederholung.';
  const used=S.plan.blocks.filter(x=>x.d===to&&!x.dropped).reduce((a,x)=>a+x.min,0);
  if(used+b.min>inf.capMin) return 'Kein Platz am '+fmtD(to)+' (frei: '+fmtH(Math.max(0,inf.capMin-used))+').';
  if(b.kind!=='sr'){const s=new Set(S.plan.blocks.filter(x=>x.d===to&&!x.dropped&&x.kind!=='sr').map(x=>x.subj)); if(!s.has(b.subj)&&s.size>=3) return 'Am '+fmtD(to)+' schon 3 Fächer.';}
  const from=b.d; b.d=to; b.pin=true;
  assignTimes(S,from,from===today?(nowMin||0):0); assignTimes(S,to,to===today?(nowMin||0):0);
  return '';
}

/* ---------- Kennzahlen ---------- */
function examStats(S,e){
  const w=examWork(S,e); const soll=w.learn+w.rev+w.alt;
  let done=0; for(const b of (S.plan?S.plan.blocks:[])) if(b.ex===e.id&&b.done&&b.kind!=='final') done+=b.min;
  // Themen, die über Status (ohne Blöcke) erledigt wurden, zählen mit
  if(w.mode==='topics') for(const t of w.topics) if(+t.st>=2){ const dm=topicDoneMin(S,t); done+=Math.max(0,(+t.h||0)*60-dm); }
  const ist=S.log.filter(l=>l.ex===e.id).reduce((a,l)=>a+l.min,0);
  return {soll,done:Math.min(done,soll),ist,mode:w.mode,prog:soll?Math.min(1,done/soll):0};
}
const fmtH = m => { m=Math.round(m); const h=Math.floor(m/60), r=m%60; return r? (h? h+' h '+r+' min': r+' min') : h+' h'; };
const WD=['So','Mo','Di','Mi','Do','Fr','Sa'];
const WDL=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
const MON=['Jänner','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
function fmtD(iso){const p=iso.split('-');return WD[dow(iso)]+' '+(+p[2])+'.'+(+p[1])+'.';}

/* ---------- Bulk-Import ---------- */
function parseBulk(text){
  const out=[];
  for(let line of String(text||'').split(/\r?\n/)){
    line=line.replace(/^\s*(?:[-*•–■□]|\(?[0-9ivxIVX]+[.)]|[A-Za-z][.)])\s+/,'').trim();
    if(!line) continue;
    let h=null; const m=line.match(/[;|]\s*([0-9]+(?:[.,][0-9]+)?)\s*(?:h|std\.?|stunden?)?\s*$/i);
    if(m){h=parseFloat(m[1].replace(',','.')); line=line.slice(0,m.index).trim();}
    if(line) out.push({title:line.slice(0,140),h:(h&&h>0&&h<100)?h:null});
  }
  return out;
}

export {addD,dow,diffD,vienna,tm,fmtT,fmtH,fmtD,WD,WDL,MON,uid,exById,doneBy,W,D3,suggested,examTopics,examWork,dayInfo,hotspots,
  generate,signature,assignTimes,backlog,redistribute,skipToday,createSR,removeSR,setTopicStatus,checkBlock,moveBlock,examStats,topicDoneMin,parseBulk};

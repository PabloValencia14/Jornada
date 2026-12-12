export const uid=()=>crypto.randomUUID();
export const empty=()=>({format:"jornada-2",entries:[],schedules:[],notes:[],audit:[]});
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const text=(v,max=2000)=>typeof v==="string"&&v.length<=max;
const dateOK=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
const timeOK=v=>typeof v==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
export function parts(ms,zone=Intl.DateTimeFormat().resolvedOptions().timeZone){
 const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(ms).map(x=>[x.type,x.value]));
 return {date:p.year+"-"+p.month+"-"+p.day,time:p.hour+":"+p.minute,seconds:p.second};
}
export function localStamp(date,time,zone,original){
 assert(dateOK(date)&&timeOK(time),"Fecha u hora inválida");
 if(original!=null){const p=parts(original,zone);if(p.date===date&&p.time===time)return original}
 const naive=Date.parse(date+"T"+time+":00Z"), offsets=new Set();
 for(const delta of [-86400000,0,86400000]){
  const n=naive+delta,p=parts(n,zone);offsets.add(Date.parse(p.date+"T"+p.time+":"+p.seconds+"Z")-n);
 }
 const matches=[...offsets].map(o=>naive-o).filter(n=>{const p=parts(n,zone);return p.date===date&&p.time===time});
 assert(matches.length===1,"Hora inexistente o ambigua por cambio de horario");return matches[0];
}
export const today=()=>parts(Date.now()).date;
export const nextDay=(date,n=1)=>new Date(Date.parse(date+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
export const entryDay=e=>parts(e.start,e.zone).date;
export const active=d=>d.entries.find(e=>!e.voided&&e.end==null);
export const activeBreak=e=>e?.breaks.find(b=>b.end==null);
export const gross=(e,now=Date.now())=>Math.max(0,(e.end??now)-e.start);
export const rest=(e,now=Date.now(),paidOnly=false)=>e.breaks.filter(b=>!paidOnly||b.paid).reduce((a,b)=>a+Math.max(0,(b.end??now)-b.start),0);
export const effective=(e,now)=>Math.max(0,gross(e,now)-rest(e,now));
export const credited=(e,now)=>effective(e,now)+rest(e,now,true);
export const duration=ms=>{const s=Math.floor(Math.max(0,ms)/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,"0")).join(":")};
export const mins=n=>Math.trunc(n/60000);
export function validateEntry(e,entries,now=Date.now()){
 assert(text(e.id,200)&&e.id&&Number.isSafeInteger(e.start)&&e.start>0&&e.start<=now+60000,"Entrada inválida");
 assert(e.end==null||(Number.isSafeInteger(e.end)&&e.end>e.start&&e.end<=now+60000),"Salida inválida");
 assert(text(e.zone,100)&&text(e.note)&&text(e.reason)&&typeof e.voided==="boolean"&&typeof e.confirmed==="boolean","Fichaje inválido");parts(e.start,e.zone);
 assert(!e.confirmed||e.end!=null,"No se puede confirmar un fichaje abierto");
 assert(Array.isArray(e.breaks)&&new Set(e.breaks.map(b=>b.id)).size===e.breaks.length,"Descansos duplicados");
 const bs=[...e.breaks].sort((a,b)=>a.start-b.start);
 for(let i=0;i<bs.length;i++){const b=bs[i];
 assert(text(b.id,200)&&b.id&&typeof b.paid==="boolean"&&Number.isSafeInteger(b.start)&&b.start>=e.start&&b.start<=now+60000,"Inicio de descanso inválido");
 assert(b.end==null||(Number.isSafeInteger(b.end)&&b.end>b.start&&b.end<=now+60000),"Fin de descanso inválido");
 assert(e.end==null||(b.end!=null&&b.end<=e.end),"Descanso fuera de jornada");
 assert(!i||(bs[i-1].end!=null&&bs[i-1].end<=b.start),"Descansos solapados");
 }
 if(!e.voided)assert(!entries.some(x=>x.id!==e.id&&!x.voided&&e.start<(x.end??Infinity)&&(e.end??Infinity)>x.start),"Fichajes solapados");
}
const slotM=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
export function validateSchedule(s){
 assert(text(s.id,200)&&s.id&&dateOK(s.effective)&&text(s.name,80)&&s.name.trim()&&Number.isInteger(s.tolerance)&&s.tolerance>=0&&s.tolerance<=120,"Horario inválido");
 const intervals=[];
 assert(s.days&&typeof s.days==="object"&&!Array.isArray(s.days),"Días inválidos");
 for(const [d,slots] of Object.entries(s.days)){assert(/^[1-7]$/.test(d)&&Array.isArray(slots)&&slots.length<=3,"Máximo tres tramos por día");for(const x of slots){assert(timeOK(x.start)&&timeOK(x.end)&&x.start!==x.end,"Tramo inválido");let a=slotM(x.start),b=slotM(x.end);if(b<a)b+=1440;intervals.push([(Number(d)-1)*1440+a,(Number(d)-1)*1440+b])}}
 const all=[...intervals,...intervals.map(([a,b])=>[a+10080,b+10080])].sort((a,b)=>a[0]-b[0]);assert(all.every((x,i)=>!i||all[i-1][1]<=x[0]),"Tramos solapados");
}
export const noteKinds=["Justificación","Vacaciones","Festivo","Baja","Permiso","Observación"];
export function normalize(raw,now=Date.now()){
 assert(raw&&["jornada-1","jornada-2"].includes(raw.format),"Copia de Jornada incompatible");
 const d={format:"jornada-2",entries:[],schedules:[],notes:[],audit:[]};
 for(const k of ["entries","schedules","notes","audit"])assert(Array.isArray(raw[k]),"Copia incompleta: "+k);
 d.entries=raw.entries.map(e=>({id:e.id,start:e.start,end:e.end??null,zone:e.zone,note:e.note??"",reason:e.reason??"",voided:e.voided??false,confirmed:e.confirmed??false,breaks:(e.breaks??[]).map(b=>({id:b.id,start:b.start,end:b.end??null,paid:b.paid??false}))}));
 d.schedules=raw.schedules.map(s=>({id:s.id,effective:s.effective,name:s.name,tolerance:s.tolerance,days:s.days}));
 d.notes=raw.notes.map(n=>({date:n.date,kind:n.kind,note:n.note}));
 d.audit=raw.audit.map(a=>({id:a.id,at:a.at,entity:a.entity,before:a.before,after:a.after,reason:a.reason}));
 for(const [items,key] of [[d.entries,"id"],[d.schedules,"id"],[d.schedules,"effective"],[d.notes,"date"],[d.audit,"id"]])assert(new Set(items.map(x=>x[key])).size===items.length,"Identificadores duplicados");
 d.entries.forEach(e=>validateEntry(e,d.entries,now));d.schedules.forEach(validateSchedule);
 d.notes.forEach(n=>assert(dateOK(n.date)&&noteKinds.includes(n.kind)&&text(n.note),"Incidencia inválida"));
 d.audit.forEach(a=>assert(text(a.id,200)&&Number.isSafeInteger(a.at)&&text(a.entity,500)&&typeof a.before==="string"&&typeof a.after==="string"&&text(a.reason),"Historial inválido"));
 return d;
}
function change(d,table,key,value,reason){const id=value[key];const i=d[table].findIndex(x=>x[key]===id);const before=i<0?"":JSON.stringify(d[table][i]);if(i<0)d[table].push(value);else d[table][i]=value;d.audit.push({id:uid(),at:Date.now(),entity:table+"/"+id,before,after:JSON.stringify(value),reason});}
export function saveEntry(d,e,reason){assert(text(reason)&&reason.trim(),"Indica el motivo");const corrected={...e,confirmed:false};validateEntry(corrected,d.entries);change(d,"entries","id",corrected,reason)}
export function punch(d,now=Date.now()){
 const e=active(d);
 if(!e){const entry={id:uid(),start:now,end:null,zone:Intl.DateTimeFormat().resolvedOptions().timeZone,note:"",reason:"",voided:false,confirmed:false,breaks:[]};validateEntry(entry,d.entries,now);change(d,"entries","id",entry,"Entrada registrada");return entry.id}
 assert(!activeBreak(e),"Finaliza el descanso primero");saveEntry(d,{...e,end:now},"Salida registrada");return e.id;
}
export function punchBreak(d,now=Date.now(),paid=false){const e=active(d);assert(e,"Ficha la entrada primero");const b=activeBreak(e);const breaks=b?e.breaks.map(x=>x.id===b.id?{...x,end:now}:x):[...e.breaks,{id:uid(),start:now,end:null,paid}];saveEntry(d,{...e,breaks},b?"Fin de descanso":"Inicio de descanso")}
export function confirmEntry(d,id){const e=d.entries.find(x=>x.id===id);assert(e&&e.end!=null&&!e.voided&&!e.confirmed,"Parte no confirmable");const confirmed={...e,confirmed:true};validateEntry(confirmed,d.entries);change(d,"entries","id",confirmed,"Parte confirmado")}
export function saveSchedule(d,s){validateSchedule(s);assert(!d.schedules.some(x=>x.id!==s.id&&x.effective===s.effective),"Ya existe un horario con esa vigencia");change(d,"schedules","id",s,"Horario desde "+s.effective)}
export function saveNote(d,n){assert(dateOK(n.date)&&noteKinds.includes(n.kind)&&text(n.note)&&n.note.trim(),"Describe el caso puntual");change(d,"notes","date",n,"Incidencia: "+n.kind)}
export function summary(d,date,now=Date.now()){
 const note=d.notes.find(n=>n.date===date),plan=d.schedules.filter(s=>s.effective<=date).sort((a,b)=>b.effective.localeCompare(a.effective))[0],weekday=(new Date(date+"T00:00:00Z").getUTCDay()+6)%7+1;
 const slots=["Vacaciones","Festivo","Baja","Permiso"].includes(note?.kind)?[]:plan?.days[weekday]??[];
 const ranges=slots.map(x=>{let a=slotM(x.start),b=slotM(x.end);return [a,b<a?b+1440:b]});
 const entries=d.entries.filter(e=>!e.voided&&entryDay(e)===date).sort((a,b)=>a.start-b.start);
 let late=0,early=0,after=0,missing=0;
 const relative=(ms,zone)=>{const p=parts(ms,zone);return Math.round((Date.parse(p.date)-Date.parse(date))/86400000)*1440+slotM(p.time)};
 const groups=ranges.map(()=>[]);
 entries.forEach(e=>{if(!ranges.length)return;const t=relative(e.start,e.zone);let best=0,dist=Infinity;ranges.forEach(([a,b],i)=>{const n=Math.max(a-t,t-b,0);if(n<dist){best=i;dist=n}});groups[best].push(e)});
 ranges.forEach(([a,b],i)=>{const g=groups[i];if(!g.length){if(relative(now,Intl.DateTimeFormat().resolvedOptions().timeZone)>b)missing++;return}late+=Math.max(0,relative(g[0].start,g[0].zone)-a);const last=g.at(-1);if(last.end!=null){const end=relative(last.end,last.zone);early+=Math.max(0,b-end);after+=Math.max(0,end-b)}});
 const sum=f=>mins(entries.reduce((n,e)=>n+f(e,now),0)),planned=ranges.reduce((n,[a,b])=>n+b-a,0),worked=sum(effective),credit=sum(credited);
 return {entries,note,slots,planned,worked,credited:credit,breakMinutes:sum(rest),paidBreakMinutes:sum((e,t)=>rest(e,t,true)),difference:credit-planned,open:entries.some(e=>e.end==null),late,early,after,missing,tolerance:plan?.tolerance??0};
}

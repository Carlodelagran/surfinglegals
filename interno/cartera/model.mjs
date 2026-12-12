export const PENDING='Pendiente de determinar';
export const criteria={income:'Ingresos propios',time:'Tiempo invertido',temperature:'Temperatura de actividad',frequency:'Frecuencia de contratación',assets:'Activos intangibles',sector:'Sector comercial'};
const finite=n=>Number.isFinite(n)&&n>=0;
export function dateValue(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const n=Date.parse(s+'T12:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n:null}
export function inPeriod(date,days,now){const n=dateValue(date);return n!==null&&n<=now&&(days===0||n>=now-days*86400000)}
function entries(c,key,days,now){const seen=new Set();return (c[key]||[]).filter(e=>e&&typeof e.id==='string'&&!seen.has(e.id)&&seen.add(e.id)&&inPeriod(e.date,days,now))}
export function metric(c,key,days=0,now=Date.now()){
 if(key==='income'){const es=entries(c,'incomeEvents',days,now).filter(e=>finite(e.amount)&&e.currency==='MXN'&&e.ownConfirmed===true);return es.length?es.reduce((n,e)=>n+e.amount,0):null}
 if(key==='time'){const es=entries(c,'timeEntries',days,now).filter(e=>finite(e.minutes));return es.length?es.reduce((n,e)=>n+e.minutes,0)/60:null}
 if(key==='frequency'){const es=entries(c,'engagements',days,now);return es.length?es.length:c.engagementCoverage===true?0:null}
 if(key==='assets'){if(!Array.isArray(c.assets)||!c.assets.length)return c.assetInventoryComplete===true?0:null;const ids=new Set(c.assets.filter(a=>a.status==='registered'&&typeof a.id==='string').map(a=>a.id));return ids.size||null}
 if(key==='sector')return c.sectors?.length?c.sectors.join(' · '):null;
 if(key==='temperature'){const dates=entries(c,'activityEvents',0,now).map(e=>dateValue(e.date));const legacy=dateValue(c.lastActivity);if(!dates.length&&legacy!==null&&legacy<=now)dates.push(legacy);if(!dates.length)return null;const daysSince=Math.floor((now-Math.max(...dates))/86400000);return daysSince<=30?3:daysSince<=90?2:1}
 return null;
}
export function label(value,key){if(value===null)return PENDING;if(key==='income')return new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',maximumFractionDigits:0}).format(value);if(key==='time')return value.toLocaleString('es-MX',{maximumFractionDigits:1})+' h';if(key==='temperature')return ({3:'Caliente',2:'Templada',1:'Fría'})[value];if(key==='frequency')return value+' encargos';if(key==='assets')return value+' registros';return String(value)}
export function visibleClients(state,{relationship='all',includeInactive=false,query=''}={}){return (state?.clients||[]).filter(c=>!['Interno'].includes(c.stage)&&c.lifecycle!=='excluded'&&(includeInactive||c.lifecycle!=='inactive'&&c.stage!=='Histórico')&&(relationship==='all'||c.relationship===relationship)&&(c.displayName+' '+c.name).toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es')))}
export function ranked(clients,key,days=0,now=Date.now()){return [...clients].sort((a,b)=>{const x=metric(a,key,days,now),y=metric(b,key,days,now);if(x===null&&y!==null)return 1;if(y===null&&x!==null)return -1;if(x!==null&&y!==null){const d=typeof x==='string'?x.localeCompare(y,'es'):y-x;if(d)return d}return a.displayName.localeCompare(b.displayName,'es')})}
export function comparison(clients,key,days=0,now=Date.now()){const rows=ranked(clients,key,days,now).map(c=>({id:c.id,name:c.displayName,value:metric(c,key,days,now)}));return {known:rows.filter(r=>r.value!==null),unknown:rows.filter(r=>r.value===null),total:rows.length}}

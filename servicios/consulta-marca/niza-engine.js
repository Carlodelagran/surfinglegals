/**
 * Surfing Legals | Orientador de Niza 13-2026.
 * Busca indicaciones oficiales con relevancia léxica y expansión limitada de conceptos.
 * NO es un modelo de embeddings ni reemplaza clasificación profesional.
 * © OMPI/WIPO — datos de NCL(13-2026), reconocimiento en la interfaz.
 */
const URL="/servicios/consulta-marca/niza-2026.json";
let cached;
const stop=new Set("de del la las el los lo un una unos unas y e o para por con que como en al a se su sus sobre mediante servicio servicios producto productos actividad actividades venta vender comerciales comercial".split(" "));
function norm(str){
 return String(str||"").toLowerCase().normalize("NFD")
 .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
}
function stem(w){
 if(w.length>5&&w.endsWith("es"))w=w.slice(0,-2);
 else if(w.length>4&&w.endsWith("s"))w=w.slice(0,-1);
 if(w.length>7&&w.endsWith("ciones"))w=w.slice(0,-6);
 return w;
}
function tokens(s){return [...new Set(norm(s).split(" ").map(stem).filter(w=>w.length>3&&!stop.has(w)))];}
const concepts=[
 ["llanta","neumatico","cubierta","cubiertas","rueda","ruedas"],
 ["renovado","renovacion","recauchutado","recauchutar","reencauchado"],
 ["reparacion","reparar","mantenimiento","arreglo"],
 ["computadora","ordenador","informatico"],
 ["programa","software","aplicacion","app"],
 ["restaurante","cafeteria","taqueria","comida"],
 ["automovil","vehiculo","coche","carro"],
 ["festivales","festival","concierto","espectaculo","entretenimiento"],
 ["farmacia","farmaceutico","medicamento"],
 ["ropa","vestimenta","prenda","vestir"],
 ["pasteleria","reposteria","pastel","pasteles"],
 ["consultoria","asesoria","asesoramiento"]
];
const synonyms=new Map();
for(const family of concepts){
 const all=[...new Set(family.map(stem))];
 for(const term of all)synonyms.set(term,all.filter(t=>t!==term));
}
export async function loadNice(){
 if(!cached)cached=fetch(URL,{cache:"force-cache"}).then(async response=>{
   if(!response.ok)throw Error("catalogo_no_disponible");
   const doc=await response.json();
   if(doc.schema!=="surfinglegals.niza.2026.v1"||
     doc.edition!=="NCL(13-2026)"||!Array.isArray(doc.entries)||
     doc.entries.length<10000||Object.keys(doc.class_headings||{}).length!==45)
     throw Error("catalogo_invalido");
   return doc;
 }).catch(e=>{cached=null;throw e;});
 return cached;
}
export async function searchNice(activity,{maxClasses=5}={}){
 const catalog=await loadNice();
 const inputTokens=tokens(activity);
 if(!inputTokens.length)return {classes:[],entriesCount:catalog.entries.length};
 const expanded=new Map();
 for(const token of inputTokens){
  expanded.set(token,3);
  for(const alt of synonyms.get(token)||[])
   if(!expanded.has(alt))expanded.set(alt,0.72);
 }
 const postings=new Map();
 catalog.entries.forEach((r,index)=>{
   for(const word of tokens(r[2])){
    if(!expanded.has(word))continue;
    const arr=postings.get(word)||[];
    arr.push(index);postings.set(word,arr);
   }
 });
 const candidates=new Set([...postings.values()].flat());
 const hits=[];
 const n=catalog.entries.length;
 const phrase=norm(activity);
 for(const i of candidates){
  const entry=catalog.entries[i],words=new Set(tokens(entry[2]));
  let score=0, exact=0;
  for(const [w,weight] of expanded){
   if(!words.has(w))continue;
   score+=weight*(1+Math.log(1+n/(postings.get(w)?.length||1)));
   if(inputTokens.includes(w))exact++;
  }
  if(!score)continue;
  const normalized=norm(entry[2]);
  if(phrase.length>7&&normalized.includes(phrase))score+=15;
  score+=Math.min(4,exact*1.5);
  if(exact===0)score*=0.55;
  hits.push({n:entry[0],base:entry[1],term:entry[2],score,exact});
 }
 hits.sort((a,b)=>b.score-a.score);
 const classes=new Map();
 for(const hit of hits){
  if(!classes.has(hit.n))classes.set(hit.n,[]);
  const arr=classes.get(hit.n);
  if(arr.length<4)arr.push(hit);
 }
 const ranked=[...classes].map(([n,examples])=>{
   const top=examples[0];
   let total=top.score+examples.slice(1,3).reduce((acc,h)=>acc+h.score*0.24,0);
   // Purpose-aware re-ranking: a matching word must not override the intended
   // activity (service versus product, medical versus industrial material).
   const context=norm(activity);
   const tires=/llant|neumatic|recauchut|vulcaniz/.test(context);
   const repair=/repar|renov|recauchut|mantenim|vulcaniz/.test(context);
   const ownTireProduct=/fabric|produccion|marca propia|llantas propias/.test(context);
   const pharma=/farmaceut|medicament|medicina/.test(context);
   const industrial=/materia prima|industria|fabricacion|manufactura/.test(context);
   if(tires&&repair&&!ownTireProduct){
     if(n===37)total*=2.3;
     if([1,7,12,17].includes(n))total*=0.32;
   }
   if(pharma&&!industrial){
     if(n===5)total*=1.9;
     if([1,40].includes(n))total*=0.40;
   }
   if(/restaurante|cafeteria|taqueria/.test(context)){
     if(n===43)total*=1.6;
     if(n===41)total*=0.45;
   }
   if(/software|aplicacion/.test(context)){
     if(/descargab|descarga/.test(context)){if(n===9)total*=1.6;if(n===42)total*=0.5;}
     if(/saas|nube|en linea|no descargable/.test(context)){if(n===42)total*=1.6;if(n===9)total*=0.5;}
   }
   return {n,score:total,examples:examples.slice(0,3).map(x=>({base:x.base,term:x.term})),
      title:catalog.class_headings[String(n)]?.split("\n")[1]?.slice(0,150)||""};
 }).filter(x=>x.score>=5).sort((a,b)=>b.score-a.score);
 // Do not equate selling a third party's goods with manufacturing those goods.
 // In that case the existing specialized rules for 35/37 take precedence.
 const minimum=ranked.length?Math.max(10,ranked[0].score*0.50):Infinity;
 return {classes:ranked.filter(x=>x.score>=minimum).slice(0,maxClasses),entriesCount:catalog.entries.length,
  edition:catalog.edition,sourceUrl:catalog.source_url};
}
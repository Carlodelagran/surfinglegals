/** Public MARCANET search gateway. Validates Turnstile server-side and never exposes the Worker key. */
import {validateQuery} from "../../_lib/impi-official.mjs";
import {splitDenominationHolders} from "../../_lib/marcanet-fields.mjs";
const reply=(value,status=200)=>new Response(JSON.stringify(value),{
 status,headers:{"content-type":"application/json; charset=utf-8",
   "cache-control":"no-store","x-content-type-options":"nosniff"}
});
function allowedWorkerUrl(value){
 try{
  const url=new URL(value);
  return url.protocol==="https:"&&!url.port&&!url.username&&!url.password&&
    /^[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname)&&
    (url.pathname==="/"||url.pathname==="")&&!url.search&&!url.hash;
 }catch{return false;}
}
const disabled=()=>reply({ok:false,estado:"no_disponible",
 mensaje:"La consulta está temporalmente fuera de servicio; intenta más tarde."},503);
export const onRequestGet=({env})=>reply({ok:true,enabled:env.SL_IMPI_PUBLIC_ENABLED==="true"&&allowedWorkerUrl(env.SL_IMPI_BROWSER_URL)&&!!env.SL_IMPI_PILOT_KEY&&!!env.TURNSTILE_SECRET});
export async function onRequestPost({request,env}){
 const target=new URL(request.url);
 if(target.protocol!=="https:"||request.headers.get("origin")!==target.origin)
  return reply({ok:false,error:"origen_no_permitido"},403);
 if(env.SL_IMPI_PUBLIC_ENABLED!=="true"||
   !allowedWorkerUrl(env.SL_IMPI_BROWSER_URL)||!env.SL_IMPI_PILOT_KEY||
   !env.TURNSTILE_SECRET)return disabled();
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
  return reply({ok:false,error:"contenido_invalido"},415);
 if(Number(request.headers.get("content-length")||0)>5000)
  return reply({ok:false,error:"peticion_grande"},413);
 const raw=await request.text();
 if(raw.length>5000)return reply({ok:false,error:"peticion_grande"},413);
 let data,query;
 try{
  data=JSON.parse(raw);
  query=validateQuery(data);
 }catch{return reply({ok:false,error:"consulta_invalida"},422);}
 if(typeof data.turnstile_token!=="string"||!data.turnstile_token||
   data.turnstile_token.length>3000)return reply({ok:false,error:"verificacion_requerida"},400);
 try{
  const form=new FormData();
  form.set("secret",env.TURNSTILE_SECRET);
  form.set("response",data.turnstile_token);
  const ip=request.headers.get("CF-Connecting-IP");
  if(ip)form.set("remoteip",ip);
  const verify=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",
   {method:"POST",body:form,signal:AbortSignal.timeout(10000)});
  if(!verify.ok||!(await verify.json()).success)
   return reply({ok:false,error:"verificacion_fallida"},403);
  const url=new URL(env.SL_IMPI_BROWSER_URL);
  url.pathname="/internal/consulta";
  const res=await fetch(url.toString(),{
    method:"POST",redirect:"manual",signal:AbortSignal.timeout(90000),
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+env.SL_IMPI_PILOT_KEY},
    body:JSON.stringify(query)
  });
  if(res.status!==200||!(res.headers.get("content-type")||"").includes("application/json")){
    if(res.status===503&&(res.headers.get("content-type")||"").includes("application/json")){
      const issue=await res.json();
      const known=["filtros_no_confirmados","paginacion_no_confirmada","pagina_incompleta",
        "selector_tamano_ambiguo","origen_no_confirmado","clase_no_encontrada",
        "boton_deshabilitado","conteo_no_confirmado","total_no_verificado",
        "fila_no_verificada","expediente_repetido","tiempo_agotado","consulta_no_confirmada"];
      if(known.includes(issue?.codigo))return reply({ok:false,codigo:issue.codigo,
        fase:typeof issue.fase==="string"&&["iniciando_navegador","navegacion","denominacion","clase","buscar","espera_conteo","tabla","lectura","validacion","desconocida"].includes(issue.fase)?issue.fase:"desconocida",
        detalle_fila:issue.codigo==="fila_no_verificada"&&issue.detalle_fila&&
          ["orden","expediente","denominacion","clase","desconocido"].includes(issue.detalle_fila.campo)
          ?{campo:issue.detalle_fila.campo,
            fila:Number.isInteger(issue.detalle_fila.fila)?issue.detalle_fila.fila:null,
            clase_listada:String(issue.detalle_fila.clase_listada||"").slice(0,85),
            expediente:String(issue.detalle_fila.expediente||"").slice(0,20)}:null,
        mensaje:"La búsqueda no pudo validarse en MARCANET. Intenta nuevamente."},503);
    }
    return disabled();
  }
  const result=await res.json();
  if(!result||result.ok!==true||result.schema!=="sl.impi.captura.navegador.v2"||
      result.marca!==query.marca||result.clase!==query.clase||
      !/^https:\/\/marcanet2\.impi\.gob\.mx(?:\/|$)/.test(result.fuente_url)||
      !Array.isArray(result.antecedentes)||!Number.isInteger(result.total_capturado)||
      result.total_capturado!==result.antecedentes.length||
      result.antecedentes.length>30)return disabled();
  const seen=new Set();
  for(let i=0;i<result.antecedentes.length;i++){
   const a=result.antecedentes[i];
   if(!a||a.orden_original!==i+1||!/^\d{1,20}$/.test(String(a.expediente))||
      !String(a.denominacion||"").trim()||
      !String(a.clase||"").split(/[,;\/\s]+/).includes(query.clase)||
      seen.has(String(a.expediente)))return disabled();
   seen.add(String(a.expediente));
  }
  if(!Number.isSafeInteger(result.total_oficial)||result.total_oficial<result.total_capturado||
    result.total_capturado!==Math.min(result.total_oficial,30)||
    result.totalidad_verificada!==(result.total_oficial===result.total_capturado))return disabled();
  return reply({ok:true,marca:query.marca,clase:query.clase,
    fuente:"Sistema público de consulta de marcas del IMPI (captura automatizada)",fecha_consulta:result.fecha_consulta,
    fuente_url:result.fuente_url,total_oficial:result.total_oficial,total_capturado:result.total_capturado,
    totalidad_verificada:result.totalidad_verificada===true,
    antecedentes:result.antecedentes.slice(0,30).map(a=>{
      const parsed=splitDenominationHolders(a.denominacion);
      return {
        orden:a.orden_original,denominacion:parsed.denominacion.slice(0,220),
        expediente:String(a.expediente),registro:String(a.registro||"").slice(0,35),
        titular:String(a.titular||parsed.titular||"").slice(0,300),clase:String(a.clase).slice(0,80),
        estatus:String(a.estatus_listado||"").slice(0,75)};
    }),
    advertencia:"Consulta preliminar: se muestran hasta 30 antecedentes, aunque el IMPI reporte más. No constituye una búsqueda exhaustiva ni un dictamen de registrabilidad."});
 }catch(e){
  console.error("IMPI public gateway:",String(e?.message||e));
  return disabled();
 }
}

/** MARCANET 2.0: limited verified first-page search. Never claims exhaustive results. */
import {launch} from "@cloudflare/playwright";
import {splitDenominationHolders} from "./marcanet-fields.mjs";
const FORM_URL="https://marcanet2.impi.gob.mx/fonetica";
function validateCapture(snapshot,query){
 const {total,pageNumber,pageCount,rows,filters}=snapshot;
 if(!filters.toLocaleUpperCase("es-MX").includes(("Búsqueda: "+query.marca).toLocaleUpperCase("es-MX"))||
    !filters.includes("Clases: "+query.clase))
   throw Error("filtros_no_confirmados");
 if(!Number.isSafeInteger(total)||total<0||total>100000)
   throw Error("total_no_verificado");
 if(total>0&&(pageNumber!==1||!Number.isSafeInteger(pageCount)||pageCount<1))throw Error("paginacion_no_confirmada");
 if(rows.length!==Math.min(total,30))throw Error("pagina_incompleta");
 const seen=new Set();
 for(let i=0;i<rows.length;i++){
   const r=rows[i];
   const issue=r.orden_original!==i+1?"orden":
     !/^[0-9]{1,20}$/.test(r.expediente)?"expediente":
     !r.denominacion?"denominacion":
     !r.clase.split(/[^0-9]+/).includes(query.clase)?"clase":null;
   if(issue)throw Error("fila_no_verificada; campo="+issue+"; fila="+(i+1)+
     "; expediente="+String(r.expediente).slice(0,20)+
     "; clase_listada="+String(r.clase).slice(0,85)+
     "; orden="+String(r.orden_original).slice(0,10));
   if(seen.has(r.expediente))throw Error("expediente_repetido");
   seen.add(r.expediente);
 }
 return true;
}
export async function searchMarcanet2(env,query){
 let fase="inicio";
 let browser;
 try{
  fase="iniciando_navegador";
  browser=await launch(env.BROWSER);
  fase="navegacion";
  const page=await browser.newPage();
  const response=await page.goto(FORM_URL,{waitUntil:"domcontentloaded",timeout:45000});
  if(response?.status()!==200||!/^https:\/\/marcanet2\.impi\.gob\.mx(?:\/|$)/.test(page.url()))
    throw Error("origen_no_confirmado");
  fase="denominacion";
  const input=page.locator('input[formcontrolname="search"]');
  await input.waitFor({state:"visible",timeout:25000});
  await input.fill(query.marca);
  if((await input.inputValue()).trim()!==query.marca)throw Error("marca_no_confirmada");
  fase="clase";
  await page.locator('mat-select[formcontrolname="clase"]').click({timeout:15000});
  const options=page.locator("mat-option");
  await options.first().waitFor({state:"visible",timeout:15000});
  const names=await options.allTextContents();
  const index=names.findIndex(t=>t.trim().split(/[^0-9]+/).includes(query.clase));
  if(index<0)throw Error("clase_no_encontrada");
  await options.nth(index).click({timeout:15000});
  await page.keyboard.press("Escape");
  // Use one official results page, at most 30 rows; avoid pagination assumptions.
  const btn=page.locator("button.btn-search");
  if(await btn.isDisabled())throw Error("boton_deshabilitado");
  fase="buscar";
  await btn.click({timeout:15000});
  fase="espera_conteo";
  await page.waitForFunction((expected)=>{
    const text=document.body?.innerText||"";
    const term=text.toLocaleUpperCase("es-MX").includes(("Búsqueda: "+expected.marca).toLocaleUpperCase("es-MX"));
    return /Se encontraron\s+[0-9]+\s+similitudes/i.test(text)&&
      term&&text.includes("Clases: "+expected.clase);
  },query,{timeout:45000});
  const announced=await page.evaluate(()=>{
    const match=(document.body?.innerText||"").match(/Se encontraron\s+([0-9]+)\s+similitudes/i);
    return match?Number(match[1]):null;
  });
  if(!Number.isSafeInteger(announced))throw Error("conteo_no_confirmado");
  fase="tabla";
  if(announced>0){
    const sizeSelect=page.locator(".pagination-tools .page-size-selector select");
    if(await sizeSelect.count()!==1)throw Error("selector_tamano_ambiguo");
    await sizeSelect.selectOption("30",{timeout:12000});
    await page.waitForFunction(()=>{
      const body=document.body?.innerText||"";
      const m=body.match(/Se encontraron\s+([0-9]+)\s+similitudes/i);
      if(!m||!/Página\s+1\s+de\s+[0-9]+/i.test(body))return false;
      return document.querySelectorAll("table tbody tr").length===Math.min(Number(m[1]),30);
    },null,{timeout:20000});
  }
  fase="lectura";
  const snapshot=await page.evaluate(()=>{
    const body=document.body?.innerText||"";
    const count=body.match(/Se encontraron\s+([0-9]+)\s+similitudes/i);
    const pagination=body.match(/Página\s+(\d+)\s+de\s+(\d+)/i);
    const filters=body.slice(0,body.indexOf("Se encontraron"));
    const table=[...document.querySelectorAll("table")].find(t=>
      /Expediente\s*\/\s*Registro/.test(t.querySelector("thead")?.innerText||"")&&
      /Denominaci[oó]n/.test(t.querySelector("thead")?.innerText||""));
    const rows=[...(table?.querySelectorAll("tbody tr")||[])].map(tr=>{
      const c=[...tr.querySelectorAll("td")].map(td=>(td.innerText||"").trim());
      const detail=c[2]||"";
      const expediente=detail.match(/Exp\.\s*([0-9]+)/i);
      const registro=detail.match(/Reg\.\s*([0-9]+)/i);
      const estatus=detail.split(String.fromCharCode(10)).map(x=>x.trim()).find(x=>
        /^(En trámite|Concedido|Terminado|Negado|Abandonado|Caducado|Cancelado)$/i.test(x))||"";
      return {orden_original:Number(c[0]),tipo_solicitud:c[1]||"",
        expediente:expediente?.[1]||"",registro:registro?.[1]||"",
        estatus_listado:estatus,denominacion:c[3]||"",
        clase:c[4]||"",titular:""};
    });
    return {total:count?Number(count[1]):null,
      pageNumber:pagination?Number(pagination[1]):null,
      pageCount:pagination?Number(pagination[2]):null,
      filters,rows};
  });
  // La callback de page.evaluate corre en Chromium; normalizar aquí en Worker.
  snapshot.rows=snapshot.rows.map(r=>({...r,...splitDenominationHolders(r.denominacion)}));
  fase="validacion";
  validateCapture(snapshot,query);
  return {ok:true,schema:"sl.impi.captura.navegador.v2",
    fuente:"MARCANET 2.0 — IMPI",fuente_url:page.url(),
    fecha_consulta:new Date().toISOString(),marca:query.marca,clase:query.clase,
    total_oficial:snapshot.total,total_capturado:snapshot.rows.length,
    totalidad_verificada:snapshot.total===snapshot.rows.length,paginas_recorridas:1,
    antecedentes:snapshot.rows,
    advertencia:"Consulta fonética preliminar: se muestran hasta 30 antecedentes, aunque el IMPI reporte más. No es una búsqueda exhaustiva ni determina registrabilidad. Los estatus del listado no sustituyen la revisión individual."};
 }catch(e){
  console.error("IMPI2 etapa:",fase,"error:",String(e?.message||e).slice(0,280));
  throw new Error("fase="+fase+"; "+String(e?.message||e).slice(0,280));
 }finally{if(browser)await browser.close();}
}

/** MARCANET 2.0 validated single-page capture. Laboratory only.
 * Multi-page searches intentionally fail closed until pagination is validated.
 */
import {launch} from "@cloudflare/playwright";
const FORM_URL="https://marcanet2.impi.gob.mx/fonetica";
const QUERY=Object.freeze({marca:"RETRO GAME FEST",clase:"41"});
function validateCapture(snapshot){
 const {total,pageNumber,pageCount,rows,filters}=snapshot;
 if(!filters.includes("RETRO GAME FEST")||!filters.includes("41"))
   throw Error("filtros_no_confirmados");
 if(!Number.isSafeInteger(total)||total<0||total>3000)
   throw Error("total_no_verificado");
 if(pageNumber!==1||pageCount!==1)throw Error("paginacion_pendiente_de_validacion");
 if(rows.length!==total)throw Error("total_no_coincide_con_filas");
 const seen=new Set();
 for(let i=0;i<rows.length;i++){
   const r=rows[i];
   if(r.orden_original!==i+1||!/^[0-9]{1,20}$/.test(r.expediente)||
      !r.denominacion||!r.clase.split(/[^0-9]+/).includes("41"))
     throw Error("fila_no_verificada");
   if(seen.has(r.expediente))throw Error("expediente_repetido");
   seen.add(r.expediente);
 }
 for(const id of ["2220543","2220564","1352323"])
   if(!seen.has(id))throw Error("falta_expediente_control");
 return true;
}
export async function captureMarcanet2Reference(env,{pruebaPaginacion=false}={}){
 const browser=await launch(env.BROWSER);
 try{
  const page=await browser.newPage();
  const response=await page.goto(FORM_URL,{waitUntil:"domcontentloaded",timeout:45000});
  if(response?.status()!==200||!/^https:\/\/marcanet2\.impi\.gob\.mx(?:\/|$)/.test(page.url()))
    throw Error("origen_no_confirmado");
  const input=page.locator('input[formcontrolname="search"]');
  await input.waitFor({state:"visible",timeout:25000});
  await input.fill(QUERY.marca);
  if((await input.inputValue()).trim()!==QUERY.marca)throw Error("marca_no_confirmada");
  await page.locator('mat-select[formcontrolname="clase"]').click({timeout:15000});
  const options=page.locator("mat-option");
  await options.first().waitFor({state:"visible",timeout:15000});
  const names=await options.allTextContents();
  const index=names.findIndex(t=>t.trim().split(/[^0-9]+/).includes(QUERY.clase));
  if(index<0)throw Error("clase_no_encontrada");
  await options.nth(index).click({timeout:15000});
  await page.keyboard.press("Escape");
  const btn=page.locator("button.btn-search");
  if(await btn.isDisabled())throw Error("boton_deshabilitado");
  await btn.click({timeout:15000});
  await page.waitForFunction(()=>{
    const text=document.body?.innerText||"";
    return /Se encontraron\s+[0-9]+\s+similitudes/i.test(text)&&
      /Búsqueda:\s*RETRO GAME FEST/.test(text)&&
      /Clases:\s*41/.test(text)&&
      document.querySelectorAll("table tbody tr").length>0;
  },null,{timeout:45000});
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
        estatus_listado:estatus,denominacion:c[3]||"",clase:c[4]||"",titular:""};
    });
    return {total:count?Number(count[1]):null,
      pageNumber:pagination?Number(pagination[1]):null,
      pageCount:pagination?Number(pagination[2]):null,
      filters,rows};
  });
  validateCapture(snapshot);
  if(pruebaPaginacion){
    const controls=await page.evaluate(()=>{
      const exact=[...document.querySelectorAll("body *")]
        .filter(e=>e.children.length===0&&["30","50","100"].includes((e.innerText||"").trim()))
        .slice(0,20).map(e=>({
          tag:e.tagName.toLowerCase(),text:(e.innerText||"").trim(),
          html:e.outerHTML.slice(0,350),
          parent:e.parentElement?.outerHTML.slice(0,850)||""
        }));
      const paginators=[...document.querySelectorAll("mat-paginator,.mat-mdc-paginator,[class*=pagination],mat-button-toggle-group")].slice(0,8)
        .map(e=>({tag:e.tagName.toLowerCase(),html:e.outerHTML.slice(0,1800)}));
      const buttons=[...document.querySelectorAll("button")].filter(e=>/siguiente|next/i.test(e.getAttribute("aria-label")||""))
        .slice(0,6).map(e=>({aria:e.getAttribute("aria-label"),html:e.outerHTML.slice(0,350)}));
      return {exact,paginators,buttons};
    });
    // If a single visible, exact '30' control exists, try it as a normal UI interaction.
    // Otherwise return the DOM evidence for choosing the correct native component.
    const thirty=page.getByText("30",{exact:true});
    const count=await thirty.count();
    if(count!==1)return {ok:false,estado:"paginador_por_identificar",
      pagina_inicial_verificada:true,total_oficial:snapshot.total,coincidencias_30:count,controles:controls,
      mensaje:"No existe una opción 30 inequívoca. No se cambió la paginación."};
    try{await thirty.click({timeout:12000});}
    catch(e){return {ok:false,estado:"control_30_no_interactivo",
      pagina_inicial_verificada:true,total_oficial:snapshot.total,controles:controls,
      detalle:String(e?.message||e).slice(0,280)};}
    await page.waitForFunction(()=>{
      const body=document.body?.innerText||"";
      return /Página\s+1\s+de\s+2/i.test(body)&&document.querySelectorAll("table tbody tr").length===30;
    },null,{timeout:20000});
    const pageOne=await page.evaluate(()=>[...document.querySelectorAll("table tbody tr")]
      .map(tr=>(tr.querySelectorAll("td")[2]?.innerText||"").match(/Exp\.\s*([0-9]+)/i)?.[1]||""));
    const next=page.getByRole("button",{name:/siguiente|next/i});
    if(await next.count()!==1)return {ok:false,estado:"boton_siguiente_por_identificar",
      pagina_inicial_verificada:true,total_oficial:snapshot.total,
      pagina_uno:pageOne.length,controles:controls};
    await next.click({timeout:12000});
    await page.waitForFunction(()=>{
      const body=document.body?.innerText||"";
      return /Página\s+2\s+de\s+2/i.test(body)&&
        document.querySelectorAll("table tbody tr").length===2&&/3698681/.test(body);
    },null,{timeout:20000});
    const pageTwo=await page.evaluate(()=>[...document.querySelectorAll("table tbody tr")]
      .map(tr=>(tr.querySelectorAll("td")[2]?.innerText||"").match(/Exp\.\s*([0-9]+)/i)?.[1]||""));
    const all=[...pageOne,...pageTwo];
    if(all.length!==snapshot.total||new Set(all).size!==all.length||
      all.join("|")!==snapshot.rows.map(r=>r.expediente).join("|"))
      throw Error("paginacion_no_coincide_con_captura");
    return {ok:true,estado:"paginacion_verificada",fuente_url:page.url(),
      total_oficial:snapshot.total,pagina_uno:pageOne.length,pagina_dos:pageTwo.length,
      total_capturado:all.length,expedientes_ultimos:pageTwo,
      totalidad_verificada:true};
  }
  return {ok:true,schema:"sl.impi.captura.navegador.v2",
    fuente:"MARCANET 2.0 — IMPI",fuente_url:page.url(),
    fecha_consulta:new Date().toISOString(),marca:QUERY.marca,clase:QUERY.clase,
    total_oficial:snapshot.total,total_capturado:snapshot.rows.length,
    totalidad_verificada:true,paginas_recorridas:1,
    antecedentes:snapshot.rows,
    advertencia:"Antecedentes capturados en el listado oficial, no valoración jurídica. Los estatus se reproducen tal como aparecen en el listado. Sin confirmación individual de vigencia o registrabilidad."};
 }finally{await browser.close();}
}

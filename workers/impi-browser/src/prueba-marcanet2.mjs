/** Authenticated, reference-only MARCANET 2.0 Browser Run smoke test.
 * Produces diagnostic evidence, not a completed trademark report.
 */
import {launch} from "@cloudflare/playwright";
const FORM_URL="https://marcanet2.impi.gob.mx/fonetica";
const REFERENCE={marca:"RETRO GAME FEST",clase:"41"};
export async function probeMarcanet2(env){
 const browser=await launch(env.BROWSER);
 let phase="inicio";
 let selectorDebug=null;
 let searchButtonDebug=null;
 try{
  const page=await browser.newPage();
  phase="navegacion";
  const response=await page.goto(FORM_URL,{waitUntil:"domcontentloaded",timeout:45000});
  if(!/^https:\/\/marcanet2\.impi\.gob\.mx(?:\/|$)/.test(page.url()))throw Error("origen_no_oficial");
  phase="denominacion";
  const search=page.locator('input[formcontrolname="search"]');
  await search.waitFor({state:"visible",timeout:25000});
  await search.fill(REFERENCE.marca);
  if((await search.inputValue()).trim()!==REFERENCE.marca)throw Error("denominacion_distinta");
  phase="seleccion_clase";
  await page.locator('mat-select[formcontrolname="clase"]').click({timeout:15000});
  const options=page.locator("mat-option");
  await options.first().waitFor({state:"visible",timeout:15000});
  const available=await options.allTextContents();
  selectorDebug=await page.evaluate(()=>({
   opciones:[...document.querySelectorAll("mat-option")].slice(0,55).map(o=>({
    texto:(o.innerText||"").trim().slice(0,130),
    value:o.getAttribute("value"),
    aria:o.getAttribute("aria-label"),
    html:o.outerHTML.slice(0,240)
   })),
   panel:[...document.querySelectorAll(".cdk-overlay-pane,[role=listbox]")].slice(0,4).map(e=>({
    texto:(e.innerText||"").trim().slice(0,600),html:e.outerHTML.slice(0,450)
   }))
  }));
  const selectedIndex=available.findIndex(t=>t.trim().split(/[^0-9]+/).includes("41"));
  if(selectedIndex<0)throw Error("clase_41_no_encontrada");
  await options.nth(selectedIndex).click({timeout:15000});
  const chosen=await page.locator('mat-select[formcontrolname="clase"]').innerText();
  if(!chosen.trim().split(/[^0-9]+/).includes("41"))throw Error("clase_41_no_confirmada");
  phase="buscar";
  // mat-select is multiple: selecting an option can leave the overlay open.
  // Close it using the keyboard, without altering selected filters.
  await page.keyboard.press("Escape");
  searchButtonDebug=await page.evaluate(()=>{
    const b=document.querySelector("button.btn-search");
    const input=document.querySelector('input[formcontrolname="search"]');
    const select=document.querySelector('mat-select[formcontrolname="clase"]');
    return {
      buttonFound:!!b,disabled:b?.disabled??null,ariaDisabled:b?.getAttribute("aria-disabled")??null,
      buttonClass:b?.className||"",buttonHtml:b?.outerHTML.slice(0,700)||"",
      inputValue:input?.value||"",inputValid:input?.getAttribute("aria-invalid")??null,
      classText:select?.innerText?.trim()||"",classAria:select?.getAttribute("aria-expanded")??null,
      overlayCount:document.querySelectorAll(".cdk-overlay-pane .mat-mdc-select-panel").length
    };
  });
  if(searchButtonDebug?.disabled||searchButtonDebug?.ariaDisabled==="true")
    throw Error("boton_buscar_deshabilitado");
  await page.locator("button.btn-search").click({timeout:12000});
  phase="esperando_resultados";
  // Wait for an actual results surface, never treat a timed-out table as zero matches.
  await page.waitForFunction(()=>{
   const text=document.body?.innerText||"";
   const rows=document.querySelectorAll("table tbody tr, mat-row, tr.mat-mdc-row").length;
   return rows>0 && /2220543|2220564|1352323/.test(text);
  },null,{timeout:45000});
  phase="lectura_resultados";
  if(!/^https:\/\/marcanet2\.impi\.gob\.mx(?:\/|$)/.test(page.url()))throw Error("origen_no_oficial");
  const snapshot=await page.evaluate(()=>{
   const tables=[...document.querySelectorAll("table")].map(t=>({
    headings:[...t.querySelectorAll("thead th,th")].map(el=>(el.innerText||"").trim().slice(0,90)).slice(0,18),
    rows:[...t.querySelectorAll("tbody tr,tr.mat-mdc-row")].slice(0,55).map(tr=>({
     cells:[...tr.querySelectorAll("td")].map(td=>(td.innerText||"").trim().slice(0,220)),
     text:(tr.innerText||"").trim().slice(0,400)
    }))
   })).filter(t=>t.rows.length>0);
   const lines=(document.body?.innerText||"").split(String.fromCharCode(10)).map(t=>t.trim()).filter(Boolean);
   const around=lines.filter(t=>/similitud|resultado|expediente|página|elementos por página|items per page/i.test(t)).slice(0,24);
   return {tables,around,pageText:lines.slice(0,100).join(" | ").slice(0,3500)};
  });
  const all=snapshot.tables.flatMap(t=>t.rows);
  return {ok:true,estado:"diagnostico_no_validado",fase:phase,
   marca:REFERENCE.marca,clase:REFERENCE.clase,http:response?.status(),
   fuente_url:page.url(),clase_seleccionada:chosen,
   opciones_clase_41:available[selectedIndex].trim().slice(0,160),
   tablas:snapshot.tables,indicadores:snapshot.around,extracto:snapshot.pageText,
   filas_visibles:all.length,
   advertencia:"Prueba de interacción y captura de pantalla inicial. No valida paginación, integridad ni total oficial."};
 }catch(e){
  return {ok:false,estado:"diagnostico_fallido",fase:phase,
   error:String(e?.message||e).slice(0,240),
   selector:phase==="seleccion_clase"?selectorDebug:null,
   boton:phase==="buscar"?searchButtonDebug:null};
 }finally{await browser.close();}
}

/** Read-only structural diagnostic of the public MARCANET 2.0 phonetic page. */
import {launch} from "@cloudflare/playwright";
const URL2="https://marcanet2.impi.gob.mx/fonetica";
export async function diagnoseMarcanet2(env){
 const browser=await launch(env.BROWSER);
 try{
  const page=await browser.newPage();
  const response=await page.goto(URL2,{waitUntil:"domcontentloaded",timeout:45000});
  if(new URL(page.url()).origin!=="https://marcanet2.impi.gob.mx")throw Error("origen_inesperado");
  // The app is dynamic: give the visible controls time to render.
  try{await page.getByText("Buscar por sonido",{exact:false}).first().waitFor({state:"visible",timeout:20000});}
  catch{console.log("IMPI2: label not yet visible");}
  const fields=await page.evaluate(()=>{
   const items=[...document.querySelectorAll("input,button,select,[role=combobox],[role=listbox]")].slice(0,100);
   return items.map(el=>({
    tag:el.tagName.toLowerCase(),id:(el.id||"").slice(0,100),
    role:(el.getAttribute("role")||"").slice(0,60),
    type:(el.getAttribute("type")||"").slice(0,40),
    placeholder:(el.getAttribute("placeholder")||"").slice(0,100),
    ariaLabel:(el.getAttribute("aria-label")||"").slice(0,100),
    text:(el.textContent||"").trim().slice(0,80),
    html:(el.outerHTML||"").slice(0,300)
   }));
  });
  const headings=await page.locator("h1,h2,h3,label").allTextContents();
  return {ok:true,origen:page.url(),http:response?.status(),
    titulo:await page.title(),campos:fields,
    encabezados:headings.slice(0,45).map(x=>x.trim().slice(0,100))};
 }finally{await browser.close();}
}

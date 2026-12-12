import {verifyPassword,privateHeaders} from '../_lib/cartera-auth.mjs';
export async function onRequest(context){
  if(!context.env.CARTERA_PASSWORD)return new Response('El acceso privado todavía no está configurado.',{status:503,headers:privateHeaders({'Content-Type':'text/plain; charset=utf-8'})});
  if(new URL(context.request.url).protocol!=='https:')return new Response('Usa HTTPS para entrar.',{status:403,headers:privateHeaders()});
  if(!await verifyPassword(context.request.headers.get('Authorization'),context.env.CARTERA_PASSWORD))return new Response('Cartera privada. Usuario: carlos.',{status:401,headers:privateHeaders({'Content-Type':'text/plain; charset=utf-8','WWW-Authenticate':'Basic realm="Surfing Legals - Cartera", charset="UTF-8"'})});
  context.data.carteraIdentity={name:'carlos'};
  const res=await context.next();return new Response(res.body,{status:res.status,statusText:res.statusText,headers:privateHeaders(res.headers)});
}

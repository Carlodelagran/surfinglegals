/** Simple password protection; credentials and client data never belong in Git. */
export function privateHeaders(headers={}){const h=new Headers(headers);h.set('Cache-Control','private, no-store, max-age=0');h.set('X-Robots-Tag','noindex, nofollow, noarchive');h.set('X-Content-Type-Options','nosniff');h.set('Referrer-Policy','same-origin');h.append('Vary','Authorization');return h}
export async function verifyPassword(authorization,password){
  if(typeof password!=='string'||!password||typeof authorization!=='string'||authorization.length>4096)return false;
  const match=/^Basic ([A-Za-z0-9+/]+=*)$/i.exec(authorization);if(!match)return false;
  let credential;try{credential=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(match[1]),c=>c.charCodeAt(0)))}catch{return false}
  const encode=s=>new TextEncoder().encode(s);
  const [actual,expected]=await Promise.all([crypto.subtle.digest('SHA-256',encode(credential)),crypto.subtle.digest('SHA-256',encode('carlos:'+password))]);
  const a=new Uint8Array(actual),b=new Uint8Array(expected);let difference=0;for(let i=0;i<a.length;i++)difference|=a[i]^b[i];return difference===0;
}

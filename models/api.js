import {API_BASE} from './config.js';
export const token=()=>sessionStorage.getItem('brasa_token');
let rules=new Set();
export async function api(path,options={}){
 const canonical=path.split('?')[0].split('/').map(segment=>/^\d+$/.test(segment)||/^[0-9a-f-]{36}$/i.test(segment)?':id':segment).join('/');
 if(rules.has('ACL:'+(options.method||'GET').toUpperCase()+':'+canonical))
  throw new Error('Operación sin permiso');
  if(!API_BASE)throw new Error('El backend de Render aun no esta configurado');
  let r;
  try{
    r=await fetch(API_BASE+path,{...options,headers:{'Content-Type':'application/json',...(token()?{Authorization:'Bearer '+token()}:{}),...options.headers}});
  }catch{
    throw new Error('No se pudo conectar con el servidor. Intenta nuevamente.');
  }
  if(r.status===401)sessionStorage.removeItem('brasa_token');
  if(r.status===204)return null;
  let data;
  try{data=await r.json();}catch{throw new Error('Respuesta no valida del servidor (HTTP '+r.status+').');}
  if(!r.ok)throw new Error(typeof data?.error==='string'?data.error:'Error de servidor (HTTP '+r.status+').');
  if(path==='/auth/me')rules=new Set(data?.rutas_restringidas||[]);
  return data;
}
export function saveToken(t){sessionStorage.setItem('brasa_token',t);}
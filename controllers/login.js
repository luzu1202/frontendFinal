import {api,saveToken} from '../models/api.js';
const status=document.querySelector('#status');
const forms=[...document.querySelectorAll('form')];
const authLinks=[...document.querySelectorAll('[data-auth-link]')];
if(new URLSearchParams(location.search).get('checkout')==='1')for(const link of authLinks)link.href+='?checkout=1';
function changeTemporary(){
 for(const form of forms){form.reset();form.hidden=true} for(const link of authLinks)link.hidden=true;
 const form=document.createElement('form');
 for(const [name,text,autocomplete] of [['actual','Contraseña temporal','current-password'],['nueva','Nueva contraseña','new-password']]){
  const label=document.createElement('label'),input=document.createElement('input');
  label.textContent=text;input.type='password';input.name=name;input.autocomplete=autocomplete;
  input.required=true;input.minLength=12;input.maxLength=72;label.append(input);form.append(label);
 }
 const submit=document.createElement('button');submit.textContent='Cambiar contraseña';form.append(submit);
 form.onsubmit=async event=>{
  event.preventDefault();submit.disabled=true;
  try{
   await api('/auth/cambiar-clave',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});
   sessionStorage.removeItem('brasa_token');form.reset();form.remove();
   for(const item of forms)item.hidden=false; for(const link of authLinks)link.hidden=false;
   status.textContent='Contraseña actualizada. Inicie sesión con su nueva contraseña.';
  }catch(error){status.textContent=error.message}finally{submit.disabled=false}
 };
 status.textContent='Cambie su contraseña temporal para continuar.';
 status.after(form);
}
for(const form of forms)form.addEventListener('submit',async event=>{
 event.preventDefault();
 const b=Object.fromEntries(new FormData(form)),button=form.querySelector('button');button.disabled=true;
 try{
  if(form.id==='register')await api('/auth/register',{method:'POST',body:JSON.stringify(b)});
  const result=await api('/auth/login',{method:'POST',body:JSON.stringify({email:b.email,password:b.password})});
  saveToken(result.token);
  if(result.usuario.cambio_clave){changeTemporary();return}
  const role=result.usuario.rol;
  location.href=role==='EMPLEADO_VENTAS'?'caja.html':role==='SUPER_ADMIN'||role.startsWith('ADMIN_')?'admin.html':
   new URLSearchParams(location.search).get('checkout')==='1'?'checkout.html':'index.html';
 }catch(error){status.textContent=error.message}finally{button.disabled=false}
});

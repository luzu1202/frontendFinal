import {api} from '../models/api.js';
import {table} from '../views/admin-table.js';
export const catalogs=new Set(['proveedor','categoria','bodega','unidad_medida','caja','etiqueta','cargo','metodo_pago','insumo','mesa','zona_cobertura','repartidor']);
export async function openCatalog(name,root){
 const path='/admin/catalog/'+name;
 const meta=await api(path+'/meta');
 if(document.querySelector('#tables').value!==name)return;
 root.replaceChildren();
 const make=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e;};
 const toolbar=make('div','',root), search=make('input','',toolbar);search.type='search';search.placeholder='Buscar registros';
 const btn=(label,parent,fn)=>{const b=make('button',label,parent);b.type='button';b.onclick=fn;return b;};
 const msg=make('p','',root);msg.setAttribute('role','status');
 const form=make('form','',root);form.hidden=true;
 const grid=make('div','',root), nav=make('div','',root);
 let page=1,total=0,editing=null,request=0;
 const fields={};
 for(const [key,type] of Object.entries(meta.fields)){
 const label=make('label',key.replaceAll('_',' '),form);
 const choices=meta.options?.[key];const input=make(type==='bool'||choices?'select':'input','',label);fields[key]=input;
 if(choices){input.add(new Option('Seleccione',''));for(const choice of choices)input.add(new Option(choice.label,choice.value));}else if(type==='bool'){input.add(new Option('Si','true'));input.add(new Option('No','false'));}
 else if(type==='decimal'){input.type='number';input.min='0';input.step='0.001';}else if(type==='int'){input.type='number';input.min='0';input.max='32767';input.step='1';}
 else{input.maxLength=type;if(key==='email')input.type='email';}
 input.required=meta.required.includes(key);
 }
 function edit(row){editing=row;for(const [k,e] of Object.entries(fields))e.value=String(row?.[k]??(meta.fields[k]==='bool'?true:['int','decimal'].includes(meta.fields[k])?0:''));form.hidden=false;form.scrollIntoView({block:'nearest'});}
 const save=make('button','Guardar',form);save.type='submit';btn('Cancelar',form,()=>{form.hidden=true;});
 async function load(){const seq=++request;try{const result=await api(path+'?'+new URLSearchParams({page,q:search.value}));if(seq!==request)return;total=result.total;table(grid,result.rows,(cell,row)=>{btn('Editar',cell,()=>edit(row));const key=Object.keys(meta.fields).find(k=>['activo','activa'].includes(k));if(key)btn(row[key]?'Inactivar':'Activar',cell,async()=>{if(!confirm('Cambiar estado del registro?'))return;try{await api(path+'/'+row[meta.id],{method:'PUT',body:JSON.stringify({[key]:!row[key]})});await load();}catch(e){msg.textContent=e.message;}});});info.textContent='Pagina '+page+' de '+Math.max(1,Math.ceil(total/25))+' | '+total+' registros';prev.disabled=page<=1;next.disabled=page*25>=total;}catch(e){msg.textContent=e.message;}}
 btn('Nuevo registro',toolbar,()=>edit(null));btn('Buscar',toolbar,()=>{page=1;load();});search.onkeydown=e=>{if(e.key==='Enter'){page=1;load();}};
 const prev=btn('Anterior',nav,()=>{page--;load();}),info=make('span','',nav),next=btn('Siguiente',nav,()=>{page++;load();});
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const data={};for(const [k,input] of Object.entries(fields)){const t=meta.fields[k];data[k]=t==='bool'?input.value==='true':['int','decimal'].includes(t)?Number(input.value):input.value.trim()||null;}await api(path+(editing?'/'+editing[meta.id]:''),{method:editing?'PUT':'POST',body:JSON.stringify(data)});form.hidden=true;msg.textContent='Registro guardado';await load();}catch(e){msg.textContent=e.message;}finally{save.disabled=false;}};
 await load();
}
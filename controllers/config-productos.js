import {api} from '../models/api.js';
const base='/admin/inventario';
const e=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
const field=(t,n)=>{const l=e('label',t);l.append(n);return l;};
const input=(type,value='',step='')=>{const n=e('input');n.type=type;n.value=value;n.required=type!=='checkbox';if(step)n.step=step;return n;};
const select=(rows,id,name)=>{const s=e('select');s.required=true;s.append(new Option('Seleccione',''));for(const x of rows)s.append(new Option(x[name],x[id]));return s;};
const button=(label,fn)=>{const b=e('button',label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{b.disabled=false}};return b;};
const submit=(form,fn)=>{const b=e('button','Guardar');form.append(b);form.onsubmit=async ev=>{ev.preventDefault();b.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{b.disabled=false}};};
const send=(path,data,method='PUT')=>api(base+path,{method,body:JSON.stringify(data)});
export async function openProductConfig(container,mode){
 const d=await api(base+'/config-productos'),editor=e('div'),list=e('div'),groupMode=['grupo_modificador','opcion_modificador'].includes(mode);
 container.replaceChildren(e('h3',groupMode?'Grupos y opciones de modificadores':'Composicion de productos, etiquetas y modificadores'),editor,list);
 const refresh=()=>openProductConfig(container,mode);
 if(groupMode){
 function edit(group){editor.replaceChildren(e('h4',group?'Editar grupo':'Nuevo grupo'));const f=e('form'),name=input('text',group?.nombre||''),kind=select([{id:'UNICA',nombre:'Unica'},{id:'MULTIPLE',nombre:'Multiple'}],'id','nombre'),min=input('number',String(group?.min_selecciones??0),'1'),max=input('number',String(group?.max_selecciones??1),'1'),lines=e('div');name.maxLength=60;kind.value=group?.tipo_seleccion||'UNICA';min.min='0';max.min='1';
 function add(x={}){const r=e('div'),n=input('text',x.nombre||''),price=input('number',x.precio_adicional||'0','.01'),active=input('checkbox');active.checked=x.activa??true;n.maxLength=60;price.min='0';r.append(field('Opcion',n),field('Precio adicional',price),field('Activa',active),button('Quitar',()=>r.remove()));r.value=()=>({opcion_id:x.opcion_id||null,nombre:n.value,precio_adicional:Number(price.value),activa:active.checked});lines.append(r);}
 for(const x of group?.opcion_modificador||[{}])add(x);f.append(field('Nombre',name),field('Seleccion',kind),field('Minimo',min),field('Maximo',max),lines,button('Agregar opcion',()=>add()));submit(f,async()=>{await send('/grupos'+(group?'/'+group.grupo_id:''),{nombre:name.value,tipo_seleccion:kind.value,min_selecciones:Number(min.value),max_selecciones:Number(max.value),opciones:[...lines.children].map(x=>x.value())},group?'PUT':'POST');await refresh()});editor.append(f);editor.scrollIntoView();}
 list.append(button('Nuevo grupo',()=>edit()));for(const g of d.grupos){const card=e('section'),ul=e('ul');for(const o of g.opcion_modificador)ul.append(e('li',o.nombre+' | $'+o.precio_adicional+' | '+(o.activa?'Activa':'Inactiva')));card.append(e('h4',g.nombre),e('p',g.tipo_seleccion+' | '+g.min_selecciones+' - '+g.max_selecciones),ul,button('Editar grupo y opciones',()=>edit(g)));list.append(card);}
 }else{
 const products=mode==='combo_componente'?d.productos.filter(p=>p.tipo==='COMBO'):d.productos;
 function edit(p){editor.replaceChildren(e('h4','Configuracion de '+p.nombre));const f=e('form'),tags=e('div'),groups=e('div'),parts=e('div');let tagInputs=[],groupInputs=[],partInputs=[];
 for(const tag of d.etiquetas){const cb=input('checkbox');cb.checked=d.tags.some(x=>x.producto_id===p.producto_id&&x.etiqueta_id===tag.etiqueta_id);tags.append(field(tag.nombre,cb));tagInputs.push({tag,cb});}
 for(const g of d.grupos){const cb=input('checkbox'),order=input('number','0','1'),existing=d.asignaciones.find(x=>x.producto_id===p.producto_id&&x.grupo_id===g.grupo_id);cb.checked=!!existing;order.min='0';order.value=existing?.orden||0;groups.append(field(g.nombre,cb),field('Orden',order));groupInputs.push({g,cb,order});}
 if(p.tipo==='COMBO')for(const child of d.productos.filter(x=>x.tipo==='SIMPLE'&&x.producto_id!==p.producto_id)){const q=input('number',String(d.combos.find(x=>x.combo_id===p.producto_id&&x.producto_id===child.producto_id)?.cantidad||0),'1');q.min='0';parts.append(field(child.nombre,q));partInputs.push({child,q});}
 f.append(e('h4','Etiquetas'),tags,e('h4','Grupos de modificadores'),groups);if(p.tipo==='COMBO')f.append(e('h4','Componentes de combo'),parts);
 submit(f,async()=>{if(!confirm('Guardar configuracion del producto?'))return;await send('/config-productos/'+p.producto_id,{etiquetas:tagInputs.filter(x=>x.cb.checked).map(x=>x.tag.etiqueta_id),grupos:groupInputs.filter(x=>x.cb.checked).map(x=>({grupo_id:x.g.grupo_id,orden:Number(x.order.value)})),componentes:partInputs.filter(x=>Number(x.q.value)>0).map(x=>({producto_id:x.child.producto_id,cantidad:Number(x.q.value)}))});await refresh()});editor.append(f);editor.scrollIntoView();}
 const search=input('search');search.required=false;search.placeholder='Buscar producto';list.append(field('Buscar',search));const cards=e('div');list.append(cards);
 function render(){cards.replaceChildren();for(const p of products.filter(x=>x.nombre.toLowerCase().includes(search.value.toLowerCase()))){const c=e('section');c.append(e('h4',p.nombre+' | '+p.tipo),button('Configurar',()=>edit(p)));cards.append(c);}}search.oninput=render;render();
 }
}

import {api} from '../models/api.js';
import {openCapacity} from './capacidad.js';
import {openInventoryReports} from './inventario-reportes.js';
import {openPresentations,openLotControls,openAdjustments,openFinished,openKardex} from './inventario-controles.js';
import {table} from '../views/process-table.js';
const base='/admin/inventario';
const e=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
const select=(rows,id,label)=>{const s=e('select');s.required=true;s.append(new Option('Seleccione',''));for(const x of rows)s.append(new Option(label(x),x[id]));return s;};
const input=(type,value='',step='')=>{const n=e('input');n.type=type;n.value=value;n.required=true;if(step)n.step=step;return n;};
const field=(label,n)=>{const l=e('label',label);l.append(n);return l;};
const button=(label,fn)=>{const b=e('button',label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{b.disabled=false}};return b;};
const submit=(form,fn,label='Guardar')=>{const b=e('button',label);b.type='submit';form.append(b);form.onsubmit=async ev=>{ev.preventDefault();b.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{b.disabled=false}};};
const send=(url,data,method='POST')=>api(base+url,{method,body:JSON.stringify(data)});
const name=i=>i.nombre+' ('+i.unidad_medida.codigo+')';
const recipeName=r=>r.producto?.nombre||r.opcion_modificador?.nombre||('Receta '+r.receta_id);
const lotName=l=>l.insumo.nombre+' | '+l.bodega.nombre+' | '+l.codigo_lote+' | '+l.cantidad_actual;
export async function openInventory(container,mode,dias=7){
 const data=await api(base+'/resumen?dias='+dias),editor=e('div'),records=e('div');
 if(mode==='kardex_movimiento')return openKardex(container,data);
 const refresh=()=>openInventory(container,mode,dias);
 if(mode==='insumo_presentacion')return openPresentations(container,data,refresh);
 container.replaceChildren(e('h3',({stock_insumo:'Existencias internas',lote_insumo:'Lotes y caducidad',merma:'Registro de mermas',receta:'Recetas y consumo',receta_detalle:'Recetas e ingredientes'})[mode]),editor,records);
 if(mode!=='lote_insumo')container.insertBefore(button('Reportes de inventario',()=>openInventoryReports(editor,data)),editor);
 const ing=()=>select(data.insumos,'insumo_id',name);
 const num=(v='1',step='.001')=>{const n=input('number',v,step);n.min=step;return n;};
 if(mode==='stock_insumo'){

  const adjustments=e('div');editor.append(button('Ajustes de inventario',async()=>{await openAdjustments(adjustments,data,refresh)}),adjustments);
  const alerts=e('div');records.append(e('h4','Alertas de stock minimo'),alerts);table(alerts,data.alertas.map(a=>({Insumo:a.nombre,Unidad:a.unidad,Existencia:a.existencia,Minimo:a.minimo})));
  const stock=e('div');records.append(e('h4','Existencias de la bodega interna'),stock);table(stock,data.stock.map(s=>({Insumo:s.insumo.nombre,Bodega:s.bodega.nombre,Cantidad:s.cantidad,Unidad:s.insumo.unidad_medida.codigo})));
 }else if(mode==='lote_insumo'){
  const filter=input('search');filter.required=false;filter.placeholder='Buscar insumo o lote...';editor.append(field('Filtrar productos',filter));
  const alerts=e('div'),view=e('div');records.append(e('h4','Lotes vencidos o que vencen en '+data.dias+' dias'),alerts,e('h4','Lotes disponibles'),view);
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const matches=l=>[l.insumo.nombre,l.codigo_lote,l.bodega.nombre].some(v=>norm(v).includes(norm(filter.value.trim())));const row=l=>({Lote:l.codigo_lote,Insumo:l.insumo.nombre,Bodega:l.bodega.nombre,Cantidad:l.cantidad_actual,Caducidad:l.fecha_caducidad.slice(0,10)});const render=()=>{table(alerts,data.caducidad.filter(matches).map(l=>({...row(l),Estado:l.estado})));table(view,data.lotes.filter(matches).map(row));};filter.oninput=render;render();
 }else if(mode==='merma'){
  const form=e('form'),lot=select(data.lotes,'lote_id',lotName),q=num(),reason=select(['CADUCIDAD','DANO','ERROR_PREPARACION','DEVOLUCION_CLIENTE','OTRO'].map(x=>({id:x,name:x})),'id',x=>x.name),obs=input('text');obs.maxLength=200;
  lot.onchange=()=>{q.max=data.lotes.find(l=>String(l.lote_id)===lot.value)?.cantidad_actual||'';};
  form.append(field('Lote',lot),field('Cantidad',q),field('Motivo',reason),field('Observacion',obs));submit(form,async()=>{if(!confirm('Registrar merma y descontar stock?'))return;await send('/mermas',{lote_id:lot.value,cantidad:q.value,motivo:reason.value,observacion:obs.value});await refresh()},'Registrar merma');editor.append(form);
  const rows=await api('/admin/tablas/merma');table(records,rows);
 }else{
  function recipeForm(recipe){
   editor.replaceChildren(e('h4',recipe?'Editar receta':'Crear receta'));
   const form=e('form'),type=select([{id:'producto',name:'Producto'},{id:'opcion',name:'Opcion de modificador'}],'id',x=>x.name),product=select(data.productos,'producto_id',x=>x.nombre),option=select(data.opciones,'opcion_id',x=>x.nombre),yieldInput=num(recipe?.rendimiento||'1','.01'),active=input('checkbox'),lines=e('div');active.required=false;active.checked=recipe?.activa??true;
   const pl=field('Producto',product),ol=field('Opcion',option);type.value=recipe?.opcion_id?'opcion':'producto';product.value=recipe?.producto_id||'';option.value=recipe?.opcion_id||'';
   const toggle=()=>{pl.hidden=type.value!=='producto';product.disabled=pl.hidden;ol.hidden=type.value!=='opcion';option.disabled=ol.hidden};type.onchange=toggle;toggle();
   function add(d={}){const snap=d.receta_detalle_presentacion,row=e('div'),item=ing(),unit=e('select'),q=num(snap?.cantidad_consumo||d.cantidad||'1','.0001'),w=input('number',d.merma_pct||'0','.01'),preview=e('p');w.min='0';w.max='99.99';item.value=d.insumo_id||'';
    const chosen=()=>data.insumos.find(i=>String(i.insumo_id)===item.value);const show=()=>{const i=chosen(),p=i?.insumo_presentacion.find(x=>String(x.presentacion_id)===unit.value);preview.textContent='Consumo base: '+Number(q.value)*Number(p?.factor||1)+' '+(i?.unidad_medida.codigo||'');};
    const update=()=>{const i=chosen();unit.replaceChildren(new Option('Unidad de almacenamiento '+(i?.unidad_medida.codigo||''),'0'));for(const p of i?.insumo_presentacion.filter(x=>['CONSUMO','AMBOS'].includes(x.uso))||[])unit.append(new Option(p.nombre+' ('+p.factor+' '+i.unidad_medida.codigo+')',p.presentacion_id));show()};item.onchange=update;q.oninput=unit.onchange=show;update();if(snap)unit.value=String(snap.presentacion_id);show();
    row.append(field('Ingrediente',item),field('Unidad de consumo',unit),field('Cantidad neta',q),field('Merma (%)',w),preview,button('Quitar',()=>row.remove()));row.values=()=>({insumo_id:Number(item.value),presentacion_id:Number(unit.value)||null,cantidad:q.value,merma_pct:w.value});lines.append(row);}
   for(const d of recipe?.receta_detalle||[{}])add(d);form.append(field('Tipo',type),pl,ol,field('Rendimiento',yieldInput),field('Activa',active),lines,button('Agregar ingrediente',()=>add()));
   submit(form,async()=>{await send('/recetas'+(recipe?'/'+recipe.receta_id:''),{producto_id:type.value==='producto'?Number(product.value):null,opcion_id:type.value==='opcion'?Number(option.value):null,rendimiento:yieldInput.value,activa:active.checked,items:[...lines.children].map(x=>x.values())},recipe?'PUT':'POST');await refresh()});editor.append(form,button('Cerrar',()=>editor.replaceChildren()));editor.scrollIntoView();
  }
  function consumeForm(recipe){
   editor.replaceChildren(e('h4','Consumo de '+recipeName(recipe)));const form=e('form'),portions=num('1','1'),obs=input('text');obs.maxLength=150;portions.max='1000';form.append(field('Porciones preparadas',portions),field('Observacion',obs));submit(form,async()=>{if(!confirm('Descontar ingredientes mediante FEFO?'))return;await send('/consumo',{receta_id:recipe.receta_id,porciones:Number(portions.value),observacion:obs.value});await refresh()},'Registrar consumo');editor.append(form,button('Cerrar',()=>editor.replaceChildren()));editor.scrollIntoView();
  }
  const finished=e('div');records.append(button('Productos terminados',async()=>{await openFinished(finished,data,refresh);finished.scrollIntoView()}),finished);
  const cap=e('div');records.append(button('Nueva receta',()=>recipeForm()),button('Capacidad y planificacion',async()=>{cap.replaceChildren();await openCapacity(cap,data);cap.scrollIntoView();}),cap);
  for(const r of data.recetas){const card=e('section');card.append(e('h4',recipeName(r)+' | '+(r.activa?'Activa':'Inactiva')),e('p','Rendimiento: '+r.rendimiento));const list=e('ul');for(const d of r.receta_detalle)list.append(e('li',d.insumo.nombre+' - '+d.cantidad+' '+d.insumo.unidad_medida.codigo+' | merma '+d.merma_pct+'%'));card.append(list,button('Editar',()=>recipeForm(r)));if(r.activa)card.append(button('Registrar consumo',()=>consumeForm(r)));records.append(card);}
 }
}

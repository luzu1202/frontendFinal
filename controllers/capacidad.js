import {api} from '../models/api.js';
import {table} from '../views/process-table.js';
const e=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
export async function openCapacity(container,data){
 const panel=e('section'),form=e('form'),rows=e('div'),result=e('div');
 form.append(rows);
 const button=(text,fn)=>{const b=e('button',text);b.type='button';b.onclick=fn;return b;};
 function add(){const row=e('div'),recipe=e('select'),qty=e('input');for(const r of data.recetas.filter(x=>x.activa&&(x.producto?.activo||x.opcion_modificador?.activa)))recipe.append(new Option(r.producto?.nombre||r.opcion_modificador?.nombre,r.receta_id));qty.type='number';qty.min='1';qty.max='10000';qty.value='1';qty.required=true;const l=e('label','Porciones');l.append(qty);row.append(recipe,l,button('Quitar',()=>row.remove()));row.value=()=>({receta_id:Number(recipe.value),porciones:Number(qty.value)});rows.append(row);}
 const submit=e('button','Calcular capacidad y plan');form.append(button('Agregar producto al plan',add),submit);submit.type='submit';
 async function run(){submit.disabled=true;try{const r=await api('/admin/inventario/capacidad',{method:'POST',body:JSON.stringify({plan:[...rows.children].map(x=>x.value())})});result.replaceChildren(e('h4','Capacidad total por receta'));const d=e('div');result.append(d);table(d,r.recetas.map(x=>({Receta:x.nombre,Porciones:x.capacidad,Limitante:x.limitantes.join(', '),Recomendado:x.recomendado?'Si':'No'})));for(const rec of r.recetas){const detail=e('details');detail.append(e('summary',rec.nombre+' - '+rec.capacidad+' porciones'));const t=e('div');detail.append(t);table(t,rec.ingredientes.map(i=>({Insumo:i.nombre,Unidad:i.unidad,Por_porcion:i.por_porcion,Existencia:i.disponible,Porciones:i.capacidad})));for(const i of rec.ingredientes){const l=e('div');detail.append(e('h5',i.nombre+' - lotes FEFO'),l);table(l,i.lotes.map(x=>({Lote:x.codigo,Caducidad:x.caducidad.slice(0,10),Cantidad:x.cantidad,Porciones:x.capacidad})));}result.append(detail);}
 if(r.plan.requerimientos.length){result.append(e('h4',r.plan.factible?'Plan factible':'Plan no factible'));for(const item of r.plan.requerimientos){const name=data.insumos.find(i=>i.insumo_id===item.insumo_id)?.nombre||item.insumo_id;result.append(e('p',name+' | Requerido '+item.requerido+' | Disponible '+item.disponible+' | Faltante '+item.faltante));const t=e('div');result.append(t);table(t,item.asignacion.map(a=>({Lote:a.codigo,Antes:a.antes,Consumir:a.usar,Despues:a.despues})));}}
 }catch(err){result.replaceChildren(e('p',err.message));}finally{submit.disabled=false;}}
 form.onsubmit=ev=>{ev.preventDefault();run()};panel.append(e('h3','Capacidad y planificacion de produccion'),form,result);container.append(panel);await run();
}

import {api} from '../models/api.js';
import {openPurchaseReports} from './compras-reportes.js';
const base='/admin/compras';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){alert(e.message);}finally{b.disabled=false;}};return b;};
const input=(type,value='',min='',step='')=>{const n=el('input');n.type=type;n.value=value;n.required=true;if(min)n.min=min;if(step)n.step=step;return n;};
const select=(rows,id,label)=>{const n=el('select');n.required=true;n.append(new Option('Seleccione',''));for(const x of rows)n.append(new Option(x[label],x[id]));return n;};
const field=(label,node)=>{const l=el('label',label);l.append(node);return l;};
const money=v=>Number(v).toFixed(2);
const pending=d=>Math.max(0,Math.round((Number(d.cantidad)-(d.recepcion_detalle||[]).reduce((s,r)=>s+Number(r.cantidad_recibida),0))*1000)/1000);
export async function openPurchases(container,receiving=false){
 let options=await api(base+'/opciones');
 let page=1;
 const title=el('h3',receiving?'Recepcion de mercaderia':'Ordenes de compra'),editor=el('div'),list=el('div');
 container.replaceChildren(title,editor,list);
 async function refresh(){
  const result=await api(base+'/ordenes?page='+page);
  list.replaceChildren();
  const rows=receiving?result.rows.filter(x=>['ENVIADA','PARCIAL'].includes(x.estado)):result.rows;
  if(!rows.length)list.append(el('p','No hay ordenes en esta pagina.'));
  for(const order of rows){
   const card=el('section');card.className='admin-pane';
   card.append(el('h4',order.numero+' | '+order.estado),el('p',order.proveedor.razon_social+' | Total: $'+money(order.total)));
   const details=el('ul');for(const d of order.orden_compra_detalle)details.append(el('li',d.insumo.nombre+' - solicitado '+d.cantidad+' | recibido '+(Number(d.cantidad)-pending(d))+' | pendiente '+pending(d)+' | devuelto '+(d.recepcion_detalle||[]).flatMap(r=>r.devolucion_proveedor_detalle||[]).filter(x=>x.devolucion_proveedor.estado!=='RECHAZADA').reduce((s,x)=>s+Number(x.cantidad),0)+(d.orden_compra_presentacion?' | compra: '+d.orden_compra_presentacion.cantidad_compra+' '+d.orden_compra_presentacion.nombre:'')));card.append(details);
   if(!receiving&&order.estado==='BORRADOR')card.append(btn('Editar',()=>edit(order)),btn('Confirmar',async()=>{if(confirm('Confirmar orden?')){await api(base+'/ordenes/'+order.orden_id+'/estado',{method:'PATCH',body:JSON.stringify({estado:'ENVIADA'})});await refresh();}}));
   if(!receiving&&['BORRADOR','ENVIADA'].includes(order.estado))card.append(btn('Cancelar',async()=>{if(confirm('Cancelar orden?')){await api(base+'/ordenes/'+order.orden_id+'/estado',{method:'PATCH',body:JSON.stringify({estado:'CANCELADA'})});await refresh();}}));
   if(['ENVIADA','PARCIAL'].includes(order.estado))card.append(btn('Registrar recepcion',()=>receive(order)));
   list.append(card);
  }
  list.append(btn('Anterior',async()=>{if(page>1){page--;await refresh();}}),el('span',' Pagina '+page+' / '+Math.max(1,Math.ceil(result.total/25))+' '),btn('Siguiente',async()=>{if(page*25<result.total){page++;await refresh();}}));
 }
 function edit(order){
  editor.replaceChildren(el('h4',order?'Editar orden':'Nueva orden'));
  const form=el('form'),supplier=select(options.proveedores,'proveedor_id','razon_social'),tax=input('number',order&&Number(order.subtotal)?(Number(order.iva)*100/Number(order.subtotal)).toFixed(2):'0','0','.01'),lines=el('div');
  tax.max='100';supplier.value=order?.proveedor_id||'';
  function add(d={}){
   const snap=d.orden_compra_presentacion,row=el('div'),item=select(options.insumos,'insumo_id','nombre'),unit=el('select'),qty=input('number',snap?.cantidad_compra||d.cantidad||'1','.001','.001'),cost=input('number',snap?.costo_compra||d.costo_unitario||'0','0','.0001'),preview=el('p');
   item.value=d.insumo_id||'';
   const selected=()=>options.insumos.find(i=>String(i.insumo_id)===item.value);
   const show=()=>{const i=selected(),p=i?.insumo_presentacion.find(x=>String(x.presentacion_id)===unit.value),factor=Number(p?.factor||1);preview.textContent='Equivalente: '+(Number(qty.value)*factor)+' '+(i?.unidad_medida.codigo||'')+' | Costo base: $'+(Number(cost.value)/factor).toFixed(8)+' | Total: $'+money(Number(qty.value)*Number(cost.value));};
   const suggestCost=()=>{
    const i=selected(), assignment=i?.proveedor_insumo.find(x=>x.activo&&String(x.proveedor_id)===supplier.value);
    const presentation=i?.insumo_presentacion.find(x=>String(x.presentacion_id)===unit.value);
    if(assignment)cost.value=(Number(assignment.costo_base)*Number(presentation?.factor||1)).toFixed(4);
    show();
   };
   const update=()=>{const i=selected();unit.replaceChildren(new Option('Unidad base '+(i?.unidad_medida.codigo||''),'0'));for(const p of i?.insumo_presentacion||[])unit.append(new Option(p.nombre+' ('+p.factor+' '+i.unidad_medida.codigo+')',p.presentacion_id));show();};
   row.filterItems=()=>{
    const previous=item.value;
    const available=options.insumos.filter(i=>i.proveedor_insumo.some(x=>x.activo&&String(x.proveedor_id)===supplier.value));
    item.replaceChildren(new Option('Seleccione',''),...available.map(i=>new Option(i.nombre,i.insumo_id)));
    if(available.some(i=>String(i.insumo_id)===previous))item.value=previous;
    update();
   };
   row.filterItems();
   if(snap)unit.value=String(snap.presentacion_id);
   item.onchange=()=>{update();if(unit.options.length>1)unit.selectedIndex=1;suggestCost();};
   unit.onchange=suggestCost;qty.oninput=show;cost.oninput=show;show();
   row.append(field('Insumo',item),field('Presentacion',unit),field('Cantidad',qty),field('Costo por presentacion',cost),preview,btn('Quitar',()=>row.remove()));row.values=()=>({insumo_id:Number(item.value),presentacion_id:Number(unit.value)||null,cantidad:qty.value,costo_unitario:cost.value});lines.append(row);
  }
  supplier.onchange=()=>{for(const row of lines.children)row.filterItems();};
  form.append(field('Proveedor',supplier),field('IVA (%)',tax),lines,btn('Agregar insumo',()=>add()),el('button','Guardar borrador'),btn('Cerrar',()=>editor.replaceChildren()));
  for(const d of order?.orden_compra_detalle||[{}])add(d);
  form.onsubmit=async e=>{e.preventDefault();const submit=form.querySelector('button:not([type])');submit.disabled=true;try{const items=[...lines.children].map(x=>x.values());if(!items.length)throw Error('Agregue al menos un insumo');await api(base+'/ordenes'+(order?'/'+order.orden_id:''),{method:order?'PUT':'POST',body:JSON.stringify({proveedor_id:Number(supplier.value),tasa_iva:tax.value,items})});editor.replaceChildren();await refresh();}catch(e){alert(e.message);}finally{submit.disabled=false;}};
  editor.append(form);editor.scrollIntoView();
 }
 async function receive(order){
  editor.replaceChildren(el('h4','Recepcion de '+order.numero));
  const form=el('form'),lines=el('div');
  function add(){
   const row=el('div'),detail=select(order.orden_compra_detalle.filter(d=>pending(d)>0).map(d=>({...d,label:d.insumo.nombre+' (pendiente: '+pending(d)+')'})),'orden_detalle_id','label'),qty=input('number','1','.001','.001'),lot=input('text'),expiry=input('date');lot.maxLength=30;
   const unit=el('select');const update=()=>{const d=order.orden_compra_detalle.find(x=>String(x.orden_detalle_id)===detail.value);unit.replaceChildren(new Option('Unidad base','base'));if(d?.orden_compra_presentacion)unit.append(new Option(d.orden_compra_presentacion.nombre,'compra'));};detail.onchange=update;update();row.append(field('Insumo de la orden',detail),field('Unidad de recepcion',unit),field('Cantidad recibida',qty),field('Codigo de lote',lot),field('Caducidad',expiry),btn('Quitar',()=>row.remove()));row.values=()=>({orden_detalle_id:detail.value,cantidad:qty.value,en_presentacion:unit.value==='compra',codigo_lote:lot.value,fecha_caducidad:expiry.value});lines.append(row);
  }
  form.append(lines,btn('Agregar lote',add),el('button','Registrar recepcion'),btn('Cerrar',()=>editor.replaceChildren()));add();
  form.onsubmit=async e=>{e.preventDefault();const submit=form.querySelector('button:not([type])');submit.disabled=true;try{const items=[...lines.children].map(x=>x.values());if(!items.length)throw Error('Agregue un lote');if(!confirm('Registrar entrada de inventario?'))return;await api(base+'/ordenes/'+order.orden_id+'/recepcion',{method:'POST',body:JSON.stringify({items})});editor.replaceChildren();await refresh();}catch(e){alert(e.message);}finally{submit.disabled=false;}};
  editor.append(form);editor.scrollIntoView();
 }
 function manageAssignments(){
  editor.replaceChildren(el('h4','Insumos por proveedor'));
  const form=el('form'),supplier=select(options.proveedores,'proveedor_id','razon_social'),item=select(options.insumos,'insumo_id','nombre');
  const cost=input('number','','0.00000001','0.00000001'),active=el('input'),preferred=el('input'),current=el('p');
  active.type=preferred.type='checkbox';
  const update=()=>{
   const row=options.insumos.find(x=>String(x.insumo_id)===item.value);
   const assignment=row?.proveedor_insumo.find(x=>String(x.proveedor_id)===supplier.value);
   const other=row?.proveedor_insumo.find(x=>x.preferente);
   cost.value=assignment?.costo_base||'';
   active.checked=assignment?.activo??true;
   preferred.checked=assignment?.preferente??false;
   preferred.disabled=!active.checked;
   current.textContent=other?'Proveedor preferente: '+(options.proveedores.find(p=>p.proveedor_id===other.proveedor_id)?.razon_social||'Sin proveedor activo'):'';
  };
  supplier.onchange=item.onchange=update;
  active.onchange=()=>{preferred.disabled=!active.checked;if(!active.checked)preferred.checked=false;};
  const save=el('button','Guardar asignacion');
  form.append(field('Proveedor',supplier),field('Insumo',item),field('Costo por unidad base',cost),field('Activo',active),field('Preferente',preferred),current,save,btn('Cerrar',()=>editor.replaceChildren()));
  form.onsubmit=async event=>{
   event.preventDefault();save.disabled=true;
   try {
    await api(base+'/proveedor-insumo',{method:'PUT',body:JSON.stringify({
     proveedor_id:Number(supplier.value),insumo_id:Number(item.value),costo_base:cost.value,activo:active.checked,preferente:preferred.checked
    })});
    options=await api(base+'/opciones');
    update();
    current.textContent='Asignacion guardada. '+current.textContent;
   } catch(error){alert(error.message);} finally{save.disabled=false;}
  };
  update();editor.append(form);editor.scrollIntoView();
 }
 if(!receiving)title.after(btn('Nueva orden',()=>edit()),btn('Insumos por proveedor',manageAssignments),btn('Historial y reportes',async()=>{await openPurchaseReports(editor,options.proveedores);editor.scrollIntoView();}));
 await refresh();
}

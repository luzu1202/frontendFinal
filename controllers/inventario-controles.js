import {api} from '../models/api.js';
import {table} from '../views/process-table.js';
import {table as renderTable} from '../views/admin-table.js';
const e=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
const base='/admin/inventario';
const send=(url,data,method='POST')=>api(base+url,{method,body:JSON.stringify(data)});
const field=(s,n)=>{const l=e('label',s);l.append(n);return l;};
function select(rows,key,label){const s=e('select');s.required=true;s.append(new Option('Seleccione',''));for(const x of rows)s.append(new Option(label(x),x[key]));return s;}
function input(type,value='',step=''){const n=e('input');n.type=type;n.value=value;n.required=true;if(step)n.step=step;return n;}
function button(text,fn){const b=e('button',text);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{b.disabled=false}};return b;}
function save(form,fn){const b=e('button','Guardar');b.type='submit';form.append(b);form.onsubmit=async ev=>{ev.preventDefault();b.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{b.disabled=false}};}
export async function openPresentations(container,data,refresh){
 const rows=await api(base+'/presentaciones'),f=e('form'),ins=select(data.insumos,'insumo_id',x=>x.nombre+' ('+x.unidad_medida.codigo+')'),name=input('text'),type=select(['PESO','VOLUMEN','UNIDAD','EMPAQUE'].map(x=>({x})),'x',x=>x.x),factor=input('number','1','.0001'),uso=select(['COMPRA','CONSUMO','AMBOS'].map(x=>({x})),'x',x=>x.x);uso.value='COMPRA';factor.min='.0001';name.maxLength=60;
 f.append(field('Insumo',ins),field('Presentacion o unidad de consumo',name),field('Tipo',type),field('Uso',uso),field('Equivalencia en unidad de almacenamiento',factor));save(f,async()=>{await send('/presentaciones',{insumo_id:Number(ins.value),nombre:name.value,tipo:type.value,uso:uso.value,factor:factor.value});await refresh()});
 const t=e('div');container.replaceChildren(e('h4','Presentaciones de compra y conversion'),f,t);table(t,rows.map(r=>({Insumo:r.insumo.nombre,Presentacion:r.nombre,Tipo:r.tipo,Uso:r.uso,Factor:r.factor,Unidad_almacen:r.insumo.unidad_medida.codigo})));
}
export async function openLotControls(container,data,refresh){
 const [reservas,fractions]=await Promise.all([api(base+'/reservas'),api(base+'/fraccionamientos')]);
 const lots=data.lotes.filter(l=>!l.bloqueado&&l.fecha_caducidad.slice(0,10)>=new Date().toISOString().slice(0,10)&&Number(l.cantidad_actual)>Number(l.reservado));
 const lotSelect=()=>select(lots,'lote_id',l=>l.codigo_lote+' | '+l.insumo.nombre+' | '+l.bodega.nombre+' | disponible '+(Number(l.cantidad_actual)-Number(l.reservado)));
 const rform=e('form'),lot=lotSelect(),q=input('number','1','.001'),ref=input('text');q.min='.001';ref.maxLength=100;
 rform.append(field('Lote',lot),field('Cantidad reservada',q),field('Referencia',ref));save(rform,async()=>{await send('/reservas',{lote_id:lot.value,cantidad:q.value,referencia:ref.value});await refresh()});
 const controls=e('div');controls.append(e('h4','Reservar existencias'),rform);
 const rtable=e('div');controls.append(rtable);table(rtable,reservas.map(x=>({reserva_id:x.reserva_id,Lote:x.lote_id,Cantidad:x.cantidad,Referencia:x.referencia,Estado:x.estado})),(cell,row)=>{if(row.Estado==='ACTIVA')cell.append(button('Liberar',async()=>{await send('/reservas/'+row.reserva_id+'/liberar',{},'PATCH');await refresh()}));});
 const f=e('form'),source=lotSelect(),processed=input('number','1','.001'),portions=input('number','1','1'),weight=input('number','1','.001'),waste=input('number','0','.001'),expiry=input('date'),preview=e('p');expiry.required=false;processed.min=weight.min='.001';portions.min='1';waste.min='0';
 const show=()=>{preview.textContent='Sobrante aprovechable: '+(Number(processed.value)-Number(portions.value)*Number(weight.value)-Number(waste.value))+' unidades base';};for(const x of [processed,portions,weight,waste])x.oninput=show;show();
 f.append(field('Lote origen',source),field('Cantidad a procesar',processed),field('Porciones obtenidas',portions),field('Cantidad por porcion',weight),field('Merma real',waste),field('Caducidad (opcional, si es anterior)',expiry),preview);
 save(f,async()=>{if(!confirm('Confirmar fraccionamiento?'))return;await send('/fraccionamientos',{lote_id:source.value,cantidad_procesada:processed.value,porciones:Number(portions.value),peso_porcion:weight.value,merma:waste.value,fecha_caducidad:expiry.value||null});await refresh()});
 const ft=e('div');controls.append(e('h4','Fraccionar lote'),f,ft);table(ft,fractions.map(x=>({Origen:x.lote_origen_id,Sublote:x.lote_destino_id,Procesado:x.cantidad_procesada,Porciones:x.porciones,Unidad_por_porcion:x.peso_porcion,Sobrante:x.sobrante,Merma:x.merma,Costo_porcion:x.costo_porcion,Rendimiento_teorico:x.rendimiento_teorico,Rendimiento_real:x.rendimiento_real})));
 const lt=e('div');controls.append(e('h4','Control de disponibilidad de lotes'),lt);table(lt,data.lotes.map(x=>({lote_id:x.lote_id,Lote:x.codigo_lote,Insumo:x.insumo.nombre,Stock:x.cantidad_actual,Reservado:x.reservado,Bloqueado:x.bloqueado})),(cell,row)=>{cell.append(button(row.Bloqueado?'Desbloquear':'Bloquear',async()=>{await send('/lotes/'+row.lote_id+'/control',{bloqueado:!row.Bloqueado},'PATCH');await refresh()}));});
 container.replaceChildren(controls);
}

export async function openAdjustments(container,data,refresh){
 const history=await api(base+'/ajustes'),form=e('form'),lot=select(data.lotes.filter(l=>!l.bloqueado),'lote_id',l=>l.codigo_lote+' | '+l.insumo.nombre+' | '+l.bodega.nombre),type=select([{id:'POSITIVO'},{id:'NEGATIVO'}],'id',x=>x.id),q=input('number','1','.001'),reason=input('text');q.min='.001';reason.maxLength=200;
 form.append(field('Lote de referencia',lot),field('Tipo de ajuste',type),field('Cantidad',q),field('Justificacion',reason));save(form,async()=>{if(!confirm('Registrar ajuste y asiento contable?'))return;await send('/ajustes',{lote_id:lot.value,tipo:type.value,cantidad:q.value,motivo:reason.value});await refresh()});
 const t=e('div');container.replaceChildren(e('h4','Ajustes por conteo fisico'),form,t);table(t,history.map(x=>({Fecha:x.fecha.slice(0,10),Lote:x.lote_id,Tipo:x.tipo,Cantidad:x.cantidad,Motivo:x.motivo,Kardex:x.kardex_id})));
}
export async function openFinished(container,data,refresh){
 const info=await api(base+'/terminados'),form=e('form'),p=select(info.productos.filter(x=>x.almacenable),'producto_id',x=>x.nombre),qty=input('number','1','1'),expiry=input('date',new Date().toISOString().slice(0,10));qty.min='1';qty.max='1000';
 form.append(field('Producto',p),field('Cantidad producida',qty),field('Vencimiento',expiry));save(form,async()=>{if(!confirm('Elaborar lote y descontar ingredientes?'))return;await send('/terminados/producir',{producto_id:Number(p.value),porciones:Number(qty.value),fecha_caducidad:expiry.value});await refresh()});
 const config=e('div');table(config,info.productos.map(x=>({producto_id:x.producto_id,Producto:x.nombre,Almacenable:x.almacenable})),(cell,row)=>{cell.append(button(row.Almacenable?'Preparacion bajo pedido':'Permitir almacenamiento',async()=>{if(!confirm('Cambiar politica de inventario del producto?'))return;await send('/terminados/'+row.producto_id+'/configurar',{almacenable:!row.Almacenable},'PATCH');await refresh()}));});
 const lots=e('div'),waste=e('div'),mov=e('div'),horizon=input('number',String(data.dias||7),'1');horizon.min='1';horizon.max='90';
 const state=x=>{const now=new Date(),soon=new Date(now);soon.setUTCDate(soon.getUTCDate()+Number(horizon.value));return x.fecha_caducidad.slice(0,10)<now.toISOString().slice(0,10)?'VENCIDO':x.fecha_caducidad.slice(0,10)<=soon.toISOString().slice(0,10)?'POR VENCER':'VIGENTE';};
 const renderLots=()=>table(lots,info.lotes.map(x=>({lote_producto_id:x.lote_producto_id,Lote:x.codigo,Producto:x.producto.nombre,Bodega:x.bodega.nombre,Elaboracion:x.fecha_elaboracion.slice(0,10),Caducidad:x.fecha_caducidad.slice(0,10),Cantidad:x.cantidad_actual,Costo_restante:x.costo_restante,Estado:state(x),Origen:x.produccion_consumo.map(c=>c.lote_id+': '+c.cantidad).join(' | ')})),(cell,row)=>{if(row.Cantidad>0)cell.append(button('Registrar merma',()=>{const f=e('form'),q=input('number','1','1'),reason=input('text');q.min='1';q.max=row.Cantidad;reason.maxLength=200;f.append(field('Cantidad',q),field('Motivo',reason));save(f,async()=>{await send('/terminados/merma',{lote_producto_id:row.lote_producto_id,cantidad:Number(q.value),motivo:reason.value});await refresh()});waste.replaceChildren(e('h4','Merma de '+row.Lote),f);waste.scrollIntoView()}));});
 renderLots();horizon.onchange=()=>{if(horizon.checkValidity())renderLots()};
 table(mov,info.movimientos.map(x=>({Fecha:x.fecha.slice(0,10),Lote:x.lote_producto_id,Tipo:x.tipo,Cantidad:x.cantidad,Costo:x.costo,Pedido:x.pedido_id,Motivo:x.motivo})));
 container.replaceChildren(e('h4','Politica de productos terminados'),config,e('h4','Elaborar lote de produccion'),form,e('h4','Lotes de productos terminados'),field('Dias de anticipacion de caducidad',horizon),lots,waste,e('h4','Historial de produccion y salidas'),mov);
}

const kardexDateTime=new Intl.DateTimeFormat('es-EC',{
 timeZone:'America/Guayaquil',dateStyle:'short',timeStyle:'medium'
});
function kardexRecord(x){
 return {
  'Fecha y hora':kardexDateTime.format(new Date(x.fecha)),
  Insumo:x.insumo.nombre,Tipo:x.tipo,'Documento de origen':x.origen,
  Bodega:x.bodega.nombre,Lote:x.lote_insumo?.codigo_lote,Unidad:x.insumo.unidad_medida.codigo,
  Entrada:x.entrada,Salida:x.salida,'Saldo acumulado':x.saldo_posterior,
  'Costo unitario (USD)':x.costo_unitario,'Costo total (USD)':x.costo_total,
  Responsable:x.usuario?[x.usuario.nombres,x.usuario.apellidos].filter(Boolean).join(' '):'Sistema'
 };
}
function downloadKardex(records){
 const quote=value=>{
  let text=String(value??'');
  if(/^[\t\r\n]|^\s*[=+@-]/.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
 };
 const lines=[Object.keys(records[0]),...records.map(Object.values)].map(row=>row.map(quote).join(','));
 const url=URL.createObjectURL(new Blob(['\ufeff',lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const link=e('a');link.href=url;link.download='kardex.csv';document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function openKardex(container,data){
 const form=e('form'),ins=select(data.insumos,'insumo_id',x=>x.nombre);
 const types=['ENTRADA_COMPRA','DEVOLUCION_PROVEEDOR','SALIDA_VENTA','SALIDA_MERMA','TRANSFERENCIA_ENTRADA','TRANSFERENCIA_SALIDA','CENTRALIZACION_ENTRADA','CENTRALIZACION_SALIDA','AJUSTE_POSITIVO','AJUSTE_NEGATIVO'];
 const type=select(types.map(id=>({id})),'id',x=>x.id.replaceAll('_',' '));
 for(const x of [ins,type]){x.required=false;x.options[0].textContent='Todos';}
 const from=input('date'),to=input('date');from.required=to.required=false;
 const result=e('div'),summary=e('p'),nav=e('div'),apply=e('button','Filtrar');
 result.className='scroll';summary.setAttribute('role','status');
 let page=1,filters=new URLSearchParams();
 const exportButton=button('Exportar CSV',async()=>{
  const q=new URLSearchParams(filters);q.set('exportar','1');
  const {rows}=await api(base+'/kardex?'+q);
  if(rows.length)downloadKardex(rows.map(kardexRecord));
 });
 async function load(query=filters,nextPage=page){
  const q=new URLSearchParams(query);q.set('page',String(nextPage));
  const r=await api(base+'/kardex?'+q);
  filters=query;page=nextPage;
  const existing=new Set(Array.from(ins.options,x=>x.value));
  for(const item of r.insumos)if(!existing.has(String(item.insumo_id)))ins.append(new Option(item.nombre,item.insumo_id));
  const pages=Math.max(1,Math.ceil(r.total/25));
  summary.textContent=r.total+' movimientos | Diferencias de inventario: '+r.consistency.length;
  exportButton.disabled=!r.total;
  renderTable(result,r.rows.map(kardexRecord));
  nav.replaceChildren();
  if(pages>1){
   const prev=button('Anterior',()=>load(filters,page-1)),next=button('Siguiente',()=>load(filters,page+1));
   prev.disabled=page===1;next.disabled=page===pages;
   nav.append(prev,e('span',' Pagina '+page+' de '+pages+' '),next);
  }
 }
 form.append(field('Insumo',ins),field('Tipo de movimiento',type),field('Desde',from),field('Hasta',to),apply,exportButton);
 form.onsubmit=async event=>{
  event.preventDefault();apply.disabled=true;
  try{await load(new URLSearchParams({insumo:ins.value,tipo:type.value,desde:from.value,hasta:to.value}),1);}
  catch(error){alert(error.message);}finally{apply.disabled=false;}
 };
 container.replaceChildren(e('h3','Kardex de inventario'),form,summary,result,nav);
 await load();
}

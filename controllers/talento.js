import {api} from '../models/api.js';
import {table} from '../views/process-table.js';
export const sections=['empleado','cargo','contrato','turno','horario_empleado','asistencia'];
const node=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el};
const endpoint='/admin/talento/';
const label=k=>k.replaceAll('_',' ');
const dateFields=['date','datetime','time'];
const fmt=(val,type)=>{
 if(val==null)return '';
 if(type==='date')return val.slice(0,10);
 if(type==='time')return val.slice(11,16);
 if(type==='datetime')return new Date(Date.parse(val+'Z'.repeat(!val.endsWith('Z')))-18000000).toISOString().slice(0,16);
 return val;
};
export async function openTalento(container,section){
 const route=endpoint+section,meta=await api(route+'/opciones'),title=node('h3','Gestión de '+label(section)),form=node('form'),records=node('div'),filters=node('form'),message=node('p'),nav=node('div');
 message.setAttribute('role','status');
 const makeButton=(text,fn)=>{const button=node('button',text);button.type='button';button.onclick=async()=>{button.disabled=true;try{await fn()}catch(err){message.textContent=err.message}finally{button.disabled=false}};return button};
 const pick={empleado_id:meta.empleados.map(x=>[x.empleado_id,x.nombres+' '+x.apellidos]),cargo_id:meta.cargos.map(x=>[x.cargo_id,x.nombre]),turno_id:meta.turnos.map(x=>[x.turno_id,x.nombre]),dia_semana:['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'].map((x,i)=>[i+1,x])};
 function field(parent,key,choices,type){
  const l=node('label',label(key)),input=node(choices?'select':'input');input.name=key;
  if(choices){input.add(new Option('Seleccione',''));for(const [value,text] of choices)input.add(new Option(text,value))}
  else if(type)input.type=type;
  l.append(input);parent.append(l);return input;
 }
 if(['empleado','cargo','turno'].includes(section)){field(filters,'q',null,'search').placeholder='Buscar';}
 if(section==='empleado')field(filters,'cargo',pick.cargo_id);
 if(['contrato','horario_empleado','asistencia'].includes(section))field(filters,'empleado',pick.empleado_id);
 if(section==='contrato'){
  const filter=node('select');
  filter.name='vigencia';
  filter.setAttribute('aria-label','Vigencia del contrato');
  for(const [value,label] of [['','Todos los contratos'],['vigentes','Vigentes'],['por_vencer','Vencen en los proximos 30 dias'],['vencidos','Vencidos']]){
   const option=node('option',label);
   option.value=value;
   filter.append(option);
  }
  filters.append(filter);
 }
 if(section==='asistencia'){field(filters,'desde',null,'date');field(filters,'hasta',null,'date')}
 if(meta.fields.estado)field(filters,'estado',meta.fields.estado.map(x=>[x,x]));
 const filter=node('button','Filtrar');filters.append(filter);
 let page=1;
 const load=async()=>{
  const result=await api(route+'?'+new URLSearchParams({page,...Object.fromEntries(new FormData(filters))}));
  const display=result.rows.map(({cargo,usuario,...row})=>({...row,...(cargo?{Cargo:cargo.nombre}:{}),...(usuario?{Cuenta:usuario.usuario_id}:{})}));
  table(records,display,(cell,row)=>{
   if(section!=='contrato')cell.append(makeButton('Editar',()=>edit(result.rows.find(x=>x[meta.key]===row[meta.key]))));
   if(section==='empleado'&&meta.puede_vincular&&!row.Cuenta&&row.estado==='ACTIVO')cell.append(makeButton('Vincular cuenta',()=>link(row)));
   if(section==='asistencia')cell.append(makeButton('Ver correcciones',async()=>{const history=await api(route+'/'+row.asistencia_id+'/historial');const log=node('div');form.replaceChildren(node('h4','Correcciones de asistencia'),log);table(log,history.map(x=>({Fecha:x.fecha,Responsable:x.usuario_id,Motivo:x.motivo,Estado_anterior:x.antes?.estado,Estado_nuevo:x.despues?.estado,Entrada_anterior:x.antes?.hora_entrada,Entrada_nueva:x.despues?.hora_entrada,Salida_anterior:x.antes?.hora_salida,Salida_nueva:x.despues?.hora_salida})));}));
   if(section==='contrato'&&row.vigente)cell.append(makeButton('Finalizar',()=>finalize(row)));
  });
  nav.replaceChildren(makeButton('Anterior',async()=>{if(page>1){page--;await load()}}),node('span',' Página '+page+' / '+Math.max(1,Math.ceil(result.total/25))+' '),makeButton('Siguiente',async()=>{if(page*25<result.total){page++;await load()}}));
 };
 filters.onsubmit=ev=>{ev.preventDefault();page=1;load().catch(err=>message.textContent=err.message)};
 function edit(row){
  form.replaceChildren(node('h4',row?'Editar registro':'Nuevo registro'));
  for(const [key,raw] of Object.entries(meta.fields)){
   const optional=typeof raw==='string'&&raw.startsWith('?'),type=optional?raw.slice(1):raw;
   const choices=pick[key]||(Array.isArray(type)?type.map(x=>[x,x]):type==='bool'?[[true,'Sí'],[false,'No']]:null);
   const input=field(form,key,choices,type==='datetime'?'datetime-local':dateFields.includes(type)?type:type==='money'||type==='id'?'number':type==='email'?'email':'text');
   input.required=!optional||row&&key==='justificacion';
   if(type==='money'){input.min='0';input.step='.01'}if(type==='id'&&!choices)input.min='1';if(typeof type==='number')input.maxLength=type;
   input.value=String(fmt(row?.[key]??(type==='bool'?true:key==='estado'?meta.fields.estado[0]:''),type));
  }
  submit(row?route+'/'+row[meta.key]:route,row?'PUT':'POST');
 }
 function link(row){form.replaceChildren(node('h4','Vincular una cuenta interna existente'));const input=field(form,'usuario_id',null,'number');input.required=true;input.min='1';submit(route+'/'+row.empleado_id+'/cuenta','PATCH')}
 function finalize(row){form.replaceChildren(node('h4','Finalizar contrato '+row.contrato_id));const input=field(form,'fecha_fin',null,'date');input.required=true;submit(route+'/'+row.contrato_id+'/finalizar','PATCH')}
 function submit(url,method){
  const save=node('button','Guardar');form.append(save);form.onsubmit=async ev=>{ev.preventDefault();save.disabled=true;try{
   const body=Object.fromEntries(new FormData(form));for(const [k,v] of Object.entries(meta.fields))if(v==='bool'&&Object.hasOwn(body,k))body[k]=body[k]==='true';
   await api(url,{method,body:JSON.stringify(body)});form.replaceChildren();message.textContent='Registro guardado';await load();
  }catch(err){message.textContent=err.message}finally{save.disabled=false}};
 }
 container.replaceChildren(title,filters,makeButton('Nuevo',()=>edit()),message,form,records,nav);await load();
}

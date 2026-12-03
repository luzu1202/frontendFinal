import {api} from '../models/api.js';
import {table} from '../views/process-table.js';
import {csv} from './inventario-reportes.js';
import {printReport} from './finanzas.js';

const e=(tag,text)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;return node};
const root='/admin/seguridad';
const send=(path,method,body)=>api(root+path,{method,body:JSON.stringify(body)});
const get=(path,query={})=>api(root+path+'?'+new URLSearchParams(Object.entries(query).filter(([,v])=>v!==''&&v!=null)));
function timestamp(value){
 return value?new Intl.DateTimeFormat('es-EC',{dateStyle:'short',timeStyle:'medium',timeZone:'America/Guayaquil'}).format(new Date(value)):'';
}
export async function openSecurity(container){
 const opts=await get('/opciones'),nav=e('div'),status=e('p'),content=e('div'),editor=e('div');
 status.setAttribute('role','status');
 const roles=opts.roles.map(x=>[x.rol_id,x.nombre]);
 const people=opts.workers.map(x=>[x.empleado_id,x.nombres+' '+x.apellidos+' · '+x.estado]);
 const modules=opts.modules.map(x=>[x.modulo_id,x.nombre]);
 const run=async fn=>{try{status.textContent='';await fn()}catch(error){status.textContent=error.message}};
 const button=(label,fn)=>{
  const node=e('button',label);node.type='button';node.onclick=async()=>{node.disabled=true;await run(fn);node.disabled=false};return node;
 };
 const paged=(box,result,fn)=>{
  const pages=Math.max(1,Math.ceil(result.total/50));
  const before=button('Anterior',()=>fn(result.page-1)),after=button('Siguiente',()=>fn(result.page+1));
  before.disabled=result.page<=1;after.disabled=result.page>=pages;
  box.replaceChildren(before,e('span',' Página '+result.page+' de '+pages+' · '+result.total+' registros '),after);
 };
 const choices=rows=>[['','Todos'],...rows];
 function form(target,title,spec,save,label='Guardar'){
  const box=e('form'),fields=[];
  for(const [key,title,type,initial,items] of spec){
   const label=e('label',title),input=e(items?'select':'input');
   if(items){
    for(const [value,name] of items)input.add(new Option(name,value));
    if(type==='multiple'){
     input.multiple=true;input.size=Math.min(8,items.length);
     for(const option of input.options)option.selected=(initial||[]).map(String).includes(option.value);
    }else input.value=initial??'';
   }else{
    input.type=type;
    if(type==='checkbox')input.checked=Boolean(initial);else input.value=initial??'';
   }
   fields.push([key,input,type]);label.append(input);box.append(label);
  }
  const submit=e('button',label);box.append(submit);
  box.onsubmit=event=>{
   event.preventDefault();submit.disabled=true;
   run(()=>save(Object.fromEntries(fields.map(([key,input,type])=>[key,type==='checkbox'?input.checked:
    type==='multiple'?[...input.selectedOptions].map(x=>x.value):input.value])))).finally(()=>{submit.disabled=false});
  };
  target.replaceChildren(e('h4',title),box);
 }
 function temporary(value){
  if(!value)return;
  const code=e('code',value);
  editor.replaceChildren(e('h4','Contraseña temporal'),e('p','Compártala directamente con el titular. Se le pedirá cambiarla al ingresar.'),code,
   button('Ocultar contraseña',()=>editor.replaceChildren()));
 }
 async function userList(query={}){
  editor.replaceChildren();
  const area=e('div'),controls=e('div'),pager=e('div');
  content.replaceChildren(e('h3','Usuarios'),button('Crear usuario',()=>userForm(null)),controls,area,pager);
  form(controls,'Buscar usuarios',[['q','Nombre o correo','search',query.q]],filters=>userList(filters),'Buscar');
  const load=async page=>{
   const result=await get('/usuarios',{...query,pagina:page});
   table(area,result.rows.map(row=>({...row,rol:opts.roles.find(x=>x.rol_id===row.rol_id)?.nombre,
    ultimo_acceso:timestamp(row.ultimo_acceso)})),(cell,row)=>{
    cell.append(button('Editar',()=>userForm(row)),button('Restablecer',async()=>{
     if(!confirm('Revocar sesiones y generar contraseña temporal?'))return;
     temporary((await send('/usuarios/'+row.usuario_id+'/restablecer','POST',{})).clave_temporal);
    }),button('Historial',()=>workerHistory(row)));
   });
   paged(pager,result,load);
  };
  await load(1);
  function userForm(row){
   form(editor,row?'Editar usuario':'Crear usuario',[
    ['nombres','Nombres','text',row?.nombres],['apellidos','Apellidos','text',row?.apellidos],
    ['email','Correo institucional o personal','email',row?.email],
    ['rol_id','Rol','select',row?.rol_id,roles],
    ['empleado_id','Trabajador','select',row?.empleado_id,[['','Sin trabajador vinculado'],...people]],
    ['activo','Activo','checkbox',row?.activo??true]],async data=>{
    const result=await send('/usuarios'+(row?'/'+row.usuario_id:''),row?'PUT':'POST',data);
    await userList(query);temporary(result.clave_temporal);status.textContent='Cuenta guardada';
   });
  }
 }
 async function workerHistory(row){
  await sessionList({usuario:row.usuario_id},'Sesiones de '+row.nombres+' '+row.apellidos);
  content.prepend(button('Operaciones de este usuario',()=>activityList({usuario:row.usuario_id})));
  if(row.empleado_id)content.prepend(button('Operaciones de este trabajador',()=>activityList({empleado:row.empleado_id})));
 }
 async function roleList(){
  editor.replaceChildren();
  const box=e('div');content.replaceChildren(e('h3','Roles'),box);
  table(box,opts.roles,(cell,row)=>cell.append(button('Editar descripción',()=>form(editor,'Editar '+row.nombre,
   [['descripcion','Descripción','text',row.descripcion]],async data=>{
    Object.assign(row,await send('/roles/'+row.rol_id,'PUT',data));await roleList();
   }))));
 }
 async function permissionList(){
  editor.replaceChildren();
  const list=await get('/permisos'),box=e('div');
  content.replaceChildren(e('h3','Permisos y reglas por operación'),button('Nueva regla',()=>open()),box);
  table(box,list.map(x=>({ID:x.permiso_id,Código:x.codigo,Nombre:x.nombre,Módulo:opts.modules.find(m=>m.modulo_id===x.modulo_id)?.nombre,
   Roles:x.rol_permiso.map(y=>opts.roles.find(r=>r.rol_id===y.rol_id)?.nombre).join(', ')})),(cell,row)=>
   cell.append(button('Asignar roles',()=>open(list.find(x=>x.permiso_id===row.ID)))));
  function open(row){
   const scope=row?[]:[['modulo_id','Módulo','select',null,modules],['nombre','Nombre','text'],
    ['metodo','Método','select','GET',['GET','POST','PUT','PATCH','DELETE'].map(x=>[x,x])],
    ['ruta','Ruta sin /api, use :id para el identificador','text']];
   form(editor,row?'Asignar permiso '+row.codigo:'Restringir operación a roles',[
    ...scope,['roles','Roles autorizados','multiple',row?.rol_permiso.map(x=>x.rol_id)||[],roles]
   ],async data=>{
    await send('/permisos'+(row?'/'+row.permiso_id:''),row?'PUT':'POST',data);await permissionList();
   });
  }
 }
 async function sessionList(query={},title='Sesiones'){
  editor.replaceChildren();
  const filters=e('div'),area=e('div'),pager=e('div');
  content.replaceChildren(e('h3',title),filters,area,pager);
  form(filters,'Filtrar sesiones',[['usuario','ID de usuario','text',query.usuario],
   ['estado','Estado','select',query.estado,choices([['ACTIVA','Activa'],['CERRADA','Cerrada'],['FALLIDA','Fallida']])]],
   data=>sessionList(data,title),'Filtrar');
  const load=async page=>{
   const result=await get('/sesiones',{...query,pagina:page});
   table(area,result.rows.map(row=>({...row,inicio:timestamp(row.inicio),ultima_actividad:timestamp(row.ultima_actividad),fin:timestamp(row.fin)})),
    (cell,row)=>{if(!row.fin&&row.resultado==='EXITO')cell.append(button('Revocar',()=>form(editor,'Revocar sesión',
     [['motivo','Motivo','text']],async data=>{
      await send('/sesiones/'+row.sesion_id+'/revocar','POST',data);await sessionList(query,title);
     })))});
   paged(pager,result,load);
  };
  await load(1);
 }
 const auditRow=row=>({
  ID:row.evento_id,Fecha:timestamp(row.fecha),Tipo:row.tipo,Usuario:row.usuario_id,Trabajador:row.empleado_id,
  Rol:row.rol,Módulo:row.modulo,Operación:row.operacion,Ruta:row.ruta,Tabla:row.tabla,Registro:row.registro_id,
  Resultado:row.resultado,Estado_HTTP:row.estado_http,IP:row.ip,Sesión:row.sesion_id
 });
 async function activityList(query={}){
  editor.replaceChildren();
  const filters=e('div'),area=e('div'),pager=e('div');
  content.replaceChildren(e('h3','Bitácora de actividad'),filters,area,pager);
  form(filters,'Filtrar actividad',[
   ['usuario','ID de usuario','text',query.usuario],['empleado','Trabajador','select',query.empleado,choices(people)],
   ['rol','Rol','select',query.rol,choices(opts.roles.map(x=>[x.nombre,x.nombre]))],
   ['modulo','Módulo','select',query.modulo,choices(['COMPRAS','INVENTARIOS','VENTAS','TALENTO_HUMANO','CONTABILIDAD','SEGURIDAD','ERP'].map(x=>[x,x]))],
   ['operacion','Operación o tipo de evento','text',query.operacion],
   ['resultado','Resultado','select',query.resultado,choices([['EXITO','Éxito'],['FALLIDO','Fallido']])],
   ['desde','Desde','date',query.desde],['hasta','Hasta','date',query.hasta]],activityList,'Filtrar');
  const download=async pdf=>{
   const result=await get('/actividad',{...query,exportar:'1'}),rows=result.rows.map(auditRow);
   if(pdf)printReport('Bitácora de actividad',[query.desde,query.hasta].filter(Boolean).join(' a '),rows,{eventos:result.total});
   else csv('bitacora-erp',rows);
  };
  content.insertBefore(button('Exportar CSV',()=>download(false)),area);
  content.insertBefore(button('Guardar PDF',()=>download(true)),area);
  const load=async page=>{
   const result=await get('/actividad',{...query,pagina:page});
   table(area,result.rows.map(auditRow),(cell,row)=>cell.append(button('Ver detalle',async()=>{
    const detail=await get('/actividad/'+row.ID),box=e('div');
    editor.replaceChildren(e('h4','Actividad '+row.ID),e('p',row.Fecha+' · '+row.Tipo+' · '+(row.Ruta||'')),box);
    table(box,detail.cambios.map(x=>({Tabla:x.tabla,Registro:x.registro_id,Acción:x.accion,
     Antes:JSON.stringify(x.antes),Después:JSON.stringify(x.despues)})));
   })));
   paged(pager,result,load);
  };
  await load(1);
 }
 nav.append(button('Usuarios',()=>userList()),button('Roles',roleList),button('Permisos',permissionList),
  button('Sesiones',()=>sessionList()),button('Bitácora',()=>activityList()));
 container.replaceChildren(e('h3','Seguridad y administración'),nav,status,content,editor);
 await userList();
}

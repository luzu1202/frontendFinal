import {api} from '../models/api.js';
import {csv} from './inventario-reportes.js';
import {openFinance} from './finanzas.js';
import {table} from '../views/process-table.js';

const root='/admin/contabilidad';
const e=(tag,text)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;return node};
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guayaquil',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dateOnly=value=>String(value||'').slice(0,10);
const send=(path,method,body)=>api(root+path,{method,body:JSON.stringify(body)});

export async function openAccounting(container,entry){
 const status=e('p'),tools=e('div'),work=e('div'),inspect=e('div');
 status.setAttribute('role','status');
 let accounts=[];
 const refreshAccounts=async()=>{accounts=await api(root+'/cuentas')};
 const run=async(action,node)=>{
  if(node)node.disabled=true;
  status.textContent='';
  try{await action()}catch(error){status.textContent=error.message}finally{if(node)node.disabled=false}
 };
 const button=(label,action)=>{
  const node=e('button',label);node.type='button';node.onclick=()=>run(action,node);return node;
 };
 const field=(label,type,value='')=>{
  const wrap=e('label',label),input=e('input');input.type=type;input.value=value;wrap.append(input);return [wrap,input];
 };
 const select=(label,items,value='')=>{
  const wrap=e('label',label),input=e('select');
  for(const [key,name] of items)input.add(new Option(name,key));
  input.value=String(value);wrap.append(input);return [wrap,input];
 };
 const options=rows=>rows.map(x=>[x.cuenta_id,x.codigo+' · '+x.nombre]);
 function submit(form,action,label='Guardar'){
  const save=e('button',label);save.type='submit';form.append(save);
  form.onsubmit=event=>{event.preventDefault();run(action,save)};
 }
 function formIn(target,title){
  const form=e('form');target.replaceChildren(e('h4',title),form);return form;
 }
 async function chart(){
  await refreshAccounts();
  inspect.replaceChildren();
  const list=e('div');
  work.replaceChildren(e('h4','Plan de cuentas'),button('Nueva cuenta',()=>accountForm()),list);
  const byId=new Map(accounts.map(x=>[x.cuenta_id,x.codigo]));
  const parents=new Set(accounts.map(x=>x.padre_id));
  table(list,accounts.map(x=>({ID:x.cuenta_id,Código:x.codigo,Cuenta:x.nombre,
   Principal:byId.get(x.padre_id)||'—',Tipo:x.tipo,Naturaleza:x.naturaleza,
   Clase:parents.has(x.cuenta_id)||!x.padre_id?'Principal':'Auxiliar',
   Estado:x.acepta_movimiento?'Admite movimientos':parents.has(x.cuenta_id)||!x.padre_id?'Agrupadora':'Sin movimientos'
  })),(cell,row)=>cell.append(button('Editar',()=>accountForm(accounts.find(x=>x.cuenta_id===row.ID)))));
 }
 function accountForm(row){
  const form=formIn(inspect,row?'Editar cuenta':'Nueva cuenta');
  const [cl,code]=field('Código','text',row?.codigo),[nl,name]=field('Nombre','text',row?.nombre);
  const [tl,type]=select('Tipo',['ACTIVO','PASIVO','PATRIMONIO','INGRESO','COSTO','GASTO'].map(x=>[x,x]),row?.tipo||'ACTIVO');
  const [sl,side]=select('Naturaleza',[['DEUDORA','Deudora'],['ACREEDORA','Acreedora']],row?.naturaleza||'DEUDORA');
  const [pl,parent]=select('Cuenta principal',[['','Sin cuenta superior'],...options(accounts.filter(x=>!x.acepta_movimiento&&x.cuenta_id!==row?.cuenta_id))],row?.padre_id??'');
  const [al,active]=field('Admite movimientos','checkbox');active.checked=row?.acepta_movimiento??false;
  code.required=name.required=true;code.maxLength=20;name.maxLength=100;
  form.append(cl,nl,tl,sl,pl,al);
  submit(form,async()=>{
   await send('/cuentas'+(row?'/'+row.cuenta_id:''),row?'PUT':'POST',{
    codigo:code.value,nombre:name.value,tipo:type.value,naturaleza:side.value,padre_id:parent.value||null,acepta_movimiento:active.checked
   });
   await chart();status.textContent='Cuenta guardada';
  });
 }
 function journalForm(row,refresh){
  const form=formIn(inspect,row?'Editar asiento':'Nuevo asiento manual'),lines=e('div'),sum=e('p');
  const [fl,fecha]=field('Fecha','date',row?dateOnly(row.fecha):day()),[gl,glosa]=field('Glosa','text',row?.glosa);
  fecha.required=glosa.required=true;glosa.maxLength=250;
  const entries=[];
  const update=()=>{
   const total=key=>(entries.reduce((n,x)=>n+Math.round(Number(x[key].value||0)*100),0)/100).toFixed(2);
   sum.textContent='Debe '+total('debe')+' · Haber '+total('haber');
  };
  const add=item=>{
   const group=e('fieldset');
   const [cl,cuenta]=select('Cuenta auxiliar',[['','Seleccione'],...options(accounts.filter(x=>x.acepta_movimiento))],item?.cuenta_id??'');
   const [dl,debe]=field('Debe','number',item?.debe??''),[hl,haber]=field('Haber','number',item?.haber??'');
   cuenta.required=true;debe.min=haber.min='0';debe.step=haber.step='0.01';debe.oninput=haber.oninput=update;
   const entry={cuenta,debe,haber};entries.push(entry);
   group.append(cl,dl,hl,button('Quitar línea',()=>{entries.splice(entries.indexOf(entry),1);group.remove();update()}));
   lines.append(group);update();
  };
  for(const item of row?.asiento_detalle||[null,null])add(item);
  form.append(fl,gl,lines,button('Agregar línea',()=>add()),sum);
  submit(form,async()=>{
   const saved=await send('/asientos'+(row?'/'+row.asiento_id:''),row?'PUT':'POST',{
    fecha:fecha.value,glosa:glosa.value,lineas:entries.map(x=>({cuenta_id:x.cuenta.value,debe:x.debe.value||'0',haber:x.haber.value||'0'}))
   });
   await refresh();await show(saved.asiento_id,refresh);status.textContent='Borrador guardado';
  });
 }
 async function show(id,refresh){
  const row=await api(root+'/asientos/'+id),lines=e('div');
  inspect.replaceChildren(e('h4',row.numero+' · '+(row.anulacion&&row.estado==='MAYORIZADO'?'Revertido':row.aprobado&&row.estado==='BORRADOR'?'Aprobado':row.estado)),
   e('p',dateOnly(row.fecha)+' · '+row.glosa),lines);
  table(lines,row.asiento_detalle.map(l=>({Código:l.cuenta_contable.codigo,Cuenta:l.cuenta_contable.nombre,Debe:l.debe,Haber:l.haber})));
  if(row.origen_id!=null){
   const source=row.documento;
   inspect.append(e('p','Origen '+row.tipo_origen+' · '+row.origen_id+
    (source?' · '+source.documento+(source.datos?' · '+Object.entries(source.datos).map(([k,v])=>k+' '+v).join(' · '):' · Documento no localizado'):'')));
   if(row.tipo_origen==='MANUAL')inspect.append(button('Ver asiento original',()=>show(row.origen_id,refresh)));
  }
  if(row.historial.length){
   const box=e('div');inspect.append(e('h5','Historial'),box);
   table(box,row.historial.map(x=>({Operación:x.datos_nuevos?.operacion,Responsable:x.usuario_id,Fecha:x.fecha,Motivo:x.datos_nuevos?.motivo||''})));
  }
  if(row.anulacion?.reverso_id)inspect.append(button('Ver asiento de reversión',()=>show(row.anulacion.reverso_id,refresh)));
  if(row.tipo_origen!=='MANUAL'||row.origen_id!==null||row.anulacion)return;
  const action=async(op,payload={})=>{
   await send('/asientos/'+id+'/'+op,'POST',payload);await refresh();await show(id,refresh);
   status.textContent='Operación registrada';
  };
  if(row.estado==='BORRADOR'){
   if(!row.aprobado)inspect.append(button('Editar borrador',()=>journalForm(row,refresh)));
   const op=row.aprobado?'mayorizar':'aprobar';
   inspect.append(button(row.aprobado?'Mayorizar':'Aprobar',()=>action(op)));
  }
  if(['BORRADOR','MAYORIZADO'].includes(row.estado))inspect.append(button('Anular',()=>{
   const form=e('form'),[ml,motivo]=field('Motivo de anulación','text'),[fl,fecha]=field('Fecha de reversión','date',day());
   motivo.required=true;motivo.minLength=5;motivo.maxLength=250;
   form.append(ml);if(row.estado==='MAYORIZADO')form.append(fl);
   submit(form,()=>action('anular',{motivo:motivo.value,fecha:fecha.value}),'Confirmar anulación');
   inspect.append(form);
  }));
 }
 function book(kind){
  inspect.replaceChildren();
  const name={diario:'Libro diario',mayor:'Libro mayor',balance:'Balance de comprobación'}[kind];
  const filter=e('form'),list=e('div'),totals=e('p'),nav=e('div');
  const now=day();
  const [dl,desde]=field('Desde','date',now.slice(0,4)+'-01-01'),[hl,hasta]=field('Hasta','date',now);
  desde.required=hasta.required=true;
  const [cl,cuenta]=select('Cuenta',[['','Todas'],...options(accounts)]);
  const [sl,state]=select('Estado',['MAYORIZADO','BORRADOR','ANULADO','TODOS'].map(x=>[x,x]),'MAYORIZADO');
  const [ol,origin]=field('Tipo de origen','text');
  filter.append(dl,hl);
  if(kind!=='balance')filter.append(cl);
  if(kind==='mayor')cuenta.required=true;
  if(kind==='diario')filter.append(sl,ol);
  let page=1,lastQuery=null;
  const display=row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,k==='fecha'?dateOnly(v):v]));
  async function load(reset=false){
   if(reset||!lastQuery){
    page=1;
    lastQuery=new URLSearchParams({desde:desde.value,hasta:hasta.value});
    if(cuenta.value&&kind!=='balance')lastQuery.set('cuenta',cuenta.value);
    if(kind==='diario'){lastQuery.set('estado',state.value);if(origin.value.trim())lastQuery.set('origen',origin.value.trim().toUpperCase())}
   }
   const query=new URLSearchParams(lastQuery);query.set('pagina',page);
   const result=await api(root+'/libros/'+kind+'?'+query);
   totals.textContent=Object.entries(result.totals||{}).map(([k,v])=>k+' '+v).join(' · ');
   table(list,result.rows.map(display),kind==='balance'?undefined:(cell,row)=>cell.append(button('Ver asiento',()=>show(row.asiento_id,load))));
   const pages=Math.max(1,Math.ceil(Number(result.totals?.registros||0)/50));
   const prev=button('Anterior',()=>{page--;return load()}),next=button('Siguiente',()=>{page++;return load()});
   prev.disabled=page<=1;next.disabled=page>=pages;
   nav.replaceChildren(prev,e('span',' Página '+page+' de '+pages+' '),next,
    button('Exportar CSV',async()=>{
     const exportQuery=new URLSearchParams(lastQuery);exportQuery.set('exportar','1');
     const exported=await api(root+'/libros/'+kind+'?'+exportQuery);
     csv('contabilidad-'+kind,exported.rows.map(display));
    }));
  }
  submit(filter,()=>load(true),'Consultar');
  const header=e('div');header.append(e('h4',name));
  if(kind==='diario')header.append(button('Nuevo asiento',()=>journalForm(null,load)));
  work.replaceChildren(header,filter,totals,list,nav);
  if(kind!=='mayor')return load(true);
 }
 tools.append(button('Plan de cuentas',chart),button('Libro diario',()=>book('diario')),
  button('Libro mayor',()=>book('mayor')),button('Balance de comprobación',()=>book('balance')),
  button('Finanzas y estados',()=>openFinance(container)));
 container.replaceChildren(e('h3','Contabilidad'),tools,status,work,inspect);
 await refreshAccounts();
 if(entry==='cuenta_contable')await chart();else await book('diario');
}

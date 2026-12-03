import {api} from '../models/api.js';
import {openAccounting} from './contabilidad.js';
import {csv} from './inventario-reportes.js';
import {table} from '../views/process-table.js';

const root='/admin/contabilidad';
const e=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guayaquil',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const reportNames={situacion:'Estado de situación financiera',resultados:'Estado de resultados',efectivo:'Estado de flujo de efectivo',
 movimientos:'Movimientos y conciliaciones bancarias',gastos:'Gastos operativos',pagar:'Cuentas por pagar',cobrar:'Cuentas por cobrar'};
const read=path=>api(root+path);
const send=(path,method,body)=>api(root+path,{method,body:JSON.stringify(body)});
const display=row=>Object.fromEntries(Object.entries(row).map(([k,v])=>
 [k,/^(fecha|fecha_emision|fecha_vencimiento|mes)$/.test(k)&&v?String(v).slice(0,10):v]));

export function printReport(title,range,rows,totals){
 const win=window.open('','_blank');
 if(!win)throw Error('Habilite la ventana de impresión');
 win.opener=null;
 const doc=win.document;
 doc.title=title;
 const style=doc.createElement('style');
 style.textContent='body{font:12px system-ui;margin:24px;color:#211}table{width:100%;border-collapse:collapse}td,th{padding:5px;border:1px solid #aaa;text-align:left}thead{display:table-header-group}tr{break-inside:avoid}';
 doc.head.append(style);
 const add=(parent,tag,value)=>{const n=doc.createElement(tag);if(value!=null)n.textContent=value;parent.append(n);return n};
 add(doc.body,'h1','Brasa Urbana · '+title);add(doc.body,'p',range);
 add(doc.body,'p',Object.entries(totals).map(([key,value])=>key.replaceAll('_',' ')+' '+value).join(' · '));
 if(rows.length){
  const t=add(doc.body,'table'),head=add(add(t,'thead'),'tr'),keys=Object.keys(rows[0]);
  keys.forEach(k=>add(head,'th',k.replaceAll('_',' ')));
  const body=add(t,'tbody');
  rows.forEach(r=>{const tr=add(body,'tr');keys.forEach(k=>add(tr,'td',r[k]??''))});
 }
 win.focus();win.print();
}

export async function openFinance(container,start='situacion'){
 const nav=e('div'),work=e('div'),edit=e('div'),status=e('p');status.setAttribute('role','status');
 const run=async fn=>{try{status.textContent='';await fn()}catch(error){status.textContent=error.message}};
 const button=(label,fn)=>{
  const n=e('button',label);n.type='button';n.onclick=async()=>{n.disabled=true;await run(fn);n.disabled=false};return n;
 };
 let opts,accounts;
 const refresh=async()=>{[opts,accounts]=await Promise.all([read('/operaciones/opciones'),read('/cuentas')])};
 const choices=(rows,id,label)=>rows.map(row=>[row[id],label(row)]);
 const bankChoices=()=>choices(opts.banks.filter(x=>x.activa),'cuenta_bancaria_id',x=>x.banco+' · '+x.numero);
 const methods=()=>choices(opts.methods.filter(x=>x.activo),'metodo_id',x=>x.nombre);
 function form(title,fields,onSave,target=edit,label='Guardar'){
  const form=e('form'),inputs=[];
  for(const [key,label,type,initial='',items] of fields){
   const wrap=e('label',label),input=e(items?'select':'input');
   if(items)for(const [value,name] of items)input.add(new Option(name,value));
   else input.type=type;
   if(type==='checkbox')input.checked=Boolean(initial);else input.value=initial;
   if(type==='number'){input.min='0';input.step='0.01'}
   wrap.append(input);form.append(wrap);inputs.push([key,input,type]);
  }
  const save=e('button',label);form.append(save);
  form.onsubmit=event=>{
   event.preventDefault();save.disabled=true;
   run(()=>onSave(Object.fromEntries(inputs.map(([key,input,type])=>[key,type==='checkbox'?input.checked:input.value]))))
    .finally(()=>{save.disabled=false});
  };
  target.replaceChildren(e('h4',title),form);
 }
 const current=()=>['fecha','Fecha','date',today()];
 const money=(key='monto',label='Importe',initial='')=>[key,label,'number',initial];
 const bankField=(key='cuenta_bancaria_id',label='Cuenta bancaria')=>[key,label,'select','',[['','Seleccione'],...bankChoices()]];
 async function list(type){
  edit.replaceChildren();await refresh();
  const conf={
   bancos:{title:'Cuentas bancarias',data:opts.banks,key:'cuenta_bancaria_id',url:'/bancos',fields:r=>[
    ['banco','Banco','text',r?.banco],['tipo','Tipo','select',r?.tipo||'CORRIENTE',[['CORRIENTE','Corriente'],['AHORROS','Ahorros']]],
    ['numero','Número','text',r?.numero],['titular','Titular','text',r?.titular],
    ['cuenta_id','Auxiliar contable','select',r?.cuenta_id||'',[['','Seleccione'],...choices(accounts.filter(x=>x.acepta_movimiento&&x.tipo==='ACTIVO'),'cuenta_id',x=>x.codigo+' '+x.nombre)]],
    ['activa','Activa','checkbox',r?.activa??true]]},
   categorias:{title:'Categorías de gastos',data:opts.categories,key:'categoria_gasto_id',url:'/categorias',fields:r=>[
    ['nombre','Nombre','text',r?.nombre],['cuenta_id','Auxiliar de gastos','select',r?.cuenta_id||'',
     [['','Seleccione'],...choices(accounts.filter(x=>x.acepta_movimiento&&x.tipo==='GASTO'),'cuenta_id',x=>x.codigo+' '+x.nombre)]]]},
   impuestos:{title:'Catálogo de impuestos',data:opts.taxes,key:'impuesto_id',url:'/impuestos',fields:r=>[
    ['activo','Activo','checkbox',r?.activo],['vigente_desde','Vigente desde','date',today()],
    ['fuente','Fuente oficial','url'],['motivo','Motivo','text']]},
   periodos:{title:'Períodos contables',data:await (type==='periodos'?read('/periodos'):Promise.resolve([])),key:'mes',url:'/periodos',
    fields:r=>[['mes','Mes','month',r?.mes?.slice(0,7)||today().slice(0,7)],['cerrado','Cerrar período','checkbox',r?.cerrado??false],
     ['motivo','Motivo','text']]}
  }[type];
  const open=row=>form(row?'Actualizar '+conf.title:'Registrar '+conf.title,conf.fields(row),async data=>{
   if(type==='periodos'){
    data.mes+='-01';if(!confirm((data.cerrado?'Cerrar':'Abrir')+' el período '+data.mes+'?'))return;
   }
   await send(conf.url+(row&&type!=='periodos'?'/'+row[conf.key]:''),type==='impuestos'?'PATCH':row&&type!=='periodos'?'PUT':'POST',data);
   await list(type);status.textContent='Registro guardado';
  });
  const box=e('div');work.replaceChildren(e('h3',conf.title));
  if(type!=='impuestos')work.append(button('Nuevo registro',()=>open()));
  work.append(box);table(box,conf.data.map(display),(cell,row)=>cell.append(button('Editar',()=>open(conf.data.find(r=>
   type==='periodos'?String(r[conf.key]).slice(0,10)===row[conf.key]:r[conf.key]===row[conf.key])))));
 }
 function newMovement(done){
  form('Movimiento bancario simulado',[
   current(),['operacion','Operación','select','EXTRACTO',[['EXTRACTO','Registrar extracto'],['DEPOSITO','Depósito desde caja'],['RETIRO','Retiro hacia caja'],['TRANSFERENCIA','Transferencia entre bancos']]],
   bankField(),bankField('destino_id','Destino en transferencias'),['tipo','Sentido del extracto','select','CREDITO',[['CREDITO','Abono'],['DEBITO','Cargo']]],
   money(),['referencia','Referencia','text'],['descripcion','Descripción','text']
  ],async data=>{await send('/movimientos','POST',data);await done();status.textContent='Movimiento registrado'});
 }
 function newExpense(done){
  form('Registrar gasto operativo',[current(),['categoria_gasto_id','Categoría','select','',[['','Seleccione'],...choices(opts.categories,'categoria_gasto_id',x=>x.nombre)]],
   ['metodo_id','Método de pago','select','',[['','Seleccione'],...methods()]],bankField(),money(),money('iva','IVA del documento','0'),
   ['numero_documento','Documento','text'],['descripcion','Descripción','text']
  ],async data=>{await send('/gastos','POST',data);await done();status.textContent='Gasto contabilizado'});
 }
 async function report(kind){
  edit.replaceChildren();await refresh();
  const title=reportNames[kind],box=e('div'),summary=e('p'),exports=e('div'),filters=e('div');
  const statements=['situacion','resultados','efectivo'].includes(kind);
  const runReport=async data=>{
   const path=(statements?'/estados/':'/operaciones/')+kind;
   const result=await read(path+'?'+new URLSearchParams(data));
   const rows=result.rows.map(display);
   summary.textContent=Object.entries(result.totals).map(([k,v])=>k.replaceAll('_',' ')+' '+v).join(' · ');
   const range=kind==='situacion'?'Al '+data.hasta:data.desde+' a '+data.hasta;
   const totalsRows=Object.entries(result.totals).map(([concepto,total])=>({concepto,total}));
   exports.replaceChildren(button('Exportar CSV',()=>csv('contabilidad-'+kind,rows)),
    button('Exportar totales CSV',()=>csv('contabilidad-'+kind+'-totales',totalsRows)),
    button('Imprimir / guardar PDF',()=>printReport(title,range,rows,result.totals)));
   table(box,rows,statements&&kind!=='efectivo'?undefined:(cell,row)=>{
    const done=async()=>{edit.replaceChildren();await runReport(data)};
    if(kind==='efectivo')cell.append(button('Clasificar flujo',()=>form('Clasificar flujo de efectivo',[
     ['actividad','Actividad','select',row.actividad,[['OPERACION','Operación'],['INVERSION','Inversión'],['FINANCIACION','Financiación']]],
     ['motivo','Justificación','text']],async payload=>{
      await send('/efectivo/'+row.asiento_id,'PATCH',payload);await done();
     })));
    if(kind==='cobrar')cell.append(button('Fijar vencimiento',()=>form('Vencimiento de la cuenta por cobrar',[
     ['vencimiento','Fecha de vencimiento','date',row.fecha_vencimiento||''],['motivo','Motivo','text']],async payload=>{
      await send('/cartera/cobrar/'+row.pedido_id,'PATCH',payload);await done();
     })));
    if(kind==='movimientos'&&row.evento==='EXTRACTO'&&!row.conciliado)cell.append(button('Conciliar',()=>form('Conciliar movimiento',[
     ['tipo','Documento','select','gasto',[['gasto','Gasto'],['cliente','Cobro a cliente'],['proveedor','Pago a proveedor']]],
     ['documento_id','ID de documento','text']],async payload=>{
      const match=await send('/movimientos/'+row.movimiento_id+'/conciliar','POST',payload);
      await done();status.textContent=match.conciliado?'Movimiento conciliado':'Diferencia registrada: USD '+match.diferencia;
     })));
    if(kind==='gastos'&&row.asiento_id&&!row.reverso_id||kind==='movimientos'&&['DEPOSITO','RETIRO','TRANSFERENCIA'].includes(row.evento)&&row.revision!=='REVERSION')
     cell.append(button('Revertir',()=>form('Revertir operación',[current(),['motivo','Motivo','text']],async payload=>{
      if(!confirm('Registrar el contrasiento de esta operación?'))return;
      await send('/operaciones/'+kind+'/'+(row.gasto_id||row.movimiento_id)+'/revertir','POST',payload);
      await done();status.textContent='Reversión registrada';
     })));
    if(['cobrar','pagar'].includes(kind)&&Number(row.saldo)>0)cell.append(button(kind==='cobrar'?'Simular cobro':'Simular pago',()=>
     form('Registrar operación simulada',[money('monto','Importe',row.saldo),
      ['metodo_id','Método','select','',[['','Seleccione'],...methods()]],['referencia','Referencia','text'],
      ...(kind==='cobrar'?[['turno_caja_id','Turno de caja si corresponde','text']]:[])
     ],async payload=>{
      payload.metodo_id=Number(payload.metodo_id);
      payload.referencia='SIM-'+payload.referencia;
      await send('/cartera/'+kind+'/'+(row.cxp_id||row.pedido_id),'POST',payload);
      await done();status.textContent='Operación simulada registrada';
     })));
   });
  };
  const from=today().slice(0,4)+'-01-01',to=today(),defaults={desde:from,hasta:to};
  form('Fechas del reporte',[['desde','Desde','date',from],['hasta','Hasta','date',to]],runReport,filters,'Consultar');
  work.replaceChildren(e('h3',title));
  if(kind==='movimientos')work.append(button('Nuevo movimiento',()=>newMovement(()=>runReport(defaults))));
  if(kind==='gastos')work.append(button('Nuevo gasto',()=>newExpense(()=>runReport(defaults))));
  if(kind==='cobrar')work.append(e('p','El reporte muestra el saldo actual de los comprobantes emitidos en el rango. Las fechas se registran por documento.'));
  work.append(filters,summary,exports,box);await runReport(defaults);
 }
 const names={...reportNames,bancos:'Cuentas bancarias',categorias:'Categorías de gastos',impuestos:'Impuestos',periodos:'Períodos'};
 const open=key=>Object.hasOwn(reportNames,key)?report(key):list(key);
 nav.append(button('Plan de cuentas y libros',()=>openAccounting(container,'cuenta_contable')));
 for(const [key,label] of Object.entries(names))nav.append(button(label,()=>open(key)));
 container.replaceChildren(e('h3','Finanzas y estados contables'),nav,status,work,edit);
 await open(start);
}

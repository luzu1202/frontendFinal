import {api} from '../models/api.js';
import {payrollPdf} from '../utils/nomina-pdf.js';
import {csv} from './inventario-reportes.js';
import {table} from '../views/process-table.js';
const e=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
const root='/admin/nomina';
const post=(path,data)=>api(root+path,{method:'POST',body:JSON.stringify(data)});
export async function openNomina(container){
 const form=e('form'),records=e('div'),summary=e('p'),details=e('div'),actions=e('div'),filter=e('form'),totals=e('div');
 summary.setAttribute('role','status');
 let page=1;
 const [periods,meta]=await Promise.all([api(root+'/periodos'),api('/admin/talento/empleado/opciones')]);
 const select=(name,options,required=false)=>{
  const label=e('label',name),s=e('select');s.required=required;s.add(new Option('Seleccione',''));for(const [id,text] of options)s.add(new Option(text,id));label.append(s);return [label,s];
 };
 const periodItems=periods.map(x=>[x.periodo_id,x.anio+' / '+x.mes+' · '+x.estado]),employeeItems=meta.empleados.map(x=>[x.empleado_id,x.nombres+' '+x.apellidos]);
 const [fl,fp]=select('Período',periodItems),[el,employee]=select('Empleado',employeeItems),[sl,state]=select('Estado',['BORRADOR','DEFINITIVO','APROBADO','PAGADO','ANULADO'].map(x=>[x,x]));
 const search=e('button','Filtrar');filter.append(fl,el,sl,search);
 function button(text,action){
  const b=e('button',text);b.type='button';b.onclick=async()=>{b.disabled=true;try{await action()}catch(error){summary.textContent=error.message}finally{b.disabled=false}};return b;
 }
 function submit(action){
  const b=e('button','Guardar');form.append(b);form.onsubmit=async ev=>{ev.preventDefault();b.disabled=true;try{await action()}catch(error){summary.textContent=error.message}finally{b.disabled=false}};
 }
 function newPeriod(){
  form.replaceChildren(e('h4','Nuevo período mensual'));
  const fields={};for(const [key,min,max] of [['anio',2000,2100],['mes',1,12]]){
   const label=e('label',key==='anio'?'Año':'Mes'),input=e('input');input.type='number';input.min=min;input.max=max;input.required=true;fields[key]=input;label.append(input);form.append(label);
  }
  submit(async()=>{await post('/periodos',{anio:fields.anio.value,mes:fields.mes.value});await openNomina(container)});
 }
 function newDraft(review=false,definitive=false){
  review=review===true;
  const [pl,p]=select('Período abierto',periods.filter(x=>x.estado==='ABIERTO').map(x=>[x.periodo_id,x.anio+' / '+x.mes]),true);
  const [ll,employees]=select('Empleados',employeeItems,true);employees.multiple=true;employees.options[0].remove();
  const check=e('input');check.type='checkbox';check.checked=review;check.disabled=review;const recalc=e('label','Recalcular con beneficios para revisi?n');recalc.append(check);
  const modes=[['MENSUAL','Mensual'],['ACUMULADO','Acumulado']],opts=e('fieldset');opts.hidden=true;
  const inputs=new Map(),overtimeForms=new Map();
  function configure(){
   const old=new Map([...inputs].map(([id,fields])=>[id,fields.map(x=>x.value)]));inputs.clear();opts.replaceChildren();
   if(!check.checked){opts.hidden=true;return}opts.hidden=false;
   for(const option of employees.selectedOptions){
    const group=e('fieldset');group.append(e('legend',option.textContent));
    const [a,d13]=select('D?cimo tercero',modes,true),[b,d14]=select('D?cimo cuarto',modes,true);
    const [c,fund]=select('Fondo de reserva',[['EMPLEADO','Pago al empleado'],['IESS','Acumulaci?n IESS']]);
    const base=e('input');base.type='number';base.min='0.000001';base.step='0.000001';
    const rate=e('label','Base documentada de hora diurna (solo recargo nocturno)');rate.append(base);
    const taxable=e('input');taxable.type='number';taxable.min='0';taxable.step='0.01';
    const taxLabel=e('label','Base imponible anual documentada (opcional)');taxLabel.append(taxable);
    const taxReference=e('input');taxReference.minLength=5;taxReference.maxLength=120;
    const taxDocument=e('label','Referencia de la base imponible');taxDocument.append(taxReference);
    const benefitReference=e('input');benefitReference.minLength=5;benefitReference.maxLength=120;
    const benefitDocument=e('label','Referencia para guardar beneficios del empleado');
    benefitDocument.append(benefitReference);
    const fields=[d13,d14,fund,base,taxable,taxReference,benefitReference];
    d13.required=d14.required=false;
    fields.forEach((field,i)=>field.value=old.get(option.value)?.[i]||'');
    inputs.set(option.value,fields);group.append(a,b,c);
    if(review){
     const extra=overtimeForms.get(option.value)||overtimeForm();
     overtimeForms.set(option.value,extra);
     group.append(benefitDocument,rate,taxLabel,taxDocument,extra.root);
    }
    opts.append(group);
   }
  }
  function overtimeForm(){
   const root=e('details'),intervals=e('div'),rows=[];
   root.append(e('summary','Autorizar horas adicionales'));
   const field=(name,type)=>{
    const label=e('label',name),input=e('input');input.type=type;label.append(input);return [label,input];
   };
   const [bl,base]=field('Base diurna documentada','number');base.min='0.000001';base.step='0.000001';
   const [rl,reference]=field('Referencia del convenio y autorización','text');reference.maxLength=120;
   root.append(bl,rl,intervals,button('Agregar intervalo',()=>{
    const row=e('fieldset');
    const [il,id]=field('ID de asistencia','text'),[sl,start]=field('Inicio en Quito','datetime-local'),
     [el,end]=field('Fin en Quito','datetime-local');
    const [tl,type]=select('Tipo de día documentado',[
     ['ORDINARIO','Ordinario'],['DESCANSO','Descanso obligatorio'],['FERIADO','Feriado']
    ]);
    const entry={id,start,end,type};rows.push(entry);
    row.append(il,sl,el,tl,button('Quitar intervalo',()=>{
     rows.splice(rows.indexOf(entry),1);row.remove();
    }));
    intervals.append(row);
   }));
   return {root,rows,base,reference};
  }
  check.onchange=employees.onchange=configure;
  const reference=e('input');
  reference.required=review;reference.minLength=5;reference.maxLength=120;
  const documentation=e('label','Referencia documental de revision');documentation.append(reference);
  form.replaceChildren(e('h4',definitive?'Liquidar roles definitivamente':review?'Revisar roles':'Generar borrador'),pl,ll,recalc,opts);
  if(review)form.append(documentation);
  submit(async()=>{
   const benefits=Object.fromEntries([...inputs].map(([id,[a,b,c,base,,,document]])=>[id,{
    decimo_13:a.value,decimo_14:b.value,fondo_reserva:c.value,base_hora_diurna:base.value,
    guardar_configuracion:review&&Boolean(document.value.trim()),referencia_configuracion:document.value
   }]));
   const projections={};
   if(review)for(const [id,[,,,,base,document]] of inputs){
    if(base.value||document.value.trim())
     projections[id]={base_imponible_anual:base.value,referencia:document.value};
   }
   const overtime={};
   if(review)for(const [id] of inputs){
    const {base,reference,rows}=overtimeForms.get(id);
    if(!rows.length&&!reference.value&&!base.value)continue;
    if(!base.value||reference.value.trim().length<5||!rows.length)throw Error('Complete la autorización de horas adicionales');
    const types={};
    const intervals=rows.map(({id,start,end,type})=>{
     if(!/^\d+$/.test(id.value)||!start.value||!end.value||!type.value||end.value<=start.value)
      throw Error('Indique marcación, inicio, fin y tipo de día de cada intervalo');
     const date=start.value.slice(0,10),next=end.value.slice(0,10);
     if(date!==next&&(end.value.slice(11)!=='00:00'||Date.parse(next)-Date.parse(date)!==86400000))
      throw Error('Divida el intervalo al cruzar la medianoche de Quito');
     if(types[date]&&types[date]!==type.value)throw Error('Use un único tipo por fecha');
     types[date]=type.value;
     return {asistencia_id:id.value,inicio:start.value+'-05:00',fin:end.value+'-05:00'};
    });
    overtime[id]={base_hora_diurna:base.value,referencia:reference.value,tipos_dia:types,intervalos:intervals};
   }
   const rows=await post(definitive?'/liquidacion':review?'/revision':'/borradores',{referencia:review?reference.value:undefined,periodo_id:p.value,empleados:[...employees.selectedOptions].map(x=>x.value),recalcular:check.checked,beneficios_por_empleado:benefits,proyeccion_tributaria_por_empleado:projections,horas_adicionales_por_empleado:overtime});
   form.replaceChildren();summary.textContent=rows.length+' roles disponibles';fp.value=p.value;page=1;await load();
  });

 }
 function openNovedades(){
  const [pl,p]=select('Período',periodItems,true),[el,worker]=select('Empleado',employeeItems,true);
  const [cl,code]=select('Concepto',[['BONIFICACION','Bonificación remunerativa'],['COMISION','Comisión'],['ANTICIPO','Anticipo entregado'],['DESCUENTO_AUT','Descuento autorizado']],true);
  const input=(name,type,max)=>{const label=e('label',name),x=e('input');x.type=type;x.required=true;if(max)x.maxLength=max;label.append(x);return [label,x]};
  const [ml,m]=input('Monto','number'),[rl,ref]=input('Referencia','text',80),[jl,reason]=input('Justificación','text',200);m.min='.01';m.step='.01';
  const box=e('div'),pager=e('div');let current=1;
  const refresh=async()=>{
   if(!p.value)return;
   const result=await api(root+'/novedades?'+new URLSearchParams({periodo:p.value,empleado:worker.value,page:current}));
   table(box,result.rows.map(n=>({ID:n.novedad_id,Empleado:n.empleado_id,Concepto:n.codigo,Monto:n.monto,Referencia:n.referencia,Justificacion:n.motivo,Estado:n.anulada_en?'ANULADA':'VIGENTE'})),(cell,row)=>{
    if(row.Estado==='VIGENTE')cell.append(button('Anular novedad',async()=>{const motivo=prompt('Motivo de anulación');if(!motivo?.trim())return;await api(root+'/novedades/'+row.ID+'/anular',{method:'PATCH',body:JSON.stringify({motivo})});await refresh();summary.textContent='Novedad anulada. Recalcule el borrador.';}));
   });
   pager.replaceChildren(button('Anterior',async()=>{if(current>1){current--;await refresh()}}),e('span',' Página '+current+' · '+result.total+' novedades '),button('Siguiente',async()=>{if(current*25<result.total){current++;await refresh()}}));
  };
  p.onchange=worker.onchange=()=>{current=1;refresh().catch(err=>summary.textContent=err.message)};
  form.replaceChildren(e('h4','Novedades de nómina'),pl,el,cl,ml,rl,jl,box,pager);
  p.value=fp.value;worker.value=employee.value;if(p.value)refresh().catch(err=>summary.textContent=err.message);
  submit(async()=>{await post('/novedades',{periodo_id:p.value,empleado_id:worker.value,codigo:code.value,monto:m.value,referencia:ref.value,motivo:reason.value});summary.textContent='Novedad registrada. Recalcule el borrador.';m.value=ref.value=reason.value='';await refresh()});
 }
 function show(row){
  details.replaceChildren(e('h4',row.empleado.nombres+' '+row.empleado.apellidos+' · '+row.empleado.cargo.nombre),e('p','Estado '+row.estado+' · Neto $'+row.neto_pagar));
  if(row.calculo_preliminar?.iess_patronal)details.append(e('p','Aporte patronal estimado $'+row.calculo_preliminar.iess_patronal));
  const view=download=>{
   const url=URL.createObjectURL(new Blob([payrollPdf(row)],{type:'application/pdf'}));
   if(download){const a=e('a');a.href=url;a.download='rol-'+row.rol_pago_id+'.pdf';a.click();}
   else{const frame=e('iframe');frame.title='Rol de pago para visualizar o imprimir';frame.src=url;frame.width='100%';frame.height='650';details.append(frame);}
   setTimeout(()=>URL.revokeObjectURL(url),120000);
  };
  details.append(button('Visualizar / imprimir PDF',()=>view(false)),button('Descargar PDF',()=>view(true)));
  const calc=row.calculo_preliminar;
  const finance=calc?.finanzas;
  if(row.periodo_nomina.estado==='ABIERTO'){
   if(row.estado==='DEFINITIVO')details.append(button('Aprobar rol',()=>financialForm('aprobar',[row])));
   if(['APROBADO','PAGADO'].includes(row.estado))details.append(button('Pago simulado',()=>financialForm('pagar',[row])));
   if(['DEFINITIVO','APROBADO','PAGADO'].includes(row.estado))details.append(button('Anular rol',()=>financialForm('anular',[row])));
  }
  if(finance?.obligaciones){
   const names={salary:'Empleado',iess:'IESS',provisions:'Provisiones'};
   for(const [key,amount] of Object.entries(finance.obligaciones)){
    const pay=finance.pagos?.[key];
    const status=finance.anulacion?'Revertida':pay?'Pago simulado · asiento '+pay.asiento_id:Number(amount)>0?'Pendiente':'Sin saldo';
    details.append(e('p',names[key]+' · USD '+amount+' · '+status));
   }
  }
  for(const [label,operation] of [['Aprobación',finance?.aprobacion],['Reversión',finance?.anulacion],['Cierre',calc?.cierre]]){
   if(operation)details.append(e('p',label+' · '+operation.referencia+' · '+operation.fecha+
    (operation.asiento_id?' · asiento '+operation.asiento_id:'')));
  }
  if(calc?.revision)details.append(e('p','Revision: '+calc.revision.referencia+
    ' | Jornada conciliada: '+(calc.revision.jornada_conciliada?'Si':'No')));
  if(calc?.bloqueos?.length)details.append(e('p','Pendientes: '+calc.bloqueos.join(', ')));
  if(calc?.configuracion_beneficios)details.append(e('p','Beneficios guardados según '+
   calc.configuracion_beneficios.referencia));
  const tax=calc?.proyeccion_tributaria;
  if(tax)details.append(e('p','Impuesto anual proyectado: USD '+tax.impuesto_causado+
   ' | Referencia: '+tax.referencia));
  if(calc?.horas_adicionales){
   const extra=calc.horas_adicionales;
   details.append(e('p','Horas autorizadas según '+extra.referencia+' · Suplementarias USD '+
    extra.suplementarias+' · Extraordinarias USD '+extra.extraordinarias));
  }
  if(calc?.historial_horas_adicionales?.length){
   const history=e('details'),historyTable=e('div');
   history.append(e('summary','Historial de autorizaciones de horas adicionales'),historyTable);
   table(historyTable,calc.historial_horas_adicionales.map(x=>({
    Referencia:x.referencia,Autorizó:x.autorizado_por,Fecha:x.autorizado_en,
    Suplementarias:x.suplementarias,Extraordinarias:x.extraordinarias,
    Reemplazó:x.reemplazada_por,Reemplazo:x.reemplazada_en
   })));
   details.append(history);
  }
  const attendance=calc?.asistencia;
  for(const interval of attendance?.intervalos_adicionales||[]){
   const local=new Intl.DateTimeFormat('es-EC',{dateStyle:'short',timeStyle:'short',timeZone:'America/Guayaquil'});
   details.append(e('p','Asistencia '+interval.asistencia_id+' · '+local.format(new Date(interval.inicio))+
    ' a '+local.format(new Date(interval.fin))+' · '+interval.minutos+' min adicionales'));
  }
  if(attendance?.turnos_planificados!==undefined){
   details.append(e('p','Turnos planificados: '+attendance.turnos_planificados+
    ' | Minutos planificados: '+attendance.minutos_planificados+
    ' | Turnos sin registro: '+attendance.turnos_sin_registro.length+
    ' | Asistencias sin horario: '+attendance.asistencias_sin_horario.length));
   for(const missing of attendance.turnos_sin_registro)
    details.append(e('p',missing.fecha+' - turno '+missing.turno_id+' sin registro'));
  }
  if(calc?.provisiones){const block=e('div');details.append(e('h5','Provisiones estimadas, separadas del l?quido'),block);table(block,Object.entries(calc.provisiones).map(([concepto,monto])=>({concepto,monto})));details.append(e('p','Minutos registrados: '+calc.asistencia.minutos_registrados+' · Faltas: '+calc.asistencia.faltas+' · Permisos: '+calc.asistencia.permisos));}
  const box=e('div');details.append(box);table(box,row.rol_pago_detalle.map(x=>({Rubro:x.rubro_nomina.nombre,Tipo:x.rubro_nomina.tipo,Monto:x.monto,Detalle:x.descripcion})));
 }
 function financialForm(action,selected){
  const hasRoles=action!=='cerrar';
  const [label,choices]=hasRoles?select('Roles visibles',selected.map(x=>[x.rol_pago_id,'Rol '+x.rol_pago_id]),true):
   select('Período',periods.filter(x=>x.estado==='ABIERTO').map(x=>[x.periodo_id,x.anio+' / '+x.mes]),true);
  if(hasRoles){choices.multiple=true;choices.options[0].remove();if(selected.length===1)choices.options[0].selected=true}
  const [kindLabel,kind]=select('Obligación',[['salary','Líquido al empleado'],['iess','IESS'],['provisions','Provisiones laborales']],true);
  const ref=e('input');ref.required=true;ref.minLength=5;ref.maxLength=120;
  const refLabel=e('label',action==='anular'?'Justificación de anulación':'Referencia de la operación');refLabel.append(ref);
  const titles={aprobar:'Aprobar y contabilizar',pagar:'Registrar pago simulado',anular:'Anular y revertir',cerrar:'Cerrar período'};
  form.replaceChildren(e('h4',titles[action]),label);
  if(action==='pagar')form.append(kindLabel);
  form.append(refLabel);
  submit(async()=>{
   if(!window.confirm(titles[action]+' con la referencia indicada'))return;
   const data={referencia:ref.value,roles:hasRoles?[...choices.selectedOptions].map(x=>x.value):undefined,
    periodo_id:hasRoles?undefined:choices.value,obligacion:action==='pagar'?kind.value:undefined};
   await post('/'+action,data);
   if(action==='cerrar'){await openNomina(container);return}
   form.replaceChildren();details.replaceChildren();summary.textContent='Operación registrada';await load();
  });
 }
 async function load(){
  const result=await api(root+'/roles?'+new URLSearchParams({periodo:fp.value,empleado:employee.value,estado:state.value,page}));
  const rows=result.rows.map(x=>({ID:x.rol_pago_id,Empleado:x.empleado.nombres+' '+x.empleado.apellidos,Período:x.periodo_nomina.anio+' / '+x.periodo_nomina.mes,Ingresos:x.total_ingresos,Descuentos:x.total_egresos,Neto:x.neto_pagar,Estado:x.estado}));
  table(records,rows,(cell,row)=>cell.append(button('Ver detalle',()=>show(result.rows.find(x=>x.rol_pago_id===row.ID)))));
  const approvable=result.rows.filter(x=>x.estado==='DEFINITIVO'&&x.periodo_nomina.estado==='ABIERTO');
  const payable=result.rows.filter(x=>['APROBADO','PAGADO'].includes(x.estado)&&x.periodo_nomina.estado==='ABIERTO');
  if(approvable.length)records.prepend(button('Aprobar roles de la página',()=>financialForm('aprobar',approvable)));
  if(payable.length)records.prepend(button('Simular pago de roles de la página',()=>financialForm('pagar',payable)));
  const periodLabels=new Map(periodItems);
  const totalsRows=result.totales.map(x=>({
   Período:periodLabels.get(x.periodo_id)??x.periodo_id,Estado:x.estado,Roles:x._count._all,
   Ingresos:x._sum.total_ingresos,Descuentos:x._sum.total_egresos,Líquido:x._sum.neto_pagar
  }));
  const exportTotals=button('Exportar totales CSV',()=>csv('nomina-totales',totalsRows));
  const exportPage=button('Exportar página CSV',()=>csv('nomina-pagina-'+result.page,rows));
  exportTotals.disabled=!totalsRows.length;
  exportPage.disabled=!rows.length;
  const totalsTable=e('div');
  totals.replaceChildren(e('h4','Totales por período y estado'),exportTotals,totalsTable);
  table(totalsTable,totalsRows);
  const laborRows=result.rows.filter(row=>row.calculo_preliminar?.asistencia).map(row=>{
   const calc=row.calculo_preliminar,attendance=calc.asistencia,hours=calc.horas_adicionales;
   return {Rol:row.rol_pago_id,Empleado:row.empleado.nombres+' '+row.empleado.apellidos,
    Período:row.periodo_nomina.anio+' / '+row.periodo_nomina.mes,Estado:row.estado,
    'Minutos ordinarios':attendance.minutos_en_horario,'Minutos adicionales':attendance.minutos_fuera_horario,
    'Minutos nocturnos':attendance.minutos_nocturnos_en_horario,Atrasos:attendance.atrasos,
    Faltas:attendance.faltas,Permisos:attendance.permisos,Suplementarias:hours?.suplementarias??'0',
    Extraordinarias:hours?.extraordinarias??'0','Base IESS':calc.base_iess,
    'IESS personal':row.rol_pago_detalle.find(item=>item.rubro_nomina.codigo==='IESS_PERSONAL')?.monto,
    'IESS patronal':calc.iess_patronal,
    'Décimo tercero provisionado':calc.provisiones?.decimo13,'Décimo cuarto provisionado':calc.provisiones?.decimo14,
    Vacaciones:calc.provisiones?.vacaciones,'Reserva IESS':calc.provisiones?.fondoIess};
  });
  if(laborRows.length){
   const section=e('details'),laborTable=e('div');
   section.append(e('summary','Asistencia y aportes de los roles de esta página'),
    button('Exportar asistencia y aportes CSV',()=>csv('nomina-asistencia-pagina-'+result.page,laborRows)),laborTable);
   const sumMinutes=key=>laborRows.reduce((sum,row)=>sum+Number(row[key]??0),0);
   const sumMoney=key=>(laborRows.reduce((cents,row)=>cents+Math.round(Number(row[key]??0)*100),0)/100).toFixed(2);
   section.insertBefore(e('p','Totales de la página · Minutos ordinarios '+sumMinutes('Minutos ordinarios')+
    ' · Adicionales '+sumMinutes('Minutos adicionales')+
    ' · IESS personal USD '+sumMoney('IESS personal')+' · IESS patronal USD '+sumMoney('IESS patronal')),laborTable);
   table(laborTable,laborRows);totals.append(section);
  }
  const obligationNames={salary:'Empleado',iess:'IESS',provisions:'Provisiones'};
  const obligations=result.rows.flatMap(row=>{
   const finance=row.calculo_preliminar?.finanzas;
   return Object.entries(finance?.obligaciones||{}).filter(([,amount])=>Number(amount)>0).map(([key,amount])=>({
    Rol:row.rol_pago_id,Concepto:obligationNames[key],Importe:amount,
    Estado:finance.anulacion?'Revertida':finance.pagos?.[key]?'Pago simulado':'Pendiente',
    Asiento:finance.anulacion?.asiento_id||finance.pagos?.[key]?.asiento_id||finance.aprobacion?.asiento_id
   }));
  });
  if(obligations.length){
   const section=e('details'),obligationTable=e('div');
   section.append(e('summary','Obligaciones de los roles de esta página'),
    button('Exportar obligaciones CSV',()=>csv('nomina-obligaciones-pagina-'+result.page,obligations)),
    obligationTable);
   table(obligationTable,obligations);totals.append(section);
  }
  actions.replaceChildren(button('Anterior',async()=>{if(page>1){page--;await load()}}),e('span',' Página '+page+' de '+Math.max(1,Math.ceil(result.total/25))+' '),button('Siguiente',async()=>{if(page*25<result.total){page++;await load()}}),exportPage);
 }
 filter.onsubmit=ev=>{ev.preventDefault();page=1;load().catch(error=>summary.textContent=error.message)};
 container.replaceChildren(e('h3','Períodos y roles de nómina'),button('Nuevo período',newPeriod),button('Generar borrador',newDraft),button('Revisar roles',()=>newDraft(true)),button('Liquidar roles',()=>newDraft(true,true)),button('Cerrar período',()=>financialForm('cerrar')),button('Novedades',openNovedades),summary,form,filter,totals,records,actions,details);await load();
}

const money=x=>'$'+Number(x).toFixed(2);
const literal=s=>String(s??'').normalize('NFC').replace(/[^\x20-\xFF]/g,'?').replace(/[\\()\x7F-\xFF]/g,ch=>ch.charCodeAt(0)<127?'\\'+ch:'\\'+ch.charCodeAt(0).toString(8).padStart(3,'0'));
const txt=(x,y,size,s)=>'BT /F1 '+size+' Tf '+x+' '+y+' Td ('+literal(s)+') Tj ET\n';
const wrap=(s,n)=>{const words=String(s||'').split(/\s+/),lines=[];let row='';for(let w of words){while(w.length>n){if(row){lines.push(row);row=''}lines.push(w.slice(0,n));w=w.slice(n)}if(row&&row.length+w.length+1>n){lines.push(row);row=''}row+=(row?' ':'')+w}if(row)lines.push(row);return lines.length?lines:['']};
export function payrollPdf(row){
 const pages=[];
 const employee=row.empleado,period=row.periodo_nomina;
 const issue=new Date().toLocaleDateString('es-EC',{timeZone:'America/Guayaquil'});
 let content='',y;
 const begin=()=>{
  content='0.22 0.10 0.08 rg\n45 755 505 49 re f\n1 1 1 rg\n'+txt(58,775,17,'BRASA URBANA  |  ROL DE PAGO')+'0 0 0 rg\n';
  content+=txt(46,735,11,row.estado==='BORRADOR'?'BORRADOR PARA REVISI?N':'Estado: '+row.estado);
  content+=txt(46,716,10,'Rol '+row.rol_pago_id+' | Per?odo '+period.anio+' / '+period.mes+' | Emisi?n '+issue);
  content+=txt(46,698,10,employee.nombres+' '+employee.apellidos);
  content+=txt(46,681,10,'Identificaci?n: '+employee.cedula+' | Cargo: '+employee.cargo.nombre);
  content+=txt(46,652,10,'Concepto')+txt(380,652,10,'Tipo')+txt(490,652,10,'Importe')+'46 644 m 548 644 l S\n';
  y=628;
 };
 const finish=()=>{content+=txt(46,36,9,'P?gina '+(pages.length+1));pages.push(content)};
 begin();
 for(const entry of row.rol_pago_detalle){
  const lines=wrap(entry.rubro_nomina.nombre,54);
  if(y-lines.length*14<130){finish();begin()}
  content+=txt(380,y,10,entry.rubro_nomina.tipo)+txt(490,y,10,money(entry.monto));
  for(const line of lines){content+=txt(46,y,10,line);y-=14}
  y-=4;
 }
 if(y<190){finish();begin()}
 for(const [label,value] of [['Total ingresos',row.total_ingresos],['Total descuentos',row.total_egresos],['L?quido a recibir',row.neto_pagar]]){
  content+=txt(350,y,11,label)+txt(490,y,11,money(value));y-=19;
 }
 const calculation=row.calculo_preliminar;
 if(calculation?.iess_patronal){content+=txt(46,y,10,'Aporte patronal separado: '+money(calculation.iess_patronal));y-=15}
 const finance=calculation?.finanzas;
 const date=value=>new Date(value).toLocaleDateString('es-EC',{timeZone:'America/Guayaquil'});
 for(const [label,operation] of [['Liquidación',calculation?.liquidacion],['Aprobación',finance?.aprobacion],
  ['Pago simulado',finance?.pagos?.salary],['Anulación',finance?.anulacion]]){
  if(!operation?.fecha)continue;
  if(y<108){finish();begin()}
  content+=txt(46,y,10,label+' · '+date(operation.fecha)+(operation.asiento_id?' · Asiento '+operation.asiento_id:''));y-=15;
 }
 if(row.estado!=='BORRADOR')content+=txt(46,80,10,'Firma responsable __________________    Recib? conforme __________________');
 finish();
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids ['+pages.map((_,i)=>(4+2*i)+' 0 R').join(' ')+'] /Count '+pages.length+' >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];for(const [i,stream] of pages.entries()){objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(5+2*i)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream')}
 let pdf='%PDF-1.4\n',offsets=[0];for(const [i,obj] of objs.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'}const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return new TextEncoder().encode(pdf)
}

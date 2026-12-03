import {api} from '../models/api.js';
import {invoicePdf} from '../utils/invoice-pdf.js';
const e=(t,v)=>{const n=document.createElement(t);if(v!==undefined)n.textContent=v;return n};
const m=x=>'$'+Number(x).toFixed(2);
export function renderInvoice(container,d){
 const sheet=e('section');sheet.className='admin-pane';sheet.append(e('h2','BRASA URBANA | '+(d.tipo==='NOTA_CREDITO'?'Nota de crédito interna':'Factura interna')),e('p','Documento académico — NO autorizado por el SRI'),e('p',d.establecimiento+'-'+d.punto_emision+'-'+d.secuencial),e('p',new Date(d.fecha_emision).toLocaleString()),e('p','Pedido: '+d.pedido.numero_pedido),e('p','Cliente: '+d.comprador_nombre+' | '+d.comprador_identificacion));
 const t=e('table'),head=e('tr');for(const label of ['Descripción','Cantidad','Precio sin IVA','Descuento','Base','IVA'])head.append(e('th',label));t.append(head);
 for(const l of d.comprobante_detalle){const row=e('tr');for(const v of [l.descripcion,l.cantidad,Number(l.precio_unitario).toFixed(4),Number(l.descuento).toFixed(4),m(l.base_imponible),m(l.valor_iva)])row.append(e('td',v));t.append(row)}
 sheet.append(t,e('p','Subtotal sin IVA: '+m(d.subtotal_sin_impuestos)),e('p','Descuento incluido en el cálculo: '+m(d.total_descuento)),e('p','IVA: '+m(d.valor_iva)),e('h3','Total: '+m(d.total)));
 const print=e('button','Imprimir / Guardar PDF');print.type='button';print.onclick=()=>{const win=window.open('','_blank');if(!win){alert('Permite abrir la ventana de impresión');return}win.document.title='Brasa Urbana '+d.secuencial;const style=win.document.createElement('style');style.textContent='body{font:15px Arial;margin:35px;color:#222}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:8px;text-align:left}button{display:none}';win.document.head.append(style);win.document.body.append(win.document.importNode(sheet,true));win.print()};const download=e('button','Descargar PDF');download.type='button';download.onclick=()=>{const url=URL.createObjectURL(new Blob([invoicePdf(d)],{type:'application/pdf'})),a=e('a');a.href=url;a.download='Brasa-Urbana-'+d.secuencial+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};container.replaceChildren(sheet,print,download);container.scrollIntoView();
}
export async function openInvoices(container){
 let page=1;const rows=e('div'),detail=e('div'),nav=e('div'),q=e('input');q.type='number';q.min='1';q.placeholder='ID del pedido';const filter=e('button','Buscar');filter.onclick=()=>{page=1;load().catch(x=>alert(x.message))};
 const btn=(label,fn)=>{const b=e('button',label);b.onclick=()=>Promise.resolve(fn()).catch(x=>alert(x.message));return b};
 async function load(){const r=await api('/admin/ventas/facturas?'+new URLSearchParams({page,...(q.value?{pedido:q.value}:{})}));rows.replaceChildren();for(const x of r.rows){const row=e('div');row.append(e('p',x.secuencial+' | '+x.pedido.numero_pedido+' | '+m(x.total)),btn('Ver documento',()=>renderInvoice(detail,x)));rows.append(row)}if(!r.rows.length)rows.append(e('p','Sin facturas'));nav.replaceChildren(btn('Anterior',async()=>{if(page>1){page--;await load()}}),e('span',' Página '+page+' / '+Math.max(1,Math.ceil(r.total/25))),btn('Siguiente',async()=>{if(page*25<r.total){page++;await load()}}))}
 container.replaceChildren(e('h3','Facturación interna'),q,filter,rows,nav,detail);await load();
}

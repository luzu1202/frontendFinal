import {api} from '../models/api.js';import {table} from '../views/process-table.js';
const e=(t,v)=>{const n=document.createElement(t);if(v!==undefined)n.textContent=v;return n};
export async function openTrace(container,id){const r=await api('/admin/ventas/pedidos/'+id+'/trazabilidad');container.replaceChildren(e('h3','Trazabilidad de '+r.order.numero_pedido),e('p',r.order.estado_pedido.nombre+' | Total $'+Number(r.order.total).toFixed(2)));const block=(title,rows)=>{const box=e('div');container.append(e('h4',title),box);table(box,rows)};
 block('Productos del pedido',r.order.pedidodetalle.map(x=>({Producto:x.nombre_producto,Cantidad:x.cantidad})));
 block('Consumo FEFO de materias primas',r.inputs.map(x=>({Insumo:x.insumo.nombre,Unidad:x.insumo.unidad_medida.codigo,Bodega:x.bodega.nombre,Lote:x.lote_insumo?.codigo_lote,Caducidad:x.lote_insumo?.fecha_caducidad?.slice(0,10),Cantidad:x.cantidad,Costo_unitario:x.costo_unitario})));
 block('Productos elaborados previamente',r.finished.map(x=>({Producto:x.lote_producto.producto.nombre,Lote:x.lote_producto.codigo,Bodega:x.lote_producto.bodega.nombre,Cantidad:x.cantidad,Costo:x.costo,Ingredientes:x.lote_producto.produccion_consumo.map(y=>y.lote_insumo.insumo.nombre+' '+y.cantidad+' '+y.lote_insumo.insumo.unidad_medida.codigo+' ('+y.lote_insumo.codigo_lote+')').join(' | ')})));
 block('Origen y cadena de lotes',r.ancestry.map(x=>({Lote_consumido:x.raiz,Lote:x.codigo_lote,Nivel:x.depth,Recepción:x.lote_recepcion,...(x.orden?{Orden:x.orden,Proveedor:x.proveedor}:{} )})));
 block('Comprobantes',r.docs.map(x=>({Tipo:x.tipo,Número:x.secuencial,Total:x.total,Asiento:x.asiento_contable?.numero})));block('Cobros',r.order.pago.map(x=>({Método:x.metodo_pago.nombre,Monto:x.monto,Estado:x.estado,Reembolsado:x.reembolso_venta?.monto||0})));
 if(r.refund)container.append(e('p','Cancelación/devolución: '+r.refund.motivo+' | Costo no recuperable $'+Number(r.refund.costo_no_recuperable).toFixed(2)));
 block('Asientos vinculados',r.journals.map(x=>({Número:x.numero,Origen:x.tipo_origen,Estado:x.estado})));container.scrollIntoView()
}

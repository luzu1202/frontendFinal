import {table as render} from './admin-table.js';
export function table(container,rows,actions){
 const search=document.createElement('input');search.type='search';search.placeholder='Buscar registros';search.setAttribute('aria-label','Buscar registros');
 const pageSize=document.createElement('select');pageSize.setAttribute('aria-label','Registros por pagina');for(const n of [10,25,50,100])pageSize.append(new Option(String(n),String(n)));pageSize.value='25';
 const controls=document.createElement('div'),data=document.createElement('div'),nav=document.createElement('div'),status=document.createElement('span');status.setAttribute('role','status');data.className='scroll';controls.className='process-table-controls';nav.className='process-table-pagination';
 const prev=document.createElement('button'),next=document.createElement('button');prev.type=next.type='button';prev.textContent='Anterior';next.textContent='Siguiente';controls.append(search,pageSize);nav.append(prev,status,next);
 let page=1;
 function refresh(){const q=search.value.toLocaleLowerCase().trim(),size=Number(pageSize.value),filtered=rows.filter(r=>Object.values(r).some(v=>String(v??'').toLocaleLowerCase().includes(q)));const pages=Math.max(1,Math.ceil(filtered.length/size));page=Math.min(page,pages);render(data,filtered.slice((page-1)*size,page*size),actions);status.textContent=' '+filtered.length+' registros | Pagina '+page+' / '+pages+' ';prev.disabled=page===1;next.disabled=page===pages;}
 search.oninput=pageSize.onchange=()=>{page=1;refresh()};prev.onclick=()=>{page--;refresh()};next.onclick=()=>{page++;refresh()};container.replaceChildren(controls,data,nav);refresh();
}

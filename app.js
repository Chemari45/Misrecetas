'use strict';
const $=s=>document.querySelector(s);
const store={get:(k,d='')=>localStorage.getItem('misrecetas_'+k)??d,set:(k,v)=>localStorage.setItem('misrecetas_'+k,v),del:k=>localStorage.removeItem('misrecetas_'+k)};
const recetas=window.RECETAS||[];
const uniq=a=>[...new Set(a)].sort((x,y)=>x.localeCompare(y,'es'));
function fill(sel,vals,label){sel.innerHTML='<option value="">'+label+'</option>'+vals.map(v=>`<option>${v}</option>`).join('')}
fill($('#cocina'),uniq(recetas.map(r=>r.cocina)),'Todas las cocinas');
fill($('#categoria'),uniq(recetas.map(r=>r.categoria)),'Todas las secciones');
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));['recetas','menu','nevera','semana','cocina','ajustes'].forEach(v=>$('#view-'+v).classList.toggle('hidden',v!==b.dataset.view))});

const CUISINE_IMG={'Mis guardadas':'assets/espanola.jpg','Española':'assets/espanola.jpg','Italiana':'assets/italiana.jpg','Argentina':'assets/argentina.jpg','Ecuatoriana':'assets/ecuatoriana.jpg','Colombiana':'assets/colombiana.jpg','Francesa':'assets/francesa.jpg','Japonesa':'assets/japonesa.jpg','Asiática':'assets/asiatica.jpg','Rumana':'assets/rumana.jpg','Rusa':'assets/rusa.jpg'};
function renderTiles(){
 const cuisines=[...(recetas.some(r=>r.cocina==='Mis guardadas')?['Mis guardadas']:[]),'Española',...uniq(recetas.map(r=>r.cocina)).filter(c=>c!=='Española'&&c!=='Mis guardadas')];
 $('#cuisine-tiles').innerHTML=cuisines.map(c=>{
  const n=recetas.filter(r=>r.cocina===c).length;
  return `<button class="tile" data-cuisine="${c}" style="background-image:linear-gradient(180deg,transparent 35%,rgba(0,0,0,.72)),url('${CUISINE_IMG[c]||''}')"><span>${c==='Mis guardadas'?'⭐ Mis guardadas':'Cocina '+c.toLowerCase()}</span><small>${n} recetas</small></button>`;
 }).join('');
 document.querySelectorAll('.tile').forEach(b=>b.onclick=()=>{$('#cocina').value=b.dataset.cuisine;render();$('#count').scrollIntoView({behavior:'smooth'})});
 const cats=uniq(recetas.map(r=>r.categoria));
 $('#category-chips').innerHTML='<button class="chip" data-cat="">Todas</button>'+cats.map(c=>`<button class="chip" data-cat="${c}">${c}</button>`).join('');
 document.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{$('#categoria').value=b.dataset.cat;render();$('#count').scrollIntoView({behavior:'smooth'})});
}

function fmt(n){return Number.isInteger(n)?n:n.toFixed(n<10?1:0).replace('.',',')}
function scaled(r,people){const f=people/r.base;return r.ingredientes.map(i=>{let q=i.cantidad*f;if(['ud','diente','hoja','rama','mazorca','rebanada'].includes(i.unidad))q=Math.max(1,Math.round(q));if(i.unidad==='g'&&q>=1000)return `${i.nombre}: ${fmt(q/1000)} kg`;if(i.unidad==='ml'&&q>=1000)return `${i.nombre}: ${fmt(q/1000)} l`;return `${i.nombre}: ${fmt(q)} ${i.unidad}`})}
function render(){
 const q=$('#q').value.toLowerCase(),c=$('#cocina').value,cat=$('#categoria').value,people=Math.max(1,Number($('#personas').value)||4);
 const list=recetas.filter(r=>(!c||r.cocina===c)&&(!cat||r.categoria===cat)&&(!q||(r.nombre+' '+r.ingredientes.map(i=>i.nombre).join(' ')).toLowerCase().includes(q)));
 $('#count').textContent=list.length+' recetas · cantidades para '+people+' personas';
 $('#grid').innerHTML=list.map(r=>`<article class="recipe"><span class="tag">${r.cocina}</span><span class="tag">${r.categoria}</span><h3>${r.nombre}</h3><p>${r.minutos} min</p><button onclick="showRecipe(${r.id})">Ver receta</button></article>`).join('');
}
window.showRecipe=id=>{const r=recetas.find(x=>x.id===id),people=Math.max(1,Number($('#personas').value)||4),d=$('#detail');d.classList.remove('hidden');d.innerHTML=`<h2>${r.nombre}</h2><p><span class="tag">${r.cocina}</span><span class="tag">${r.categoria}</span> ${r.minutos} min · para ${people} personas</p><h3>Ingredientes</h3><ul>${scaled(r,people).map(x=>`<li>${x}</li>`).join('')}</ul><h3>Elaboración</h3><p>${r.elaboracion}</p><p class="hint">Sal, especias, aceite y tiempos no siempre se multiplican en línea recta. En grupos grandes puede hacer falta cocinar en tandas según tus ollas y sartenes.</p>`;d.scrollIntoView({behavior:'smooth'})};
['q','cocina','categoria','personas'].forEach(id=>$('#'+id).addEventListener('input',render));
$('#equipo').value=store.get('equipo');
$('#save-equipo').onclick=()=>{store.set('equipo',$('#equipo').value.trim());$('#equipo-msg').textContent='Guardado. Se sincronizará con tus otros dispositivos si has conectado la sincronización.';if(window.SyncApp)SyncApp.changed()};
$('#gemini-key').value=store.get('gemini_key');
$('#save-key').onclick=()=>{const v=$('#gemini-key').value.trim();if(!/^(AIza[\w-]{20,}|AQ\.[\w-]{20,})$/.test(v)){$('#key-msg').textContent='Esa clave no parece de Gemini.';return}store.set('gemini_key',v);$('#key-msg').textContent='Clave guardada solo en este dispositivo.'};
$('#clear-key').onclick=()=>{store.del('gemini_key');$('#gemini-key').value='';$('#key-msg').textContent='Clave quitada.'};
async function callGemini(prompt){
 const key=store.get('gemini_key');
 if(!key)throw new Error('Primero guarda tu clave de Gemini en la pestaña IA.');
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:.3,maxOutputTokens:8192}})});
 const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||('Error '+r.status));
 return (j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('')||'Sin respuesta.';
}
$('#nevera').value=store.get('nevera_texto');
$('#nevera').addEventListener('input',()=>store.set('nevera_texto',$('#nevera').value));
$('#ai-out').textContent=store.get('menu_ia');
$('#ask-ai').onclick=async()=>{
 const out=$('#ai-out');
 const prompt=`Eres un cocinero práctico y honesto. Con estos ingredientes: ${$('#nevera').value}\nPersonas: ${$('#menu-personas').value}. Días: ${$('#menu-dias').value}. Plato o deseo: ${$('#menu-plato').value||'menú aprovechando lo que hay'}.\nMedios de cocina: ${store.get('equipo')||'no indicados'}.\nResponde en español con: 1) si se puede hacer bien o no y por qué; 2) menú por días; 3) cantidades para ese número de personas; 4) qué falta comprar; 5) qué sobra o se puede sustituir; 6) ollas/sartenes y tandas necesarias. No inventes ingredientes que no tenga sin marcarlos como compra.`;
 out.textContent='Pensando…';
 try{out.textContent=await callGemini(prompt);store.set('menu_ia',out.textContent);if(window.SyncApp)SyncApp.changed()}
 catch(e){out.textContent='Error de Gemini: '+e.message}
};
renderTiles();render();


/* ===== Mi nevera y caducidades (idea 40) + Menú semanal (idea 42) ===== */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jget=(k,d)=>{try{const v=JSON.parse(store.get(k,''));return v??d}catch(e){return d}};
const jset=(k,v)=>{store.set(k,JSON.stringify(v));if(window.SyncApp)SyncApp.changed()};
const hoyISO=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const diasHasta=f=>Math.round((new Date(f+'T00:00:00')-new Date(hoyISO()+'T00:00:00'))/86400000);
function cadLabel(f){const d=diasHasta(f);if(d<0)return{t:'Caducado hace '+(-d)+(d===-1?' día':' días'),cls:'cad-rojo'};if(d===0)return{t:'Caduca hoy',cls:'cad-rojo'};if(d===1)return{t:'Caduca mañana',cls:'cad-ambar'};if(d<=3)return{t:'Caduca en '+d+' días',cls:'cad-ambar'};return{t:'Caduca en '+d+' días',cls:'cad-verde'}}
let caducidades=jget('caducidades',[]);
function renderCaducidades(){
 caducidades.sort((a,b)=>a.fecha.localeCompare(b.fecha));
 const box=$('#cad-list');
 box.innerHTML=caducidades.length?caducidades.map((p,i)=>{const l=cadLabel(p.fecha);return `<div class="cad-item"><div><strong>${esc(p.nombre)}</strong>${p.cantidad?' · '+esc(p.cantidad):''}<br><span class="cad-badge ${l.cls}">${l.t}</span> <span class="hint">${esc(p.fecha.split('-').reverse().join('/'))}</span></div><div class="cad-actions"><button data-gastado="${i}">Gastado</button><button data-borrar="${i}">Borrar</button></div></div>`}).join(''):'<p class="hint">Todavía no has apuntado nada. Añade lo primero que tengas en la nevera.</p>';
 box.querySelectorAll('[data-gastado],[data-borrar]').forEach(b=>b.onclick=()=>{caducidades.splice(Number(b.dataset.gastado??b.dataset.borrar),1);jset('caducidades',caducidades);renderCaducidades()});
 const urgentes=caducidades.filter(p=>diasHasta(p.fecha)<=2);
 const banner=$('#caducidad-banner');
 if(urgentes.length){banner.classList.remove('hidden');banner.innerHTML='⚠️ <strong>Ojo con la nevera:</strong> '+urgentes.map(p=>esc(p.nombre)+' ('+cadLabel(p.fecha).t.toLowerCase()+')').join(', ')+'. <button id="banner-ir">Ver caducidades</button>';
  $('#banner-ir').onclick=()=>document.querySelector('nav button[data-view="nevera"]').click();
 }else{banner.classList.add('hidden');banner.innerHTML=''}
}
$('#cad-add').onclick=()=>{
 const nombre=$('#cad-nombre').value.trim(),fecha=$('#cad-fecha').value;
 if(!nombre||!fecha){$('#cad-msg').textContent='Pon el producto y su fecha de caducidad.';return}
 caducidades.push({nombre,cantidad:$('#cad-cantidad').value.trim(),fecha});
 jset('caducidades',caducidades);
 $('#cad-nombre').value='';$('#cad-cantidad').value='';$('#cad-fecha').value='';
 $('#cad-msg').textContent='Añadido: '+nombre+'.';
 renderCaducidades();
};
$('#cad-aprovechar').onclick=async()=>{
 const out=$('#cad-out');
 if(!caducidades.length){out.textContent='Primero apunta productos con su caducidad.';return}
 const proximos=[...caducidades].sort((a,b)=>a.fecha.localeCompare(b.fecha)).slice(0,12);
 const lista=proximos.map(p=>`- ${p.nombre}${p.cantidad?' ('+p.cantidad+')':''}: ${cadLabel(p.fecha).t.toLowerCase()}`).join('\n');
 $('#nevera').value=proximos.map(p=>p.nombre+(p.cantidad?' '+p.cantidad:'')).join(', ');
 store.set('nevera_texto',$('#nevera').value);
 out.textContent='Pensando platos con lo que caduca antes…';
 const prompt=`Eres un cocinero práctico y honesto. Tengo estos productos en la nevera, ordenados por lo que caduca antes:\n${lista}\nMedios de cocina: ${store.get('equipo')||'no indicados'}.\nResponde en español con platos concretos para gastar primero lo que caduca antes: qué plato, con qué productos de la lista, cantidades orientativas y qué me faltaría comprar (marcado como compra). No inventes ingredientes que no tenga sin marcarlos como compra. Si algo ya está caducado, dime que no lo use.`;
 try{out.textContent=await callGemini(prompt)}catch(e){out.textContent='Error de Gemini: '+e.message}
};

/* Menú semanal */
const DIAS=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const vacia=()=>DIAS.map(()=>({comida:'',cena:''}));
let semana=jget('semana',null);
if(!Array.isArray(semana)||semana.length!==7)semana=vacia();
let semanasGuardadas=jget('semanas_guardadas',[]);
let moviendo=null;
$('#recetas-list').innerHTML=recetas.map(r=>`<option value="${esc(r.nombre)}">`).join('');
function renderSemana(){
 $('#sem-grid').innerHTML=DIAS.map((d,i)=>`<div class="sem-dia"><h4>${d}</h4>${['comida','cena'].map(t=>`<div class="sem-celda${moviendo&&moviendo.dia===i&&moviendo.tipo===t?' sem-moviendo':''}" data-dia="${i}" data-tipo="${t}"><label>${t==='comida'?'Comida':'Cena'} <input list="recetas-list" data-sem="${i}-${t}" value="${esc(semana[i][t])}" placeholder="Escribe o elige plato"></label><button data-mover="${i}-${t}" title="Mover este plato a otra casilla">⇄</button></div>`).join('')}</div>`).join('');
 document.querySelectorAll('[data-sem]').forEach(inp=>inp.addEventListener('input',()=>{const[i,t]=inp.dataset.sem.split('-');semana[Number(i)][t]=inp.value;jset('semana',semana)}));
 document.querySelectorAll('[data-mover]').forEach(b=>b.onclick=()=>{const[i,t]=b.dataset.mover.split('-');moviendo={dia:Number(i),tipo:t};renderSemana();$('#sem-out').textContent='Ahora toca la casilla de destino y los platos se intercambian.'});
 document.querySelectorAll('.sem-celda').forEach(c=>c.addEventListener('click',e=>{
  if(!moviendo||e.target.tagName==='INPUT'||e.target.tagName==='BUTTON')return;
  const d=Number(c.dataset.dia),t=c.dataset.tipo;
  const tmp=semana[d][t];semana[d][t]=semana[moviendo.dia][moviendo.tipo];semana[moviendo.dia][moviendo.tipo]=tmp;
  moviendo=null;jset('semana',semana);renderSemana();$('#sem-out').textContent='Platos intercambiados.';
 }));
 renderGuardadas();
}
function renderGuardadas(){
 const box=$('#sem-guardadas');
 box.innerHTML=semanasGuardadas.length?semanasGuardadas.map((s,i)=>`<div class="cad-item"><div><strong>${esc(s.nombre)}</strong><br><span class="hint">${esc(s.fecha||'')}</span></div><div class="cad-actions"><button data-repetir="${i}">Repetir esta semana</button><button data-borrar-sem="${i}">Borrar</button></div></div>`).join(''):'<p class="hint">Aún no has guardado ninguna semana.</p>';
 box.querySelectorAll('[data-repetir]').forEach(b=>b.onclick=()=>{semana=JSON.parse(JSON.stringify(semanasGuardadas[Number(b.dataset.repetir)].dias));jset('semana',semana);renderSemana();$('#sem-out').textContent='Semana cargada: «'+semanasGuardadas[Number(b.dataset.repetir)].nombre+'».'});
 box.querySelectorAll('[data-borrar-sem]').forEach(b=>b.onclick=()=>{semanasGuardadas.splice(Number(b.dataset.borrarSem),1);jset('semanas_guardadas',semanasGuardadas);renderGuardadas()});
}
$('#sem-guardar').onclick=()=>{
 const nombre=$('#sem-nombre').value.trim()||('Semana del '+new Date().toLocaleDateString('es-ES'));
 semanasGuardadas.unshift({nombre,fecha:new Date().toLocaleDateString('es-ES'),dias:JSON.parse(JSON.stringify(semana))});
 jset('semanas_guardadas',semanasGuardadas);$('#sem-nombre').value='';renderGuardadas();
 $('#sem-out').textContent='Semana guardada: «'+nombre+'». Podrás repetirla cuando quieras.';
};
$('#sem-vaciar').onclick=()=>{semana=vacia();jset('semana',semana);renderSemana();$('#sem-out').textContent='Semana vaciada.'};
let semTipo=store.get('sem_tipo','normal');if(!['saludable','perder','ninos','normal','hiperproteica','keto','otra'].includes(semTipo))semTipo='normal';
$('#sem-otra').value=store.get('sem_otra');
$('#sem-otra-row').hidden=semTipo!=='otra';
$('#sem-otra').addEventListener('input',()=>store.set('sem_otra',$('#sem-otra').value));
document.querySelectorAll('#sem-tipo button').forEach(b=>{b.classList.toggle('on',b.dataset.tipo===semTipo);b.onclick=()=>{semTipo=b.dataset.tipo;store.set('sem_tipo',semTipo);$('#sem-otra-row').hidden=semTipo!=='otra';if(semTipo==='otra')$('#sem-otra').focus();document.querySelectorAll('#sem-tipo button').forEach(x=>x.classList.toggle('on',x===b))}});
let semOrigen=store.get('sem_origen','app');if(!['app','general','combinado'].includes(semOrigen))semOrigen='app';
document.querySelectorAll('#sem-origen button').forEach(b=>{b.classList.toggle('on',b.dataset.origen===semOrigen);b.onclick=()=>{semOrigen=b.dataset.origen;store.set('sem_origen',semOrigen);document.querySelectorAll('#sem-origen button').forEach(x=>x.classList.toggle('on',x===b))}});
const semPersonasGuardadas=parseInt(store.get('sem_personas',''),10);if(semPersonasGuardadas>=1)$('#sem-personas').value=semPersonasGuardadas;
$('#sem-personas').addEventListener('change',()=>store.set('sem_personas',String(Math.max(1,Number($('#sem-personas').value)||4))));
const SEM_TIPOS={saludable:'menú saludable y equilibrado: mucha verdura, legumbres y pescado, poca fritura y pocos ultraprocesados',perder:'menú para perder peso sin dietas extremas: raciones moderadas, mucha verdura y proteína magra, cenas ligeras, nada de fritos ni salsas pesadas',ninos:'menú para comer con niños: platos caseros que gustan a los niños, sabores suaves, sin picante, con verdura escondida o en formas divertidas, equilibrado',normal:'menú normal de casa, variado y sin restricciones especiales',hiperproteica:'menú hiperproteico: mucha proteína en comida y cena (carne, pescado, huevos, lácteos, legumbres), raciones generosas de proteína y acompañamientos ligeros',keto:'menú keto (cetogénico): muy bajo en hidratos de carbono, sin pan, pasta, arroz, patata ni azúcar; proteína y grasas saludables, verdura baja en hidratos'};
async function montarSemanaIA(){
 const out=$('#sem-out'),personas=Math.max(1,Number($('#sem-personas').value)||4);
 const otraTexto=$('#sem-otra').value.trim();
 if(semTipo==='otra'&&!otraTexto){out.textContent='Has elegido «Otra»: escribe en la casilla qué tipo de menú quieres (por ejemplo: asiática) y pulsa otra vez el botón.';$('#sem-otra').focus();return}
 const tipoTexto=semTipo==='otra'?('menú tal como lo pide el usuario: '+otraTexto):SEM_TIPOS[semTipo];
 const nevera=caducidades.length?[...caducidades].sort((a,b)=>a.fecha.localeCompare(b.fecha)).map(p=>`${p.nombre}${p.cantidad?' ('+p.cantidad+')':''} [${cadLabel(p.fecha).t.toLowerCase()}]`).join(', '):($('#nevera').value||'no indicada');
 out.textContent='La IA está montando tu semana…';
 const prompt=`Eres un cocinero práctico y honesto. Monta un menú semanal completo (lunes a domingo, comida y cena) para ${personas} personas. Tipo de menú elegido: ${tipoTexto}. ${semOrigen==='app'?'Elige los platos SOLO de esta lista de recetas de mi aplicación, usando el nombre exacto: '+recetas.map(r=>r.nombre).join(' | '):semOrigen==='combinado'?'Combina ambas cosas: unos platos de esta lista de recetas de mi aplicación, con el nombre exacto, y otros platos generales que no estén en la lista: '+recetas.map(r=>r.nombre).join(' | '):'Elige tú los platos libremente, no hace falta que estén en mi aplicación.'} Aprovecha primero lo que tengo en la nevera y caduca antes: ${nevera}. Medios de cocina: ${store.get('equipo')||'no indicados'}. ${semTipo==='otra'?'Sigue el tipo de menú pedido en todos los platos.':'Platos caseros españoles en su mayoría,'} variados, sin repetir plato en la semana, cenas más ligeras que las comidas. Responde SOLO con JSON válido, sin texto antes ni después, con esta forma exacta: {"Lunes":{"comida":"...","cena":"..."},"Martes":{"comida":"...","cena":"..."},"Miércoles":{"comida":"...","cena":"..."},"Jueves":{"comida":"...","cena":"..."},"Viernes":{"comida":"...","cena":"..."},"Sábado":{"comida":"...","cena":"..."},"Domingo":{"comida":"...","cena":"..."}}`;
 try{
  const txt=await callGemini(prompt);
  const m=txt.match(/\{[\s\S]*\}/);if(!m)throw new Error('la IA no devolvió el menú en formato válido');
  const j=JSON.parse(m[0]);
  semana=DIAS.map(d=>({comida:String(j[d]?.comida||''),cena:String(j[d]?.cena||'')}));
  jset('semana',semana);renderSemana();
  out.textContent='Menú semanal montado por la IA y guardado. Puedes cambiar cualquier plato tocando su casilla, y generar la lista de la compra.';
 }catch(e){out.textContent='Error de Gemini: '+e.message}
}
$('#sem-hazme').onclick=montarSemanaIA;
$('#sem-compra').onclick=()=>{
 const personas=Math.max(1,Number($('#sem-personas').value)||4);
 const totales=new Map(),sinReceta=[];
 semana.forEach(d=>['comida','cena'].forEach(t=>{
  const plato=(d[t]||'').trim();if(!plato)return;
  const r=recetas.find(x=>x.nombre.toLowerCase()===plato.toLowerCase());
  if(!r){sinReceta.push(plato);return}
  const f=personas/r.base;
  r.ingredientes.forEach(i=>{const k=i.nombre.toLowerCase()+'|'+i.unidad;const prev=totales.get(k)||{nombre:i.nombre,unidad:i.unidad,cantidad:0};prev.cantidad+=i.cantidad*f;totales.set(k,prev)});
 }));
 if(!totales.size&&!sinReceta.length){$('#sem-out').textContent='Primero rellena el menú semanal.';return}
 const productos=[...totales.values()].sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
 const lineas=productos.map(i=>{
  let q=i.cantidad;if(['ud','diente','hoja','rama','mazorca','rebanada'].includes(i.unidad))q=Math.max(1,Math.round(q));
  if(i.unidad==='g'&&q>=1000)return `- ${i.nombre}: ${fmt(q/1000)} kg`;
  if(i.unidad==='ml'&&q>=1000)return `- ${i.nombre}: ${fmt(q/1000)} l`;
  return `- ${i.nombre}: ${fmt(q)} ${i.unidad}`;
 });
 let txt='Lista de la compra de la semana (para '+personas+' personas):\n'+lineas.join('\n');
 if(sinReceta.length)txt+='\n\nPlatos sin receta en la aplicación (revisa tú sus ingredientes):\n'+[...new Set(sinReceta)].map(p=>'- '+p).join('\n');
 if(caducidades.length)txt+='\n\nYa tienes en la nevera (descuéntalo si te basta): '+caducidades.map(p=>p.nombre).join(', ')+'.';
 $('#sem-out').textContent=txt;
 store.set('lista_compra',txt);
 store.set('lista_productos',JSON.stringify(productos.map((i,idx)=>({nombre:i.nombre,detalle:lineas[idx].replace(/^- [^:]+: /,'')}))));
 renderBuscarSupers();
 if(window.SyncApp)SyncApp.changed();
};
const SUPERS=[
 {nombre:'Mercadona',url:q=>'https://tienda.mercadona.es/search-results?query='+q},
 {nombre:'Consum',url:q=>'https://tienda.consum.es/es/search?query='+q},
 {nombre:'Charter (Consum)',url:q=>'https://tienda.consum.es/es/search?query='+q},
 {nombre:'Carrefour',url:q=>'https://www.carrefour.es/supermercado?query='+q},
 {nombre:'Lidl',url:q=>'https://www.lidl.es/q/search?q='+q},
 {nombre:'Dia',url:q=>'https://www.dia.es/compra-online/search?text='+q}];
function renderBuscarSupers(){
 const box=$('#sem-buscar');if(!box)return;
 let productos=[];
 try{productos=JSON.parse(store.get('lista_productos','[]'))||[]}catch(e){}
 if(!Array.isArray(productos)||!productos.length){
  productos=store.get('lista_compra').split('\n').filter(l=>l.startsWith('- ')&&l.includes(': ')).map(l=>{const p=l.slice(2).split(': ');return{nombre:p[0],detalle:p.slice(1).join(': ')}});
 }
 if(!productos.length){box.innerHTML='';return}
 box.innerHTML='<h3>Buscar cada producto en los supermercados</h3><p class="hint">Toca un supermercado y se abre su web buscando ese producto, para ver su precio. Charter no tiene tienda online propia: su botón abre Consum, que es su misma cadena y surtido.</p>'+
  productos.map(p=>'<div class="buscar-prod"><b>'+esc(p.nombre)+(p.detalle?' · '+esc(p.detalle):'')+'</b><div class="buscar-botones">'+
   SUPERS.map(s=>'<a target="_blank" rel="noopener" href="'+s.url(encodeURIComponent(p.nombre))+'">'+s.nombre+'</a>').join('')+'</div></div>').join('');
}
$('#sem-out').textContent=store.get('lista_compra');
renderBuscarSupers();
window.__misrecetasRefresh=()=>{
 caducidades=jget('caducidades',[]);
 const s=jget('semana',null);if(Array.isArray(s)&&s.length===7)semana=s;
 semanasGuardadas=jget('semanas_guardadas',[]);
 $('#nevera').value=store.get('nevera_texto');$('#ai-out').textContent=store.get('menu_ia');$('#sem-out').textContent=store.get('lista_compra');renderBuscarSupers();
 renderCaducidades();renderSemana();
};
renderCaducidades();renderSemana();


/* Botón verde/rojo de actualización */
(async()=>{
 const btn=$('#update-btn');if(!btn)return;
 const setPending=()=>{btn.classList.remove('ok');btn.classList.add('pending');btn.textContent='● Hay cambios: pulsa para actualizar'};
 const setOk=()=>{btn.classList.remove('pending');btn.classList.add('ok');btn.textContent='● Actualizado'};
 if(!('serviceWorker' in navigator)){setOk();btn.onclick=()=>location.reload();return}
 let reg;
 try{reg=await navigator.serviceWorker.register('sw.js')}catch(e){setOk();btn.onclick=()=>location.reload();return}
 const check=()=>{if(reg.waiting||reg.installing)setPending();else setOk()};
 reg.addEventListener('updatefound',()=>{const w=reg.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)setPending()})});
 check();
 try{await reg.update();check()}catch(e){}
 btn.onclick=async()=>{
  btn.textContent='● Buscando cambios…';
  try{await reg.update()}catch(e){}
  if(reg.waiting){reg.waiting.postMessage({type:'SKIP_WAITING'});setTimeout(()=>location.reload(),350)}
  else if(reg.installing){setPending();setTimeout(()=>location.reload(),900)}
  else{setOk();location.reload()}
 };
 let refreshing=false;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!refreshing){refreshing=true;location.reload()}});
})();


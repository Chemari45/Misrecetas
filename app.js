'use strict';
const $=s=>document.querySelector(s);
const store={get:(k,d='')=>localStorage.getItem('misrecetas_'+k)??d,set:(k,v)=>localStorage.setItem('misrecetas_'+k,v),del:k=>localStorage.removeItem('misrecetas_'+k)};
const recetas=window.RECETAS||[];
const uniq=a=>[...new Set(a)].sort((x,y)=>x.localeCompare(y,'es'));
function fill(sel,vals,label){sel.innerHTML='<option value="">'+label+'</option>'+vals.map(v=>`<option>${v}</option>`).join('')}
fill($('#cocina'),uniq(recetas.map(r=>r.cocina)),'Todas las cocinas');
fill($('#categoria'),uniq(recetas.map(r=>r.categoria)),'Todas las secciones');
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));['recetas','menu','cocina','ajustes'].forEach(v=>$('#view-'+v).classList.toggle('hidden',v!==b.dataset.view))});

const CUISINE_IMG={'Española':'assets/espanola.jpg','Italiana':'assets/italiana.jpg','Argentina':'assets/argentina.jpg','Ecuatoriana':'assets/ecuatoriana.jpg','Colombiana':'assets/colombiana.jpg','Francesa':'assets/francesa.jpg','Japonesa':'assets/japonesa.jpg','Asiática':'assets/asiatica.jpg','Rumana':'assets/rumana.jpg','Rusa':'assets/rusa.jpg'};
function renderTiles(){
 const cuisines=['Española',...uniq(recetas.map(r=>r.cocina)).filter(c=>c!=='Española')];
 $('#cuisine-tiles').innerHTML=cuisines.map(c=>{
  const n=recetas.filter(r=>r.cocina===c).length;
  return `<button class="tile" data-cuisine="${c}" style="background-image:linear-gradient(180deg,transparent 35%,rgba(0,0,0,.72)),url('${CUISINE_IMG[c]||''}')"><span>Cocina ${c.toLowerCase()}</span><small>${n} recetas</small></button>`;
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
$('#ask-ai').onclick=async()=>{
 const key=store.get('gemini_key'),out=$('#ai-out');
 if(!key){out.textContent='Primero guarda tu clave de Gemini en la pestaña IA.';return}
 const prompt=`Eres un cocinero práctico y honesto. Con estos ingredientes: ${$('#nevera').value}\nPersonas: ${$('#menu-personas').value}. Días: ${$('#menu-dias').value}. Plato o deseo: ${$('#menu-plato').value||'menú aprovechando lo que hay'}.\nMedios de cocina: ${store.get('equipo')||'no indicados'}.\nResponde en español con: 1) si se puede hacer bien o no y por qué; 2) menú por días; 3) cantidades para ese número de personas; 4) qué falta comprar; 5) qué sobra o se puede sustituir; 6) ollas/sartenes y tandas necesarias. No inventes ingredientes que no tenga sin marcarlos como compra.`;
 out.textContent='Pensando…';
 try{
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:.3,maxOutputTokens:8192}})});
  const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||('Error '+r.status));
  out.textContent=(j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('')||'Sin respuesta.';
 }catch(e){out.textContent='Error de Gemini: '+e.message}
};
renderTiles();render();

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


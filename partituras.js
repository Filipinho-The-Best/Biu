(() => {
const $=id=>document.getElementById(id),home=$("score-home"),views=["score-create-view","score-library-view","score-groups-view","score-events-view"],dbName="biu-partituras-db",categories=["Clássica","Coral","Instrumental","Religiosa","Popular","Estudo","Outras"];
if(!home)return;let db,records=[],events=[],groups=[],activeUrl=null,pdfDocument=null,pdfRecord=null,pdfPage=1,pdfScale=1,pdfRenderTask=null,pdfLibPromise=null;
function openDb(){return new Promise((resolve,reject)=>{const q=indexedDB.open(dbName,3);q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains("scores"))d.createObjectStore("scores",{keyPath:"id"});if(!d.objectStoreNames.contains("events"))d.createObjectStore("events",{keyPath:"id"});if(!d.objectStoreNames.contains("groups"))d.createObjectStore("groups",{keyPath:"id"});if(!d.objectStoreNames.contains("audios"))d.createObjectStore("audios",{keyPath:"id"});};q.onsuccess=()=>{db=q.result;resolve(db);};q.onerror=()=>reject(q.error);});}
function all(s){return new Promise((resolve,reject)=>{const q=db.transaction(s,"readonly").objectStore(s).getAll();q.onsuccess=()=>resolve(q.result||[]);q.onerror=()=>reject(q.error);});}
function save(s,v){return new Promise((resolve,reject)=>{const t=db.transaction(s,"readwrite");t.objectStore(s).put(v);t.oncomplete=resolve;t.onerror=()=>reject(t.error);});}
function remove(s,id){return new Promise((resolve,reject)=>{const t=db.transaction(s,"readwrite");t.objectStore(s).delete(id);t.oncomplete=resolve;t.onerror=()=>reject(t.error);});}
function refresh(){return Promise.all([all("scores"),all("events"),all("groups")]).then(v=>{records=v[0];events=v[1];groups=v[2];});}
function show(id){home.hidden=true;views.forEach(v=>$(v).hidden=v!==id);if(id==="score-library-view")renderLibrary();if(id==="score-events-view")renderEvents();if(id==="score-groups-view")renderGroups();}
function back(){views.forEach(v=>$(v).hidden=true);home.hidden=false;}
function esc(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function size(n){return n<1048576?Math.max(1,Math.round(n/1024))+" KB":(n/1048576).toFixed(1)+" MB";}
function id(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();}
document.querySelectorAll("[data-score-back]").forEach(b=>b.onclick=back);
$("score-create").onclick=()=>show("score-create-view");
$("score-import-home").onclick=()=>$("score-file-input").click();
$("score-library-home").onclick=()=>show("score-library-view");
$("score-groups-home").onclick=()=>show("score-groups-view");
$("score-events-home").onclick=()=>show("score-events-view");

$("score-file-input").onchange=async e=>{const files=Array.from(e.target.files||[]);for(const f of files)await save("scores",{id:id(),name:f.name,type:f.type||"application/octet-stream",size:f.size,blob:f,category:"Outras",eventId:"",groupId:"",addedAt:new Date().toISOString()});e.target.value="";await refresh();toast(files.length+" arquivo(s) adicionado(s) à Biblioteca.");show("score-library-view");};
function renderLibrary(){const query=$("score-search").value.trim().toLocaleLowerCase("pt-BR"),cat=$("score-category-filter").value,ev=$("score-event-filter").value,group=$("score-group-filter").value;
$("score-event-filter").innerHTML='<option value="">Todos os eventos</option>'+events.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.name)+'</option>').join("");$("score-event-filter").value=ev;
$("score-group-filter").innerHTML='<option value="">Todos os órgãos</option>'+groups.map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join("");$("score-group-filter").value=group;
const found=records.filter(r=>(!query||r.name.toLocaleLowerCase("pt-BR").includes(query))&&(!cat||r.category===cat)&&(!ev||r.eventId===ev)&&(!group||r.groupId===group)),target=$("score-library-list");
if(!found.length){target.innerHTML='<div class="panel"><p class="muted">Nenhuma partitura encontrada. Importe um arquivo ou ajuste os filtros.</p></div>';return;}
target.innerHTML=found.map(r=>{const eventOptions=events.map(e=>'<option value="'+esc(e.id)+'" '+(r.eventId===e.id?"selected":"")+'>'+esc(e.name)+'</option>').join(""),groupOptions=groups.map(g=>'<option value="'+esc(g.id)+'" '+(r.groupId===g.id?"selected":"")+'>'+esc(g.name)+'</option>').join(""),cats=categories.map(c=>'<option '+(r.category===c?"selected":"")+'>'+c+'</option>').join("");return '<article class="score-file-card"><div class="score-file-symbol">'+(r.name.toLowerCase().endsWith(".pdf")?"PDF":"♫")+'</div><div class="score-file-info"><strong>'+esc(r.name)+'</strong><small>'+size(r.size)+' · '+new Date(r.addedAt).toLocaleDateString("pt-BR")+'</small></div><div class="score-file-actions"><select aria-label="Classificação" data-cat="'+esc(r.id)+'">'+cats+'</select><select aria-label="Evento" data-ev="'+esc(r.id)+'"><option value="">Sem evento</option>'+eventOptions+'</select><select aria-label="Órgão" data-gr="'+esc(r.id)+'"><option value="">Sem órgão</option>'+groupOptions+'</select><button class="score-small-button" data-open="'+esc(r.id)+'">Abrir</button><button class="score-small-button danger" data-del="'+esc(r.id)+'">Excluir</button></div></article>';}).join("");
target.querySelectorAll("[data-cat]").forEach(el=>el.onchange=async()=>{const r=records.find(x=>x.id===el.dataset.cat);r.category=el.value;await save("scores",r);});
target.querySelectorAll("[data-ev]").forEach(el=>el.onchange=async()=>{const r=records.find(x=>x.id===el.dataset.ev);r.eventId=el.value;await save("scores",r);toast("Evento atualizado.");});
target.querySelectorAll("[data-gr]").forEach(el=>el.onchange=async()=>{const r=records.find(x=>x.id===el.dataset.gr);r.groupId=el.value;await save("scores",r);toast("Órgão atualizado.");});
target.querySelectorAll("[data-open]").forEach(el=>el.onclick=()=>openFile(el.dataset.open));
target.querySelectorAll("[data-del]").forEach(el=>el.onclick=async()=>{if(confirm("Excluir esta partitura da Biblioteca?")){await remove("scores",el.dataset.del);await refresh();renderLibrary();toast("Arquivo removido.");}});
}
function loadPdfLibrary(){
  if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
  if(pdfLibPromise)return pdfLibPromise;
  pdfLibPromise=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    script.onload=()=>{if(!window.pdfjsLib){reject(new Error("PDF.js indisponível"));return;}window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";resolve(window.pdfjsLib);};
    script.onerror=()=>reject(new Error("Não foi possível carregar o leitor de PDF."));
    document.head.appendChild(script);
  });
  return pdfLibPromise;
}
function updatePdfControls(){
  $("pdfPageLabel").textContent="Página "+pdfPage+" / "+(pdfDocument?.numPages||1);
  $("pdfPrev").disabled=!pdfDocument||pdfPage<=1;
  $("pdfNext").disabled=!pdfDocument||pdfPage>=pdfDocument.numPages;
  $("pdfZoomLabel").textContent=Math.round(pdfScale*100)+"%";
}
async function renderPdfPage(){
  if(!pdfDocument)return;
  if(pdfRenderTask){try{pdfRenderTask.cancel();await pdfRenderTask.promise;}catch{}pdfRenderTask=null;}
  const page=await pdfDocument.getPage(pdfPage),viewport=page.getViewport({scale:pdfScale});
  const canvas=$("pdfCanvas"),ctx=canvas.getContext("2d");
  const ratio=Math.min(window.devicePixelRatio||1,1.25);
  canvas.width=Math.floor(viewport.width*ratio);canvas.height=Math.floor(viewport.height*ratio);
  canvas.style.width=viewport.width+"px";canvas.style.height=viewport.height+"px";
  ctx.setTransform(ratio,0,0,ratio,0,0);
  $("pdfViewerContent").querySelector(".pdf-loading")?.remove();canvas.hidden=false;
  pdfRenderTask=page.render({canvasContext:ctx,viewport});
  try{await pdfRenderTask.promise;}catch(e){if(e?.name!=="RenderingCancelledException")throw e;}
  pdfRenderTask=null;$("pdfStatus").textContent="PDF aberto";updatePdfControls();
}
async function openPdf(record){
  const viewer=$("pdfViewer");viewer.hidden=false;document.body.classList.add("pdf-viewer-open");
  $("pdfTitle").textContent=record.name;$("pdfStatus").textContent="Carregando…";
  $("pdfViewerContent").innerHTML='<div class="pdf-loading">Preparando o leitor de PDF…</div><canvas id="pdfCanvas" hidden></canvas>';
  pdfRecord=record;pdfPage=1;pdfScale=1;pdfDocument=null;updatePdfControls();
  try{
    const lib=await loadPdfLibrary(),bytes=await record.blob.arrayBuffer();
    pdfDocument=await lib.getDocument({data:new Uint8Array(bytes)}).promise;
    await renderPdfPage();
  }catch(error){
    $("pdfStatus").textContent="Não foi possível abrir";
    $("pdfViewerContent").innerHTML='<div class="pdf-loading">Não foi possível visualizar este PDF. Verifique sua conexão e tente novamente, ou baixe o arquivo para abrir em outro leitor.</div>';
    toast("Falha ao abrir PDF. Você pode baixar o arquivo.");
    updatePdfControls();
  }
}
function closePdf(){
  if(pdfRenderTask){try{pdfRenderTask.cancel();}catch{}pdfRenderTask=null;}
  if(pdfDocument){pdfDocument.destroy().catch(()=>{});pdfDocument=null;}
  $("pdfViewer").hidden=true;document.body.classList.remove("pdf-viewer-open");pdfRecord=null;
}
function requestClosePdf(){if(confirm("Deseja sair da partitura?"))closePdf();}
$("pdfClose").onclick=requestClosePdf;
const pdfSurface=$("pdfViewerContent");
let mouseClickTimer=null,lastMouseClick=0,wheelTimer=null;
function mouseGoPage(direction){
  if(!pdfDocument)return;
  const next=pdfPage+direction;
  if(next<1||next>pdfDocument.numPages)return;
  pdfPage=next;renderPdfPage().catch(()=>{$("pdfStatus").textContent="Erro ao renderizar página";});
}
// Mouse: clique esquerdo = página anterior; clique direito = próxima.
pdfSurface.addEventListener("contextmenu",e=>{if(e.target.closest("#pdfCanvas"))e.preventDefault();});
pdfSurface.addEventListener("mousedown",e=>{
  if(!e.target.closest("#pdfCanvas")||e.button!==2)return;
  e.preventDefault();mouseGoPage(1);
});
pdfSurface.addEventListener("click",e=>{
  if(!e.target.closest("#pdfCanvas")||e.button!==0)return;
  if(e.detail>1)return;
  clearTimeout(mouseClickTimer);
  mouseClickTimer=setTimeout(()=>{mouseGoPage(-1);mouseClickTimer=null;},280);
});
pdfSurface.addEventListener("dblclick",e=>{
  if(!e.target.closest("#pdfCanvas"))return;
  e.preventDefault();clearTimeout(mouseClickTimer);mouseClickTimer=null;requestClosePdf();
});
pdfSurface.addEventListener("wheel",e=>{
  if(!e.target.closest("#pdfCanvas")||!pdfDocument)return;
  e.preventDefault();
  pdfScale=Math.max(.5,Math.min(2.5,pdfScale+(e.deltaY<0?.15:-.15)));
  clearTimeout(wheelTimer);
  wheelTimer=setTimeout(()=>renderPdfPage().catch(()=>{$("pdfStatus").textContent="Erro ao ajustar zoom";}),180);
},{passive:false});
$("pdfPrev").onclick=async()=>{if(pdfDocument&&pdfPage>1){pdfPage--;await renderPdfPage();}};
$("pdfNext").onclick=async()=>{if(pdfDocument&&pdfPage<pdfDocument.numPages){pdfPage++;await renderPdfPage();}};
$("pdfZoomIn").onclick=async()=>{if(pdfDocument){pdfScale=Math.min(2.5,pdfScale+.2);await renderPdfPage();}};
$("pdfZoomOut").onclick=async()=>{if(pdfDocument){pdfScale=Math.max(.5,pdfScale-.2);await renderPdfPage();}};
$("pdfDownload").onclick=()=>{if(!pdfRecord)return;const url=URL.createObjectURL(pdfRecord.blob),a=document.createElement("a");a.href=url;a.download=pdfRecord.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);};
function openFile(key){
  const r=records.find(x=>x.id===key);if(!r)return;
  if(r.name.toLowerCase().endsWith(".pdf")||r.type==="application/pdf"){openPdf(r);return;}
  if(activeUrl)URL.revokeObjectURL(activeUrl);
  activeUrl=URL.createObjectURL(r.blob);
  if(r.type.startsWith("image/")){const w=window.open(activeUrl,"_blank");if(!w){const a=document.createElement("a");a.href=activeUrl;a.download=r.name;a.click();}}
  else{const a=document.createElement("a");a.href=activeUrl;a.download=r.name;a.click();toast("Arquivo baixado. Abra com um aplicativo compatível.");}
}
$("score-search").oninput=renderLibrary;$("score-category-filter").onchange=renderLibrary;$("score-event-filter").onchange=renderLibrary;$("score-group-filter").onchange=renderLibrary;
function createFolder(store,formId,listId,kind){if($(formId))return;const f=document.createElement("form");f.id=formId;f.className="score-event-form";f.innerHTML='<input name="name" placeholder="Nome do '+(kind==="event"?"evento":"órgão/grupo")+'" required maxlength="80">'+(kind==="event"?'<input name="date" type="date" aria-label="Data do evento (opcional)">':'')+'<button class="primary-button" type="submit">Cadastrar</button>';$ (listId).before(f);f.onsubmit=async e=>{e.preventDefault();const data=new FormData(f),name=String(data.get("name")).trim();if(!name)return;const value={id:id(),name,createdAt:new Date().toISOString()};if(kind==="event")value.date=String(data.get("date")||"");await save(store,value);f.remove();await refresh();if(kind==="event"){renderEvents();renderHomeEvents();}else renderGroups();toast((kind==="event"?"Evento":"Órgão")+" cadastrado!");};f.querySelector("input").focus();}
$("score-add-event").onclick=()=>createFolder("events","score-event-form","score-events-list","event");
$("score-add-group").onclick=()=>createFolder("groups","score-group-form","score-groups-list","group");
function renderEvents(){const target=$("score-events-list");if(!events.length){target.innerHTML='<div class="panel"><p class="muted">Nenhum evento cadastrado. Use “Novo evento” para criar suas próprias pastas.</p></div>';return;}target.innerHTML=events.map(e=>'<article class="score-event-card"><div class="score-event-symbol">♫</div><div class="score-event-info"><strong>'+esc(e.name)+'</strong><small>'+(e.date?new Date(e.date+"T12:00:00").toLocaleDateString("pt-BR")+" · ":"")+records.filter(r=>r.eventId===e.id).length+' partitura(s)</small></div><button class="score-small-button" data-filter-event="'+esc(e.id)+'">Ver partituras</button><button class="score-small-button danger" data-remove-event="'+esc(e.id)+'">Excluir</button></article>').join("");target.querySelectorAll("[data-filter-event]").forEach(b=>b.onclick=()=>{show("score-library-view");$("score-event-filter").value=b.dataset.filterEvent;renderLibrary();});target.querySelectorAll("[data-remove-event]").forEach(b=>b.onclick=async()=>{if(confirm("Excluir este evento? As partituras serão mantidas na Biblioteca.")){const key=b.dataset.removeEvent;await remove("events",key);for(const r of records.filter(x=>x.eventId===key)){r.eventId="";await save("scores",r);}await refresh();renderEvents();renderHomeEvents();}});}
function renderGroups(){const target=$("score-groups-list");if(!groups.length){target.innerHTML='<div class="panel"><p class="muted">Nenhum órgão cadastrado. Crie uma pasta para cada grupo específico.</p></div>';return;}target.innerHTML=groups.map(g=>'<article class="score-event-card"><div class="score-event-symbol">♟</div><div class="score-event-info"><strong>'+esc(g.name)+'</strong><small>'+records.filter(r=>r.groupId===g.id).length+' partitura(s)</small></div><button class="score-small-button" data-filter-group="'+esc(g.id)+'">Ver partituras</button><button class="score-small-button danger" data-remove-group="'+esc(g.id)+'">Excluir</button></article>').join("");target.querySelectorAll("[data-filter-group]").forEach(b=>b.onclick=()=>{show("score-library-view");$("score-group-filter").value=b.dataset.filterGroup;renderLibrary();});target.querySelectorAll("[data-remove-group]").forEach(b=>b.onclick=async()=>{if(confirm("Excluir este órgão? As partituras serão mantidas na Biblioteca.")){const key=b.dataset.removeGroup;await remove("groups",key);for(const r of records.filter(x=>x.groupId===key)){r.groupId="";await save("scores",r);}await refresh();renderGroups();}});}
function renderHomeEvents(){const target=$("home-events-list");if(!target)return;const today=new Date().toISOString().slice(0,10),upcoming=events.filter(e=>!e.date||e.date>=today).sort((a,b)=>(a.date||"9999").localeCompare(b.date||"9999"));if(!upcoming.length){target.innerHTML='<p class="muted">Nenhum evento futuro cadastrado. Seus eventos aparecerão aqui quando você criar.</p>';return;}target.innerHTML=upcoming.slice(0,5).map(e=>{const date=e.date?new Date(e.date+"T12:00:00"):null;return '<div class="home-event-row"><div class="home-event-date"><strong>'+(date?date.getDate():"♪")+'</strong><small>'+(date?date.toLocaleDateString("pt-BR",{month:"short"}):"Sem data")+'</small></div><div class="home-event-name"><strong>'+esc(e.name)+'</strong><small>'+records.filter(r=>r.eventId===e.id).length+' partitura(s) vinculada(s)</small></div><button class="home-event-open" data-home-event="'+esc(e.id)+'">Abrir</button></div>';}).join("");target.querySelectorAll("[data-home-event]").forEach(b=>b.onclick=()=>{show("score-library-view");$("score-event-filter").value=b.dataset.homeEvent;renderLibrary();document.querySelector('[data-page="partituras"]').click();});}

const pitchNames=["C4","D4","E4","F4","G4","A4","B4","C5","D5","E5","F5","G5","A5","B5","C6"];
const pitchLabels={C4:"Dó",D4:"Ré",E4:"Mi",F4:"Fá",G4:"Sol",A4:"Lá",B4:"Si",C5:"Dó",D5:"Ré",E5:"Mi",F5:"Fá",G5:"Sol",A5:"Lá",B5:"Si",C6:"Dó"};
let scoreNotes=[],scoreMode="staff",scoreDuration="quarter";
const staff=$("score-staff"),staffNS="http://www.w3.org/2000/svg";
function noteY(pitch){return 170-pitchNames.indexOf(pitch)*10;}
function svgEl(tag,attrs={}){const n=document.createElementNS(staffNS,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));return n;}
function drawStaff(){
  if(!staff)return;staff.innerHTML="";
  for(let y=70;y<=150;y+=20)staff.appendChild(svgEl("line",{x1:34,y1:y,x2:870,y2:y,stroke:"#514b63","stroke-width":"1.5"}));
  staff.appendChild(svgEl("text",{x:38,y:143,fill:"#7658d6","font-size":"78","font-family":"serif"})).textContent="𝄞";
  staff.appendChild(svgEl("text",{x:820,y:38,fill:"#89869a","font-size":"12","text-anchor":"end"})).textContent=scoreNotes.length+" nota(s)";
  scoreNotes.forEach((n,i)=>{
    const x=n.x||112+i*48,y=noteY(n.pitch);
    if(y<70||y>150){for(let ly= y<70?60:y>150?160:0; y<70?ly>=y:ly<=y; ly+=y<70?-20:20)staff.appendChild(svgEl("line",{x1:x-13,y1:ly,x2:x+13,y2:ly,stroke:"#514b63","stroke-width":"1.4"}));}
    const hollow=n.duration==="half"||n.duration==="whole";
    staff.appendChild(svgEl("ellipse",{cx:x,cy:y,rx:10,ry:7,fill:hollow?"#fff":"#302653",stroke:"#302653","stroke-width":"2",transform:"rotate(-18 "+x+" "+y+")"}));
    if(n.duration!=="whole"){staff.appendChild(svgEl("line",{x1:x+8,y1:y,x2:x+8,y2:y-42,stroke:"#302653","stroke-width":"2"}));}
    if(n.duration==="eighth"){staff.appendChild(svgEl("path",{d:`M ${x+8} ${y-42} q 22 8 10 25`,fill:"none",stroke:"#302653","stroke-width":"2"}));}
    staff.appendChild(svgEl("title")).textContent=pitchLabels[n.pitch]+" "+n.pitch;
  });
}
function addScoreNote(pitch,xPos){
  if(!pitchNames.includes(pitch))return;
  const nextX=112+scoreNotes.length*48;
  scoreNotes.push({pitch,duration:scoreDuration,x:Number.isFinite(xPos)?Math.max(90,Math.min(840,xPos)):nextX});
  drawStaff();
}
function setScoreMode(mode){
  scoreMode=mode;$("score-keyboard").hidden=mode!=="keys";staff.classList.toggle("staff-active",mode==="staff");
  document.querySelectorAll("[data-score-mode]").forEach(b=>b.classList.toggle("active",b.dataset.scoreMode===mode));
  $("score-editor-help").textContent=mode==="staff"?"Toque na pauta para posicionar as notas. A altura define a nota e a posição horizontal define a sequência.":"Use o teclado abaixo para inserir as notas em sequência.";
}
document.querySelectorAll("[data-score-mode]").forEach(b=>b.onclick=()=>setScoreMode(b.dataset.scoreMode));
$("score-note-duration").onchange=e=>scoreDuration=e.target.value;
document.querySelectorAll("[data-pitch]").forEach(b=>b.onclick=()=>addScoreNote(b.dataset.pitch));
staff?.addEventListener("click",e=>{
  if(scoreMode!=="staff")return;
  const r=staff.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*900,y=(e.clientY-r.top)/r.height*220;
  const index=Math.max(0,Math.min(pitchNames.length-1,Math.round((170-y)/10)));
  addScoreNote(pitchNames[index],Math.max(112,Math.min(820,x)));
});
$("score-undo").onclick=()=>{scoreNotes.pop();drawStaff();};
$("score-clear").onclick=()=>{if(scoreNotes.length&&confirm("Limpar todas as notas desta pauta?")){scoreNotes=[];drawStaff();}};
function makeScoreSvg(){
  const title=esc($("score-editor-title").value.trim()||"Minha partitura"),author=esc($("score-editor-author").value.trim());
  const noteMarkup=scoreNotes.map((n,i)=>{const x=n.x||112+i*48,y=noteY(n.pitch),hollow=n.duration==="half"||n.duration==="whole";return (y<70||y>150?'<line x1="'+(x-13)+'" y1="'+(y<70?60:160)+'" x2="'+(x+13)+'" y2="'+(y<70?60:160)+'" stroke="#222"/>':"")+'<ellipse cx="'+x+'" cy="'+y+'" rx="10" ry="7" fill="'+(hollow?"white":"#222")+'" stroke="#222" stroke-width="2" transform="rotate(-18 '+x+' '+y+')"/>'+(n.duration!=="whole"?'<line x1="'+(x+8)+'" y1="'+y+'" x2="'+(x+8)+'" y2="'+(y-42)+'" stroke="#222" stroke-width="2"/>':"")+(n.duration==="eighth"?'<path d="M '+(x+8)+' '+(y-42)+' q 22 8 10 25" fill="none" stroke="#222" stroke-width="2"/>':"");}).join("");
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="420" viewBox="0 0 900 315"><rect width="900" height="315" fill="white"/><text x="40" y="34" font-family="Arial" font-size="22" font-weight="bold">'+title+'</text><text x="40" y="54" font-family="Arial" font-size="12">'+author+'</text>'+[70,90,110,130,150].map(y=>'<line x1="34" y1="'+y+'" x2="870" y2="'+y+'" stroke="#222" stroke-width="1.5"/>').join("")+'<text x="38" y="143" font-size="78" fill="#222">𝄞</text>'+noteMarkup+'</svg>';
}
function exportCreatedScore(){
  const blob=new Blob([makeScoreSvg()],{type:"image/svg+xml"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=(($("score-editor-title").value.trim()||"partitura").replace(/[^a-z0-9-_ ]/gi,"").trim()||"partitura")+".svg";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$("score-export-created").onclick=exportCreatedScore;
$("score-save-created").onclick=async()=>{
  if(!db){toast("Aguarde o carregamento da biblioteca.");return;}
  if(!scoreNotes.length){toast("Adicione pelo menos uma nota antes de salvar.");return;}
  const title=$("score-editor-title").value.trim()||"Minha partitura",blob=new Blob([makeScoreSvg()],{type:"image/svg+xml"});
  try{await save("scores",{id:id(),name:title+".svg",type:"image/svg+xml",size:blob.size,blob,category:"Instrumental",eventId:"",groupId:"",addedAt:new Date().toISOString()});await refresh();toast("Partitura salva na Biblioteca!");show("score-library-view");}
  catch(e){toast("Não foi possível salvar a partitura neste dispositivo.");}
};
drawStaff();
openDb().then(async()=>{await refresh();renderHomeEvents();}).catch(()=>toast("Não foi possível abrir o armazenamento local neste navegador."));
})();
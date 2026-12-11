const pageNames = {inicio:"Visão geral",alunos:"Meus alunos",agenda:"Agenda",tarefas:"Tarefas",partituras:"Partituras",cifras:"Cifras",biblioteca:"Biblioteca MP3",configuracoes:"Configurações"};
const navItems = [...document.querySelectorAll(".nav-item[data-page]")];
const pages = [...document.querySelectorAll(".page")];
const breadcrumb = document.getElementById("breadcrumbCurrent");
const sidebar = document.getElementById("sidebar");
function showPage(name,addHistory=true){
  if(!pageNames[name]) return;
  const current=pages.find(page=>page.classList.contains("active"))?.id.replace("page-","");
  if(addHistory && current!==name) history.pushState({biu:true,page:name},"","");
  pages.forEach(page=>page.classList.toggle("active",page.id===`page-${name}`));
  navItems.forEach(item=>item.classList.toggle("active",item.dataset.page===name));
  breadcrumb.textContent=pageNames[name];
  sidebar.classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
}
// Mantém uma entrada de segurança no histórico para o botão Voltar do Android.
function pushBiuGuard(page){
  try { history.pushState({biu:true,page:page||"inicio",guard:true},"",location.href); } catch {}
}
pushBiuGuard("inicio");
window.addEventListener("popstate",()=>{
  const scoreSub=document.querySelector("#page-partituras .score-subview:not([hidden])");
  const audioSub=document.querySelector("#page-biblioteca .score-subview:not([hidden])");
  if(scoreSub){
    document.querySelector("#page-partituras [data-score-back]")?.click();
    pushBiuGuard("partituras");
    return;
  }
  if(audioSub){
    document.querySelector("#page-biblioteca [data-audio-back]")?.click();
    pushBiuGuard("biblioteca");
    return;
  }
  const target=history.state?.page;
  if(target && pageNames[target]) showPage(target,false);
  else showPage("inicio",false);
  // Recria a proteção após cada retorno, inclusive quando já está na tela inicial.
  pushBiuGuard(target && pageNames[target] ? target : "inicio");
});
navItems.forEach(item=>item.addEventListener("click",()=>showPage(item.dataset.page)));
document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>showPage(button.dataset.go)));
document.getElementById("menuToggle").addEventListener("click",()=>sidebar.classList.toggle("open"));
const date = new Date();
document.getElementById("todayLabel").textContent = new Intl.DateTimeFormat("pt-BR",{weekday:"short",day:"2-digit",month:"short"}).format(date);
let toastTimer;
function toast(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),3200)}
document.querySelectorAll("[data-toast]").forEach(button=>button.addEventListener("click",()=>toast(button.dataset.toast)));
document.getElementById("helpButton").addEventListener("click",()=>toast("BIU está em sua primeira versão de interface. Novas ferramentas serão adicionadas por etapas."));
if("serviceWorker" in navigator && location.protocol.startsWith("http")){window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));}


// Menu radial opcional para navegação no celular.
const navStyleSelect = document.getElementById("navStyleSelect");
const radialNav = document.getElementById("radialNav");
const radialTrigger = document.getElementById("radialTrigger");
const radialOptions = [...document.querySelectorAll(".radial-option")];
let radialOpen=false, radialDragging=false, radialPointerId=null, radialStart=null, radialLongPress=null, radialMoved=false;
function closeRadialMenu(){radialOpen=false;radialDragging=false;radialNav?.classList.remove("open","dragging");radialTrigger?.setAttribute("aria-expanded","false");radialOptions.forEach(o=>o.classList.remove("selected"));}
function openRadialMenu(){radialOpen=true;radialNav.classList.add("open");radialTrigger.setAttribute("aria-expanded","true");}
function applyMobileNavStyle(style){const value=style==="sidebar"?"sidebar":"radial";document.body.dataset.mobileNav=value;if(navStyleSelect)navStyleSelect.value=value;try{localStorage.setItem("biu-mobile-nav-style",value)}catch{}closeRadialMenu();}
function radialIndexFromPoint(x,y){const r=radialTrigger.getBoundingClientRect(),dx=x-(r.left+r.width/2),dy=y-(r.top+r.height/2);if(Math.hypot(dx,dy)<38)return -1;const a=(Math.atan2(dx,-dy)+Math.PI*2)%(Math.PI*2);return Math.round(a/(Math.PI/4))%8;}
function highlightRadial(i){radialOptions.forEach((o,n)=>o.classList.toggle("selected",n===i));}
function chooseRadial(i){if(i<0||i>=radialOptions.length)return;const page=radialOptions[i].dataset.radialPage;closeRadialMenu();showPage(page);}
radialOptions.forEach((o,i)=>o.addEventListener("click",()=>chooseRadial(i)));
navStyleSelect?.addEventListener("change",()=>applyMobileNavStyle(navStyleSelect.value));
let initialStyle="radial";try{initialStyle=localStorage.getItem("biu-mobile-nav-style")||"radial"}catch{}applyMobileNavStyle(initialStyle);
radialTrigger?.addEventListener("pointerdown",e=>{if(document.body.dataset.mobileNav!=="radial")return;e.preventDefault();radialPointerId=e.pointerId;radialStart={x:e.clientX,y:e.clientY};radialMoved=false;radialDragging=false;radialTrigger.setPointerCapture?.(e.pointerId);radialLongPress=setTimeout(()=>{if(radialPointerId===e.pointerId){radialDragging=true;radialMoved=true;openRadialMenu();radialNav.classList.add("dragging");highlightRadial(radialIndexFromPoint(radialStart.x,radialStart.y));}},230);});
radialTrigger?.addEventListener("pointermove",e=>{if(radialPointerId!==e.pointerId||!radialStart)return;const d=Math.hypot(e.clientX-radialStart.x,e.clientY-radialStart.y);if(d>9){radialMoved=true;if(radialLongPress){clearTimeout(radialLongPress);radialLongPress=null;}if(radialDragging)highlightRadial(radialIndexFromPoint(e.clientX,e.clientY));}});
function finishRadial(e){if(radialPointerId!==e.pointerId)return;if(radialLongPress){clearTimeout(radialLongPress);radialLongPress=null;}if(radialDragging){const i=radialIndexFromPoint(e.clientX,e.clientY);radialPointerId=null;radialStart=null;if(i>=0)chooseRadial(i);else closeRadialMenu();return;}radialPointerId=null;radialStart=null;if(!radialMoved){if(radialOpen)closeRadialMenu();else openRadialMenu();}}
radialTrigger?.addEventListener("pointerup",finishRadial);
radialTrigger?.addEventListener("pointercancel",()=>{if(radialLongPress)clearTimeout(radialLongPress);radialPointerId=null;radialStart=null;closeRadialMenu();});
document.addEventListener("pointerdown",e=>{if(radialOpen&&!radialNav.contains(e.target))closeRadialMenu();});

const pageNames = {inicio:"Visão geral",alunos:"Meus alunos",agenda:"Agenda",tarefas:"Tarefas",partituras:"Partituras",cifras:"Cifras",biblioteca:"Biblioteca MP3",configuracoes:"Configurações"};
const navItems = [...document.querySelectorAll(".nav-item[data-page]")];
const pages = [...document.querySelectorAll(".page")];
const breadcrumb = document.getElementById("breadcrumbCurrent");
const sidebar = document.getElementById("sidebar");
function showPage(name){
  if(!pageNames[name]) return;
  pages.forEach(page=>page.classList.toggle("active",page.id===`page-${name}`));
  navItems.forEach(item=>item.classList.toggle("active",item.dataset.page===name));
  breadcrumb.textContent=pageNames[name];
  sidebar.classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
}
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

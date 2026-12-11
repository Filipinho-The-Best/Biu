(() => {
  const $ = id => document.getElementById(id);
  const dbName = "biu-partituras-db";
  const storeName = "audios";
  const home = $("audio-home");
  if (!home) return;

  let db, audios = [], events = [], groups = [], objectUrls = [];

  const makeId = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random();
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const prettySize = bytes => bytes < 1048576 ? Math.max(1, Math.round(bytes / 1024)) + " KB" : (bytes / 1048576).toFixed(1) + " MB";

  function openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, 3);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains("scores")) database.createObjectStore("scores", {keyPath:"id"});
        if (!database.objectStoreNames.contains("events")) database.createObjectStore("events", {keyPath:"id"});
        if (!database.objectStoreNames.contains("groups")) database.createObjectStore("groups", {keyPath:"id"});
        if (!database.objectStoreNames.contains(storeName)) database.createObjectStore(storeName, {keyPath:"id"});
      };
      request.onsuccess = () => { db = request.result; db.onversionchange = () => db.close(); resolve(db); };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Feche outras abas do BIU e tente novamente."));
    });
  }

  function getAll(store) {
    return new Promise((resolve, reject) => {
      const request = db.transaction(store, "readonly").objectStore(store).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }
  function put(store, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      tx.objectStore(store).put(value);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Falha ao salvar."));
    });
  }
  function remove(store, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      tx.objectStore(store).delete(key);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
  async function refresh() {
    [audios, events, groups] = await Promise.all([getAll(storeName), getAll("events"), getAll("groups")]);
  }
  function clearUrls() { objectUrls.forEach(URL.revokeObjectURL); objectUrls = []; }
  function show(view) {
    home.hidden = view !== "home";
    ["audio-library-view","audio-groups-view","audio-events-view"].forEach(id => $(id).hidden = id !== view);
    if (view === "audio-library-view") renderLibrary();
    if (view === "audio-groups-view") renderGroups();
    if (view === "audio-events-view") renderEvents();
  }
  function toastAudio(message) {
    const target = $("toast");
    if (!target) return;
    target.textContent = message;
    target.classList.add("show");
    clearTimeout(toastAudio.timer);
    toastAudio.timer = setTimeout(() => target.classList.remove("show"), 3500);
  }

  $("audio-import").onclick = () => $("audioInput").click();
  $("audio-add-library").onclick = () => $("audioInput").click();
  $("audio-library").onclick = () => show("audio-library-view");
  $("audio-groups").onclick = () => show("audio-groups-view");
  $("audio-events").onclick = () => show("audio-events-view");
  document.querySelectorAll("[data-audio-back]").forEach(button => button.onclick = () => show("home"));

  $("audioInput").addEventListener("change", async event => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    let saved = 0;
    for (const file of files) {
      if (!(file.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name))) continue;
      try {
        await put(storeName, {
          id: makeId(), name: file.name, type: file.type || "audio/mpeg",
          size: file.size, blob: file, eventId: "", groupId: "",
          addedAt: new Date().toISOString()
        });
        saved++;
      } catch (error) {
        toastAudio(error && error.name === "QuotaExceededError"
          ? "O armazenamento do aparelho ficou sem espaço. Remova arquivos ou importe áudios menores."
          : "Não foi possível salvar " + file.name + ".");
        break;
      }
    }
    event.target.value = "";
    await refresh();
    show("audio-library-view");
    toastAudio(saved + " áudio(s) salvo(s) no armazenamento do BIU.");
  });

  function renderLibrary() {
    clearUrls();
    const target = $("audio-list");
    const query = $("audio-search").value.trim().toLocaleLowerCase("pt-BR");
    const eventId = $("audio-event-filter").value;
    const groupId = $("audio-group-filter").value;
    $("audio-event-filter").innerHTML = '<option value="">Todos os eventos</option>' + events.map(e => '<option value="' + esc(e.id) + '">' + esc(e.name) + '</option>').join("");
    $("audio-event-filter").value = eventId;
    $("audio-group-filter").innerHTML = '<option value="">Todos os órgãos</option>' + groups.map(g => '<option value="' + esc(g.id) + '">' + esc(g.name) + '</option>').join("");
    $("audio-group-filter").value = groupId;

    const found = audios.filter(a =>
      (!query || a.name.toLocaleLowerCase("pt-BR").includes(query)) &&
      (!eventId || a.eventId === eventId) &&
      (!groupId || a.groupId === groupId)
    );
    if (!found.length) {
      target.innerHTML = '<div class="panel"><p class="muted">Nenhum áudio encontrado. Importe um arquivo ou ajuste os filtros.</p></div>';
      return;
    }
    target.innerHTML = found.map(a => {
      const url = URL.createObjectURL(a.blob);
      objectUrls.push(url);
      const eventOptions = events.map(e => '<option value="' + esc(e.id) + '" ' + (a.eventId === e.id ? "selected" : "") + '>' + esc(e.name) + '</option>').join("");
      const groupOptions = groups.map(g => '<option value="' + esc(g.id) + '" ' + (a.groupId === g.id ? "selected" : "") + '>' + esc(g.name) + '</option>').join("");
      return '<article class="audio-library-card"><div class="audio-card-top"><div class="score-file-symbol">♫</div><div class="score-file-info"><strong>' + esc(a.name) + '</strong><small>' + prettySize(a.size) + ' · salvo em ' + new Date(a.addedAt).toLocaleDateString("pt-BR") + '</small></div><button class="score-small-button danger" data-audio-delete="' + esc(a.id) + '">Excluir</button></div><audio controls preload="none" src="' + url + '"></audio><div class="audio-card-associations"><select aria-label="Evento" data-audio-event="' + esc(a.id) + '"><option value="">Sem evento</option>' + eventOptions + '</select><select aria-label="Órgão" data-audio-group="' + esc(a.id) + '"><option value="">Sem órgão</option>' + groupOptions + '</select></div></article>';
    }).join("");

    target.querySelectorAll("[data-audio-event]").forEach(select => select.onchange = async () => {
      const record = audios.find(a => a.id === select.dataset.audioEvent);
      if (record) { record.eventId = select.value; await put(storeName, record); await refresh(); toastAudio("Evento do áudio atualizado."); }
    });
    target.querySelectorAll("[data-audio-group]").forEach(select => select.onchange = async () => {
      const record = audios.find(a => a.id === select.dataset.audioGroup);
      if (record) { record.groupId = select.value; await put(storeName, record); await refresh(); toastAudio("Órgão do áudio atualizado."); }
    });
    target.querySelectorAll("[data-audio-delete]").forEach(button => button.onclick = async () => {
      if (confirm("Excluir este áudio do armazenamento do BIU?")) {
        await remove(storeName, button.dataset.audioDelete);
        await refresh(); renderLibrary(); toastAudio("Áudio excluído do BIU.");
      }
    });
  }

  function createFolder(store, listId, kind) {
    const formId = kind === "event" ? "audio-event-form" : "audio-group-form";
    if ($(formId)) return;
    const form = document.createElement("form");
    form.id = formId;
    form.className = "score-event-form";
    form.innerHTML = '<input name="name" placeholder="Nome do ' + (kind === "event" ? "evento" : "órgão/grupo") + '" required maxlength="80">' +
      (kind === "event" ? '<input name="date" type="date" aria-label="Data do evento (opcional)">' : "") +
      '<button class="primary-button" type="submit">Cadastrar</button>';
    $(listId).before(form);
    form.onsubmit = async e => {
      e.preventDefault();
      const data = new FormData(form);
      const name = String(data.get("name") || "").trim();
      if (!name) return;
      const item = {id:makeId(), name, createdAt:new Date().toISOString()};
      if (kind === "event") item.date = String(data.get("date") || "");
      await put(store, item);
      form.remove();
      await refresh();
      if (kind === "event") renderEvents(); else renderGroups();
      toastAudio((kind === "event" ? "Evento" : "Órgão") + " cadastrado!");
    };
    form.querySelector("input").focus();
  }
  $("audio-add-group").onclick = () => createFolder("groups", "audio-groups-list", "group");
  $("audio-add-event").onclick = () => createFolder("events", "audio-events-list", "event");

  function renderGroups() {
    const target = $("audio-groups-list");
    if (!groups.length) { target.innerHTML = '<div class="panel"><p class="muted">Nenhum órgão cadastrado. Crie uma pasta para organizar os áudios de cada grupo.</p></div>'; return; }
    target.innerHTML = groups.map(g => '<article class="score-event-card"><div class="score-event-symbol">♟</div><div class="score-event-info"><strong>' + esc(g.name) + '</strong><small>' + audios.filter(a => a.groupId === g.id).length + ' áudio(s)</small></div><button class="score-small-button" data-audio-group-open="' + esc(g.id) + '">Ver áudios</button><button class="score-small-button danger" data-audio-group-remove="' + esc(g.id) + '">Excluir</button></article>').join("");
    target.querySelectorAll("[data-audio-group-open]").forEach(b => b.onclick = () => { show("audio-library-view"); $("audio-group-filter").value = b.dataset.audioGroupOpen; renderLibrary(); });
    target.querySelectorAll("[data-audio-group-remove]").forEach(b => b.onclick = async () => {
      if (!confirm("Excluir este órgão? Os áudios serão mantidos na Biblioteca.")) return;
      const key = b.dataset.audioGroupRemove; await remove("groups", key);
      for (const a of audios.filter(x => x.groupId === key)) { a.groupId = ""; await put(storeName, a); }
      await refresh(); renderGroups();
    });
  }
  function renderEvents() {
    const target = $("audio-events-list");
    if (!events.length) { target.innerHTML = '<div class="panel"><p class="muted">Nenhum evento cadastrado. Use “Novo evento” para criar suas pastas.</p></div>'; return; }
    target.innerHTML = events.map(e => '<article class="score-event-card"><div class="score-event-symbol">✦</div><div class="score-event-info"><strong>' + esc(e.name) + '</strong><small>' + (e.date ? new Date(e.date + "T12:00:00").toLocaleDateString("pt-BR") + " · " : "") + audios.filter(a => a.eventId === e.id).length + ' áudio(s)</small></div><button class="score-small-button" data-audio-event-open="' + esc(e.id) + '">Ver áudios</button><button class="score-small-button danger" data-audio-event-remove="' + esc(e.id) + '">Excluir</button></article>').join("");
    target.querySelectorAll("[data-audio-event-open]").forEach(b => b.onclick = () => { show("audio-library-view"); $("audio-event-filter").value = b.dataset.audioEventOpen; renderLibrary(); });
    target.querySelectorAll("[data-audio-event-remove]").forEach(b => b.onclick = async () => {
      if (!confirm("Excluir este evento? Os áudios serão mantidos na Biblioteca.")) return;
      const key = b.dataset.audioEventRemove; await remove("events", key);
      for (const a of audios.filter(x => x.eventId === key)) { a.eventId = ""; await put(storeName, a); }
      await refresh(); renderEvents();
    });
  }

  $("audio-search").oninput = renderLibrary;
  $("audio-event-filter").onchange = renderLibrary;
  $("audio-group-filter").onchange = renderLibrary;

  openDb().then(async () => {
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (_) {}
    await refresh();
    renderLibrary();
  }).catch(error => toastAudio("Não foi possível abrir o armazenamento: " + (error.message || "erro desconhecido")));
})();
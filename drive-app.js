(() => {
  "use strict";

  const SESSION_KEY = "studiodrive_session_v1";
  const DATA_KEY = "studiodrive_items_v1";
  const STUDIOPRO_KEY = "studiopro_state_v3";

  let navSection = "home"; // home | files | starred | shared | requests | trash
  let currentFolderId = "root";
  let viewMode = "list"; // list | grid
  let sharingItemId = null;
  let activeStudioEventId = null;
  let activeAnnotatePhotoId = null;
  let brushColor = "#e11d48";
  let isDrawing = false;
  let hasDrawn = false;
  let drawHistory = [];
  let pendingAnnVoiceUrl = "";

  function loadStudioState() {
    try {
      const raw = localStorage.getItem(STUDIOPRO_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  function saveStudioState(st) {
    try {
      localStorage.setItem(STUDIOPRO_KEY, JSON.stringify(st));
    } catch (_) {}
  }

  function getActiveStudioEvent(st) {
    if (!st || !Array.isArray(st.events)) return null;
    const params = new URLSearchParams(window.location.search || "");
    const evId = params.get("event") || activeStudioEventId;
    if (!evId) return null;
    return st.events.find((e) => e.id === evId) || null;
  }

  function createSampleWavUrl(freq = 440, dur = 0.8) {
    const sampleRate = 8000;
    const len = Math.floor(sampleRate * dur);
    const buf = new ArrayBuffer(44 + len * 2);
    const view = new DataView(buf);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, "RIFF"); view.setUint32(4, 36 + len * 2, true); writeStr(8, "WAVE");
    writeStr(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
    view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    writeStr(36, "data"); view.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) {
      const s = Math.sin((2 * Math.PI * freq * i) / sampleRate) * 0.25;
      view.setInt16(44 + i * 2, s * 32767, true);
    }
    let bin = "";
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return `data:audio/wav;base64,${btoa(bin)}`;
  }

  function syncStudioEventIntoDrive(ev) {
    if (!ev) return;
    const data = loadData();
    const folderId = `sp-${ev.id}`;
    if (!data.items.some((x) => x.id === folderId)) {
      data.items.unshift({
        id: folderId,
        parentId: "root",
        type: "folder",
        name: ev.title || "Client Album",
        size: "—",
        modified: ev.date || "Today",
        starred: true,
        shared: true,
        trashed: false,
        owner: ev.clientName || "StudioPro",
        studioEventId: ev.id
      });
    }
    const photos = (ev.aiCuratedPhotos && ev.aiCuratedPhotos.length ? ev.aiCuratedPhotos : ev.photos || []).filter((p) => p.status !== "deleted");
    // Replace synced photos for this folder so edits/replacements from Site 1 stay fresh
    data.items = data.items.filter((x) => x.parentId !== folderId);
    photos.forEach((p) => {
      data.items.push({
        id: `spph-${p.id}`,
        parentId: folderId,
        type: "image",
        name: p.title || "Photo.jpg",
        size: "4.5 MB",
        modified: "Curated",
        starred: Boolean(p.selectedByClient),
        shared: true,
        trashed: false,
        owner: ev.clientName || "Studio",
        src: p.src || p.dataUrl,
        studioEventId: ev.id,
        studioPhotoId: p.id,
        selectedByClient: Boolean(p.selectedByClient)
      });
    });
    saveData(data);
  }

  function escapeHtml(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeSvgThumb(title, bg = "#eef4ff") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="480" height="320" fill="${bg}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#0061ff">${title}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function getDefaultData() {
    const names = [
      "Bridal_Portrait", "Ceremony_Walk", "Golden_Hour_Couple", "Mandap_Decor", "Ring_Exchange",
      "Candid_Laughter", "First_Dance", "Champagne_Toast", "Sparkler_Exit", "Veil_Detail",
      "Groom_Prep", "Floral_Arch", "Reception_Hall", "Cake_Cutting", "Sunset_Silhouette",
      "Courtyard_Candid", "Mehendi_Hands", "Sangeet_Lights", "Haldi_Splash", "Family_Group",
      "Garden_Portrait", "Balcony_Wide", "Staircase_Pose", "Lantern_Evening", "Bouquet_Toss",
      "Vintage_Car", "Table_Setting", "Candlelight_Dinner", "Jewelry_Macro", "Twilight_Embrace",
      "PreWedding_Beach", "PreWedding_Forest", "PreWedding_Cafe", "PreWedding_Rooftop", "PreWedding_Bridge",
      "Studio_Headshot", "Editorial_Look", "Bridal_Entry", "Groomsmen_Walk", "Bridesmaids_Cheers",
      "Aisle_Vows", "Confetti_Moment", "Stage_Performance", "Acoustic_Evening", "Final_Frame"
    ];
    const items = [
      { id: "f-1", parentId: "root", type: "folder", name: "Arjun & Meera — Wedding", size: "—", modified: "Today, 10:20 AM", starred: true, shared: true, trashed: false, owner: "Vikram Rao" },
      { id: "f-2", parentId: "root", type: "folder", name: "Riya — Engagement", size: "—", modified: "Yesterday", starred: false, shared: false, trashed: false, owner: "Vikram Rao" },
      { id: "f-4", parentId: "root", type: "folder", name: "Pre-Wedding & Portraits", size: "—", modified: "Dec 26", starred: true, shared: false, trashed: false, owner: "Vikram Rao" },
      { id: "f-3", parentId: "root", type: "folder", name: "Studio Contracts & Invoices", size: "—", modified: "Dec 25", starred: false, shared: false, trashed: false, owner: "Vikram Rao" },
      { id: "i-pdf-1", parentId: "root", type: "pdf", name: "Album_Proof_Layout_v2.pdf", size: "12.4 MB", modified: "Yesterday", starred: true, shared: true, trashed: false, owner: "Sneha Prakash" }
    ];
    names.forEach((n, idx) => {
      const parentId = idx < 20 ? "f-1" : idx < 35 ? "f-2" : "f-4";
      items.push({
        id: `i-${idx + 1}`,
        parentId,
        type: "image",
        name: `${String(idx + 1).padStart(2, "0")}_${n}.jpg`,
        size: `${(3.2 + (idx % 5) * 0.7).toFixed(1)} MB`,
        modified: idx < 10 ? "Today" : "Yesterday",
        starred: idx % 6 === 0,
        shared: idx < 12,
        trashed: false,
        owner: idx % 2 === 0 ? "Sneha Prakash" : "Arun Kumar",
        src: `https://picsum.photos/seed/studiodrive-photo-${idx + 1}/800/600`
      });
    });
    return {
      items,
      requests: [
        { id: "req-1", title: "Client Family Reference Photos", createdAt: "Dec 27, 2026", uploads: 3, link: "https://studiodrive.app/req/family-refs" }
      ]
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items) && parsed.items.length >= 20) return parsed;
      }
    } catch (_) {}
    const def = getDefaultData();
    saveData(def);
    return def;
  }

  function saveData(d) {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(d));
    } catch (_) {}
  }

  function showToast(msg) {
    const t = document.getElementById("dbx-toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.add("hidden"), 2600);
  }

  function loadSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch (_) {
      return null;
    }
  }

  function getBreadcrumbs(items, folderId) {
    const trail = [];
    let curId = folderId;
    while (curId && curId !== "root") {
      const f = items.find((x) => x.id === curId);
      if (!f) break;
      trail.unshift({ id: f.id, name: f.name });
      curId = f.parentId;
    }
    trail.unshift({ id: "root", name: "All Files" });
    return trail;
  }

  function getVisibleItems(data) {
    const q = (document.getElementById("dbx-search")?.value || "").trim().toLowerCase();
    const all = data.items || [];

    if (navSection === "trash") {
      return all.filter((i) => i.trashed && (!q || i.name.toLowerCase().includes(q)));
    }

    const active = all.filter((i) => !i.trashed);
    if (q) {
      return active.filter((i) => i.name.toLowerCase().includes(q));
    }
    if (navSection === "starred") {
      return active.filter((i) => i.starred);
    }
    if (navSection === "shared") {
      return active.filter((i) => i.shared);
    }
    if (navSection === "home" || navSection === "files") {
      return active.filter((i) => i.parentId === currentFolderId);
    }
    return [];
  }

  function render() {
    const session = loadSession();
    const spState = loadStudioState();
    const activeEv = getActiveStudioEvent(spState);
    if (session) {
      const initials = (session.name || "U").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
      document.getElementById("dbx-user-avatar").textContent = initials;
      document.getElementById("dbx-user-name").textContent = session.name || "Studio User";
    } else if (activeEv) {
      const initials = (activeEv.clientName || "C").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
      document.getElementById("dbx-user-avatar").textContent = initials;
      document.getElementById("dbx-user-name").textContent = activeEv.clientName || "Client";
    }

    // Show Client Bar when inside a synced StudioPro event folder
    const clientBar = document.getElementById("dbx-client-bar");
    const isStudioFolder = currentFolderId.startsWith("sp-");
    const folderEv = isStudioFolder && spState ? (spState.events || []).find((e) => `sp-${e.id}` === currentFolderId) : activeEv;
    if (clientBar) {
      const showBar = Boolean(isStudioFolder && folderEv);
      clientBar.classList.toggle("hidden", !showBar);
      if (showBar) {
        const photos = (folderEv.aiCuratedPhotos && folderEv.aiCuratedPhotos.length ? folderEv.aiCuratedPhotos : folderEv.photos || []).filter((p) => p.status !== "deleted");
        const selCount = photos.filter((p) => p.selectedByClient).length;
        const app = folderEv.approvals || {};
        const isDone = app.client && app.employee && app.owner;
        document.getElementById("dbx-client-bar-title").textContent = folderEv.title;
        document.getElementById("dbx-client-bar-meta").textContent = isDone
          ? "✓ Album Finished (3-Way Approved)"
          : app.client
            ? "Client Approved ✓ · Waiting Staff/Owner"
            : folderEv.selectionSubmitted
              ? "Selection Sent to Editor"
              : "Pick photos & confirm or draw feedback";
        document.getElementById("dbx-client-sel-count").textContent = selCount;
        document.getElementById("dbx-fb-count").textContent = (folderEv.chatMessages || []).length;
      }
    }

    const data = loadData();
    document.querySelectorAll("#dbx-nav button").forEach((b) => {
      b.classList.toggle("active", b.dataset.nav === navSection);
    });

    // Breadcrumbs
    const crumbsEl = document.getElementById("dbx-breadcrumbs");
    if (navSection === "home" || navSection === "files") {
      const trail = getBreadcrumbs(data.items, currentFolderId);
      crumbsEl.innerHTML = trail
        .map((c, idx) => `${idx > 0 ? '<span style="color:#b8b2aa;">/</span>' : ""}<button type="button" class="dbx-crumb ${idx === trail.length - 1 ? "current" : ""}" data-crumb-id="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`)
        .join("");
    } else {
      const titles = { starred: "Starred", shared: "Shared", requests: "File Requests", trash: "Deleted Files" };
      crumbsEl.innerHTML = `<span class="dbx-crumb current">${titles[navSection] || "Drive"}</span>`;
    }

    // Suggested section on Home at root
    const sugWrap = document.getElementById("dbx-suggested-wrap");
    const sugGrid = document.getElementById("dbx-suggested-grid");
    const showSuggested = navSection === "home" && currentFolderId === "root" && !(document.getElementById("dbx-search")?.value || "").trim();
    sugWrap.classList.toggle("hidden", !showSuggested);
    if (showSuggested) {
      const top = data.items.filter((i) => !i.trashed).slice(0, 4);
      sugGrid.innerHTML = top
        .map((item) => `
          <div class="dbx-suggest-card" data-open-item="${escapeHtml(item.id)}">
            <div>${item.type === "folder" ? "📁" : item.type === "pdf" ? "📄" : "🖼"}</div>
            <b>${escapeHtml(item.name)}</b>
            <small>${escapeHtml(item.modified)} · ${escapeHtml(item.size)}</small>
          </div>
        `)
        .join("");
    }

    const browserEl = document.getElementById("dbx-browser");
    const titleEl = document.getElementById("dbx-browser-title");

    if (navSection === "requests") {
      titleEl.textContent = `File Requests (${data.requests.length})`;
      browserEl.innerHTML = `
        <table class="dbx-table">
          <thead><tr><th>REQUEST TITLE</th><th>CREATED</th><th>UPLOADS</th><th>LINK</th></tr></thead>
          <tbody>
            ${data.requests.map((r) => `
              <tr>
                <td><b>${escapeHtml(r.title)}</b></td>
                <td>${escapeHtml(r.createdAt)}</td>
                <td>${r.uploads} file(s)</td>
                <td><span style="color:var(--dbx-blue);font-size:12px;">${escapeHtml(r.link)}</span></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      `;
      return;
    }

    const items = getVisibleItems(data);
    titleEl.textContent = `${navSection === "trash" ? "Deleted Files" : "Files & Folders"} (${items.length})`;

    if (!items.length) {
      browserEl.innerHTML = `<div style="padding:36px;text-align:center;color:var(--dbx-muted);border:1px dashed var(--dbx-line);border-radius:12px;">No items here yet. Upload files or create a folder above.</div>`;
      return;
    }

    if (viewMode === "grid") {
      browserEl.innerHTML = `
        <div class="dbx-grid-view">
          ${items.map((item) => `
            <div class="dbx-grid-card" data-open-item="${escapeHtml(item.id)}">
              <div class="dbx-grid-thumb">
                ${item.src ? `<img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.name)}" />` : item.type === "folder" ? "📁" : item.type === "pdf" ? "📄" : "📎"}
              </div>
              <b style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(item.name)}</b>
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <small style="color:var(--dbx-muted);font-size:11.5px;">${escapeHtml(item.size)}</small>
                <div class="dbx-row-actions">
                  ${item.studioPhotoId ? `<button type="button" class="dbx-btn light sm" data-client-mark="${escapeHtml(item.studioPhotoId)}">${item.selectedByClient ? "♥ Marked" : "♡ Mark"}</button>` : ""}
                  ${item.studioPhotoId ? `<button type="button" class="dbx-btn light sm" data-client-draw="${escapeHtml(item.studioPhotoId)}">✎ Draw &amp; Note</button>` : ""}
                  ${!item.trashed ? `<button type="button" class="dbx-icon-btn ${item.starred ? "starred" : ""}" data-star-id="${escapeHtml(item.id)}" title="Star">★</button>` : ""}
                  ${!item.trashed ? `<button type="button" class="dbx-icon-btn" data-share-id="${escapeHtml(item.id)}" title="Share">↗</button>` : ""}
                </div>
              </div>
            </div>
          `).join("")}
        </div>
      `;
      return;
    }

    browserEl.innerHTML = `
      <table class="dbx-table">
        <thead>
          <tr><th>NAME</th><th>MODIFIED</th><th>SIZE</th><th>SHARING</th><th>ACTIONS</th></tr>
        </thead>
        <tbody>
          ${items.map((item) => `
            <tr>
              <td>
                <div class="dbx-file-cell" data-open-item="${escapeHtml(item.id)}">
                  <div class="dbx-file-ico ${item.type === "folder" ? "folder" : ""}">${item.src ? `<img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.name)}" />` : item.type === "folder" ? "📁" : item.type === "pdf" ? "📄" : "🖼"}</div>
                  <div>
                    <b>${escapeHtml(item.name)}</b>
                    <div style="font-size:11px;color:var(--dbx-muted);">${escapeHtml(item.owner || "Studio")}</div>
                  </div>
                </div>
              </td>
              <td>${escapeHtml(item.modified)}</td>
              <td>${escapeHtml(item.size)}</td>
              <td>${item.shared ? '<span style="color:var(--dbx-blue);font-weight:600;">Shared link</span>' : '<span style="color:var(--dbx-muted);">Only you</span>'}</td>
              <td>
                <div class="dbx-row-actions">
                  ${!item.trashed ? `
                    ${item.studioPhotoId ? `<button type="button" class="dbx-btn light sm" data-client-mark="${escapeHtml(item.studioPhotoId)}">${item.selectedByClient ? "♥ Marked" : "♡ Mark"}</button>` : ""}
                    ${item.studioPhotoId ? `<button type="button" class="dbx-btn light sm" data-client-draw="${escapeHtml(item.studioPhotoId)}">✎ Draw</button>` : ""}
                    <button type="button" class="dbx-icon-btn ${item.starred ? "starred" : ""}" data-star-id="${escapeHtml(item.id)}" title="Star">★</button>
                    <button type="button" class="dbx-icon-btn" data-share-id="${escapeHtml(item.id)}" title="Share">↗</button>
                    <button type="button" class="dbx-icon-btn" data-trash-id="${escapeHtml(item.id)}" title="Delete">🗑</button>
                  ` : `
                    <button type="button" class="dbx-btn light sm" data-restore-id="${escapeHtml(item.id)}">Restore</button>
                    <button type="button" class="dbx-btn light sm" data-purge-id="${escapeHtml(item.id)}">Delete forever</button>
                  `}
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }

  let dbxLightboxState = { list: [], idx: 0 };

  function renderDbxLightbox() {
    const lb = document.getElementById("dbxLightbox");
    if (!lb || !dbxLightboxState.list.length) return;
    const item = dbxLightboxState.list[dbxLightboxState.idx];
    document.getElementById("dbx-lb-img").src = item.src || "";
    document.getElementById("dbx-lb-title").textContent = item.name || "Photo";
    document.getElementById("dbx-lb-counter").textContent = `${dbxLightboxState.idx + 1} / ${dbxLightboxState.list.length}`;
    const showNav = dbxLightboxState.list.length > 1;
    document.getElementById("dbx-lb-prev")?.classList.toggle("hidden", !showNav);
    document.getElementById("dbx-lb-next")?.classList.toggle("hidden", !showNav);
  }

  function openDbxLightbox(list, idx) {
    dbxLightboxState = { list: (list || []).filter((x) => x.src), idx: 0 };
    const target = list && list[idx];
    const foundIdx = target ? dbxLightboxState.list.findIndex((x) => x.id === target.id) : 0;
    dbxLightboxState.idx = foundIdx >= 0 ? foundIdx : 0;
    if (!dbxLightboxState.list.length) return;
    renderDbxLightbox();
    document.getElementById("dbxLightbox")?.classList.remove("hidden");
  }

  function stepDbxLightbox(delta) {
    if (dbxLightboxState.list.length <= 1) return;
    dbxLightboxState.idx = (dbxLightboxState.idx + delta + dbxLightboxState.list.length) % dbxLightboxState.list.length;
    renderDbxLightbox();
  }

  function openPreviewDrawer(item, itemList) {
    const list = Array.isArray(itemList) && itemList.length ? itemList : getVisibleItems(loadData()).filter((x) => x.type !== "folder");
    const idx = Math.max(0, list.findIndex((x) => x.id === item.id));
    document.getElementById("dbx-prev-title").textContent = item.name;
    document.getElementById("dbx-prev-meta").textContent = `${item.size} · Modified ${item.modified}`;
    document.getElementById("dbx-prev-body").innerHTML = `
      ${item.src ? `
        <div class="dbx-prev-stage">
          ${list.length > 1 ? `<button type="button" class="dbx-prev-nav prev" id="dbx-prev-arrow-prev" aria-label="Previous file">‹</button>` : ""}
          <div class="dbx-prev-frame">
            <img class="dbx-prev-img" id="dbx-prev-img-btn" src="${escapeHtml(item.src)}" alt="${escapeHtml(item.name)}" title="Click for full-screen view" />
            ${list.length > 1 ? `<span class="dbx-prev-count">${idx + 1} / ${list.length}</span>` : ""}
          </div>
          ${list.length > 1 ? `<button type="button" class="dbx-prev-nav next" id="dbx-prev-arrow-next" aria-label="Next file">›</button>` : ""}
        </div>
      ` : `<div style="padding:36px;text-align:center;background:var(--dbx-bg);border-radius:10px;font-size:36px;">${item.type === "pdf" ? "📄" : "📎"}</div>`}
      <div style="background:var(--dbx-bg);border:1px solid var(--dbx-line);border-radius:10px;padding:12px;font-size:13px;">
        <div><b>Owner:</b> ${escapeHtml(item.owner || "Vikram Rao")}</div>
        <div style="margin-top:4px;"><b>Sharing:</b> ${item.shared ? "Shared link active" : "Private"}</div>
        <div style="margin-top:4px;"><b>Version:</b> v1 (Current)</div>
      </div>
      <div style="display:flex;gap:8px;">
        ${item.src ? `<a class="dbx-btn sm" href="${escapeHtml(item.src)}" download="${escapeHtml(item.name)}" style="text-decoration:none;">⬇ Download</a>` : ""}
        <button type="button" class="dbx-btn light sm" data-share-id="${escapeHtml(item.id)}">↗ Share</button>
      </div>
    `;
    const drawer = document.getElementById("dbxPreviewDrawer");
    drawer.classList.add("show");
    drawer._step = (delta) => {
      if (list.length <= 1) return;
      const nextIdx = (idx + delta + list.length) % list.length;
      openPreviewDrawer(list[nextIdx], list);
    };
    document.getElementById("dbx-prev-arrow-prev")?.addEventListener("click", () => drawer._step(-1));
    document.getElementById("dbx-prev-arrow-next")?.addEventListener("click", () => drawer._step(1));
    document.getElementById("dbx-prev-img-btn")?.addEventListener("click", () => openDbxLightbox(list, idx));
  }

  function handleFilesUpload(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const data = loadData();
    const session = loadSession();
    const ownerName = (session && session.name) || "Vikram Rao";

    Promise.all(
      files.map(
        (file) =>
          new Promise((resolve) => {
            const isImg = file.type && file.type.startsWith("image/");
            const isPdf = file.name.toLowerCase().endsWith(".pdf");
            const baseItem = {
              id: "i-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
              parentId: currentFolderId,
              type: isImg ? "image" : isPdf ? "pdf" : "file",
              name: file.name,
              size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
              modified: "Just now",
              starred: false,
              shared: false,
              trashed: false,
              owner: ownerName
            };
            if (isImg) {
              const r = new FileReader();
              r.onload = () => resolve({ ...baseItem, src: r.result });
              r.readAsDataURL(file);
            } else {
              resolve(baseItem);
            }
          })
      )
    ).then((uploaded) => {
      data.items.unshift(...uploaded);
      saveData(data);
      render();
      showToast(`Uploaded ${uploaded.length} file(s).`);
    });
  }

  function init() {
    document.getElementById("dbx-nav").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-nav]");
      if (!btn) return;
      navSection = btn.dataset.nav;
      if (navSection === "files" || navSection === "home") currentFolderId = "root";
      render();
    });

    document.getElementById("dbx-breadcrumbs").addEventListener("click", (e) => {
      const crumb = e.target.closest("[data-crumb-id]");
      if (!crumb) return;
      currentFolderId = crumb.dataset.crumbId;
      render();
    });

    document.getElementById("dbx-search").addEventListener("input", render);

    document.getElementById("dbx-view-toggle").addEventListener("click", (e) => {
      viewMode = viewMode === "list" ? "grid" : "list";
      e.target.textContent = viewMode === "list" ? "▦ Grid" : "☰ List";
      render();
    });

    document.getElementById("dbx-signout-btn").addEventListener("click", () => {
      try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
      window.location.href = "drive-login.html";
    });

    document.getElementById("dbx-upload-input")?.addEventListener("change", (e) => {
      handleFilesUpload(e.target.files);
      e.target.value = "";
    });

    document.getElementById("dbx-new-folder-btn").addEventListener("click", () => {
      document.getElementById("dbx-folder-name-input").value = "";
      document.getElementById("dbxFolderModal").classList.add("show");
    });

    document.getElementById("dbx-create-folder-confirm").addEventListener("click", () => {
      const name = document.getElementById("dbx-folder-name-input").value.trim();
      if (!name) return;
      const data = loadData();
      const session = loadSession();
      data.items.unshift({
        id: "f-" + Date.now(),
        parentId: currentFolderId,
        type: "folder",
        name,
        size: "—",
        modified: "Just now",
        starred: false,
        shared: false,
        trashed: false,
        owner: (session && session.name) || "Vikram Rao"
      });
      saveData(data);
      document.getElementById("dbxFolderModal").classList.remove("show");
      render();
      showToast(`Created folder "${name}".`);
    });

    document.getElementById("dbx-new-request-btn").addEventListener("click", () => {
      document.getElementById("dbx-req-title").value = "";
      document.getElementById("dbxRequestModal").classList.add("show");
    });

    document.getElementById("dbx-create-req-confirm").addEventListener("click", () => {
      const title = document.getElementById("dbx-req-title").value.trim();
      if (!title) return;
      const data = loadData();
      data.requests.unshift({
        id: "req-" + Date.now(),
        title,
        createdAt: "Just now",
        uploads: 0,
        link: `https://studiodrive.app/req/${Math.random().toString(36).slice(2, 7)}`
      });
      saveData(data);
      document.getElementById("dbxRequestModal").classList.remove("show");
      navSection = "requests";
      render();
      showToast("File request created.");
    });

    const handleActionClick = (e) => {
      const markBtn = e.target.closest("[data-client-mark]");
      if (markBtn) {
        const sp = loadStudioState();
        const evObj = getActiveStudioEvent(sp) || (sp && (sp.events || []).find((x) => `sp-${x.id}` === currentFolderId));
        if (evObj) {
          const pid = markBtn.dataset.clientMark;
          const pCur = (evObj.aiCuratedPhotos || []).find((x) => x.id === pid);
          const pRaw = (evObj.photos || []).find((x) => x.id === pid);
          const nextVal = !(pCur ? pCur.selectedByClient : pRaw && pRaw.selectedByClient);
          if (pCur) pCur.selectedByClient = nextVal;
          if (pRaw) pRaw.selectedByClient = nextVal;
          saveStudioState(sp);
          syncStudioEventIntoDrive(evObj);
          render();
        }
        return;
      }
      const drawBtn = e.target.closest("[data-client-draw]");
      if (drawBtn) {
        openAnnotateModal(drawBtn.dataset.clientDraw);
        return;
      }
      const data = loadData();
      const starBtn = e.target.closest("[data-star-id]");
      if (starBtn) {
        const item = data.items.find((x) => x.id === starBtn.dataset.starId);
        if (item) { item.starred = !item.starred; saveData(data); render(); }
        return;
      }
      const shareBtn = e.target.closest("[data-share-id]");
      if (shareBtn) {
        const item = data.items.find((x) => x.id === shareBtn.dataset.shareId);
        if (item) {
          sharingItemId = item.id;
          document.getElementById("dbx-share-item-name").textContent = item.name;
          document.getElementById("dbx-share-url").value = `https://studiodrive.app/s/${item.id}`;
          document.getElementById("dbxShareModal").classList.add("show");
        }
        return;
      }
      const trashBtn = e.target.closest("[data-trash-id]");
      if (trashBtn) {
        const item = data.items.find((x) => x.id === trashBtn.dataset.trashId);
        if (item) { item.trashed = true; saveData(data); render(); showToast(`Moved "${item.name}" to Deleted Files.`); }
        return;
      }
      const restoreBtn = e.target.closest("[data-restore-id]");
      if (restoreBtn) {
        const item = data.items.find((x) => x.id === restoreBtn.dataset.restoreId);
        if (item) { item.trashed = false; saveData(data); render(); showToast(`Restored "${item.name}".`); }
        return;
      }
      const purgeBtn = e.target.closest("[data-purge-id]");
      if (purgeBtn) {
        data.items = data.items.filter((x) => x.id !== purgeBtn.dataset.purgeId);
        saveData(data); render(); showToast("Permanently deleted.");
        return;
      }
      const openEl = e.target.closest("[data-open-item]");
      if (openEl) {
        const item = data.items.find((x) => x.id === openEl.dataset.openItem);
        if (!item) return;
        if (item.type === "folder") {
          navSection = "files";
          currentFolderId = item.id;
          render();
        } else {
          openPreviewDrawer(item);
        }
      }
    };

    document.getElementById("dbx-browser").addEventListener("click", handleActionClick);
    document.getElementById("dbx-suggested-grid").addEventListener("click", handleActionClick);
    document.getElementById("dbx-prev-body").addEventListener("click", handleActionClick);

    document.getElementById("dbx-copy-share-btn").addEventListener("click", () => {
      const data = loadData();
      const item = data.items.find((x) => x.id === sharingItemId);
      if (item) { item.shared = true; saveData(data); render(); }
      const url = document.getElementById("dbx-share-url").value;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).catch(() => {});
      document.getElementById("dbxShareModal").classList.remove("show");
      showToast("Share link copied & enabled.");
    });

    document.querySelectorAll("[data-close-dbx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.closeDbx)?.classList.remove("show");
      });
    });

    document.getElementById("dbx-lb-close")?.addEventListener("click", () => {
      document.getElementById("dbxLightbox")?.classList.add("hidden");
    });
    document.getElementById("dbx-lb-prev")?.addEventListener("click", () => stepDbxLightbox(-1));
    document.getElementById("dbx-lb-next")?.addEventListener("click", () => stepDbxLightbox(1));
    document.getElementById("dbxLightbox")?.addEventListener("click", (e) => {
      if (e.target === e.currentTarget || e.target.classList.contains("dbx-lb-stage")) {
        e.currentTarget.classList.add("hidden");
      }
    });
    document.addEventListener("keydown", (e) => {
      const lb = document.getElementById("dbxLightbox");
      if (lb && !lb.classList.contains("hidden")) {
        if (e.key === "Escape") { lb.classList.add("hidden"); return; }
        if (e.key === "ArrowLeft") { e.preventDefault(); stepDbxLightbox(-1); return; }
        if (e.key === "ArrowRight") { e.preventDefault(); stepDbxLightbox(1); return; }
      }
      const prevDrawer = document.getElementById("dbxPreviewDrawer");
      if (prevDrawer && prevDrawer.classList.contains("show") && typeof prevDrawer._step === "function") {
        if (e.key === "ArrowLeft") { e.preventDefault(); prevDrawer._step(-1); }
        else if (e.key === "ArrowRight") { e.preventDefault(); prevDrawer._step(1); }
      }
    });

    // --- StudioPro Client Link Security Gate, Draw & Feedback Sync ---
    function renderFeedbackDrawer() {
      const sp = loadStudioState();
      const evObj = getActiveStudioEvent(sp) || (sp && (sp.events || []).find((x) => `sp-${x.id}` === currentFolderId));
      const list = document.getElementById("dbx-fb-list");
      if (!list) return;
      const msgs = (evObj && evObj.chatMessages) || [];
      list.innerHTML = msgs.length
        ? msgs
            .map((m) => `
              <div class="dbx-fb-card ${m.senderRole === "client" ? "client" : ""}">
                <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px;">
                  <b>${escapeHtml(m.senderName)}</b>
                  <span style="color:var(--dbx-muted);">${escapeHtml(m.timestamp || "")}</span>
                </div>
                ${m.photoTitle ? `<div style="font-size:11px;font-weight:600;color:var(--dbx-blue);margin-bottom:4px;">Edit: ${escapeHtml(m.photoTitle)}</div>` : ""}
                ${m.drawingDataUrl ? `<img class="dbx-fb-drawing" src="${escapeHtml(m.drawingDataUrl)}" alt="Markup drawing" />` : ""}
                <p style="font-size:13px;">${escapeHtml(m.text)}</p>
                ${m.audioUrl ? `<audio controls src="${escapeHtml(m.audioUrl)}"></audio>` : ""}
              </div>
            `)
            .join("")
        : '<div style="color:var(--dbx-muted);padding:16px 0;text-align:center;">No feedback yet. Draw on a photo or send a message below.</div>';
    }

    function openAnnotateModal(photoId) {
      const sp = loadStudioState();
      const evObj = getActiveStudioEvent(sp) || (sp && (sp.events || []).find((x) => `sp-${x.id}` === currentFolderId));
      const photos = (evObj && (evObj.aiCuratedPhotos?.length ? evObj.aiCuratedPhotos : evObj.photos)) || [];
      const photo = photos.find((p) => p.id === photoId);
      if (!photo) return;
      activeAnnotatePhotoId = photo.id;
      hasDrawn = false;
      drawHistory = [];
      pendingAnnVoiceUrl = "";
      document.getElementById("dbx-ann-title").textContent = `Draw & Note: ${photo.title || "Photo"}`;
      document.getElementById("dbx-ann-comment").value = "";
      document.getElementById("dbx-ann-voice-preview").innerHTML = "";
      const canvas = document.getElementById("dbx-draw-canvas");
      const ctx = canvas.getContext("2d");
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        drawHistory = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
      };
      img.src = photo.src || photo.dataUrl;
      document.getElementById("dbxAnnotateModal").classList.add("show");
    }

    // Canvas drawing handlers
    const canvas = document.getElementById("dbx-draw-canvas");
    if (canvas) {
      const ctx = canvas.getContext("2d");
      const getPos = (e) => {
        const rect = canvas.getBoundingClientRect();
        const pt = e.touches ? e.touches[0] : e;
        return { x: ((pt.clientX - rect.left) / rect.width) * canvas.width, y: ((pt.clientY - rect.top) / rect.height) * canvas.height };
      };
      const start = (e) => {
        isDrawing = true; hasDrawn = true;
        const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.strokeStyle = brushColor; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
      };
      const move = (e) => { if (!isDrawing) return; const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); };
      const end = () => { if (!isDrawing) return; isDrawing = false; drawHistory.push(ctx.getImageData(0, 0, canvas.width, canvas.height)); };
      canvas.addEventListener("mousedown", start);
      canvas.addEventListener("mousemove", move);
      window.addEventListener("mouseup", end);
      canvas.addEventListener("touchstart", (e) => { e.preventDefault(); start(e); }, { passive: false });
      canvas.addEventListener("touchmove", (e) => { e.preventDefault(); move(e); }, { passive: false });
      canvas.addEventListener("touchend", end);
    }

    document.querySelectorAll("[data-dbx-color]").forEach((dot) => {
      dot.addEventListener("click", () => {
        brushColor = dot.dataset.dbxColor;
        document.querySelectorAll("[data-dbx-color]").forEach((d) => d.classList.toggle("active", d === dot));
      });
    });
    document.getElementById("dbx-undo-draw")?.addEventListener("click", () => {
      if (canvas && drawHistory.length > 1) {
        drawHistory.pop();
        canvas.getContext("2d").putImageData(drawHistory[drawHistory.length - 1], 0, 0);
      }
    });
    document.getElementById("dbx-clear-draw")?.addEventListener("click", () => {
      if (canvas && drawHistory.length > 0) {
        drawHistory = [drawHistory[0]];
        canvas.getContext("2d").putImageData(drawHistory[0], 0, 0);
        hasDrawn = false;
      }
    });

    // Annotate Voice Note
    let annRec = false, annTimer = null, annSec = 0;
    document.getElementById("dbx-ann-voice-btn")?.addEventListener("click", () => {
      const btn = document.getElementById("dbx-ann-voice-btn");
      const timer = document.getElementById("dbx-ann-voice-timer");
      if (annRec) {
        annRec = false; clearInterval(annTimer);
        btn.classList.remove("rec-active"); btn.textContent = "🎙 Record Voice";
        timer.classList.add("hidden");
        pendingAnnVoiceUrl = createSampleWavUrl(440, Math.max(0.7, Math.min(1.5, annSec || 0.8)));
        document.getElementById("dbx-ann-voice-preview").innerHTML = `<audio controls src="${pendingAnnVoiceUrl}" style="width:100%;height:32px;margin-top:6px;"></audio>`;
      } else {
        annRec = true; annSec = 0;
        btn.classList.add("rec-active"); btn.textContent = "■ Stop";
        timer.textContent = "0:00"; timer.classList.remove("hidden");
        annTimer = setInterval(() => { annSec += 1; timer.textContent = `0:${String(annSec).padStart(2, "0")}`; }, 1000);
      }
    });

    document.getElementById("dbx-ann-send-btn")?.addEventListener("click", () => {
      const sp = loadStudioState();
      const evObj = getActiveStudioEvent(sp) || (sp && (sp.events || []).find((x) => `sp-${x.id}` === currentFolderId));
      if (!evObj) return;
      const photos = evObj.aiCuratedPhotos?.length ? evObj.aiCuratedPhotos : evObj.photos || [];
      const photo = photos.find((p) => p.id === activeAnnotatePhotoId);
      const comment = (document.getElementById("dbx-ann-comment").value || "").trim();
      if (!comment && !hasDrawn && !pendingAnnVoiceUrl) {
        showToast("Draw an issue, write a comment, or record a voice note.");
        return;
      }
      const drawingDataUrl = hasDrawn && canvas ? canvas.toDataURL("image/png") : "";
      evObj.chatMessages = evObj.chatMessages || [];
      evObj.chatMessages.push({
        id: "dbxmsg-" + Date.now(),
        senderRole: "client",
        senderName: `${evObj.clientName || "Client"} (StudioDrive)`,
        photoId: photo ? photo.id : "",
        photoTitle: photo ? photo.title : "",
        text: comment || (hasDrawn ? "Marked edit on photo" : "Voice note"),
        drawingDataUrl,
        audioUrl: pendingAnnVoiceUrl,
        timestamp: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      });
      evObj.driveStage = "revision_requested";
      saveStudioState(sp);
      document.getElementById("dbxAnnotateModal").classList.remove("show");
      render();
      showToast("Feedback (drawing, comment & voice) sent to StudioPro editor!");
    });

    // Client Bar actions
    document.getElementById("dbx-client-select-all")?.addEventListener("click", () => {
      const sp = loadStudioState();
      const evObj = getActiveStudioEvent(sp) || (sp && (sp.events || []).find((x) => `sp-${x.id}` === currentFolderId));
      if (!evObj) return;
      (evObj.aiCuratedPhotos || []).forEach((p) => { p.selectedByClient = true; });
      (evObj.photos || []).forEach((p) => { p.selectedByClient = true; });
      saveStudioState(sp);
      syncStudioEventIntoDrive(evObj);
      render();
    });
    document.getElementById("dbx-client-clear")?.addEventListener("click", () => {
      const sp = loadStudioState();
      const evObj = getActiveStudioEvent(sp) || (sp && (sp.events || []).find((x) => `sp-${x.id}` === currentFolderId));
      if (!evObj) return;
      (evObj.aiCuratedPhotos || []).forEach((p) => { p.selectedByClient = false; });
      (evObj.photos || []).forEach((p) => { p.selectedByClient = false; });
      saveStudioState(sp);
      syncStudioEventIntoDrive(evObj);
      render();
    });
    document.getElementById("dbx-client-confirm")?.addEventListener("click", () => {
      const sp = loadStudioState();
      const evObj = getActiveStudioEvent(sp) || (sp && (sp.events || []).find((x) => `sp-${x.id}` === currentFolderId));
      if (!evObj) return;
      evObj.selectionSubmitted = true;
      evObj.driveStage = "editing_in_progress";
      saveStudioState(sp);
      render();
      showToast("Confirmed photo selection & notified StudioPro editor!");
    });
    document.getElementById("dbx-client-approve")?.addEventListener("click", () => {
      const sp = loadStudioState();
      const evObj = getActiveStudioEvent(sp) || (sp && (sp.events || []).find((x) => `sp-${x.id}` === currentFolderId));
      if (!evObj) return;
      evObj.approvals = evObj.approvals || { client: false, employee: false, owner: false };
      evObj.approvals.client = true;
      if (evObj.approvals.client && evObj.approvals.employee && evObj.approvals.owner) {
        evObj.driveStage = "finished";
      }
      saveStudioState(sp);
      render();
      showToast("Client Final Approval saved!");
    });
    document.getElementById("dbx-open-feedback-btn")?.addEventListener("click", () => {
      renderFeedbackDrawer();
      document.getElementById("dbxFeedbackDrawer").classList.add("show");
    });

    // Direct Feedback Drawer message & voice
    const sendFbMsg = (textOverride = null, audioUrl = "") => {
      const input = document.getElementById("dbx-fb-msg-input");
      const text = textOverride !== null ? textOverride : (input?.value || "").trim();
      if (!text && !audioUrl) return;
      const sp = loadStudioState();
      const evObj = getActiveStudioEvent(sp) || (sp && (sp.events || []).find((x) => `sp-${x.id}` === currentFolderId));
      if (!evObj) return;
      evObj.chatMessages = evObj.chatMessages || [];
      evObj.chatMessages.push({
        id: "dbxmsg-" + Date.now(),
        senderRole: "client",
        senderName: `${evObj.clientName || "Client"} (StudioDrive)`,
        photoId: "",
        photoTitle: "",
        text: text || "Voice message",
        drawingDataUrl: "",
        audioUrl,
        timestamp: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      });
      if (input && textOverride === null) input.value = "";
      saveStudioState(sp);
      renderFeedbackDrawer();
      render();
    };
    document.getElementById("dbx-fb-send-btn")?.addEventListener("click", () => sendFbMsg());
    document.getElementById("dbx-fb-msg-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); sendFbMsg(); }
    });
    let fbRec = false, fbTimer = null, fbSec = 0;
    document.getElementById("dbx-fb-voice-btn")?.addEventListener("click", () => {
      const btn = document.getElementById("dbx-fb-voice-btn");
      const timer = document.getElementById("dbx-fb-voice-timer");
      if (fbRec) {
        fbRec = false; clearInterval(fbTimer);
        btn.classList.remove("rec-active"); btn.textContent = "🎙";
        timer.classList.add("hidden");
        sendFbMsg(`Voice Note (${fbSec || 1}s)`, createSampleWavUrl(440, Math.max(0.7, Math.min(1.5, fbSec || 0.8))));
      } else {
        fbRec = true; fbSec = 0;
        btn.classList.add("rec-active"); btn.textContent = "■";
        timer.textContent = "0:00"; timer.classList.remove("hidden");
        fbTimer = setInterval(() => { fbSec += 1; timer.textContent = `0:${String(fbSec).padStart(2, "0")}`; }, 1000);
      }
    });

    // Security Gate on ?event= links
    const urlParams = new URLSearchParams(window.location.search || "");
    if (urlParams.has("event")) {
      const sp = loadStudioState();
      const evObj = getActiveStudioEvent(sp);
      activeStudioEventId = urlParams.get("event");
      const storeCode = urlParams.get("store") || (sp && sp.owner && sp.owner.studioCode) || "OLV-01";
      let decodedK = "";
      try { const rk = urlParams.get("k"); if (rk && typeof atob === "function") decodedK = atob(rk); } catch (_) {}
      const validTokens = Array.from(new Set([evObj && evObj.clientDriveToken, evObj && evObj.privateToken, decodedK, !evObj ? "prv_m8k29a" : ""].filter(Boolean)));
      const verifyKey = `studiodrive_verified_${activeStudioEventId}`;

      const unlock = () => {
        document.getElementById("dbx-app-shell")?.classList.remove("locked");
        document.getElementById("dbxAuthModal")?.classList.remove("show");
        if (evObj) {
          syncStudioEventIntoDrive(evObj);
          navSection = "files";
          currentFolderId = `sp-${evObj.id}`;
        }
        render();
      };

      let verified = false;
      try { const sTok = sessionStorage.getItem(verifyKey); verified = Boolean(sTok && validTokens.includes(sTok)); } catch (_) {}

      if (verified) {
        unlock();
      } else {
        document.getElementById("dbx-app-shell")?.classList.add("locked");
        document.getElementById("dbx-auth-studio-name").textContent = (sp && sp.owner && sp.owner.studioName) || "Olive Studio";
        document.getElementById("dbx-auth-store-code").textContent = storeCode;
        document.getElementById("dbx-auth-folder-title").textContent = (evObj && evObj.title) || "Client Album";
        document.getElementById("dbxAuthModal")?.classList.add("show");
      }

      const verifyAction = () => {
        const entered = (document.getElementById("dbx-auth-token-input")?.value || "").trim();
        const err = document.getElementById("dbx-auth-err");
        if (!entered || !validTokens.includes(entered)) {
          if (err) { err.textContent = "Invalid access token. Please enter the token shared by your studio."; err.classList.remove("hidden"); }
          return;
        }
        if (err) err.classList.add("hidden");
        try { sessionStorage.setItem(verifyKey, entered); } catch (_) {}
        unlock();
        showToast("Token verified! Client folder unlocked.");
      };
      document.getElementById("dbx-auth-verify-btn")?.addEventListener("click", verifyAction);
      document.getElementById("dbx-auth-token-input")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); verifyAction(); }
      });
    } else {
      render();
    }

    window.addEventListener("storage", (e) => {
      if (e.key === STUDIOPRO_KEY) {
        const sp = loadStudioState();
        const evObj = getActiveStudioEvent(sp);
        if (evObj) syncStudioEventIntoDrive(evObj);
        render();
        if (document.getElementById("dbxFeedbackDrawer")?.classList.contains("show")) renderFeedbackDrawer();
      }
    });
  }

  init();
})();

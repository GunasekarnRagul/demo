(() => {
  "use strict";

  const STORAGE_KEY = "studiopro_state_v3";
  const VALID_PAGES = ["dashboard", "events", "staff", "gallery", "approval", "drive", "reports"];
  const PAGE_TITLES = {
    dashboard: "Overview",
    events: "Events & Bookings",
    staff: "Staff & Roles",
    gallery: "Studio Gallery",
    approval: "Final Approval",
    drive: "Client Cloud Drive",
    reports: "Reports & Snapshots"
  };

  const activeSession = window.StudioAuth ? window.StudioAuth.requireAuth() : null;
  if (window.StudioAuth && !activeSession) return;

  /* ---------------------------------------------------------
     Offline Sample Media Helpers
  --------------------------------------------------------- */
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initials(name) {
    return String(name || "SP")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("") || "SP";
  }

  function buildPhotoArtSvg({ title, c1, c2, motif, blurry = false, tilted = false, tint = "" }) {
    const blurAttr = blurry ? 'filter="url(#softBlur)"' : "";
    const tiltTransform = tilted ? 'transform="rotate(-4 200 150)"' : "";
    const tintOverlay = tint ? `<rect width="400" height="300" fill="${tint}" opacity="0.28"/>` : "";

    let scene = "";
    if (motif === "couple") {
      scene = `
        <circle cx="165" cy="115" r="28" fill="#fff8ec" opacity="0.9"/>
        <circle cx="235" cy="122" r="26" fill="#f7eedc" opacity="0.9"/>
        <path d="M120 265 C120 190, 210 190, 210 265 Z" fill="#202522" opacity="0.82"/>
        <path d="M190 265 C190 195, 285 195, 285 265 Z" fill="#5b7c65" opacity="0.88"/>
      `;
    } else if (motif === "rings") {
      scene = `
        <circle cx="172" cy="155" r="46" fill="none" stroke="#fef08a" stroke-width="10"/>
        <circle cx="228" cy="155" r="46" fill="none" stroke="#f3b84b" stroke-width="10"/>
        <polygon points="228,95 240,110 228,125 216,110" fill="#ffffff" opacity="0.95"/>
      `;
    } else if (motif === "stage") {
      scene = `
        <rect x="60" y="70" width="280" height="175" rx="14" fill="rgba(255,255,255,0.16)"/>
        <circle cx="120" cy="110" r="14" fill="#fde68a"/>
        <circle cx="200" cy="98" r="16" fill="#fef3c7"/>
        <circle cx="280" cy="110" r="14" fill="#fde68a"/>
        <rect x="135" y="160" width="130" height="85" rx="8" fill="rgba(255,255,255,0.28)"/>
      `;
    } else {
      scene = `
        <rect x="85" y="65" width="230" height="170" rx="16" fill="rgba(255,255,255,0.2)"/>
        <circle cx="200" cy="135" r="38" fill="rgba(255,255,255,0.85)"/>
        <path d="M125 235 C135 182, 265 182, 275 235 Z" fill="rgba(32,37,34,0.65)"/>
      `;
    }

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c1}"/>
            <stop offset="100%" stop-color="${c2}"/>
          </linearGradient>
          <filter id="softBlur"><feGaussianBlur stdDeviation="4"/></filter>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <circle cx="330" cy="52" r="44" fill="rgba(255,255,255,0.12)"/>
        <circle cx="72" cy="78" r="24" fill="rgba(255,255,255,0.1)"/>
        <g ${blurAttr} ${tiltTransform}>${scene}</g>
        ${tintOverlay}
        <rect x="14" y="254" width="372" height="32" rx="8" fill="rgba(20,30,24,0.58)"/>
        <text x="26" y="275" font-family="sans-serif" font-size="13" font-weight="600" fill="#ffffff">${escapeHtml(title)}</text>
      </svg>
    `.trim();

    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function createSampleVoiceWavDataUrl(freq = 420, durationSec = 0.7) {
    const sampleRate = 8000;
    const numSamples = Math.floor(sampleRate * durationSec);
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);

    function writeString(offset, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }

    writeString(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, "data");
    view.setUint32(40, numSamples * 2, true);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const env = Math.sin((Math.PI * i) / numSamples);
      const tone = Math.sin(2 * Math.PI * (freq + 80 * Math.sin(t * 9)) * t);
      view.setInt16(44 + i * 2, Math.floor(tone * env * 9000), true);
    }

    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return "data:audio/wav;base64," + btoa(binary);
  }

  function createSampleRawPhotos() {
    const titles = [
      "First Look Portrait", "Ring Exchange", "Garden Ceremony", "Candid Laugh", "Golden Hour Walk",
      "Reception Toast", "Bridal Veil Close-Up", "Groom Getting Ready", "Aisle Entrance", "Floral Mandap",
      "Couple Sunset Silhouette", "Bridesmaids Cheers", "Groomsmen Walk", "Parents Blessing", "Vows Exchange",
      "Confetti Shower", "First Dance", "Cake Cutting", "Champagne Tower", "Courtyard Candid",
      "Sparkler Grand Exit", "Mehendi Details", "Sangeet Stage Lights", "Haldi Celebration", "Portrait Under Arch",
      "Vintage Car Arrival", "Bouquet Toss", "Table Decor Wide", "Candlelight Dinner", "Reception Crowd",
      "Bridal Jewelry Macro", "Groom Boutonniere", "Garden Bench Pose", "Balcony Wide Shot", "Staircase Train",
      "Evening Lanterns", "Acoustic Band", "Guest Polaroids", "Twilight Embrace", "Final Group Frame",
      "First Look (Dup)", "Ring Exchange (Dup)", "Dance Motion Blur", "Bouquet Out of Focus", "Green Color Cast"
    ];
    const motifs = ["couple", "rings", "stage", "portrait"];
    const colors = [
      ["#356b50", "#1e3a2b"], ["#5b7c65", "#284434"], ["#708d77", "#304938"],
      ["#4a6f59", "#223429"], ["#8b7a54", "#423a27"], ["#4e646d", "#202b30"]
    ];

    return titles.map((name, i) => {
      const num = String(101 + i).padStart(4, "0");
      const title = `IMG_${num} ${name}`;
      const [c1, c2] = colors[i % colors.length];
      const motif = motifs[i % motifs.length];
      let issue = null;
      let reason = "Sharp studio exposure";
      if (i === 40 || i === 41) { issue = "duplicate"; reason = "Repeated burst shot"; }
      else if (i === 42 || i === 43) { issue = "blurry"; reason = "Low edge sharpness"; }
      else if (i === 44) { issue = "color"; reason = "Color cast detected"; }

      const realUrl = `https://picsum.photos/seed/studiopro-photo-${i + 1}/800/600`;
      const fallbackSvg = buildPhotoArtSvg({ title, c1, c2, motif, blurry: issue === "blurry", tint: issue === "color" ? "#86efac" : null });

      return {
        id: `ph-${i + 1}-` + Math.random().toString(36).slice(2, 6),
        title,
        src: realUrl,
        dataUrl: realUrl,
        fallbackSrc: fallbackSvg,
        note: issue ? reason : "ISO 400 · f/2.8 · 1/500s",
        issue,
        issueReason: reason,
        status: issue ? "flagged" : "clean",
        selectedByClient: i < 10,
        edits: { brightness: 100, contrast: 100, saturate: 100, rotate: 0 }
      };
    });
  }

  /* ---------------------------------------------------------
     Default State & Persistence
  --------------------------------------------------------- */
  function buildDefaultState() {
    const samplePhotos = createSampleRawPhotos();
    samplePhotos[0].selectedByClient = true;
    samplePhotos[1].selectedByClient = true;
    samplePhotos[3].selectedByClient = true;
    samplePhotos[4].selectedByClient = true;

    const savedArchivePhotos = [
      {
        id: "arch-1",
        title: "Engagement Garden Portrait",
        dataUrl: buildPhotoArtSvg({ title: "Engagement Garden Portrait", c1: "#356b50", c2: "#1d3b2c", motif: "couple" }),
        edits: { brightness: 100, contrast: 100, saturate: 100, rotate: 0 }
      },
      {
        id: "arch-2",
        title: "Diamond Ring Close-Up",
        dataUrl: buildPhotoArtSvg({ title: "Diamond Ring Close-Up", c1: "#6b7d65", c2: "#2f3a2c", motif: "rings" }),
        edits: { brightness: 100, contrast: 100, saturate: 100, rotate: 0 }
      },
      {
        id: "arch-3",
        title: "Olive Courtyard Candid",
        dataUrl: buildPhotoArtSvg({ title: "Olive Courtyard Candid", c1: "#4c6c5d", c2: "#23362e", motif: "portrait" }),
        edits: { brightness: 100, contrast: 100, saturate: 100, rotate: 0 }
      }
    ];

    return {
      activeView: "dashboard",
      currentUser: { role: "owner", id: "owner-1", name: "Vikram Rao", label: "Studio Owner" },
      owner: { id: "owner-1", name: "Vikram Rao", email: "owner@studiopro.app", password: "owner123", studioName: "Olive Studio" },
      employees: [
        { id: "emp-1", name: "Arun Kumar", role: "Traditional photographer", email: "arun@studiopro.app", password: "staff123", phone: "+1 555-0112" },
        { id: "emp-2", name: "Sneha Prakash", role: "Photo editor", email: "sneha@studiopro.app", password: "staff123", phone: "+1 555-0144" },
        { id: "emp-3", name: "Ravi Varma", role: "Candid photographer", email: "ravi@studiopro.app", password: "staff123", phone: "+1 555-0177" }
      ],
      events: [
        {
          id: "evt-101",
          title: "Arjun & Meera — Wedding",
          clientName: "Meera Kapoor",
          clientPhone: "+1 555-0188",
          clientEmail: "meera.kapoor@example.com",
          venue: "Grand Palace",
          date: "2026-12-30",
          time: "09:00",
          cost: 3200,
          assignedStaffIds: ["emp-1", "emp-2", "emp-3"],
          folderApproved: true,
          privateToken: "prv_m8k29a",
          deliveryLogs: ["WhatsApp link sent securely via StudioPro"],
          selectionSubmitted: true,
          photos: samplePhotos,
          proofPdf: { name: "Arjun_Meera_Proof_v1.pdf", type: "sample", uploadedAt: "Today, 2:10 PM" },
          chatMessages: [
            {
              id: "msg-1",
              senderRole: "client",
              senderName: "Meera Kapoor (Client)",
              photoId: samplePhotos[0].id,
              photoTitle: samplePhotos[0].title,
              text: "Could you soften the shadows on this portrait? Everything else looks lovely.",
              audioUrl: "",
              timestamp: "2:14 PM"
            },
            {
              id: "msg-2",
              senderRole: "client",
              senderName: "Meera Kapoor (Client)",
              photoId: samplePhotos[3].id,
              photoTitle: samplePhotos[3].title,
              text: "Voice note on warm skin tones",
              audioUrl: createSampleVoiceWavDataUrl(440, 0.7),
              timestamp: "2:16 PM"
            },
            {
              id: "msg-3",
              senderRole: "employee",
              senderName: "Sneha Prakash (Photo editor)",
              photoId: samplePhotos[0].id,
              photoTitle: samplePhotos[0].title,
              text: "Updated skin highlights and uploaded Proof v1.",
              audioUrl: "",
              timestamp: "2:24 PM"
            }
          ],
          approvals: { client: false, employee: false, owner: false }
        },
        {
          id: "evt-102",
          title: "Riya — Engagement",
          clientName: "Riya Sharma",
          clientPhone: "+1 555-0192",
          clientEmail: "riya.sharma@example.com",
          venue: "Ocean View Hall",
          date: "2027-01-02",
          time: "17:30",
          cost: 1450,
          assignedStaffIds: ["emp-1", "emp-3"],
          folderApproved: false,
          privateToken: "prv_rk402z",
          deliveryLogs: [],
          selectionSubmitted: false,
          photos: [],
          proofPdf: null,
          chatMessages: [],
          approvals: { client: false, employee: false, owner: false }
        }
      ],
      activeEventId: "evt-101",
      issueFilter: "all",
      chatTargetPhotoId: null,
      drive: {
        deviceMode: "web",
        plan: "yearly",
        subscriptionActive: true,
        activeFolderId: "drv-1",
        folders: [
          { id: "drv-1", name: "Arjun & Meera — Archive", shared: false, photos: savedArchivePhotos },
          { id: "drv-2", name: "Riya — Engagement", shared: true, photos: [savedArchivePhotos[0]] }
        ]
      }
    };
  }

  let state = loadState();
  // Auto-upgrade legacy 12-photo default state to 45 real studio photos
  if (state && Array.isArray(state.events) && state.events[0] && Array.isArray(state.events[0].photos) && state.events[0].photos.length < 30 && state.events[0].id === "evt-101") {
    state.events[0].photos = createSampleRawPhotos();
    saveState();
  }
  let mediaRecorder = null;
  let recordedChunks = [];
  let recordInterval = null;
  let recordSeconds = 0;
  let isRecording = false;
  let editingDrivePhotoRef = null;
  let editingEventId = null;
  let editingStaffId = null;
  let eventDateRange = { from: "", to: "", year: 2026, month: 11, preset: "all" };
  let staffDateRange = { from: "", to: "", year: 2026, month: 11, preset: "all" };
  let tempEdits = { brightness: 100, contrast: 100, saturate: 100, rotate: 0 };

  const EVENT_PICKER_IDS = {
    wrap: "event-date-picker",
    trigger: "date-range-trigger",
    label: "date-range-label",
    popover: "date-range-popover",
    hint: "cal-range-hint",
    month: "cal-month-label",
    grid: "cal-days-grid",
    prev: "cal-prev-btn",
    next: "cal-next-btn",
    clear: "event-date-clear",
    presetAttr: "data-date-preset",
    presetKey: "datePreset"
  };

  const STAFF_PICKER_IDS = {
    wrap: "staff-date-picker",
    trigger: "staff-date-trigger",
    label: "staff-date-label",
    popover: "staff-date-popover",
    hint: "staff-cal-hint",
    month: "staff-cal-month",
    grid: "staff-cal-grid",
    prev: "staff-cal-prev",
    next: "staff-cal-next",
    clear: "staff-date-clear",
    presetAttr: "data-staff-preset",
    presetKey: "staffPreset"
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return buildDefaultState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function applySessionAndRoute() {
    if (activeSession) {
      const matchedEmp = activeSession.role === "employee"
        ? state.employees.find((e) => e.id === activeSession.id || e.email === activeSession.email)
        : null;
      state.currentUser = {
        role: activeSession.role,
        id: activeSession.id,
        name: activeSession.name,
        label: activeSession.label || activeSession.role,
        allowedPages: activeSession.allowedPages || (matchedEmp && matchedEmp.allowedPages) || null
      };
      if (activeSession.role === "owner") {
        state.owner = {
          ...state.owner,
          ...(activeSession.studioProfile || {}),
          id: activeSession.id || state.owner.id,
          name: activeSession.name,
          email: activeSession.email || state.owner.email,
          studioName: activeSession.studioName || state.owner.studioName
        };
      }
    }
    const rawHash = (window.location.hash || "").replace(/^#/, "");
    if (rawHash === "upload" || rawHash === "sort") {
      state.activeView = "gallery";
      galleryUi.activeTab = "review";
    } else if (rawHash === "selection") {
      state.activeView = "gallery";
      galleryUi.activeTab = "selection";
    } else {
      const mapped = rawHash === "setup" ? "dashboard" : rawHash === "feedback" ? "gallery" : rawHash;
      if (VALID_PAGES.includes(mapped)) {
        state.activeView = mapped;
      } else if (!VALID_PAGES.includes(state.activeView)) {
        state.activeView = "dashboard";
      }
    }
  }

  function getVisibleEventsForCurrentUser() {
    if (state.currentUser.role === "employee") {
      return state.events.filter((ev) => ev.assignedStaffIds.includes(state.currentUser.id));
    }
    return state.events;
  }

  function getActiveEvent() {
    if (state.currentUser.role === "employee") {
      const visible = getVisibleEventsForCurrentUser();
      return visible.find((e) => e.id === state.activeEventId) || visible[0] || null;
    }
    return state.events.find((e) => e.id === state.activeEventId) || state.events[0] || null;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  function switchGalleryTab(tabId) {
    const valid = ["folders", "review", "selection"];
    const next = valid.includes(tabId) ? tabId : "folders";
    galleryUi.activeTab = next;
    document.querySelectorAll("[data-gallery-tab]").forEach((btn) => {
      const isAct = btn.dataset.galleryTab === next;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", String(isAct));
    });
    valid.forEach((id) => {
      document.getElementById(`gallery-tab-${id}`)?.classList.toggle("active", id === next);
    });
  }

  function switchPage(pageId) {
    if (pageId === "upload") {
      galleryUi.activeTab = "review";
      pageId = "gallery";
    } else if (pageId === "selection") {
      galleryUi.activeTab = "selection";
      pageId = "gallery";
    }
    if (!VALID_PAGES.includes(pageId)) return;
    state.activeView = pageId;
    if (window.location && window.location.hash !== `#${pageId}`) {
      window.location.hash = pageId;
    }
    saveState();
    renderAll();
    if (pageId === "gallery") {
      switchGalleryTab(galleryUi.activeTab || "folders");
    }
  }

  /* ---------------------------------------------------------
     Render: Chrome (Sidebar & Topbar)
  --------------------------------------------------------- */
  function renderChrome() {
    const cityLabel = state.owner.city ? ` · ${state.owner.city}` : "";
    const studioName = state.owner.studioName || "Olive Studio";
    document.getElementById("workspace-studio-name").textContent = `${studioName}${cityLabel}`;
    document.getElementById("dropdown-studio-title").textContent = studioName;
    document.getElementById("dropdown-studio-code").textContent = state.owner.studioCode || "OLV";
    document.getElementById("dropdown-user-meta").textContent = `${state.currentUser.name} · ${state.currentUser.label || "Studio Owner"}`;

    const editStudioLink = document.getElementById("edit-studio-link");
    if (editStudioLink) editStudioLink.classList.toggle("hidden", state.currentUser.role !== "owner");
    const av = initials(state.currentUser.name);
    document.getElementById("sidebar-avatar").textContent = av;
    document.getElementById("topbar-avatar").textContent = av;
    document.getElementById("dropdown-avatar").textContent = av;
    document.getElementById("sidebar-user-name").textContent = state.currentUser.name;
    document.getElementById("sidebar-user-role").textContent =
      state.currentUser.role === "owner"
        ? "Owner account"
        : state.currentUser.role === "employee"
          ? `${state.currentUser.label || "Staff"} (Privacy On)`
          : "Client preview";

    const allowedPages = state.currentUser.role === "employee" && Array.isArray(state.currentUser.allowedPages) && state.currentUser.allowedPages.length
      ? state.currentUser.allowedPages
      : null;

    if (allowedPages && !allowedPages.includes(state.activeView)) {
      state.activeView = allowedPages[0];
    }

    document.querySelectorAll("#nav button").forEach((btn) => {
      const isAllowed = !allowedPages || allowedPages.includes(btn.dataset.page);
      btn.classList.toggle("hidden", !isAllowed);
      btn.classList.toggle("active", btn.dataset.page === state.activeView);
    });
    document.querySelectorAll(".page").forEach((sec) => {
      sec.classList.toggle("active", sec.id === state.activeView);
    });
    document.getElementById("crumb").textContent = PAGE_TITLES[state.activeView] || "Overview";
  }

  /* ---------------------------------------------------------
     Page 1: Overview Dashboard
  --------------------------------------------------------- */
  function renderDashboard() {
    const isEmployee = state.currentUser.role === "employee";
    const visible = getVisibleEventsForCurrentUser();
    const totalReview = visible.reduce((sum, ev) => sum + ev.photos.filter((p) => p.status === "flagged").length, 0);
    const totalSelected = visible.reduce((sum, ev) => sum + ev.photos.filter((p) => p.selectedByClient).length, 0);
    const totalRevenue = visible.reduce((sum, ev) => sum + (Number(ev.cost) || 0), 0);

    document.getElementById("dashboard-greeting").textContent = `Good afternoon, ${state.currentUser.name.split(" ")[0]}`;
    const studioMeta = state.owner.tagline || (state.owner.city ? `${state.owner.studioName} · ${state.owner.city}` : "Here's what's happening across your studio today.");
    document.getElementById("dashboard-subtitle").textContent = isEmployee
      ? "Showing only events assigned to you. Client phone & email stay hidden."
      : studioMeta;
    document.getElementById("dashboard-head-actions").classList.toggle("hidden", isEmployee);

    document.getElementById("dash-stats").innerHTML = `
      <div class="card stat"><div class="stathead">Active events <span>▦</span></div><strong>${visible.length}</strong><div class="trend">${isEmployee ? "Assigned to you" : "Scheduled shoots"}</div></div>
      <div class="card stat"><div class="stathead">Flagged photos <span>▧</span></div><strong>${totalReview}</strong><div class="trend">Duplicates, blur &amp; color</div></div>
      <div class="card stat"><div class="stathead">Client selections <span>♡</span></div><strong>${totalSelected}</strong><div class="trend">Synced to editor</div></div>
      <div class="card stat"><div class="stathead">${isEmployee ? "Cloud folders" : "Studio revenue"} <span>↗</span></div><strong>${isEmployee ? state.drive.folders.length : "$" + totalRevenue.toLocaleString()}</strong><div class="trend">${isEmployee ? "Client vault" : "Booked packages"}</div></div>
    `;

    const upcomingEl = document.getElementById("upcoming-events-list");
    if (visible.length === 0) {
      upcomingEl.innerHTML = '<p class="muted">No events assigned to you yet.</p>';
    } else {
      upcomingEl.innerHTML = visible
        .slice(0, 5)
        .map((ev) => {
          const d = new Date((ev.date || "2026-12-30") + "T00:00:00");
          const day = String(d.getDate()).padStart(2, "0");
          const mon = d.toLocaleString("en-US", { month: "short" });
          const done = ev.approvals.client && ev.approvals.employee && ev.approvals.owner;
          const badge = done ? '<span class="status">Completed</span>' : ev.selectionSubmitted ? '<span class="status">In editing</span>' : '<span class="status warn">Preparation</span>';
          const contactNote = isEmployee ? "Client contact hidden" : `${ev.clientName} · ${ev.venue || "Studio"}`;
          return `
            <div class="eventrow">
              <div class="datebox"><b>${day}</b><small>${escapeHtml(mon)}</small></div>
              <div class="grow">
                <b>${escapeHtml(ev.title)}</b>
                <small>${escapeHtml(ev.time || "09:00")} · ${escapeHtml(contactNote)} · ${ev.assignedStaffIds.length} team</small>
              </div>
              ${badge}
            </div>
          `;
        })
        .join("");
    }

    document.getElementById("team-workload-list").innerHTML = state.employees
      .map((emp) => {
        const count = state.events.filter((ev) => ev.assignedStaffIds.includes(emp.id)).length;
        const pct = Math.min(100, Math.max(20, count * 32));
        return `
          <div class="staffrow">
            <div class="avatar">${escapeHtml(initials(emp.name))}</div>
            <div class="grow">
              <b>${escapeHtml(emp.name)}</b>
              <small>${escapeHtml(emp.role)} · ${count} event(s)</small>
              <div class="bar"><i style="width:${pct}%"></i></div>
            </div>
            <small class="muted">${pct}%</small>
          </div>
        `;
      })
      .join("");
  }

  /* ---------------------------------------------------------
     Page 2: Events & Bookings
  --------------------------------------------------------- */
  function renderEventsPage() {
    const isEmployee = state.currentUser.role === "employee";
    document.getElementById("open-booking-btn-2").classList.toggle("hidden", isEmployee);

    const query = (document.getElementById("event-search-input").value || "").trim().toLowerCase();
    const statusFilter = document.getElementById("event-status-filter").value;
    const dateFrom = eventDateRange.from;
    const dateTo = eventDateRange.to;
    renderDatePickerFor(eventDateRange, EVENT_PICKER_IDS);
    const visible = getVisibleEventsForCurrentUser();

    const completedCount = visible.filter((ev) => ev.approvals.client && ev.approvals.employee && ev.approvals.owner).length;
    const confirmedCount = visible.filter((ev) => !(ev.approvals.client && ev.approvals.employee && ev.approvals.owner) && ev.folderApproved).length;
    const prepCount = visible.length - completedCount - confirmedCount;
    document.getElementById("event-stats").innerHTML = `
      <div class="card stat"><div class="stathead">Total events</div><strong>${String(visible.length).padStart(2, "0")}</strong><div class="trend">Scheduled bookings</div></div>
      <div class="card stat"><div class="stathead">Confirmed</div><strong>${String(confirmedCount).padStart(2, "0")}</strong><div class="trend">Folder approved</div></div>
      <div class="card stat"><div class="stathead">Preparation</div><strong>${String(prepCount).padStart(2, "0")}</strong><div class="muted">Awaiting review</div></div>
      <div class="card stat"><div class="stathead">Completed</div><strong>${String(completedCount).padStart(2, "0")}</strong><div class="trend">Closed &amp; archived</div></div>
    `;

    const filtered = visible.filter((ev) => {
      const done = ev.approvals.client && ev.approvals.employee && ev.approvals.owner;
      const statusLabel = done ? "Completed" : ev.folderApproved ? "Confirmed" : "Preparation";
      const textMatch = !query || ev.title.toLowerCase().includes(query) || ev.clientName.toLowerCase().includes(query) || (ev.venue || "").toLowerCase().includes(query);
      const statusMatch = statusFilter === "all" || statusFilter === statusLabel;
      const evDate = ev.date || "";
      const fromMatch = !dateFrom || (evDate && evDate >= dateFrom);
      const toMatch = !dateTo || (evDate && evDate <= dateTo);
      return textMatch && statusMatch && fromMatch && toMatch;
    });

    const tbody = document.getElementById("event-table-body");
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted">No matching events found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((ev) => {
        const done = ev.approvals.client && ev.approvals.employee && ev.approvals.owner;
        const statusBadge = done
          ? '<span class="status">Completed</span>'
          : ev.folderApproved
            ? '<span class="status">Confirmed</span>'
            : '<span class="status warn">Preparation</span>';
        const clientSub = isEmployee ? "Contact hidden for privacy" : `${ev.clientName} · ${ev.clientPhone}`;
        return `
          <tr data-select-event="${escapeHtml(ev.id)}" style="cursor:pointer;">
            <td><b>${escapeHtml(ev.title)}</b><div class="role">${escapeHtml(clientSub)}</div></td>
            <td>${escapeHtml(ev.date)} · ${escapeHtml(ev.time || "")}</td>
            <td>${escapeHtml(ev.venue || "Studio")}</td>
            <td>${ev.assignedStaffIds.length} member(s)</td>
            <td>$${Number(ev.cost || 0).toLocaleString()}</td>
            <td>${statusBadge}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="tbl-icon-btn info" data-info-event="${escapeHtml(ev.id)}" title="View details" aria-label="View event details">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                </button>
                <button type="button" class="tbl-icon-btn edit" data-edit-event="${escapeHtml(ev.id)}" title="Edit event" aria-label="Edit event">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
                <button type="button" class="tbl-icon-btn" data-cycle-status="${escapeHtml(ev.id)}" title="Change status" aria-label="Change status">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
                </button>
                <button type="button" class="tbl-icon-btn danger" data-delete-event="${escapeHtml(ev.id)}" title="Delete event" aria-label="Delete event">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  /* ---------------------------------------------------------
     Page 3: Staff & Roles
  --------------------------------------------------------- */
  function renderStaffPage() {
    const isEmployee = state.currentUser.role === "employee";
    document.getElementById("open-staff-btn").classList.toggle("hidden", isEmployee);

    const empSelect = document.getElementById("employee-switch-select");
    empSelect.classList.toggle("hidden", !isEmployee);
    if (isEmployee) {
      empSelect.innerHTML = state.employees
        .map((e) => `<option value="${escapeHtml(e.id)}" ${e.id === state.currentUser.id ? "selected" : ""}>${escapeHtml(e.name)} (${escapeHtml(e.role)})</option>`)
        .join("");
    }

    const query = (document.getElementById("staff-search-input").value || "").trim().toLowerCase();
    const roleFilter = document.getElementById("staff-role-filter").value;
    const dateFrom = staffDateRange.from;
    const dateTo = staffDateRange.to;
    renderDatePickerFor(staffDateRange, STAFF_PICKER_IDS);

    const filteredStaff = state.employees.filter((emp) => {
      const textMatch = !query || emp.name.toLowerCase().includes(query) || emp.email.toLowerCase().includes(query) || emp.role.toLowerCase().includes(query);
      const roleMatch = roleFilter === "all" || emp.role.toLowerCase() === roleFilter.toLowerCase();
      if (!dateFrom && !dateTo) return textMatch && roleMatch;
      const hasShootInRange = state.events.some((ev) => {
        if (!ev.assignedStaffIds.includes(emp.id) || !ev.date) return false;
        const afterFrom = !dateFrom || ev.date >= dateFrom;
        const beforeTo = !dateTo || ev.date <= dateTo;
        return afterFrom && beforeTo;
      });
      return textMatch && roleMatch && hasShootInRange;
    });

    const tbody = document.getElementById("staff-table-body");
    if (filteredStaff.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="muted">No matching staff found.</td></tr>';
      return;
    }

    tbody.innerHTML = filteredStaff
      .map((emp) => {
        const assignedCount = state.events.filter((ev) => ev.assignedStaffIds.includes(emp.id)).length;
        const hasCreds = Boolean(emp.accessToken);
        const isExpired = hasCreds && isEmployeeTokenExpired(emp);
        const loginCellHtml = !hasCreds
          ? `<span class="status warn">Not created</span>`
          : isExpired
            ? `<span class="status warn">Expired · ${escapeHtml(emp.accessToken)}</span>`
            : `<span class="status">${escapeHtml(emp.accessToken)}</span>${emp.tokenExpiresAt ? `<div class="role">Exp: ${escapeHtml(emp.tokenExpiresAt)}</div>` : ""}`;
        return `
          <tr>
            <td><b>${escapeHtml(emp.name)}</b><div class="role">${escapeHtml(emp.email)}</div></td>
            <td>${escapeHtml(emp.role)}</td>
            <td>${assignedCount} event(s)</td>
            <td>${loginCellHtml}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="tbl-icon-btn info" data-info-emp="${escapeHtml(emp.id)}" title="View details" aria-label="View employee details">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                </button>
                <button type="button" class="tbl-icon-btn edit" data-edit-emp="${escapeHtml(emp.id)}" title="Edit employee" aria-label="Edit employee">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
                <button type="button" class="tbl-icon-btn danger" data-delete-emp="${escapeHtml(emp.id)}" title="Delete employee" aria-label="Delete employee">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  /* ---------------------------------------------------------
     Page 3B: Gallery (File & Folder Explorer)
  --------------------------------------------------------- */
  const galleryUi = {
    activeTab: "folders",
    activeNodeId: "root",
    viewMode: "grid",
    expandedIds: new Set(["root", "evt-101"])
  };

  const FOLDER_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`;
  const RAW_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;
  const FLAGGED_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
  const SELECTED_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
  const EDITED_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`;
  const AI_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;

  function getFolderIconMeta(nodeId) {
    const id = String(nodeId || "");
    if (id.endsWith(":raw")) return { svg: RAW_SVG, cls: "ico-raw" };
    if (id.endsWith(":flagged")) return { svg: FLAGGED_SVG, cls: "ico-flagged" };
    if (id.endsWith(":selected")) return { svg: SELECTED_SVG, cls: "ico-selected" };
    if (id.endsWith(":edited")) return { svg: EDITED_SVG, cls: "ico-edited" };
    if (id.endsWith(":ai")) return { svg: AI_SVG, cls: "ico-ai" };
    return { svg: FOLDER_SVG, cls: "" };
  }

  function ensureCustomFolders() {
    if (!Array.isArray(state.customFolders)) state.customFolders = [];
    return state.customFolders;
  }

  function formatEventFolderName(ev) {
    const parts = [ev.title || "Untitled Event"];
    if (ev.clientName) parts.push(ev.clientName);
    const datePart = ev.date ? ` (${ev.date})` : "";
    return `${parts.join(" — ")}${datePart}`;
  }

  function ensureEventGalleryFolder(ev) {
    if (!ev) return "";
    ev.galleryFolderCreated = true;
    galleryUi.expandedIds.add("root");
    galleryUi.expandedIds.add(ev.id);
    return formatEventFolderName(ev);
  }

  function buildGalleryNodes() {
    const isClient = state.currentUser.role === "client";
    const visibleEvents = getVisibleEventsForCurrentUser().filter((ev) => {
      if (isClient) return Boolean(ev.aiCuratedFolderCreated);
      const isDone = ev.approvals && ev.approvals.client && ev.approvals.employee && ev.approvals.owner;
      return Boolean(ev.folderApproved || ev.galleryFolderCreated || isDone);
    });
    const customFolders = isClient ? [] : ensureCustomFolders();
    const nodeMap = {};

    const rootNode = {
      id: "root",
      parentId: null,
      name: "Studio Gallery",
      children: [],
      files: []
    };
    nodeMap.root = rootNode;

    visibleEvents.forEach((ev) => {
      const evPhotos = (ev.photos || []).filter((p) => p.status !== "deleted");
      const rawPhotos = evPhotos;
      const flaggedPhotos = evPhotos.filter((p) => p.status === "flagged");
      const selectedPhotos = evPhotos.filter((p) => p.selectedByClient);
      const editedPhotos = evPhotos.filter((p) => (p.status === "clean" || p.status === "kept") && p.selectedByClient);
      const folderName = formatEventFolderName(ev);
      const isDone = ev.approvals && ev.approvals.client && ev.approvals.employee && ev.approvals.owner;

      const evNode = {
        id: ev.id,
        parentId: "root",
        eventId: ev.id,
        name: folderName,
        subtitle: `${ev.date || "TBD"} · ${ev.venue || "Studio"} · ${ev.clientName || "Client"}`,
        meta: {
          eventName: ev.title,
          clientName: ev.clientName || "—",
          date: `${ev.date || "—"}${ev.time ? ` · ${ev.time}` : ""}`,
          venue: ev.venue || "Studio",
          status: isDone ? "Completed" : "Confirmed"
        },
        children: [],
        files: []
      };
      nodeMap[ev.id] = evNode;
      rootNode.children.push(ev.id);

      const subDefs = isClient
        ? [{ suffix: "ai", name: "05 · AI Curated (Client Ready)", files: ev.aiCuratedPhotos || [] }]
        : [
            { suffix: "raw", name: "01 · Raw Photos", files: rawPhotos },
            { suffix: "flagged", name: "02 · Flagged & Review", files: flaggedPhotos },
            { suffix: "selected", name: "03 · Client Selected", files: selectedPhotos },
            { suffix: "edited", name: "04 · Edited Proofs", files: editedPhotos },
            ...(ev.aiCuratedFolderCreated
              ? [{ suffix: "ai", name: "05 · AI Curated (Client Ready)", files: ev.aiCuratedPhotos || [] }]
              : [])
          ];

      subDefs.forEach((sub) => {
        const subId = `${ev.id}:${sub.suffix}`;
        nodeMap[subId] = {
          id: subId,
          parentId: ev.id,
          eventId: ev.id,
          name: sub.name,
          children: [],
          files: sub.files.map((p) => ({ ...p, eventTitle: ev.title }))
        };
        evNode.children.push(subId);
      });
    });

    customFolders.forEach((cf) => {
      const parent = nodeMap[cf.parentId] ? cf.parentId : "root";
      const node = {
        id: cf.id,
        parentId: parent,
        eventId: nodeMap[parent]?.eventId || null,
        isCustom: true,
        name: cf.name,
        children: [],
        files: (cf.files || []).map((f) => ({ ...f, eventTitle: nodeMap[parent]?.name || "Custom Folder" }))
      };
      nodeMap[cf.id] = node;
      nodeMap[parent].children.push(cf.id);
    });

    // Compute recursive file counts for each node
    function countFiles(nodeId) {
      const n = nodeMap[nodeId];
      if (!n) return 0;
      const total = n.files.length + n.children.reduce((sum, cid) => sum + countFiles(cid), 0);
      n.totalCount = total;
      return total;
    }
    countFiles("root");

    if (!nodeMap[galleryUi.activeNodeId]) {
      galleryUi.activeNodeId = "root";
    }
    return nodeMap;
  }

  function getGalleryBreadcrumbs(nodeMap, nodeId) {
    const trail = [];
    let cur = nodeMap[nodeId];
    while (cur) {
      trail.unshift(cur);
      cur = cur.parentId ? nodeMap[cur.parentId] : null;
    }
    return trail;
  }

  const EVENT_GALLERY_PERMS = [
    { id: "download", label: "Download" },
    { id: "upload", label: "Upload" },
    { id: "replace", label: "Replace" },
    { id: "delete", label: "Delete" }
  ];

  function getStaffEventGalleryPerms(ev, empId) {
    const map = ev && ev.staffGalleryPermissions;
    const p = map && empId ? map[empId] : null;
    if (p) {
      return {
        view: true,
        download: Boolean(p.download),
        upload: Boolean(p.upload),
        replace: Boolean(p.replace),
        delete: Boolean(p.delete)
      };
    }
    const legacy = ev && ev.galleryPermissions;
    return {
      view: true,
      download: legacy ? Boolean(legacy.download) : true,
      upload: legacy ? Boolean(legacy.upload) : true,
      replace: legacy ? Boolean(legacy.replace) : false,
      delete: legacy ? Boolean(legacy.delete) : false
    };
  }

  function getClientEventGalleryPerms(ev) {
    const p = (ev && ev.clientGalleryPermissions) || (ev && ev.galleryPermissions);
    return {
      view: true,
      download: p ? Boolean(p.download) : true,
      upload: p ? Boolean(p.upload) : false,
      replace: p ? Boolean(p.replace) : false,
      delete: p ? Boolean(p.delete) : false
    };
  }

  function getCurrentUserEventGalleryPerms(ev) {
    if (state.currentUser.role === "owner") {
      return { view: true, download: true, upload: true, replace: true, delete: true };
    }
    if (state.currentUser.role === "employee") {
      return getStaffEventGalleryPerms(ev, state.currentUser.id);
    }
    return getClientEventGalleryPerms(ev);
  }

  function formatPermsText(perms) {
    const list = EVENT_GALLERY_PERMS.filter((pm) => perms[pm.id]).map((pm) => pm.label);
    return list.length ? `View, ${list.join(", ")}` : "View only";
  }

  function openGalleryFileDetails(file, folderPathLabel, activeNode, fileList, fileIdx) {
    const list = Array.isArray(fileList) && fileList.length ? fileList : [file];
    const idx = typeof fileIdx === "number" && fileIdx >= 0 ? fileIdx : Math.max(0, list.indexOf(file));
    const ev = activeNode && activeNode.eventId ? state.events.find((x) => x.id === activeNode.eventId) : null;
    const perms = getCurrentUserEventGalleryPerms(ev);
    const statusText = file.status === "flagged"
      ? `Flagged (${file.issue || "review"})`
      : file.selectedByClient
        ? "Client Selected"
        : "Clean";
    document.getElementById("details-drawer-title").textContent = file.title || file.name || "Photo file";
    document.getElementById("details-drawer-subtitle").textContent = `${folderPathLabel} · ${statusText}`;
    document.getElementById("details-drawer-body").innerHTML = `
      <div class="gallery-detail-stage">
        ${list.length > 1 ? `<button type="button" class="gallery-detail-nav prev" id="gallery-detail-prev" aria-label="Previous photo" title="Previous photo">‹</button>` : ""}
        <div class="gallery-detail-frame">
          <img class="gallery-detail-preview" id="gallery-detail-preview-img" src="${escapeHtml(file.src)}" alt="${escapeHtml(file.title || "Photo")}" title="Click for full-screen view" />
          ${list.length > 1 ? `<span class="gallery-detail-count">${idx + 1} / ${list.length}</span>` : ""}
        </div>
        ${list.length > 1 ? `<button type="button" class="gallery-detail-nav next" id="gallery-detail-next" aria-label="Next photo" title="Next photo">›</button>` : ""}
      </div>
      <div class="detail-card">
        <h4>File details</h4>
        <div class="detail-kv-grid">
          <div class="detail-kv full"><span>File Name</span><b>${escapeHtml(file.title || "Untitled.jpg")}</b></div>
          <div class="detail-kv full"><span>Folder Path</span><b>${escapeHtml(folderPathLabel)}</b></div>
          <div class="detail-kv"><span>Status</span><b>${escapeHtml(statusText)}</b></div>
          <div class="detail-kv"><span>Client Pick</span><b>${file.selectedByClient ? "Yes" : "No"}</b></div>
          <div class="detail-kv full"><span>Camera / Note</span><b>${escapeHtml(file.note || "Studio RAW / JPEG")}</b></div>
        </div>
      </div>
      <div class="detail-card">
        <h4>Gallery permissions &amp; actions</h4>
        <div class="detail-chips" style="margin-bottom:6px;">
          ${EVENT_GALLERY_PERMS.map((pm) => `<span class="detail-chip">${escapeHtml(pm.label)}: ${perms[pm.id] ? "Allowed" : "Off"}</span>`).join("")}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          ${perms.download ? `<button type="button" class="btn sm light" id="gallery-file-download-btn">Download</button>` : ""}
          ${perms.replace ? `<label class="btn sm light" style="cursor:pointer;">Replace<input type="file" id="gallery-file-replace-input" accept="image/*" hidden /></label>` : ""}
          ${perms.delete ? `<button type="button" class="btn sm soft" id="gallery-file-delete-btn">Delete</button>` : ""}
        </div>
      </div>
    `;
    const drawer = document.getElementById("detailsDrawer");
    drawer.classList.add("show");
    drawer._galleryStep = (delta) => {
      if (list.length <= 1) return;
      const nextIdx = (idx + delta + list.length) % list.length;
      openGalleryFileDetails(list[nextIdx], folderPathLabel, activeNode, list, nextIdx);
    };

    document.getElementById("gallery-detail-prev")?.addEventListener("click", () => drawer._galleryStep(-1));
    document.getElementById("gallery-detail-next")?.addEventListener("click", () => drawer._galleryStep(1));
    document.getElementById("gallery-detail-preview-img")?.addEventListener("click", () => {
      openGalleryLightbox(list, idx);
    });

    document.getElementById("gallery-file-download-btn")?.addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = file.src;
      a.download = file.title || "studio-photo.jpg";
      a.click();
      showToast(`Downloading "${file.title || "photo"}"...`);
    });

    document.getElementById("gallery-file-replace-input")?.addEventListener("change", (evInput) => {
      const nextFile = evInput.target.files && evInput.target.files[0];
      if (!nextFile) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (ev) {
          const targetPhoto = ev.photos.find((p) => p.id === file.id);
          if (targetPhoto) {
            targetPhoto.src = reader.result;
            targetPhoto.title = nextFile.name;
          }
        } else if (activeNode && activeNode.isCustom) {
          const cf = ensureCustomFolders().find((c) => c.id === activeNode.id);
          const targetPhoto = cf && cf.files.find((p) => p.id === file.id);
          if (targetPhoto) {
            targetPhoto.src = reader.result;
            targetPhoto.title = nextFile.name;
          }
        }
        saveState();
        renderAll();
        drawer.classList.remove("show");
        showToast(`Replaced photo with "${nextFile.name}".`);
      };
      reader.readAsDataURL(nextFile);
    });

    document.getElementById("gallery-file-delete-btn")?.addEventListener("click", () => {
      if (ev) {
        const targetPhoto = ev.photos.find((p) => p.id === file.id);
        if (targetPhoto) targetPhoto.status = "deleted";
      } else if (activeNode && activeNode.isCustom) {
        const cf = ensureCustomFolders().find((c) => c.id === activeNode.id);
        if (cf) cf.files = cf.files.filter((p) => p.id !== file.id);
      }
      saveState();
      renderAll();
      drawer.classList.remove("show");
      showToast(`Deleted "${file.title || "photo"}" from Gallery.`);
    });
  }

  let lightboxState = { list: [], idx: 0 };

  function renderGalleryLightbox() {
    const lb = document.getElementById("galleryLightbox");
    if (!lb || !lightboxState.list.length) return;
    const item = lightboxState.list[lightboxState.idx];
    document.getElementById("lightbox-img").src = item.src || item.dataUrl || "";
    document.getElementById("lightbox-title").textContent = item.title || "Photo";
    document.getElementById("lightbox-counter").textContent = `${lightboxState.idx + 1} / ${lightboxState.list.length}`;
    const showNav = lightboxState.list.length > 1;
    document.getElementById("lightbox-prev-btn")?.classList.toggle("hidden", !showNav);
    document.getElementById("lightbox-next-btn")?.classList.toggle("hidden", !showNav);
  }

  function openGalleryLightbox(list, idx) {
    lightboxState = { list: list || [], idx: idx || 0 };
    renderGalleryLightbox();
    document.getElementById("galleryLightbox")?.classList.remove("hidden");
  }

  function stepGalleryLightbox(delta) {
    if (lightboxState.list.length <= 1) return;
    lightboxState.idx = (lightboxState.idx + delta + lightboxState.list.length) % lightboxState.list.length;
    renderGalleryLightbox();
  }

  function renderGalleryPage() {
    const treeEl = document.getElementById("gallery-tree");
    const browserEl = document.getElementById("gallery-browser");
    const crumbsEl = document.getElementById("gallery-breadcrumbs");
    if (!treeEl || !browserEl || !crumbsEl) return;

    const nodeMap = buildGalleryNodes();
    const activeNode = nodeMap[galleryUi.activeNodeId] || nodeMap.root;
    const trail = getGalleryBreadcrumbs(nodeMap, activeNode.id);
    const query = (document.getElementById("gallery-search-input")?.value || "").trim().toLowerCase();

    crumbsEl.innerHTML = trail
      .map((item, idx) => {
        const isLast = idx === trail.length - 1;
        return `
          ${idx > 0 ? '<span class="gallery-crumb-sep">/</span>' : ""}
          <button type="button" class="gallery-crumb ${isLast ? "current" : ""}" data-gallery-nav="${escapeHtml(item.id)}">
            ${escapeHtml(item.name)}
          </button>
        `;
      })
      .join("");

    function renderTreeNode(nodeId) {
      const node = nodeMap[nodeId];
      if (!node) return "";
      const hasChildren = node.children.length > 0;
      const isExpanded = galleryUi.expandedIds.has(node.id);
      const isActive = activeNode.id === node.id;
      return `
        <div class="tree-node">
          <div class="tree-row ${isActive ? "active" : ""}">
            <button type="button" class="tree-toggle ${hasChildren ? "" : "empty"}" data-tree-toggle="${escapeHtml(node.id)}" aria-label="Toggle folder">
              ${isExpanded ? "▾" : "▸"}
            </button>
            <button type="button" class="tree-folder-btn" data-gallery-nav="${escapeHtml(node.id)}">
              ${getFolderIconMeta(node.id).svg}
              <span class="tree-folder-name">${escapeHtml(node.name)}</span>
              <span class="tree-count">${node.totalCount}</span>
            </button>
          </div>
          ${hasChildren && isExpanded ? `<div class="tree-children">${node.children.map(renderTreeNode).join("")}</div>` : ""}
        </div>
      `;
    }
    treeEl.innerHTML = renderTreeNode("root");

    const childFolders = activeNode.children
      .map((cid) => nodeMap[cid])
      .filter((f) => f && (!query || f.name.toLowerCase().includes(query)));

    const files = activeNode.files.filter((file) => {
      if (!query) return true;
      return (file.title || "").toLowerCase().includes(query) || (file.note || "").toLowerCase().includes(query);
    });

    const folderPathLabel = trail.map((t) => t.name).join(" / ");
    let html = "";

    if (activeNode.meta) {
      const evObj = activeNode.eventId ? state.events.find((x) => x.id === activeNode.eventId) : null;
      const perms = getCurrentUserEventGalleryPerms(evObj);
      const allowedList = formatPermsText(perms);
      html += `
        <div class="gallery-event-meta">
          <div><span>Event:</span><strong>${escapeHtml(activeNode.meta.eventName)}</strong></div>
          <div><span>Client:</span><strong>${escapeHtml(activeNode.meta.clientName)}</strong></div>
          <div><span>Date:</span><strong>${escapeHtml(activeNode.meta.date)}</strong></div>
          <div><span>Location:</span><strong>${escapeHtml(activeNode.meta.venue)}</strong></div>
          <div><span>Status:</span><strong>${escapeHtml(activeNode.meta.status)}</strong></div>
          <div><span>Access:</span><strong>${escapeHtml(allowedList)}</strong></div>
        </div>
      `;
    }

    if (childFolders.length) {
      html += `<div class="gallery-section-label">Folders (${childFolders.length})</div>`;
      html += `<div class="gallery-folder-grid">`;
      html += childFolders
        .map((folder) => {
          const ico = getFolderIconMeta(folder.id);
          const isRaw = String(folder.id).endsWith(":raw");
          const isAi = String(folder.id).endsWith(":ai");
          return `
            <div class="gallery-folder-card">
              <button type="button" class="gallery-folder-main" data-gallery-nav="${escapeHtml(folder.id)}">
                <div class="gallery-folder-ico ${ico.cls}">${ico.svg}</div>
                <div class="gallery-folder-meta">
                  <b>${escapeHtml(folder.name)}</b>
                  <small>${folder.children.length ? `${folder.children.length} folders · ` : ""}${folder.totalCount} photo(s)</small>
                </div>
              </button>
              ${isRaw && state.currentUser.role !== "client" ? `<button type="button" class="tbl-icon-btn gallery-folder-dots" data-open-ai-event="${escapeHtml(folder.eventId)}" title="AI Photo Tools" aria-label="Open AI Photo Tools">⋮</button>` : ""}
              ${isAi ? `<button type="button" class="tbl-icon-btn gallery-folder-dots" data-open-chat-event="${escapeHtml(folder.eventId)}" title="Client &amp; Staff Messages" aria-label="Open Client &amp; Staff Messages"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></button>` : ""}
            </div>
          `;
        })
        .join("");
      html += `</div>`;
    }

    if (files.length) {
      html += `<div class="gallery-section-label">Files (${files.length})</div>`;
      if (galleryUi.viewMode === "list") {
        html += `<div class="gallery-file-list">
          <div class="gallery-list-head">
            <span>Name</span><span>Folder</span><span>Status</span><span>Client Pick</span>
          </div>`;
        html += files
          .map((file, idx) => {
            const badgeText = file.status === "flagged" ? (file.issue || "Flagged") : "Clean";
            return `
              <div class="gallery-list-row" data-gallery-file-idx="${idx}">
                <div class="gallery-list-name">
                  <img src="${escapeHtml(file.src)}" alt="${escapeHtml(file.title || "Photo")}" />
                  <span>${escapeHtml(file.title || `Photo_${idx + 1}.jpg`)}</span>
                </div>
                <span class="muted">${escapeHtml(activeNode.name)}</span>
                <span>${escapeHtml(badgeText)}</span>
                <span>${file.selectedByClient ? "Selected" : "—"}</span>
              </div>
            `;
          })
          .join("");
        html += `</div>`;
      } else {
        html += `<div class="gallery-file-grid">`;
        html += files
          .map((file, idx) => {
            const badgeCls = file.status === "flagged" ? "flagged" : file.selectedByClient ? "selected" : "clean";
            const badgeText = file.status === "flagged" ? (file.issue || "Flagged") : file.selectedByClient ? "Selected" : "Clean";
            return `
              <div class="gallery-file-card" data-gallery-file-idx="${idx}">
                <div class="gallery-file-thumb">
                  <img src="${escapeHtml(file.src)}" alt="${escapeHtml(file.title || "Photo")}" />
                  <span class="gallery-file-badge ${badgeCls}">${escapeHtml(badgeText)}</span>
                </div>
                <div class="gallery-file-info">
                  <b>${escapeHtml(file.title || `Photo_${idx + 1}.jpg`)}</b>
                  <small>${escapeHtml(file.note || activeNode.name)}</small>
                </div>
              </div>
            `;
          })
          .join("");
        html += `</div>`;
      }
    }

    if (!childFolders.length && !files.length) {
      html = `
        <div class="gallery-empty">
          <b>This folder is empty</b>
          <p class="sub">Upload photos directly into this folder or create a new sub-folder.</p>
          <div class="gallery-empty-actions">
            <label class="btn sm" for="gallery-upload-input">⇧ Upload photos</label>
            <button type="button" class="btn sm light" data-gallery-empty-newfolder="1">＋ New folder</button>
          </div>
        </div>
      `;
    }

    browserEl.innerHTML = html;
    browserEl._renderedFiles = files;
    browserEl._folderPathLabel = folderPathLabel;
    browserEl._activeNode = activeNode;

    document.getElementById("gallery-view-grid")?.classList.toggle("active", galleryUi.viewMode === "grid");
    document.getElementById("gallery-view-list")?.classList.toggle("active", galleryUi.viewMode === "list");

    const isClient = state.currentUser.role === "client";
    const isRawFolderActive = String(activeNode.id || "").endsWith(":raw");
    document.getElementById("gallery-new-folder-btn")?.classList.toggle("hidden", isClient);
    document.getElementById("gallery-ai-tools-btn")?.classList.toggle("hidden", isClient || !isRawFolderActive);
    const uploadLabel = document.getElementById("gallery-upload-input")?.closest("label");
    if (uploadLabel) uploadLabel.classList.toggle("hidden", isClient);
    renderGalleryChatButton();
  }

  /* ---------------------------------------------------------
     Gallery Right-Side Client & Employee Chat
  --------------------------------------------------------- */
  const gchatUi = {
    eventId: null,
    targetPhotoId: null
  };

  function getGalleryChatEvent() {
    const nodeMap = buildGalleryNodes();
    const activeNode = nodeMap[galleryUi.activeNodeId];
    if (activeNode && activeNode.eventId) {
      const ev = state.events.find((x) => x.id === activeNode.eventId);
      if (ev && ev.aiCuratedFolderCreated) return ev;
    }
    return getVisibleEventsForCurrentUser().find((ev) => ev.aiCuratedFolderCreated) || null;
  }

  function renderGalleryChatButton() {
    const btn = document.getElementById("gallery-chat-tab-btn");
    const toolbarBtn = document.getElementById("gallery-toolbar-chat-btn");
    const countEl = document.getElementById("gallery-chat-count");
    const chatEv = getGalleryChatEvent();
    if (btn) btn.classList.toggle("hidden", !chatEv);
    if (toolbarBtn) toolbarBtn.classList.toggle("hidden", !chatEv);
    if (countEl && chatEv) {
      countEl.textContent = (chatEv.chatMessages || []).length;
    }
  }

  function renderGalleryChatDrawer() {
    const ev = state.events.find((x) => x.id === gchatUi.eventId) || getGalleryChatEvent();
    if (!ev) return;
    gchatUi.eventId = ev.id;
    const photos = (ev.aiCuratedPhotos && ev.aiCuratedPhotos.length ? ev.aiCuratedPhotos : ev.photos || []).filter((p) => p.status !== "deleted");

    document.getElementById("gchat-drawer-title").textContent = "Client & Staff Chat";
    document.getElementById("gchat-drawer-subtitle").textContent = `${ev.title} · Tag a photo to request an edit`;

    const strip = document.getElementById("gchat-photo-strip");
    if (strip) {
      strip.innerHTML = photos
        .map((p) => `
          <button type="button" class="gchat-thumb ${gchatUi.targetPhotoId === p.id ? "active" : ""}" data-gchat-photo="${escapeHtml(p.id)}" title="${escapeHtml(p.title || "Photo")}">
            <img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.title || "Photo")}" />
          </button>
        `)
        .join("");
    }

    const tagged = photos.find((p) => p.id === gchatUi.targetPhotoId);
    const labelEl = document.getElementById("gchat-target-label");
    if (labelEl) {
      labelEl.textContent = tagged ? `Tagged for edit: ${tagged.title}` : "No photo tagged (click any photo above)";
    }

    const msgsEl = document.getElementById("gchat-messages");
    if (msgsEl) {
      const msgs = ev.chatMessages || [];
      msgsEl.innerHTML = msgs.length
        ? msgs
            .map((m) => `
              <div class="gchat-msg ${m.senderRole === "client" ? "client" : "staff"}">
                <div class="gchat-msg-head">
                  <b>${escapeHtml(m.senderName)}</b>
                  <small>${escapeHtml(m.timestamp || "")}</small>
                </div>
                ${m.photoTitle ? `<span class="gchat-msg-tag">Edit photo: ${escapeHtml(m.photoTitle)}</span>` : ""}
                ${m.drawingDataUrl ? `<img src="${escapeHtml(m.drawingDataUrl)}" alt="Client markup drawing" style="width:100%;max-height:150px;object-fit:cover;border-radius:8px;border:1px solid var(--line);margin:6px 0;" />` : ""}
                <p>${escapeHtml(m.text)}</p>
                ${m.audioUrl ? `<audio controls src="${escapeHtml(m.audioUrl)}"></audio>` : ""}
                ${m.photoId && state.currentUser.role !== "client" ? `<div style="margin-top:6px;"><label class="btn sm light" style="cursor:pointer;">Replace Photo<input type="file" data-gchat-replace="${escapeHtml(m.photoId)}" accept="image/*" hidden /></label></div>` : ""}
              </div>
            `)
            .join("")
        : '<div class="muted" style="padding:16px 0;text-align:center;">No edit messages yet. Tag a photo and send a note!</div>';
    }
  }

  function openGalleryChatDrawer(evOverride) {
    const ev = evOverride || getGalleryChatEvent();
    if (!ev) return;
    gchatUi.eventId = ev.id;
    renderGalleryChatDrawer();
    document.getElementById("galleryChatDrawer")?.classList.add("show");
  }

  /* ---------------------------------------------------------
     AI Photo Tools Drawer (Duplicate, Blur, Color + Verify & Client Link)
  --------------------------------------------------------- */
  const aiUi = {
    eventId: null,
    filter: "all",
    activeTools: new Set()
  };

  function buildClientGalleryLink(ev) {
    const storeId = getStoreId();
    const token = ev.clientDriveToken || ev.privateToken || "prv_m8k29a";
    let k = "";
    try {
      k = typeof btoa === "function" ? btoa(token) : "";
    } catch (_) {}
    const qs = `store=${encodeURIComponent(storeId)}&event=${encodeURIComponent(ev.id)}${k ? `&k=${encodeURIComponent(k)}` : ""}`;
    if (window.location && window.location.href) {
      const base = window.location.href.split("#")[0].split("?")[0].replace(/[^/]*$/, "");
      return `${base}drive-home.html?${qs}`;
    }
    return `drive-home.html?${qs}`;
  }

  function runAiToolScan(ev, tool) {
    if (!ev || !Array.isArray(ev.photos)) return;
    const photos = ev.photos.filter((p) => p.status !== "deleted");
    if (!photos.length) {
      showToast("Upload raw photos first to run AI tools.");
      return;
    }

    const toolsToRun = tool === "all" ? ["duplicate", "blurry", "color"] : [tool];
    toolsToRun.forEach((t) => aiUi.activeTools.add(t));

    photos.forEach((p, idx) => {
      if (p.aiApproved === undefined) p.aiApproved = p.status !== "flagged";
      if (toolsToRun.includes("duplicate") && !p.issue && idx % 5 === 1) {
        p.status = "flagged";
        p.issue = "duplicate";
        p.aiApproved = false;
      }
      if (toolsToRun.includes("blurry") && !p.issue && idx % 5 === 2) {
        p.status = "flagged";
        p.issue = "blurry";
        p.aiApproved = false;
      }
      if (toolsToRun.includes("color")) {
        if (!p.issue && idx % 5 === 3) {
          p.status = "flagged";
          p.issue = "color";
          p.aiApproved = false;
        } else if (p.status === "clean" || p.status === "kept") {
          p.aiColorCorrected = true;
          p.note = `${p.note || "Studio Photo"} · AI Color & Align Fixed`;
        }
      }
    });
    saveState();
  }

  function renderAiToolsDrawer() {
    const body = document.getElementById("ai-drawer-body");
    if (!body) return;
    const ev = state.events.find((x) => x.id === aiUi.eventId) || getActiveEvent();
    if (!ev) {
      body.innerHTML = `<div class="gallery-empty"><b>No event selected</b><p class="sub">Select or confirm an event first.</p></div>`;
      return;
    }
    aiUi.eventId = ev.id;
    document.getElementById("ai-drawer-title").textContent = "AI Photo Tools";
    document.getElementById("ai-drawer-subtitle").textContent = `${ev.title} · ${(ev.photos || []).length} total file(s)`;

    const allPhotos = (ev.photos || []).filter((p) => p.status !== "deleted");
    const cleanPhotos = allPhotos.filter((p) => p.status === "clean" || p.status === "kept");
    const dupPhotos = allPhotos.filter((p) => p.status === "flagged" && p.issue === "duplicate");
    const blurPhotos = allPhotos.filter((p) => p.status === "flagged" && p.issue === "blurry");
    const colorPhotos = allPhotos.filter((p) => p.status === "flagged" && p.issue === "color");

    const filtered = allPhotos.filter((p) => {
      if (aiUi.filter === "all") return true;
      if (aiUi.filter === "clean") return p.status === "clean" || p.status === "kept";
      return p.status === "flagged" && p.issue === aiUi.filter;
    });

    const approvedCount = allPhotos.filter((p) => p.aiApproved !== false).length;
    const clientToken = ev.clientDriveToken || ev.privateToken || "prv_m8k29a";
    const clientUrl = ev.aiCuratedFolderCreated ? buildClientGalleryLink(ev) : "";

    body.innerHTML = `
      <div class="detail-card">
        <h4>AI Scan &amp; Auto-Fix Tools</h4>
        <div class="ai-tools-grid">
          <button type="button" class="ai-tool-btn ${aiUi.activeTools.has("duplicate") ? "active" : ""}" data-ai-tool="duplicate">
            <span>Duplicate Scan</span><span>${dupPhotos.length}</span>
          </button>
          <button type="button" class="ai-tool-btn ${aiUi.activeTools.has("blurry") ? "active" : ""}" data-ai-tool="blurry">
            <span>Blur Detection</span><span>${blurPhotos.length}</span>
          </button>
          <button type="button" class="ai-tool-btn ${aiUi.activeTools.has("color") ? "active" : ""}" data-ai-tool="color">
            <span>Color &amp; Align Fix</span><span>${colorPhotos.length}</span>
          </button>
          <button type="button" class="ai-tool-btn" data-ai-tool="all">
            <span>Run All AI Tools</span><span>✦</span>
          </button>
        </div>
      </div>

      <div class="detail-card">
        <h4>Detected Values &amp; Employee Validation (${approvedCount} added)</h4>
        <div class="detail-stat-strip">
          <div class="detail-stat-pill"><strong>${allPhotos.length}</strong><span>All Files</span></div>
          <div class="detail-stat-pill"><strong>${cleanPhotos.length}</strong><span>Clean</span></div>
          <div class="detail-stat-pill"><strong>${dupPhotos.length + blurPhotos.length + colorPhotos.length}</strong><span>Flagged</span></div>
        </div>
        <div class="ai-filter-row">
          <button type="button" class="ai-filter-pill ${aiUi.filter === "all" ? "active" : ""}" data-ai-filter="all">All (${allPhotos.length})</button>
          <button type="button" class="ai-filter-pill ${aiUi.filter === "clean" ? "active" : ""}" data-ai-filter="clean">Clean (${cleanPhotos.length})</button>
          <button type="button" class="ai-filter-pill ${aiUi.filter === "duplicate" ? "active" : ""}" data-ai-filter="duplicate">Duplicate (${dupPhotos.length})</button>
          <button type="button" class="ai-filter-pill ${aiUi.filter === "blurry" ? "active" : ""}" data-ai-filter="blurry">Blur (${blurPhotos.length})</button>
          <button type="button" class="ai-filter-pill ${aiUi.filter === "color" ? "active" : ""}" data-ai-filter="color">Color (${colorPhotos.length})</button>
        </div>
        <div class="ai-photo-list">
          ${filtered.length
            ? filtered.map((p) => {
                const isAdded = p.aiApproved !== false;
                const issueLabel = p.status === "flagged" ? (p.issue || "Flagged") : p.aiColorCorrected ? "AI Color Fixed" : "Clean";
                return `
                  <div class="ai-photo-row ${isAdded ? "" : "removed"}">
                    <div class="ai-photo-left">
                      <img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.title || "Photo")}" />
                      <div class="ai-photo-meta">
                        <b>${escapeHtml(p.title || "Photo.jpg")}</b>
                        <small>${escapeHtml(issueLabel)} · ${isAdded ? "Added" : "Removed"}</small>
                      </div>
                    </div>
                    <div class="ai-photo-actions">
                      <button type="button" class="btn sm light ${isAdded ? "active-add" : ""}" data-ai-add="${escapeHtml(p.id)}">Add</button>
                      <button type="button" class="btn sm light ${!isAdded ? "active-rem" : ""}" data-ai-remove="${escapeHtml(p.id)}">Remove</button>
                    </div>
                  </div>
                `;
              }).join("")
            : '<div class="muted" style="padding:12px 0;">No photos in this filter. Upload raw photos first.</div>'}
        </div>
      </div>

      <div class="detail-card">
        <h4>Verify &amp; Publish Client Folder</h4>
        <button type="button" class="btn full-width" id="ai-create-folder-btn">Create AI Curated Folder &amp; Generate Client Link</button>
        ${clientUrl ? `
          <div class="detail-kv-grid" style="margin-top:8px;">
            <div class="detail-kv"><span>Studio Code</span><b class="detail-mono">${escapeHtml(getStoreId())}</b></div>
            <div class="detail-kv"><span>Client Token</span><b class="detail-mono">${escapeHtml(clientToken)}</b></div>
          </div>
          <div class="detail-url-box" style="margin-top:8px;">
            <span class="detail-url-text">${escapeHtml(clientUrl)}</span>
            <button type="button" class="btn sm light" id="ai-copy-client-link-btn" data-copy-url="${escapeHtml(clientUrl)}">Copy</button>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;flex-wrap:wrap;">
            <button type="button" class="btn sm light" id="ai-open-chat-btn">💬 Client &amp; Staff Chat</button>
            <button type="button" class="btn sm soft" id="ai-preview-client-btn">Open StudioDrive Web ↗</button>
          </div>
        ` : ""}
      </div>
    `;
  }

  function openAiToolsDrawer(evOverride) {
    const nodeMap = buildGalleryNodes();
    const activeNode = nodeMap[galleryUi.activeNodeId];
    const targetEv = evOverride || (activeNode && activeNode.eventId ? state.events.find((x) => x.id === activeNode.eventId) : getActiveEvent());
    aiUi.eventId = targetEv ? targetEv.id : null;
    aiUi.filter = "all";
    renderAiToolsDrawer();
    document.getElementById("aiToolsDrawer")?.classList.add("show");
  }

  /* ---------------------------------------------------------
     Page 4: Photo Upload & Auto Review
  --------------------------------------------------------- */
  function renderUploadPage(event) {
    if (!event) {
      document.getElementById("upload-client-name").textContent = "Unassigned";
      document.getElementById("upload-stats").innerHTML = "";
      document.getElementById("clean-gallery").innerHTML = '<p class="muted">No event assigned to you yet.</p>';
      document.getElementById("flagged-gallery").innerHTML = "";
      return;
    }

    document.getElementById("upload-client-name").textContent = event.clientName;
    const cleanPhotos = event.photos.filter((p) => p.status === "clean" || p.status === "kept");
    const flaggedPhotos = event.photos.filter((p) => p.status === "flagged");
    const dupCount = flaggedPhotos.filter((p) => p.issue === "duplicate").length;
    const blurCount = flaggedPhotos.filter((p) => p.issue === "blurry").length;
    const colorCount = flaggedPhotos.filter((p) => p.issue === "color").length;

    document.getElementById("clean-count").textContent = cleanPhotos.length;
    document.getElementById("flagged-count").textContent = flaggedPhotos.length;

    const approvalBadge = document.getElementById("folder-approval-badge");
    approvalBadge.textContent = event.folderApproved ? "Folder approved" : "Review needed";
    approvalBadge.className = `status ${event.folderApproved ? "" : "warn"}`;

    document.getElementById("upload-stats").innerHTML = `
      <div class="card stat"><div class="stathead">Clean photos</div><strong>${cleanPhotos.length}</strong><div class="trend">${escapeHtml(event.title)}</div></div>
      <div class="card stat"><div class="stathead">Potential duplicates</div><strong>${dupCount}</strong><div class="trend">Flagged below</div></div>
      <div class="card stat"><div class="stathead">Blur detected</div><strong>${blurCount}</strong><div class="trend">Out of focus</div></div>
      <div class="card stat"><div class="stathead">Color / alignment</div><strong>${colorCount}</strong><div class="muted">Visual alerts</div></div>
    `;

    const cleanEl = document.getElementById("clean-gallery");
    if (cleanPhotos.length === 0) {
      cleanEl.innerHTML = '<p class="muted">Upload a folder or click "Load sample folder (12)" above.</p>';
    } else {
      cleanEl.innerHTML = cleanPhotos
        .map(
          (p) => `
          <div class="photo">
            <span class="photo-tag clean">${p.status === "kept" ? "Kept" : "Clean"}</span>
            <img src="${p.dataUrl}" alt="${escapeHtml(p.title)}" />
            <div class="photolabel">
              <div class="photolabel-row">
                <span class="photolabel-title">${escapeHtml(p.title)}</span>
                <span>✓</span>
              </div>
              <span class="muted">${escapeHtml(p.issueReason || "Ready")}</span>
            </div>
          </div>
        `
        )
        .join("");
    }

    document.querySelectorAll("[data-issue-filter]").forEach((btn) => {
      const active = btn.dataset.issueFilter === state.issueFilter;
      btn.className = `btn ${active ? "soft" : "light"} sm`;
    });

    const visibleFlagged = state.issueFilter === "all" ? flaggedPhotos : flaggedPhotos.filter((p) => p.issue === state.issueFilter);
    const flaggedEl = document.getElementById("flagged-gallery");
    if (visibleFlagged.length === 0) {
      flaggedEl.innerHTML = '<p class="muted">No flagged photos in this filter.</p>';
    } else {
      flaggedEl.innerHTML = visibleFlagged
        .map(
          (p) => `
          <div class="photo flag">
            <span class="photo-tag">${escapeHtml(p.issue || "Review")}</span>
            <img src="${p.dataUrl}" alt="${escapeHtml(p.title)}" />
            <div class="photolabel">
              <div class="photolabel-row">
                <span class="photolabel-title">${escapeHtml(p.title)}</span>
              </div>
              <span class="muted">${escapeHtml(p.issueReason)}</span>
              <div class="photo-btns">
                <button type="button" class="btn soft" data-keep-photo="${escapeHtml(p.id)}">Keep</button>
                <button type="button" class="btn danger" data-delete-photo="${escapeHtml(p.id)}">Delete</button>
              </div>
            </div>
          </div>
        `
        )
        .join("");
    }
  }

  async function processUploadedFiles(fileList) {
    const event = getActiveEvent();
    if (!event) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name));
    if (files.length === 0) {
      showToast("No image files selected.");
      return;
    }

    showToast(`Scanning ${files.length} photo(s) for duplicates, blur & color...`);
    const seen = new Set();
    const scanned = [];

    for (const file of files.slice(0, 24)) {
      const analysis = await analyzeImageFile(file, seen);
      scanned.push({
        id: "ph-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        title: file.name,
        dataUrl: analysis.thumbUrl,
        issue: analysis.issue,
        issueReason: analysis.reason,
        status: analysis.issue ? "flagged" : "clean",
        selectedByClient: false,
        edits: { brightness: 100, contrast: 100, saturate: 100, rotate: 0 }
      });
    }

    event.photos = event.photos.concat(scanned);
    event.folderApproved = false;
    saveState();
    renderAll();
    showToast(`Scan complete: ${scanned.filter((p) => !p.issue).length} clean, ${scanned.filter((p) => p.issue).length} flagged.`);
  }

  function analyzeImageFile(file, seen) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 480 / img.width);
          const w = Math.max(64, Math.round(img.width * scale));
          const h = Math.max(64, Math.round(img.height * scale));
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          const thumbUrl = c.toDataURL("image/jpeg", 0.78);

          const sc = document.createElement("canvas");
          sc.width = 48;
          sc.height = 48;
          const sctx = sc.getContext("2d");
          sctx.drawImage(img, 0, 0, 48, 48);
          const data = sctx.getImageData(0, 0, 48, 48).data;

          let totalLum = 0, rSum = 0, gSum = 0, bSum = 0, edgeDiff = 0;
          const lums = [];
          for (let i = 0; i < data.length; i += 4) {
            const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            lums.push(lum);
            totalLum += lum;
            rSum += data[i];
            gSum += data[i + 1];
            bSum += data[i + 2];
          }
          for (let y = 0; y < 47; y++) {
            for (let x = 0; x < 47; x++) {
              const idx = y * 48 + x;
              edgeDiff += Math.abs(lums[idx] - lums[idx + 1]) + Math.abs(lums[idx] - lums[idx + 48]);
            }
          }
          const px = 48 * 48;
          const avgLum = totalLum / px;
          const avgEdge = edgeDiff / (47 * 47);
          const sig = `${Math.round(avgLum / 6)}-${Math.round(rSum / px / 10)}-${Math.round(gSum / px / 10)}-${file.size}`;

          let issue = null;
          let reason = "Sharp focus";
          if (seen.has(sig)) {
            issue = "duplicate";
            reason = "Duplicate of uploaded shot";
          } else {
            seen.add(sig);
            if (avgEdge < 10) {
              issue = "blurry";
              reason = "Low edge sharpness";
            } else if (avgLum < 45 || avgLum > 220 || Math.abs(rSum - bSum) / px > 75) {
              issue = "color";
              reason = avgLum < 45 ? "Underexposed frame" : avgLum > 220 ? "Overexposed highlights" : "Color cast detected";
            }
          }
          resolve({ thumbUrl, issue, reason });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------------------------------------------------------
     Page 5: Client Selection
  --------------------------------------------------------- */
  function renderSelectionPage(event) {
    if (!event) {
      document.getElementById("privacy-notice").textContent = "No assigned event selected.";
      document.getElementById("client-gallery").innerHTML = "";
      return;
    }

    const isEmployee = state.currentUser.role === "employee";
    const notice = document.getElementById("privacy-notice");
    notice.innerHTML = isEmployee
      ? `🔒 Privacy mode active for <b>${escapeHtml(event.clientName)}</b>: client phone (•••• ••••) and email (••••@••••.com) are hidden from employees.`
      : `🔒 Privacy mode enabled for <b>${escapeHtml(event.clientName)}</b> (${escapeHtml(event.clientPhone)} · ${escapeHtml(event.clientEmail)}). Employees cannot see these contact details.`;

    document.getElementById("private-share-url").value = `https://studiopro.app/gallery/${event.id}?token=${event.privateToken}`;
    document.getElementById("delivery-log").innerHTML = event.deliveryLogs.map((l) => `<div>✓ ${escapeHtml(l)}</div>`).join("");

    const badge = document.getElementById("selection-status-badge");
    badge.textContent = event.selectionSubmitted ? "Submitted to editor" : "Waiting for client";
    badge.className = `status ${event.selectionSubmitted ? "" : "warn"}`;

    const cleanPhotos = event.photos.filter((p) => p.status === "clean" || p.status === "kept");
    const pickedCount = cleanPhotos.filter((p) => p.selectedByClient).length;
    document.getElementById("selection-gallery-title").textContent = `${event.title} — Client gallery`;
    document.getElementById("selected-count").textContent = `${pickedCount} photos selected`;

    const grid = document.getElementById("client-gallery");
    if (cleanPhotos.length === 0) {
      grid.innerHTML = '<p class="muted">No clean photos ready yet. Approve photos in Photo Review first.</p>';
    } else {
      grid.innerHTML = cleanPhotos
        .map(
          (p) => `
          <div class="photo ${p.selectedByClient ? "selected" : ""}" data-toggle-pick="${escapeHtml(p.id)}">
            <img src="${p.dataUrl}" alt="${escapeHtml(p.title)}" />
            <span class="check">${p.selectedByClient ? "✓" : "＋"}</span>
            <div class="photolabel">
              <div class="photolabel-row">
                <span class="photolabel-title">${escapeHtml(p.title)}</span>
                <span>${p.selectedByClient ? "♥" : "♡"}</span>
              </div>
            </div>
          </div>
        `
        )
        .join("");
    }
  }

  /* ---------------------------------------------------------
     Page 6: Editing & Voice Feedback
  --------------------------------------------------------- */
  function renderEditingPage(event) {
    if (!event) {
      document.getElementById("proof-viewer").innerHTML = '<p class="muted">No assigned event selected.</p>';
      document.getElementById("proof-photo-grid").innerHTML = "";
      document.getElementById("chat-messages").innerHTML = "";
      return;
    }

    const selected = event.photos.filter((p) => (p.status === "clean" || p.status === "kept") && p.selectedByClient);
    const proofBadge = document.getElementById("proof-status-badge");
    proofBadge.textContent = event.proofPdf ? "Proof uploaded" : "Awaiting proof";
    proofBadge.className = `status ${event.proofPdf ? "" : "warn"}`;

    const proofBox = document.getElementById("proof-viewer");
    if (!event.proofPdf) {
      proofBox.innerHTML = `
        <div style="font-size:32px;color:var(--green);">▤</div>
        <b>No proof PDF uploaded yet</b>
        <p class="muted">Upload a proof PDF or click "Generate sample proof".</p>
      `;
    } else if (event.proofPdf.type === "uploaded" && event.proofPdf.url) {
      proofBox.innerHTML = `
        <b>${escapeHtml(event.proofPdf.name)}</b>
        <p class="muted">Uploaded ${escapeHtml(event.proofPdf.uploadedAt)}</p>
        <iframe src="${event.proofPdf.url}" title="Proof PDF" style="width:100%;height:220px;border:1px solid var(--line);border-radius:8px;margin-top:8px;"></iframe>
      `;
    } else {
      proofBox.innerHTML = `
        <b>${escapeHtml(event.proofPdf.name)}</b>
        <p class="muted">${selected.length} edited layouts · ${escapeHtml(event.proofPdf.uploadedAt)}</p>
        <div class="proof-thumbs">
          ${selected.map((p) => `<img src="${p.dataUrl}" alt="${escapeHtml(p.title)}" />`).join("") || '<span class="muted">Pick photos in Client Selection first.</span>'}
        </div>
      `;
    }

    const targetPhoto = selected.find((p) => p.id === state.chatTargetPhotoId);
    document.getElementById("chat-target-label").textContent = targetPhoto
      ? `Tagging: ${targetPhoto.title}`
      : "No photo tagged (click any photo)";

    document.getElementById("proof-photo-grid").innerHTML =
      selected.length === 0
        ? '<p class="muted">No client-selected photos yet.</p>'
        : selected
            .map(
              (p) => `
              <div class="photo ${state.chatTargetPhotoId === p.id ? "selected" : ""}" data-target-photo="${escapeHtml(p.id)}">
                <img src="${p.dataUrl}" alt="${escapeHtml(p.title)}" style="height:105px;" />
                <span class="check">${state.chatTargetPhotoId === p.id ? "✓" : "💬"}</span>
                <div class="photolabel">
                  <span class="photolabel-title">${escapeHtml(p.title)}</span>
                </div>
              </div>
            `
            )
            .join("");

    document.getElementById("chat-sender-badge").textContent =
      state.currentUser.role === "client" ? "Client" : state.currentUser.role === "employee" ? "Staff" : "Owner";

    const chatEl = document.getElementById("chat-messages");
    if (event.chatMessages.length === 0) {
      chatEl.innerHTML = '<div class="muted">No messages yet. Tag a photo and type or record a voice note.</div>';
    } else {
      chatEl.innerHTML = event.chatMessages
        .map(
          (m) => `
          <div class="bubble ${m.senderRole === "client" ? "" : "mine"}">
            <div class="bubble-head">
              <b>${escapeHtml(m.senderName)}</b>
              <span>${escapeHtml(m.timestamp)}</span>
            </div>
            ${m.photoTitle ? `<button type="button" class="bubble-photo-pill" data-target-photo="${escapeHtml(m.photoId)}">📷 ${escapeHtml(m.photoTitle)}</button>` : ""}
            ${m.text ? `<div>${escapeHtml(m.text)}</div>` : ""}
            ${m.audioUrl ? `<audio controls src="${m.audioUrl}"></audio>` : ""}
          </div>
        `
        )
        .join("");
      chatEl.scrollTop = chatEl.scrollHeight;
    }
  }

  function addChatMessage({ text = "", audioUrl = "" }) {
    const event = getActiveEvent();
    if (!event) return;
    const trimmed = text.trim();
    if (!trimmed && !audioUrl) return;
    const target = event.photos.find((p) => p.id === state.chatTargetPhotoId);
    const senderName =
      state.currentUser.role === "client"
        ? `${event.clientName} (Client)`
        : `${state.currentUser.name} (${state.currentUser.label || "Staff"})`;

    event.chatMessages.push({
      id: "msg-" + Date.now(),
      senderRole: state.currentUser.role,
      senderName,
      photoId: target ? target.id : "",
      photoTitle: target ? target.title : "",
      text: trimmed,
      audioUrl,
      timestamp: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    });
    saveState();
    renderEditingPage(event);
  }

  async function toggleVoiceRecording() {
    const btn = document.getElementById("record-voice-btn");
    const timerEl = document.getElementById("record-timer");
    if (isRecording) {
      isRecording = false;
      clearInterval(recordInterval);
      btn.classList.remove("rec-active");
      btn.textContent = "🎙 Voice";
      timerEl.classList.add("hidden");
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
      } else {
        const wavUrl = createSampleVoiceWavDataUrl(410, Math.max(0.7, Math.min(1.5, recordSeconds || 0.8)));
        addChatMessage({ text: `Voice Note (${recordSeconds || 1}s)`, audioUrl: wavUrl });
        showToast("Voice note sent.");
      }
      return;
    }

    isRecording = true;
    recordSeconds = 0;
    btn.classList.add("rec-active");
    btn.textContent = "■ Stop";
    timerEl.textContent = "0:00";
    timerEl.classList.remove("hidden");
    recordInterval = setInterval(() => {
      recordSeconds += 1;
      timerEl.textContent = `0:${String(recordSeconds).padStart(2, "0")}`;
    }, 1000);

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recordedChunks = [];
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) recordedChunks.push(e.data);
        };
        mediaRecorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(recordedChunks, { type: "audio/webm" });
          const reader = new FileReader();
          reader.onloadend = () => {
            addChatMessage({ text: `Voice Note (${Math.max(1, recordSeconds)}s)`, audioUrl: reader.result });
            showToast("Voice note sent.");
          };
          reader.readAsDataURL(blob);
        };
        mediaRecorder.start();
        return;
      } catch (_) {
        mediaRecorder = null;
      }
    }
  }

  /* ---------------------------------------------------------
     Page 7: Final 3-Way Approval
  --------------------------------------------------------- */
  function renderApprovalPage(event) {
    if (!event) {
      document.getElementById("approval-event-title").textContent = "No assigned event";
      document.getElementById("approval-chain-rows").innerHTML = "";
      return;
    }

    const { client, employee, owner } = event.approvals;
    const count = [client, employee, owner].filter(Boolean).length;
    const badge = document.getElementById("approval-summary-badge");
    badge.textContent = `${count} of 3 approvals`;
    badge.className = `status ${count === 3 ? "" : "warn"}`;

    document.getElementById("approval-event-title").textContent = event.title;
    const selectedCount = event.photos.filter((p) => p.selectedByClient).length;
    document.getElementById("approval-event-meta").textContent = `${selectedCount} selected photos · ${event.proofPdf ? event.proofPdf.name : "Proof pending"}`;

    document.getElementById("s1").classList.toggle("done", client);
    document.getElementById("s2").classList.toggle("done", employee);
    document.getElementById("s3").classList.toggle("done", owner);

    document.getElementById("approval-chain-rows").innerHTML = `
      <div class="eventrow">
        <div class="avatar">${escapeHtml(initials(event.clientName))}</div>
        <div class="grow"><b>1. Client approval</b><small>${escapeHtml(event.clientName)} confirms final edits</small></div>
        <span class="status ${client ? "" : "warn"}">${client ? "Approved" : "Pending"}</span>
        <button type="button" class="btn light sm" data-approve-step="client" ${client ? "disabled" : ""}>${client ? "Done ✓" : "Mark done"}</button>
      </div>
      <div class="eventrow">
        <div class="avatar">ST</div>
        <div class="grow"><b>2. Employee approval</b><small>Assigned staff confirms quality &amp; exports</small></div>
        <span class="status ${employee ? "" : client ? "warn" : "gray"}">${employee ? "Approved" : client ? "Ready" : "Waiting"}</span>
        <button type="button" class="btn light sm" data-approve-step="employee" ${!client || employee ? "disabled" : ""}>${employee ? "Done ✓" : "Mark done"}</button>
      </div>
      <div class="eventrow">
        <div class="avatar">${escapeHtml(initials(state.owner.name))}</div>
        <div class="grow"><b>3. Studio owner approval</b><small>Close event and publish album to Client Cloud Drive</small></div>
        <span class="status ${owner ? "" : employee ? "warn" : "gray"}">${owner ? "Closed" : employee ? "Ready" : "Waiting"}</span>
        <button type="button" class="btn sm" data-approve-step="owner" ${!employee || owner ? "disabled" : ""}>${owner ? "Closed ✓" : "Approve & close"}</button>
      </div>
    `;
  }

  /* ---------------------------------------------------------
     Page 8: Client Cloud Drive & Photo Tools
  --------------------------------------------------------- */
  function renderDrivePage() {
    const shell = document.getElementById("drive-preview-shell");
    shell.classList.toggle("mobile-frame", state.drive.deviceMode === "mobile");

    document.querySelectorAll("[data-device-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.deviceMode === state.drive.deviceMode);
    });

    const totalSaved = state.drive.folders.reduce((s, f) => s + f.photos.length, 0);
    document.getElementById("drive-stats").innerHTML = `
      <div class="card stat"><div class="stathead">Storage used</div><strong>24.8 GB</strong><div class="bar"><i style="width:25%"></i></div><small class="muted">of 100 GB</small></div>
      <div class="card stat"><div class="stathead">Client folders</div><strong>${state.drive.folders.length}</strong><div class="muted">${totalSaved} saved photos</div></div>
      <div class="card stat"><div class="stathead">Active plan</div><strong style="font-size:21px;">${state.drive.plan === "yearly" ? "Yearly Vault" : "Monthly Plus"}</strong><div class="trend">Auto-renew active</div></div>
      <div class="card stat"><div class="stathead">Access mode</div><strong style="font-size:21px;">${state.drive.deviceMode === "mobile" ? "Mobile App" : "Web Drive"}</strong><div class="muted">View anywhere</div></div>
    `;

    document.getElementById("drive-plans-grid").innerHTML = `
      <div class="drivecard ${state.drive.plan === "monthly" ? "active-folder" : ""}">
        <b>Monthly Cloud</b>
        <h2>$9 <small class="muted">/ month</small></h2>
        <p class="muted">100 GB storage · Web &amp; mobile viewer</p>
        <button type="button" class="btn ${state.drive.plan === "monthly" ? "soft" : "light"} sm" data-select-plan="monthly">${state.drive.plan === "monthly" ? "Active plan" : "Switch to monthly"}</button>
      </div>
      <div class="drivecard ${state.drive.plan === "yearly" ? "active-folder" : ""}">
        <span class="status" style="align-self:flex-start;">Save 18%</span>
        <b>Yearly Cloud</b>
        <h2>$89 <small class="muted">/ year</small></h2>
        <p class="muted">250 GB storage · Family sharing + photo tools</p>
        <button type="button" class="btn ${state.drive.plan === "yearly" ? "soft" : "light"} sm" data-select-plan="yearly">${state.drive.plan === "yearly" ? "Active plan" : "Switch to yearly"}</button>
      </div>
      <div class="drivecard">
        <b>Studio Archive</b>
        <h2>$199 <small class="muted">/ year</small></h2>
        <p class="muted">1 TB permanent vault · RAW + album backup</p>
        <button type="button" class="btn light sm" data-select-plan="yearly">Choose archive</button>
      </div>
    `;
  }

  /* ---------------------------------------------------------
     Built-In Photo Viewer & Editor Modal
  --------------------------------------------------------- */
  function openPhotoEditor(photoId) {
    const folder = state.drive.folders.find((f) => f.id === state.drive.activeFolderId);
    if (!folder) return;
    const photo = folder.photos.find((p) => p.id === photoId);
    if (!photo) return;

    editingDrivePhotoRef = { folderId: folder.id, photoId: photo.id };
    tempEdits = { ...(photo.edits || { brightness: 100, contrast: 100, saturate: 100, rotate: 0 }) };
    document.getElementById("editor-photo-subtitle").textContent = `${folder.name} — ${photo.title}`;
    document.getElementById("editor-preview-img").src = photo.dataUrl;
    const idx = folder.photos.findIndex((p) => p.id === photo.id);
    document.getElementById("viewer-counter").textContent = `${idx + 1} / ${folder.photos.length}`;
    syncEditorControls();
    document.getElementById("photo-editor-modal").classList.add("show");
  }

  function stepPhotoEditor(delta) {
    if (!editingDrivePhotoRef) return;
    const folder = state.drive.folders.find((f) => f.id === editingDrivePhotoRef.folderId);
    if (!folder || folder.photos.length === 0) return;
    const idx = folder.photos.findIndex((p) => p.id === editingDrivePhotoRef.photoId);
    const nextIdx = (idx + delta + folder.photos.length) % folder.photos.length;
    openPhotoEditor(folder.photos[nextIdx].id);
  }

  function syncEditorControls() {
    document.getElementById("edit-brightness").value = tempEdits.brightness;
    document.getElementById("edit-contrast").value = tempEdits.contrast;
    document.getElementById("edit-saturate").value = tempEdits.saturate;
    document.getElementById("val-brightness").textContent = `${tempEdits.brightness}%`;
    document.getElementById("val-contrast").textContent = `${tempEdits.contrast}%`;
    document.getElementById("val-saturate").textContent = `${tempEdits.saturate}%`;

    const img = document.getElementById("editor-preview-img");
    img.style.filter = `brightness(${tempEdits.brightness}%) contrast(${tempEdits.contrast}%) saturate(${tempEdits.saturate}%)`;
    img.style.transform = `rotate(${tempEdits.rotate}deg)`;
  }

  function downloadEditedPhoto() {
    const imgEl = document.getElementById("editor-preview-img");
    const img = new Image();
    img.onload = () => {
      const swap = tempEdits.rotate % 180 !== 0;
      const canvas = document.createElement("canvas");
      canvas.width = swap ? img.height || 300 : img.width || 400;
      canvas.height = swap ? img.width || 400 : img.height || 300;
      const ctx = canvas.getContext("2d");
      ctx.filter = `brightness(${tempEdits.brightness}%) contrast(${tempEdits.contrast}%) saturate(${tempEdits.saturate}%)`;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((tempEdits.rotate * Math.PI) / 180);
      ctx.drawImage(img, -(img.width || 400) / 2, -(img.height || 300) / 2);
      const a = document.createElement("a");
      a.download = "studiopro-edited.png";
      a.href = canvas.toDataURL("image/png");
      a.click();
      showToast("Edited photo downloaded.");
    };
    img.src = imgEl.src;
  }

  function formatShortDate(iso) {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function toIsoDate(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function renderDatePickerFor(rangeState, ids) {
    const labelEl = document.getElementById(ids.label);
    const triggerEl = document.getElementById(ids.trigger);
    const hintEl = document.getElementById(ids.hint);
    const monthEl = document.getElementById(ids.month);
    const gridEl = document.getElementById(ids.grid);
    if (!labelEl || !gridEl) return;

    const { from, to, year, month, preset } = rangeState;
    if (from && to) {
      labelEl.textContent = from === to ? formatShortDate(from) : `${formatShortDate(from)} – ${formatShortDate(to)}`;
      triggerEl.classList.add("has-range");
      if (hintEl) hintEl.textContent = `${formatShortDate(from)} → ${formatShortDate(to)}`;
    } else if (from) {
      labelEl.textContent = `From ${formatShortDate(from)}`;
      triggerEl.classList.add("has-range");
      if (hintEl) hintEl.textContent = "Select end date";
    } else {
      labelEl.textContent = "All dates";
      triggerEl.classList.remove("has-range");
      if (hintEl) hintEl.textContent = "Click start & end dates";
    }

    document.querySelectorAll(`[${ids.presetAttr}]`).forEach((btn) => {
      btn.classList.toggle("active", btn.dataset[ids.presetKey] === preset);
    });

    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    if (monthEl) {
      monthEl.textContent = firstDay.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    }

    let cells = "";
    for (let i = 0; i < firstDay.getDay(); i++) {
      cells += '<span class="cal-day empty"></span>';
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = toIsoDate(year, month, day);
      const isSelected = iso === from || iso === to;
      const inRange = from && to && iso > from && iso < to;
      const cls = isSelected ? "selected" : inRange ? "in-range" : "";
      cells += `<button type="button" class="cal-day ${cls}" data-pick-date="${iso}">${day}</button>`;
    }
    gridEl.innerHTML = cells;
  }

  function bindDatePickerFor(rangeState, ids, onChange) {
    const wrap = document.getElementById(ids.wrap);
    const trigger = document.getElementById(ids.trigger);
    const popover = document.getElementById(ids.popover);
    if (trigger && popover) {
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const isHidden = popover.classList.toggle("hidden");
        trigger.setAttribute("aria-expanded", String(!isHidden));
        if (!isHidden) renderDatePickerFor(rangeState, ids);
      });
      document.addEventListener("click", (e) => {
        if (wrap && !wrap.contains(e.target)) {
          popover.classList.add("hidden");
          trigger.setAttribute("aria-expanded", "false");
        }
      });
    }

    document.getElementById(ids.prev).addEventListener("click", (e) => {
      e.stopPropagation();
      rangeState.month -= 1;
      if (rangeState.month < 0) {
        rangeState.month = 11;
        rangeState.year -= 1;
      }
      renderDatePickerFor(rangeState, ids);
    });

    document.getElementById(ids.next).addEventListener("click", (e) => {
      e.stopPropagation();
      rangeState.month += 1;
      if (rangeState.month > 11) {
        rangeState.month = 0;
        rangeState.year += 1;
      }
      renderDatePickerFor(rangeState, ids);
    });

    document.getElementById(ids.grid).addEventListener("click", (e) => {
      e.stopPropagation();
      const dayBtn = e.target.closest("[data-pick-date]");
      if (!dayBtn) return;
      const picked = dayBtn.dataset.pickDate;
      rangeState.preset = "";
      if (!rangeState.from || (rangeState.from && rangeState.to)) {
        rangeState.from = picked;
        rangeState.to = "";
      } else if (picked < rangeState.from) {
        rangeState.to = rangeState.from;
        rangeState.from = picked;
      } else {
        rangeState.to = picked;
      }
      onChange();
    });

    document.querySelectorAll(`[${ids.presetAttr}]`).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const preset = btn.dataset[ids.presetKey];
        rangeState.preset = preset;
        const base = new Date("2026-12-28T00:00:00");
        if (preset === "all") {
          rangeState.from = "";
          rangeState.to = "";
        } else if (preset === "7d") {
          const end = new Date(base);
          end.setDate(end.getDate() + 7);
          rangeState.from = toIsoDate(base.getFullYear(), base.getMonth(), base.getDate());
          rangeState.to = toIsoDate(end.getFullYear(), end.getMonth(), end.getDate());
        } else if (preset === "30d") {
          const end = new Date(base);
          end.setDate(end.getDate() + 30);
          rangeState.from = toIsoDate(base.getFullYear(), base.getMonth(), base.getDate());
          rangeState.to = toIsoDate(end.getFullYear(), end.getMonth(), end.getDate());
        } else if (preset === "month") {
          const last = new Date(rangeState.year, rangeState.month + 1, 0);
          rangeState.from = toIsoDate(rangeState.year, rangeState.month, 1);
          rangeState.to = toIsoDate(last.getFullYear(), last.getMonth(), last.getDate());
        }
        onChange();
      });
    });

    document.getElementById(ids.clear).addEventListener("click", (e) => {
      e.stopPropagation();
      rangeState.from = "";
      rangeState.to = "";
      rangeState.preset = "all";
      onChange();
    });
  }

  function openBookingModal(eventToEdit = null) {
    const isEdit = Boolean(eventToEdit && eventToEdit.id);
    editingEventId = isEdit ? eventToEdit.id : null;
    document.getElementById("booking-modal-title").textContent = isEdit ? "Edit event" : "Create new event";
    document.getElementById("booking-submit-btn").textContent = isEdit ? "Save changes" : "Create event";

    if (isEdit) {
      document.getElementById("bname").value = eventToEdit.title || "";
      document.getElementById("bclient").value = eventToEdit.clientName || "";
      document.getElementById("bphone").value = eventToEdit.clientPhone || "";
      document.getElementById("bemail").value = eventToEdit.clientEmail || "";
      document.getElementById("bdate").value = eventToEdit.date || "2027-01-12";
      document.getElementById("btime").value = eventToEdit.time || "09:00";
      document.getElementById("bcost").value = eventToEdit.cost || 0;
      document.getElementById("bvenue").value = eventToEdit.venue || "";
      const bstatus = document.getElementById("bstatus");
      if (bstatus) bstatus.value = eventToEdit.folderApproved ? "Confirmed" : "Preparation";
    } else {
      document.getElementById("booking-form").reset();
      document.getElementById("bdate").value = "2027-01-12";
      document.getElementById("btime").value = "09:00";
      const bstatus = document.getElementById("bstatus");
      if (bstatus) bstatus.value = "Preparation";
    }

    const staffBox = document.getElementById("assign-staff-checkboxes");
    staffBox.innerHTML = state.employees
      .map((emp) => {
        const assigned = isEdit ? eventToEdit.assignedStaffIds.includes(emp.id) : true;
        const empPerms = getStaffEventGalleryPerms(isEdit ? eventToEdit : null, emp.id);
        return `
        <div class="perm-matrix-row ${assigned ? "" : "unassigned"}" data-staff-row="${escapeHtml(emp.id)}">
          <label class="perm-matrix-who">
            <input type="checkbox" name="assignedStaff" value="${escapeHtml(emp.id)}" ${assigned ? "checked" : ""} />
            <div class="perm-matrix-who-meta">
              <b>${escapeHtml(emp.name)}</b>
              <small>${escapeHtml(emp.role)}</small>
            </div>
          </label>
          <div class="perm-matrix-cell"><span class="perm-view-dot" title="View allowed">✓</span></div>
          ${EVENT_GALLERY_PERMS.map((pm) => `
            <div class="perm-matrix-cell">
              <input type="checkbox" name="staffGalleryPerm" data-emp-id="${escapeHtml(emp.id)}" value="${escapeHtml(pm.id)}" aria-label="${escapeHtml(emp.name)} ${escapeHtml(pm.label)}" ${empPerms[pm.id] ? "checked" : ""} ${assigned ? "" : "disabled"} />
            </div>
          `).join("")}
        </div>
      `;
      })
      .join("");

    staffBox.onchange = (ev) => {
      const assignCb = ev.target && ev.target.name === "assignedStaff" ? ev.target : null;
      if (!assignCb) return;
      const row = staffBox.querySelector(`[data-staff-row="${assignCb.value}"]`);
      if (row) {
        row.classList.toggle("unassigned", !assignCb.checked);
        row.querySelectorAll('input[name="staffGalleryPerm"]').forEach((c) => {
          c.disabled = !assignCb.checked;
        });
      }
    };

    const clientPerms = getClientEventGalleryPerms(isEdit ? eventToEdit : null);
    const permBox = document.getElementById("event-gallery-permissions");
    if (permBox) {
      permBox.innerHTML = `
        <div class="perm-matrix-row">
          <div class="perm-matrix-who">
            <div class="perm-matrix-who-meta">
              <b>Client Access</b>
              <small>Private link gallery</small>
            </div>
          </div>
          <div class="perm-matrix-cell"><span class="perm-view-dot" title="View allowed">✓</span></div>
          ${EVENT_GALLERY_PERMS.map((pm) => `
            <div class="perm-matrix-cell">
              <input type="checkbox" name="galleryPerm" value="${escapeHtml(pm.id)}" aria-label="Client ${escapeHtml(pm.label)}" ${clientPerms[pm.id] ? "checked" : ""} />
            </div>
          `).join("")}
        </div>
      `;
    }
    document.getElementById("bookingModal").classList.add("show");
  }

  const STAFF_ACCESS_OPTIONS = [
    { id: "dashboard", label: "Overview" },
    { id: "events", label: "Events & Bookings" },
    { id: "gallery", label: "Studio Gallery" },
    { id: "approval", label: "Final Approval" },
    { id: "drive", label: "Client Cloud Drive" },
    { id: "reports", label: "Reports" }
  ];

  function getStoreId() {
    return (state.owner && state.owner.studioCode) || "OLV-01";
  }

  function generateAccessToken() {
    return "tok_" + Math.random().toString(36).slice(2, 10);
  }

  function computeTokenExpiry(preset, customDate) {
    if (!preset || preset === "none") {
      return { expiresAt: "", label: "No expiry" };
    }
    if (preset === "custom") {
      const d = (customDate || "").trim();
      return { expiresAt: d, label: d ? `Custom (${d})` : "No expiry" };
    }
    const days = preset === "24h" ? 1 : preset === "30d" ? 30 : 7;
    const dt = new Date();
    dt.setDate(dt.getDate() + days);
    const isoDate = dt.toISOString().slice(0, 10);
    const presetText = preset === "24h" ? "24 hours" : preset === "30d" ? "30 days" : "7 days";
    return { expiresAt: isoDate, label: `${presetText} (${isoDate})` };
  }

  function isEmployeeTokenExpired(emp) {
    if (!emp || !emp.tokenExpiresAt) return false;
    const today = new Date().toISOString().slice(0, 10);
    return emp.tokenExpiresAt < today;
  }

  function buildStaffInviteLink(empId, storeId) {
    const base = window.location && window.location.origin && window.location.origin !== "null"
      ? `${window.location.origin}${window.location.pathname}`
      : "index.html";
    return `${base}?invite=1&store=${encodeURIComponent(storeId)}&emp=${encodeURIComponent(empId)}`;
  }

  function showStaffModalStep(step) {
    const basicEl = document.getElementById("staff-step-basic");
    const credsEl = document.getElementById("staff-step-creds");
    if (!basicEl || !credsEl) return;
    basicEl.classList.toggle("hidden", step === "creds");
    credsEl.classList.toggle("hidden", step !== "creds");
  }

  function openStaffDrawer(empToEdit = null) {
    const isEdit = Boolean(empToEdit && empToEdit.id);
    editingStaffId = isEdit ? empToEdit.id : null;
    document.getElementById("staff-modal-title").textContent = isEdit ? "Edit team member" : "Add team member";
    document.getElementById("staff-submit-btn").textContent = isEdit ? "Save changes" : "Add employee";

    showStaffModalStep("basic");

    const defaultAllowed = ["dashboard", "events", "gallery"];
    const selectedPages = isEdit && Array.isArray(empToEdit.allowedPages) && empToEdit.allowedPages.length
      ? empToEdit.allowedPages
      : defaultAllowed;

    if (isEdit) {
      document.getElementById("sname").value = empToEdit.name || "";
      document.getElementById("srole").value = empToEdit.role || "Candid photographer";
      document.getElementById("semail").value = empToEdit.email || "";
      document.getElementById("spass").value = empToEdit.password || "staff123";
      document.getElementById("sempcode").value = empToEdit.empCode || "";
      document.getElementById("sphone").value = empToEdit.phone || "";
      document.getElementById("sdept").value = empToEdit.department || "Field Shoot";
      document.getElementById("stype").value = empToEdit.employmentType || "Full-time";
      document.getElementById("sjoin").value = empToEdit.joiningDate || "";
      document.getElementById("ssalary").value = empToEdit.salary || "";
    } else {
      document.getElementById("staff-form").reset();
      document.getElementById("spass").value = "staff123";
      document.getElementById("sempcode").value = `EMP-00${state.employees.length + 1}`;
      document.getElementById("sjoin").value = "2026-12-28";
    }

    const accessContainer = document.getElementById("staff-access-checkboxes");
    if (accessContainer) {
      accessContainer.innerHTML = STAFF_ACCESS_OPTIONS.map((opt) => {
        const checked = selectedPages.includes(opt.id);
        return `
          <label class="chip-check">
            <input type="checkbox" name="staffAccessPage" value="${escapeHtml(opt.id)}" ${checked ? "checked" : ""} />
            <span>${escapeHtml(opt.label)}</span>
          </label>
        `;
      }).join("");
    }

    const storeId = (isEdit && empToEdit.storeId) || getStoreId();
    const token = (isEdit && empToEdit.accessToken) || "";
    document.getElementById("sstoreid").value = storeId;
    document.getElementById("stoken").value = token;

    const expirySelect = document.getElementById("stokenexpiry");
    const expiryDateInput = document.getElementById("stokenexpirydate");
    const preset = (isEdit && empToEdit.tokenExpiryPreset) || "7d";
    if (expirySelect) expirySelect.value = preset;
    if (expiryDateInput) {
      expiryDateInput.value = (isEdit && empToEdit.tokenExpiresAt) || computeTokenExpiry(preset, "").expiresAt;
    }

    const inviteBox = document.getElementById("staff-invite-box");
    const inviteInput = document.getElementById("staff-invite-link");
    if (isEdit && empToEdit.inviteLink && token) {
      inviteInput.value = empToEdit.inviteLink;
      inviteBox.classList.remove("hidden");
    } else {
      inviteInput.value = "";
      inviteBox.classList.add("hidden");
    }

    document.getElementById("staffModal").classList.add("show");
  }

  function openEventDetailsDrawer(ev) {
    const isEmployee = state.currentUser.role === "employee";
    const done = ev.approvals.client && ev.approvals.employee && ev.approvals.owner;
    const statusText = done ? "Completed" : ev.folderApproved ? "Confirmed" : "Preparation";
    const statusCls = done ? "" : ev.folderApproved ? "" : "warn";
    const team = ev.assignedStaffIds
      .map((id) => state.employees.find((e) => e.id === id))
      .filter(Boolean);
    const cleanCount = ev.photos.filter((p) => p.status === "clean" || p.status === "kept").length;
    const selectedCount = ev.photos.filter((p) => p.selectedByClient).length;

    document.getElementById("details-drawer-title").textContent = "Event Details";
    document.getElementById("details-drawer-subtitle").textContent = ev.title;
    document.getElementById("details-drawer-body").innerHTML = `
      <div class="detail-hero">
        <div class="detail-hero-left">
          <div class="detail-hero-avatar">▦</div>
          <div class="detail-hero-meta">
            <b>${escapeHtml(ev.title)}</b>
            <small>${escapeHtml(ev.date || "—")}${ev.time ? ` · ${escapeHtml(ev.time)}` : ""} · ${escapeHtml(ev.venue || "Studio")}</small>
          </div>
        </div>
        <span class="status ${statusCls}">${escapeHtml(statusText)}</span>
      </div>

      <div class="detail-card">
        <h4>Schedule &amp; package</h4>
        <div class="detail-kv-grid">
          <div class="detail-kv"><span>Shoot Date</span><b>${escapeHtml(ev.date || "—")} · ${escapeHtml(ev.time || "—")}</b></div>
          <div class="detail-kv"><span>Package Cost</span><b>$${Number(ev.cost || 0).toLocaleString()}</b></div>
          <div class="detail-kv full"><span>Location / Venue</span><b>${escapeHtml(ev.venue || "Studio")}</b></div>
        </div>
      </div>

      <div class="detail-card">
        <h4>Client information</h4>
        <div class="detail-kv-grid">
          <div class="detail-kv full"><span>Client Name</span><b>${escapeHtml(ev.clientName)}</b></div>
          <div class="detail-kv"><span>Phone</span><b>${isEmployee ? "Hidden for privacy" : escapeHtml(ev.clientPhone || "—")}</b></div>
          <div class="detail-kv"><span>Email</span><b>${isEmployee ? "Hidden for privacy" : escapeHtml(ev.clientEmail || "—")}</b></div>
        </div>
      </div>

      <div class="detail-card">
        <h4>Workflow progress</h4>
        <div class="detail-stat-strip">
          <div class="detail-stat-pill"><strong>${cleanCount}</strong><span>Clean Photos</span></div>
          <div class="detail-stat-pill"><strong>${selectedCount}</strong><span>Client Picks</span></div>
          <div class="detail-stat-pill"><strong>${ev.proofPdf ? "Ready" : "Pending"}</strong><span>Proof PDF</span></div>
        </div>
        ${ev.proofPdf ? `<div class="detail-kv full" style="margin-top:4px;"><span>Uploaded Proof</span><b>${escapeHtml(ev.proofPdf.name)}</b></div>` : ""}
      </div>

      <div class="detail-card">
        <h4>Assigned team &amp; individual access (${team.length})</h4>
        ${team.length
          ? `<div class="detail-kv-grid">${team.map((t) => `<div class="detail-kv full"><span>${escapeHtml(t.name)} · ${escapeHtml(t.role)}</span><b>${escapeHtml(formatPermsText(getStaffEventGalleryPerms(ev, t.id)))}</b></div>`).join("")}</div>`
          : '<span class="muted">No staff assigned</span>'}
      </div>

      <div class="detail-card">
        <h4>Client Gallery access</h4>
        <div class="detail-chips">
          <span class="detail-chip">View: Allowed</span>
          ${EVENT_GALLERY_PERMS.map((pm) => `<span class="detail-chip">${escapeHtml(pm.label)}: ${getClientEventGalleryPerms(ev)[pm.id] ? "Allowed" : "Off"}</span>`).join("")}
        </div>
      </div>
    `;
    document.getElementById("detailsDrawer").classList.add("show");
  }

  function openStaffDetailsDrawer(emp) {
    const assigned = state.events.filter((ev) => ev.assignedStaffIds.includes(emp.id));
    const accessLabels = (emp.allowedPages || [])
      .map((pid) => PAGE_TITLES[pid] || pid);
    const hasCreds = Boolean(emp.accessToken);
    const isExpired = hasCreds && isEmployeeTokenExpired(emp);
    const credStatus = !hasCreds ? "Not created" : isExpired ? "Expired" : "Active";
    const credCls = !hasCreds || isExpired ? "warn" : "";

    document.getElementById("details-drawer-title").textContent = "Employee Details";
    document.getElementById("details-drawer-subtitle").textContent = `${emp.name} · ${emp.role}`;
    document.getElementById("details-drawer-body").innerHTML = `
      <div class="detail-hero">
        <div class="detail-hero-left">
          <div class="detail-hero-avatar">${escapeHtml(initials(emp.name))}</div>
          <div class="detail-hero-meta">
            <b>${escapeHtml(emp.name)}</b>
            <small>${escapeHtml(emp.role)}${emp.empCode ? ` · ${escapeHtml(emp.empCode)}` : ""}</small>
          </div>
        </div>
        <span class="status ${credCls}">${escapeHtml(credStatus)}</span>
      </div>

      <div class="detail-card">
        <h4>HR &amp; employee profile</h4>
        <div class="detail-kv-grid">
          <div class="detail-kv"><span>Employee ID</span><b>${escapeHtml(emp.empCode || "—")}</b></div>
          <div class="detail-kv"><span>Department</span><b>${escapeHtml(emp.department || "Studio")}</b></div>
          <div class="detail-kv"><span>Employment</span><b>${escapeHtml(emp.employmentType || "Full-time")}</b></div>
          <div class="detail-kv"><span>Joining Date</span><b>${escapeHtml(emp.joiningDate || "—")}</b></div>
          <div class="detail-kv"><span>Phone</span><b>${escapeHtml(emp.phone || "—")}</b></div>
          <div class="detail-kv"><span>Salary / Rate</span><b>${escapeHtml(emp.salary || "—")}</b></div>
        </div>
      </div>

      <div class="detail-card">
        <h4>Credentials &amp; access</h4>
        <div class="detail-kv-grid">
          <div class="detail-kv full"><span>Login Email</span><b>${escapeHtml(emp.email)}</b></div>
          <div class="detail-kv"><span>Password</span><b class="detail-mono">${escapeHtml(emp.password)}</b></div>
          <div class="detail-kv"><span>Store ID</span><b class="detail-mono">${escapeHtml(emp.storeId || getStoreId())}</b></div>
          <div class="detail-kv"><span>Access Token</span><b class="detail-mono">${escapeHtml(emp.accessToken || "Not created")}</b></div>
          <div class="detail-kv"><span>Token Expiry</span><b>${hasCreds ? escapeHtml(emp.tokenExpiryLabel || (emp.tokenExpiresAt ? emp.tokenExpiresAt : "No expiry")) : "Not scheduled"}</b></div>
          <div class="detail-kv full">
            <span>Invite URL</span>
            ${emp.inviteLink
              ? `<div class="detail-url-box"><span class="detail-url-text">${escapeHtml(emp.inviteLink)}</span><button type="button" class="btn sm light" id="details-copy-invite-btn" data-copy-url="${escapeHtml(emp.inviteLink)}">Copy</button></div>`
              : `<b>Not created</b>`
            }
          </div>
        </div>
        <div class="detail-chips" style="margin-top:4px;">
          ${accessLabels.length ? accessLabels.map((lbl) => `<span class="detail-chip">${escapeHtml(lbl)}</span>`).join("") : '<span class="muted">Default workspace access</span>'}
        </div>
      </div>

      <div class="detail-card">
        <h4>Assigned events (${assigned.length})</h4>
        ${assigned.length
          ? `<div class="detail-kv-grid">${assigned.map((ev) => `<div class="detail-kv full"><span>${escapeHtml(ev.date || "—")} · ${escapeHtml(ev.venue || "Studio")}</span><b>${escapeHtml(ev.title)}</b></div>`).join("")}</div>`
          : '<span class="muted">No events assigned yet.</span>'}
      </div>
    `;
    document.getElementById("detailsDrawer").classList.add("show");
  }

  /* ---------------------------------------------------------
     Page 9: Reports & Saved Snapshots
  --------------------------------------------------------- */
  function ensureReportSnapshots() {
    if (!Array.isArray(state.reportSnapshots)) state.reportSnapshots = [];
    return state.reportSnapshots;
  }

  function buildEventLifecycleSummary(ev) {
    const done = ev.approvals && ev.approvals.client && ev.approvals.employee && ev.approvals.owner;
    const status = done ? "Completed" : ev.folderApproved ? "Confirmed" : "Preparation";
    const crew = (ev.assignedStaffIds || [])
      .map((id) => state.employees.find((e) => e.id === id))
      .filter(Boolean);
    const rawCount = (ev.photos || []).filter((p) => p.status !== "deleted").length;
    const flaggedCount = (ev.photos || []).filter((p) => p.status === "flagged").length;
    const aiCuratedCount = (ev.aiCuratedPhotos || []).length;
    const selectedCount = (ev.photos || []).filter((p) => p.selectedByClient).length;
    const notesCount = (ev.chatMessages || []).length;
    return {
      id: ev.id,
      title: ev.title,
      clientName: ev.clientName || "—",
      venue: ev.venue || "Studio",
      date: ev.date || "—",
      time: ev.time || "",
      cost: Number(ev.cost || 0),
      status,
      crew: crew.map((c) => ({ id: c.id, name: c.name, role: c.role })),
      rawCount,
      flaggedCount,
      aiCuratedCount,
      selectedCount,
      proofPdf: ev.proofPdf ? ev.proofPdf.name : "Pending",
      notesCount,
      approvals: { ...(ev.approvals || { client: false, employee: false, owner: false }) }
    };
  }

  function renderReportsPage() {
    const statsEl = document.getElementById("reports-stats");
    const tbody = document.getElementById("reports-table-body");
    const snapsEl = document.getElementById("reports-snapshots-list");
    if (!statsEl || !tbody || !snapsEl) return;

    const visible = getVisibleEventsForCurrentUser();
    const snapshots = ensureReportSnapshots();
    const totalValue = visible.reduce((s, e) => s + (Number(e.cost) || 0), 0);
    const totalPhotos = visible.reduce((s, e) => s + (e.photos || []).filter((p) => p.status !== "deleted").length, 0);
    const completedCount = visible.filter((e) => e.approvals?.client && e.approvals?.employee && e.approvals?.owner).length;

    statsEl.innerHTML = `
      <div class="card stat"><div class="stathead">Total events <span>▦</span></div><strong>${String(visible.length).padStart(2, "0")}</strong><div class="trend">End-to-end tracked</div></div>
      <div class="card stat"><div class="stathead">Completed <span>✓</span></div><strong>${String(completedCount).padStart(2, "0")}</strong><div class="trend">3-way signed off</div></div>
      <div class="card stat"><div class="stathead">Total value <span>$</span></div><strong>$${totalValue.toLocaleString()}</strong><div class="trend">${totalPhotos} active photos</div></div>
      <div class="card stat"><div class="stathead">Saved snapshots <span>▥</span></div><strong>${String(snapshots.length).padStart(2, "0")}</strong><div class="trend">Point-in-time records</div></div>
    `;

    const q = (document.getElementById("reports-search-input")?.value || "").trim().toLowerCase();
    const statusFilter = document.getElementById("reports-status-filter")?.value || "all";

    const rows = visible.map(buildEventLifecycleSummary).filter((r) => {
      const crewText = r.crew.map((c) => `${c.name} ${c.role}`).join(" ").toLowerCase();
      const textOk = !q || r.title.toLowerCase().includes(q) || r.clientName.toLowerCase().includes(q) || r.venue.toLowerCase().includes(q) || crewText.includes(q);
      const statusOk = statusFilter === "all" || r.status === statusFilter;
      return textOk && statusOk;
    });

    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted">No matching event records found.</td></tr>';
    } else {
      tbody.innerHTML = rows
        .map((r) => {
          const badgeCls = r.status === "Preparation" ? "warn" : "";
          const appText = `${r.approvals.client ? "C✓" : "C·"} ${r.approvals.employee ? "S✓" : "S·"} ${r.approvals.owner ? "O✓" : "O·"}`;
          return `
            <tr>
              <td><b>${escapeHtml(r.title)}</b><div class="role">${escapeHtml(r.clientName)} · ${escapeHtml(r.venue)}</div></td>
              <td><b>${escapeHtml(r.date)}</b><div class="role">${escapeHtml(r.time || "—")} · $${r.cost.toLocaleString()}</div></td>
              <td>
                <div class="report-crew-chips">
                  ${r.crew.length ? r.crew.map((c) => `<span class="report-pill">${escapeHtml(c.name)}</span>`).join("") : '<span class="muted">Unassigned</span>'}
                </div>
              </td>
              <td>
                <div><b>${r.rawCount}</b> raw · <b>${r.aiCuratedCount}</b> curated · <b>${r.selectedCount}</b> picks</div>
                <div class="role">Proof: ${escapeHtml(r.proofPdf)} · ${r.notesCount} note(s)</div>
              </td>
              <td>
                <span class="status ${badgeCls}">${escapeHtml(r.status)}</span>
                <div class="role">${escapeHtml(appText)}</div>
              </td>
              <td>
                <button type="button" class="tbl-icon-btn info" data-report-detail="${escapeHtml(r.id)}" title="View full lifecycle report" aria-label="View full report">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                </button>
              </td>
            </tr>
          `;
        })
        .join("");
    }

    const countEl = document.getElementById("snapshots-count");
    if (countEl) countEl.textContent = snapshots.length;

    if (!snapshots.length) {
      snapsEl.innerHTML = '<div class="muted" style="padding:8px 0;">No snapshots saved yet. Click <strong>Save Snapshot</strong> above to archive current records.</div>';
    } else {
      snapsEl.innerHTML = snapshots
        .map((snap, idx) => `
          <div class="snapshot-card">
            <div class="snapshot-meta">
              <b>${escapeHtml(snap.title || `Snapshot #${snapshots.length - idx}`)}</b>
              <small>${escapeHtml(snap.createdAt)} · ${snap.records.length} event(s) · $${Number(snap.totalValue || 0).toLocaleString()} · ${snap.totalPhotos} photo(s) · ${snap.staffCount} staff</small>
            </div>
            <div class="snapshot-actions">
              <button type="button" class="btn sm light" data-view-snap="${escapeHtml(snap.id)}">View Snapshot</button>
              <button type="button" class="btn sm soft" data-del-snap="${escapeHtml(snap.id)}">Delete</button>
            </div>
          </div>
        `)
        .join("");
    }
  }

  function saveReportSnapshot() {
    const visible = getVisibleEventsForCurrentUser();
    const records = visible.map(buildEventLifecycleSummary);
    const totalValue = records.reduce((s, r) => s + r.cost, 0);
    const totalPhotos = records.reduce((s, r) => s + r.rawCount, 0);
    const snapshots = ensureReportSnapshots();
    const snap = {
      id: "snap-" + Date.now(),
      title: `Studio Snapshot #${snapshots.length + 1}`,
      createdAt: new Date().toLocaleString([], { dateStyle: "medium", timeStyle: "short" }),
      savedBy: state.currentUser.name,
      staffCount: state.employees.length,
      totalValue,
      totalPhotos,
      records
    };
    snapshots.unshift(snap);
    saveState();
    renderReportsPage();
    showToast(`Saved "${snap.title}" with ${records.length} event record(s).`);
  }

  function openSnapshotDetailsDrawer(snap) {
    if (!snap) return;
    document.getElementById("details-drawer-title").textContent = snap.title;
    document.getElementById("details-drawer-subtitle").textContent = `Saved ${snap.createdAt} by ${snap.savedBy || "Studio"}`;
    document.getElementById("details-drawer-body").innerHTML = `
      <div class="detail-card">
        <h4>Snapshot summary</h4>
        <div class="detail-stat-strip">
          <div class="detail-stat-pill"><strong>${snap.records.length}</strong><span>Events</span></div>
          <div class="detail-stat-pill"><strong>$${Number(snap.totalValue || 0).toLocaleString()}</strong><span>Total Value</span></div>
          <div class="detail-stat-pill"><strong>${snap.totalPhotos}</strong><span>Photos</span></div>
        </div>
      </div>
      ${snap.records.map((r) => `
        <div class="detail-card">
          <h4>${escapeHtml(r.title)} (${escapeHtml(r.status)})</h4>
          <div class="detail-kv-grid">
            <div class="detail-kv"><span>Client</span><b>${escapeHtml(r.clientName)}</b></div>
            <div class="detail-kv"><span>Date &amp; Start</span><b>${escapeHtml(r.date)} ${escapeHtml(r.time)}</b></div>
            <div class="detail-kv full"><span>Worked By</span><b>${r.crew.length ? r.crew.map((c) => `${escapeHtml(c.name)} (${escapeHtml(c.role)})`).join(", ") : "Unassigned"}</b></div>
            <div class="detail-kv"><span>Photos / Curated</span><b>${r.rawCount} raw · ${r.aiCuratedCount} curated</b></div>
            <div class="detail-kv"><span>Proof &amp; Picks</span><b>${escapeHtml(r.proofPdf)} · ${r.selectedCount} picks</b></div>
          </div>
        </div>
      `).join("")}
    `;
    document.getElementById("detailsDrawer").classList.add("show");
  }

  function exportReportsCsv() {
    const records = getVisibleEventsForCurrentUser().map(buildEventLifecycleSummary);
    const header = ["Event", "Client", "Venue", "Date", "Start", "Cost", "Status", "Crew", "RawPhotos", "AICurated", "ClientPicks", "ProofPDF", "Notes"];
    const lines = [header.join(",")].concat(
      records.map((r) =>
        [
          r.title,
          r.clientName,
          r.venue,
          r.date,
          r.time,
          r.cost,
          r.status,
          r.crew.map((c) => `${c.name} (${c.role})`).join("; "),
          r.rawCount,
          r.aiCuratedCount,
          r.selectedCount,
          r.proofPdf,
          r.notesCount
        ]
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `studiopro-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    showToast("Exported end-to-end event report (CSV).");
  }

  /* ---------------------------------------------------------
     Render All & Event Bindings
  --------------------------------------------------------- */
  function renderAll() {
    const event = getActiveEvent();
    renderChrome();
    renderDashboard();
    renderEventsPage();
    renderStaffPage();
    renderGalleryPage();
    renderApprovalPage(event);
    renderDrivePage();
    renderReportsPage();
  }

  function initEvents() {
    document.querySelectorAll("#nav button").forEach((btn) => {
      btn.addEventListener("click", () => switchPage(btn.dataset.page));
    });

    document.querySelectorAll("[data-goto-page]").forEach((btn) => {
      btn.addEventListener("click", () => switchPage(btn.dataset.gotoPage));
    });

    // Reports & Snapshots
    document.getElementById("reports-search-input")?.addEventListener("input", renderReportsPage);
    document.getElementById("reports-status-filter")?.addEventListener("change", renderReportsPage);
    document.getElementById("save-report-snapshot-btn")?.addEventListener("click", saveReportSnapshot);
    document.getElementById("export-report-csv-btn")?.addEventListener("click", exportReportsCsv);
    document.getElementById("reports-table-body")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-report-detail]");
      if (!btn) return;
      const ev = state.events.find((x) => x.id === btn.dataset.reportDetail);
      if (ev) openEventDetailsDrawer(ev);
    });
    document.getElementById("reports-snapshots-list")?.addEventListener("click", (e) => {
      const viewBtn = e.target.closest("[data-view-snap]");
      if (viewBtn) {
        const snap = ensureReportSnapshots().find((s) => s.id === viewBtn.dataset.viewSnap);
        if (snap) openSnapshotDetailsDrawer(snap);
        return;
      }
      const delBtn = e.target.closest("[data-del-snap]");
      if (delBtn) {
        state.reportSnapshots = ensureReportSnapshots().filter((s) => s.id !== delBtn.dataset.delSnap);
        saveState();
        renderReportsPage();
        showToast("Snapshot deleted.");
      }
    });

    // Collapsible Left Sidebar (Icons-Only Toggle)
    const appShell = document.getElementById("app-shell");
    const sidebarToggleBtn = document.getElementById("sidebar-toggle-btn");
    const applySidebarCollapsed = (collapsed) => {
      if (!appShell || !sidebarToggleBtn) return;
      appShell.classList.toggle("sidebar-collapsed", collapsed);
      sidebarToggleBtn.setAttribute("aria-expanded", String(!collapsed));
      sidebarToggleBtn.title = collapsed ? "Expand sidebar" : "Collapse sidebar";
      sidebarToggleBtn.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
    };
    try {
      if (localStorage.getItem("studiopro_sidebar_collapsed") === "1") {
        applySidebarCollapsed(true);
      }
    } catch (_) {}
    if (sidebarToggleBtn && appShell) {
      sidebarToggleBtn.addEventListener("click", () => {
        const nextCollapsed = !appShell.classList.contains("sidebar-collapsed");
        applySidebarCollapsed(nextCollapsed);
        try {
          localStorage.setItem("studiopro_sidebar_collapsed", nextCollapsed ? "1" : "0");
        } catch (_) {}
      });
    }

    window.addEventListener("hashchange", () => {
      const target = (window.location.hash || "").replace(/^#/, "");
      if (VALID_PAGES.includes(target) && target !== state.activeView) {
        state.activeView = target;
        saveState();
        renderAll();
      }
    });

    // Top-right workspace dropdown
    const wsMenu = document.getElementById("workspace-menu");
    const wsBtn = document.getElementById("workspace-menu-btn");
    const wsDropdown = document.getElementById("workspace-dropdown");
    if (wsBtn && wsDropdown) {
      wsBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isHidden = wsDropdown.classList.toggle("hidden");
        wsBtn.setAttribute("aria-expanded", String(!isHidden));
      });
      document.addEventListener("click", (e) => {
        if (wsMenu && !wsMenu.contains(e.target)) {
          wsDropdown.classList.add("hidden");
          wsBtn.setAttribute("aria-expanded", "false");
        }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          wsDropdown.classList.add("hidden");
          wsBtn.setAttribute("aria-expanded", "false");
        }
      });
    }

    const ddNewEvent = document.getElementById("dropdown-new-event-btn");
    if (ddNewEvent) {
      ddNewEvent.addEventListener("click", () => {
        if (wsDropdown) wsDropdown.classList.add("hidden");
        if (wsBtn) wsBtn.setAttribute("aria-expanded", "false");
        openBookingModal();
      });
    }

    const ddDrive = document.getElementById("dropdown-drive-btn");
    if (ddDrive) {
      ddDrive.addEventListener("click", () => {
        if (wsDropdown) wsDropdown.classList.add("hidden");
        if (wsBtn) wsBtn.setAttribute("aria-expanded", "false");
        switchPage("drive");
      });
    }

    const ddLogout = document.getElementById("dropdown-logout-btn");
    if (ddLogout) {
      ddLogout.addEventListener("click", () => {
        if (window.StudioAuth) window.StudioAuth.signOut();
        else window.location.href = "login.html";
      });
    }

    document.getElementById("logout-btn").addEventListener("click", () => {
      if (window.StudioAuth) window.StudioAuth.signOut();
      else window.location.href = "login.html";
    });

    document.getElementById("reset-demo-btn").addEventListener("click", () => {
      state = buildDefaultState();
      if (window.StudioAuth) window.StudioAuth.setSession(state.currentUser);
      saveState();
      renderAll();
      showToast("Demo data reset.");
    });

    // Modals
    document.getElementById("open-booking-btn-1").addEventListener("click", () => openBookingModal());
    document.getElementById("open-booking-btn-2").addEventListener("click", () => openBookingModal());
    document.getElementById("quick-new-booking").addEventListener("click", () => openBookingModal());
    document.getElementById("open-staff-btn").addEventListener("click", () => openStaffDrawer());
    document.getElementById("open-staff-btn-1").addEventListener("click", () => openStaffDrawer());

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => document.getElementById(btn.dataset.closeModal).classList.remove("show"));
    });

    const bookingBackdrop = document.getElementById("bookingModal");
    if (bookingBackdrop) {
      bookingBackdrop.addEventListener("click", (e) => {
        if (e.target === bookingBackdrop) bookingBackdrop.classList.remove("show");
      });
    }

    const staffBackdrop = document.getElementById("staffModal");
    if (staffBackdrop) {
      staffBackdrop.addEventListener("click", (e) => {
        if (e.target === staffBackdrop) staffBackdrop.classList.remove("show");
      });
    }

    const detailsBackdrop = document.getElementById("detailsDrawer");
    if (detailsBackdrop) {
      detailsBackdrop.addEventListener("click", (e) => {
        if (e.target === detailsBackdrop) {
          detailsBackdrop.classList.remove("show");
          return;
        }
        const copyBtn = e.target.closest("#details-copy-invite-btn");
        if (copyBtn && copyBtn.dataset.copyUrl) {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(copyBtn.dataset.copyUrl).catch(() => {});
          }
          showToast("Invite URL copied to clipboard.");
        }
      });
    }

    document.getElementById("booking-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const assignedStaffIds = Array.from(e.target.querySelectorAll('input[name="assignedStaff"]:checked')).map((c) => c.value);
      const staffGalleryPermissions = {};
      assignedStaffIds.forEach((empId) => {
        const empChecked = Array.from(e.target.querySelectorAll(`input[name="staffGalleryPerm"][data-emp-id="${empId}"]:checked`)).map((c) => c.value);
        staffGalleryPermissions[empId] = {
          view: true,
          download: empChecked.includes("download"),
          upload: empChecked.includes("upload"),
          replace: empChecked.includes("replace"),
          delete: empChecked.includes("delete")
        };
      });
      const checkedPerms = Array.from(e.target.querySelectorAll('input[name="galleryPerm"]:checked')).map((c) => c.value);
      const clientGalleryPermissions = {
        view: true,
        download: checkedPerms.includes("download"),
        upload: checkedPerms.includes("upload"),
        replace: checkedPerms.includes("replace"),
        delete: checkedPerms.includes("delete")
      };
      const payload = {
        title: document.getElementById("bname").value.trim(),
        clientName: document.getElementById("bclient").value.trim(),
        clientPhone: document.getElementById("bphone").value.trim(),
        clientEmail: document.getElementById("bemail").value.trim(),
        date: document.getElementById("bdate").value,
        time: document.getElementById("btime").value,
        cost: Number(document.getElementById("bcost").value) || 0,
        venue: document.getElementById("bvenue").value.trim(),
        assignedStaffIds,
        staffGalleryPermissions,
        clientGalleryPermissions
      };

      const selectedStatus = document.getElementById("bstatus")?.value || "Preparation";
      const isConfirmed = selectedStatus === "Confirmed";

      if (editingEventId) {
        const target = state.events.find((ev) => ev.id === editingEventId);
        let createdFolderName = "";
        if (target) {
          const wasConfirmed = Boolean(target.folderApproved);
          Object.assign(target, payload);
          target.folderApproved = isConfirmed;
          if (isConfirmed && !wasConfirmed) {
            createdFolderName = ensureEventGalleryFolder(target);
          }
        }
        editingEventId = null;
        e.target.reset();
        document.getElementById("bookingModal").classList.remove("show");
        saveState();
        renderAll();
        showToast(
          createdFolderName
            ? `Updated "${payload.title}" & created Gallery folder "${createdFolderName}".`
            : `Updated "${payload.title}".`
        );
        return;
      }

      const newEvent = {
        id: "evt-" + Date.now(),
        ...payload,
        folderApproved: isConfirmed,
        galleryFolderCreated: isConfirmed,
        privateToken: "prv_" + Math.random().toString(36).slice(2, 8),
        deliveryLogs: [],
        selectionSubmitted: false,
        photos: [],
        proofPdf: null,
        chatMessages: [],
        approvals: { client: false, employee: false, owner: false }
      };
      state.events.unshift(newEvent);
      state.activeEventId = newEvent.id;
      const folderName = isConfirmed ? ensureEventGalleryFolder(newEvent) : "";
      e.target.reset();
      document.getElementById("bookingModal").classList.remove("show");
      saveState();
      switchPage("events");
      showToast(
        folderName
          ? `Created "${newEvent.title}" (Confirmed) & Gallery folder "${folderName}".`
          : `Created "${newEvent.title}" & assigned ${assignedStaffIds.length} staff.`
      );
    });

    document.getElementById("staff-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("sname").value.trim();
      const email = document.getElementById("semail").value.trim();
      const role = document.getElementById("srole").value;
      const password = document.getElementById("spass").value;
      if (!name || !email) return;

      const allowedPages = Array.from(e.target.querySelectorAll('input[name="staffAccessPage"]:checked')).map((c) => c.value);
      const storeId = document.getElementById("sstoreid").value.trim() || getStoreId();
      const accessToken = document.getElementById("stoken").value.trim();
      const empId = editingStaffId || "emp-" + Date.now();
      const inviteLink = accessToken ? buildStaffInviteLink(empId, storeId) : "";
      const expiryPreset = document.getElementById("stokenexpiry")?.value || "7d";
      const customExpiry = document.getElementById("stokenexpirydate")?.value || "";
      const expiryInfo = computeTokenExpiry(expiryPreset, customExpiry);

      const staffPayload = {
        name,
        email,
        role,
        password,
        empCode: document.getElementById("sempcode").value.trim(),
        phone: document.getElementById("sphone").value.trim(),
        department: document.getElementById("sdept").value,
        employmentType: document.getElementById("stype").value,
        joiningDate: document.getElementById("sjoin").value,
        salary: document.getElementById("ssalary").value.trim(),
        allowedPages: allowedPages.length ? allowedPages : ["dashboard", "events"],
        storeId,
        accessToken,
        inviteLink,
        tokenExpiryPreset: accessToken ? expiryPreset : "none",
        tokenExpiresAt: accessToken ? expiryInfo.expiresAt : "",
        tokenExpiryLabel: accessToken ? expiryInfo.label : ""
      };

      if (editingStaffId) {
        const target = state.employees.find((emp) => emp.id === editingStaffId);
        if (target) Object.assign(target, staffPayload);
        editingStaffId = null;
        e.target.reset();
        document.getElementById("spass").value = "staff123";
        document.getElementById("staffModal").classList.remove("show");
        saveState();
        renderAll();
        showToast(`Updated ${name} (${role}).`);
        return;
      }

      state.employees.push({
        id: empId,
        ...staffPayload
      });
      e.target.reset();
      document.getElementById("spass").value = "staff123";
      document.getElementById("staffModal").classList.remove("show");
      saveState();
      renderAll();
      showToast(`Added ${name} (${role}) with HR profile & role access.`);
    });

    // Staff Drawer: Step switch & Credential Token Link Generator
    let pendingInviteEmployee = null;

    function openEmployeeInviteDialog(emp, storeIdOverride) {
      if (!emp) return;
      pendingInviteEmployee = emp;
      document.getElementById("inv-store-name").textContent = state.owner.studioName || "Olive Studio";
      document.getElementById("inv-store-id").textContent = storeIdOverride || emp.storeId || getStoreId();
      document.getElementById("inv-store-city").textContent = state.owner.city || "Studio Workspace";
      document.getElementById("inv-emp-name").textContent = emp.name || "Staff Member";
      document.getElementById("inv-emp-role").textContent = emp.role || "Team";
      const tokenInput = document.getElementById("invite-token-input");
      const tokenErr = document.getElementById("invite-token-error");
      if (tokenInput) tokenInput.value = "";
      if (tokenErr) {
        tokenErr.textContent = "";
        tokenErr.classList.add("hidden");
      }
      document.getElementById("empInviteModal").classList.add("show");
      tokenInput?.focus();
    }

    document.getElementById("stokenexpiry")?.addEventListener("change", (e) => {
      const preset = e.target.value;
      const dateInput = document.getElementById("stokenexpirydate");
      if (!dateInput) return;
      if (preset === "custom") {
        dateInput.focus();
      } else {
        dateInput.value = computeTokenExpiry(preset, "").expiresAt;
      }
    });

    document.getElementById("staff-add-creds-btn")?.addEventListener("click", () => {
      document.getElementById("sstoreid").value = getStoreId();
      if (!document.getElementById("stoken").value) {
        document.getElementById("stoken").value = generateAccessToken();
      }
      const expirySelect = document.getElementById("stokenexpiry");
      const expiryDateInput = document.getElementById("stokenexpirydate");
      if (expirySelect && expiryDateInput && !expiryDateInput.value && expirySelect.value !== "none") {
        expiryDateInput.value = computeTokenExpiry(expirySelect.value, "").expiresAt;
      }
      showStaffModalStep("creds");
    });

    document.getElementById("staff-back-basic-btn")?.addEventListener("click", () => {
      showStaffModalStep("basic");
    });

    document.getElementById("staff-gen-link-btn")?.addEventListener("click", () => {
      const name = document.getElementById("sname").value.trim() || "New Employee";
      const email = document.getElementById("semail").value.trim() || `staff${Date.now()}@studio.com`;
      const role = document.getElementById("srole").value;
      const password = document.getElementById("spass").value || "staff123";
      const allowedPages = Array.from(document.querySelectorAll('#staff-access-checkboxes input[name="staffAccessPage"]:checked')).map((c) => c.value);
      const storeId = document.getElementById("sstoreid").value.trim() || getStoreId();
      const token = document.getElementById("stoken").value.trim() || generateAccessToken();
      const expiryPreset = document.getElementById("stokenexpiry")?.value || "7d";
      const customExpiry = document.getElementById("stokenexpirydate")?.value || "";
      const expiryInfo = computeTokenExpiry(expiryPreset, customExpiry);
      document.getElementById("stoken").value = token;

      if (!editingStaffId) {
        editingStaffId = "emp-" + Date.now();
        state.employees.push({
          id: editingStaffId,
          name,
          email,
          role,
          password,
          empCode: document.getElementById("sempcode").value.trim(),
          phone: document.getElementById("sphone").value.trim(),
          department: document.getElementById("sdept").value,
          employmentType: document.getElementById("stype").value,
          joiningDate: document.getElementById("sjoin").value,
          salary: document.getElementById("ssalary").value.trim(),
          allowedPages: allowedPages.length ? allowedPages : ["dashboard", "events"],
          storeId,
          accessToken: token,
          tokenExpiryPreset: expiryPreset,
          tokenExpiresAt: expiryInfo.expiresAt,
          tokenExpiryLabel: expiryInfo.label
        });
      }

      const target = state.employees.find((emp) => emp.id === editingStaffId);
      const link = buildStaffInviteLink(editingStaffId, storeId);
      if (target) {
        target.name = name;
        target.email = email;
        target.role = role;
        target.password = password;
        target.allowedPages = allowedPages.length ? allowedPages : ["dashboard", "events"];
        target.storeId = storeId;
        target.accessToken = token;
        target.inviteLink = link;
        target.tokenExpiryPreset = expiryPreset;
        target.tokenExpiresAt = expiryInfo.expiresAt;
        target.tokenExpiryLabel = expiryInfo.label;
      }

      document.getElementById("staff-invite-link").value = link;
      document.getElementById("staff-invite-box").classList.remove("hidden");
      saveState();
      renderStaffPage();
      showToast(`Generated invite link & token (${token}).`);
    });

    document.getElementById("staff-copy-link-btn")?.addEventListener("click", () => {
      const link = document.getElementById("staff-invite-link")?.value;
      if (!link) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).catch(() => {});
      }
      showToast("Invite link copied to clipboard.");
    });

    document.getElementById("staff-preview-invite-btn")?.addEventListener("click", () => {
      const target = state.employees.find((emp) => emp.id === editingStaffId);
      if (target) {
        document.getElementById("staffModal").classList.remove("show");
        openEmployeeInviteDialog(target, target.storeId);
      }
    });

    document.getElementById("invite-verify-btn")?.addEventListener("click", () => {
      const entered = (document.getElementById("invite-token-input")?.value || "").trim();
      const errEl = document.getElementById("invite-token-error");
      const emp = pendingInviteEmployee;
      if (!emp || !emp.accessToken || entered !== emp.accessToken) {
        if (errEl) {
          errEl.textContent = "Invalid token. Please enter the exact access token from your Studio Owner.";
          errEl.classList.remove("hidden");
        }
        return;
      }
      if (isEmployeeTokenExpired(emp)) {
        if (errEl) {
          errEl.textContent = `This access token expired on ${emp.tokenExpiresAt}. Please ask your Studio Owner for a new token.`;
          errEl.classList.remove("hidden");
        }
        return;
      }

      const allowed = Array.isArray(emp.allowedPages) && emp.allowedPages.length
        ? emp.allowedPages
        : ["dashboard", "events"];

      state.currentUser = {
        role: "employee",
        id: emp.id,
        name: emp.name,
        email: emp.email,
        label: emp.role,
        allowedPages: allowed
      };
      state.activeView = allowed[0];

      if (window.StudioAuth && typeof window.StudioAuth.setSession === "function") {
        window.StudioAuth.setSession(state.currentUser);
      }
      document.getElementById("empInviteModal").classList.remove("show");
      if (window.history && window.history.replaceState && window.location && window.location.search) {
        window.history.replaceState({}, "", window.location.pathname + `#${state.activeView}`);
      }
      saveState();
      renderAll();
      showToast(`Welcome ${emp.name}! Showing your ${allowed.length} permitted section(s).`);
    });

    // Expose invite & client link check on load
    initEvents._openInviteFromUrl = () => {
      if (!window.location || !window.location.search) return;
      const params = new URLSearchParams(window.location.search);
      if (params.has("client")) {
        const evId = params.get("event");
        const ev = state.events.find((e) => e.id === evId) || state.events.find((e) => e.aiCuratedFolderCreated);
        if (ev) {
          state.currentUser = {
            role: "client",
            id: "client-link",
            name: ev.clientName || "Client",
            label: "Client Gallery",
            allowedPages: ["gallery"]
          };
          state.activeView = "gallery";
          galleryUi.activeNodeId = `${ev.id}:ai`;
          galleryUi.expandedIds.add("root");
          galleryUi.expandedIds.add(ev.id);
          renderAll();
          showToast(`Welcome ${ev.clientName}! Showing your AI-curated gallery folder.`);
        }
        return;
      }
      if (!params.has("invite")) return;
      const empId = params.get("emp");
      const storeId = params.get("store");
      const emp = state.employees.find((e) => e.id === empId);
      if (emp) {
        openEmployeeInviteDialog(emp, storeId);
      } else {
        showToast("Invite link expired or employee not found.");
      }
    };

    // Events & Staff filters + custom calendar range pickers
    document.getElementById("event-search-input").addEventListener("input", renderEventsPage);
    document.getElementById("event-status-filter").addEventListener("change", renderEventsPage);
    bindDatePickerFor(eventDateRange, EVENT_PICKER_IDS, renderEventsPage);

    document.getElementById("staff-search-input").addEventListener("input", renderStaffPage);
    document.getElementById("staff-role-filter").addEventListener("change", renderStaffPage);
    bindDatePickerFor(staffDateRange, STAFF_PICKER_IDS, renderStaffPage);

    // Gallery file & folder explorer events
    function handleGalleryNavClick(e) {
      const toggleBtn = e.target.closest("[data-tree-toggle]");
      if (toggleBtn) {
        const id = toggleBtn.dataset.treeToggle;
        if (galleryUi.expandedIds.has(id)) galleryUi.expandedIds.delete(id);
        else galleryUi.expandedIds.add(id);
        renderGalleryPage();
        return;
      }
      const navBtn = e.target.closest("[data-gallery-nav]");
      if (navBtn) {
        const targetId = navBtn.dataset.galleryNav;
        galleryUi.activeNodeId = targetId;
        galleryUi.expandedIds.add(targetId);
        renderGalleryPage();
      }
    }

    document.getElementById("gallery-tree")?.addEventListener("click", handleGalleryNavClick);
    document.getElementById("gallery-breadcrumbs")?.addEventListener("click", handleGalleryNavClick);
    document.getElementById("gallery-browser")?.addEventListener("click", (e) => {
      const aiDots = e.target.closest("[data-open-ai-event]");
      if (aiDots) {
        const evObj = state.events.find((x) => x.id === aiDots.dataset.openAiEvent);
        openAiToolsDrawer(evObj);
        return;
      }
      const chatBtn = e.target.closest("[data-open-chat-event]");
      if (chatBtn) {
        const evObj = state.events.find((x) => x.id === chatBtn.dataset.openChatEvent);
        openGalleryChatDrawer(evObj);
        return;
      }
      if (e.target.closest("[data-gallery-empty-newfolder]")) {
        document.getElementById("gallery-new-folder-btn")?.click();
        return;
      }
      const navBtn = e.target.closest("[data-gallery-nav]");
      if (navBtn) {
        const targetId = navBtn.dataset.galleryNav;
        galleryUi.activeNodeId = targetId;
        galleryUi.expandedIds.add(targetId);
        renderGalleryPage();
        return;
      }
      const fileCard = e.target.closest("[data-gallery-file-idx]");
      if (fileCard) {
        const browserEl = document.getElementById("gallery-browser");
        const idx = Number(fileCard.dataset.galleryFileIdx);
        const files = browserEl?._renderedFiles || [];
        const file = files[idx];
        if (file) openGalleryFileDetails(file, browserEl._folderPathLabel || "Studio Gallery", browserEl._activeNode, files, idx);
      }
    });

    document.addEventListener("keydown", (e) => {
      const lb = document.getElementById("galleryLightbox");
      if (lb && !lb.classList.contains("hidden")) {
        if (e.key === "Escape") { lb.classList.add("hidden"); return; }
        if (e.key === "ArrowLeft") { e.preventDefault(); stepGalleryLightbox(-1); return; }
        if (e.key === "ArrowRight") { e.preventDefault(); stepGalleryLightbox(1); return; }
      }
      const drawer = document.getElementById("detailsDrawer");
      if (!drawer || !drawer.classList.contains("show") || typeof drawer._galleryStep !== "function") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        drawer._galleryStep(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        drawer._galleryStep(1);
      }
    });

    document.getElementById("lightbox-close-btn")?.addEventListener("click", () => {
      document.getElementById("galleryLightbox")?.classList.add("hidden");
    });
    document.getElementById("lightbox-prev-btn")?.addEventListener("click", () => stepGalleryLightbox(-1));
    document.getElementById("lightbox-next-btn")?.addEventListener("click", () => stepGalleryLightbox(1));
    document.getElementById("galleryLightbox")?.addEventListener("click", (e) => {
      if (e.target === e.currentTarget || e.target.classList.contains("lightbox-stage")) {
        e.currentTarget.classList.add("hidden");
      }
    });

    document.getElementById("gallery-search-input")?.addEventListener("input", renderGalleryPage);
    document.getElementById("gallery-view-grid")?.addEventListener("click", () => {
      galleryUi.viewMode = "grid";
      renderGalleryPage();
    });
    document.getElementById("gallery-view-list")?.addEventListener("click", () => {
      galleryUi.viewMode = "list";
      renderGalleryPage();
    });

    // AI Photo Tools 3-dots Drawer
    document.getElementById("gallery-ai-tools-btn")?.addEventListener("click", () => openAiToolsDrawer());
    const aiDrawer = document.getElementById("aiToolsDrawer");
    if (aiDrawer) {
      aiDrawer.addEventListener("click", (e) => {
        if (e.target === aiDrawer) {
          aiDrawer.classList.remove("show");
          return;
        }
        const ev = state.events.find((x) => x.id === aiUi.eventId);
        const toolBtn = e.target.closest("[data-ai-tool]");
        if (toolBtn && ev) {
          runAiToolScan(ev, toolBtn.dataset.aiTool);
          renderAiToolsDrawer();
          renderGalleryPage();
          showToast("AI scan applied to raw photos.");
          return;
        }
        const filterBtn = e.target.closest("[data-ai-filter]");
        if (filterBtn) {
          aiUi.filter = filterBtn.dataset.aiFilter;
          renderAiToolsDrawer();
          return;
        }
        const addBtn = e.target.closest("[data-ai-add]");
        if (addBtn && ev) {
          const p = ev.photos.find((x) => x.id === addBtn.dataset.aiAdd);
          if (p) {
            p.aiApproved = true;
            if (p.status === "flagged") p.status = "kept";
            saveState();
            renderAiToolsDrawer();
            renderGalleryPage();
          }
          return;
        }
        const remBtn = e.target.closest("[data-ai-remove]");
        if (remBtn && ev) {
          const p = ev.photos.find((x) => x.id === remBtn.dataset.aiRemove);
          if (p) {
            p.aiApproved = false;
            saveState();
            renderAiToolsDrawer();
          }
          return;
        }
        if (e.target.closest("#ai-create-folder-btn") && ev) {
          const curated = (ev.photos || []).filter((p) => p.status !== "deleted" && p.aiApproved !== false);
          ev.aiCuratedPhotos = curated.map((p) => ({ ...p, status: "clean" }));
          ev.aiCuratedFolderCreated = true;
          ev.aiFolderVerified = true;
          ev.folderApproved = true;
          ev.galleryFolderCreated = true;
          ev.clientDriveToken = ev.clientDriveToken || ev.privateToken || ("drv_" + Math.random().toString(36).slice(2, 10));
          ev.clientGalleryLink = buildClientGalleryLink(ev);
          galleryUi.expandedIds.add("root");
          galleryUi.expandedIds.add(ev.id);
          galleryUi.activeNodeId = `${ev.id}:ai`;
          saveState();
          renderAiToolsDrawer();
          renderAll();
          showToast(`Created AI Curated folder (${curated.length} photos) & client link ready.`);
          return;
        }
        const copyClientBtn = e.target.closest("#ai-copy-client-link-btn");
        if (copyClientBtn && copyClientBtn.dataset.copyUrl) {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(copyClientBtn.dataset.copyUrl).catch(() => {});
          }
          showToast("Client gallery link copied.");
          return;
        }
        if (e.target.closest("#ai-open-chat-btn") && ev) {
          aiDrawer.classList.remove("show");
          openGalleryChatDrawer(ev);
          return;
        }
        if (e.target.closest("#ai-preview-client-btn") && ev) {
          const url = ev.clientGalleryLink || buildClientGalleryLink(ev);
          saveState();
          if (window.open) window.open(url, "_blank");
          showToast(`Opened Client Drive site for ${ev.clientName}.`);
        }
      });
    }

    // Gallery Right-Side Client & Employee Chat Drawer
    document.getElementById("gallery-chat-tab-btn")?.addEventListener("click", () => openGalleryChatDrawer());
    document.getElementById("gallery-toolbar-chat-btn")?.addEventListener("click", () => openGalleryChatDrawer());
    const gchatDrawer = document.getElementById("galleryChatDrawer");
    if (gchatDrawer) {
      gchatDrawer.addEventListener("click", (e) => {
        if (e.target === gchatDrawer) gchatDrawer.classList.remove("show");
      });
    }
    document.getElementById("gchat-photo-strip")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gchat-photo]");
      if (!btn) return;
      gchatUi.targetPhotoId = gchatUi.targetPhotoId === btn.dataset.gchatPhoto ? null : btn.dataset.gchatPhoto;
      renderGalleryChatDrawer();
    });
    const sendGalleryChat = ({ textOverride = null, audioUrl = "" } = {}) => {
      const input = document.getElementById("gchat-input");
      const text = textOverride !== null ? textOverride : (input?.value || "").trim();
      const ev = state.events.find((x) => x.id === gchatUi.eventId) || getGalleryChatEvent();
      if ((!text && !audioUrl) || !ev) return;
      const photos = ev.aiCuratedPhotos && ev.aiCuratedPhotos.length ? ev.aiCuratedPhotos : ev.photos || [];
      const tagged = photos.find((p) => p.id === gchatUi.targetPhotoId);
      const isClient = state.currentUser.role === "client";
      ev.chatMessages = ev.chatMessages || [];
      ev.chatMessages.push({
        id: "gmsg-" + Date.now(),
        senderRole: isClient ? "client" : "employee",
        senderName: isClient ? `${ev.clientName || "Client"} (Client)` : `${state.currentUser.name} (${state.currentUser.label || "Staff"})`,
        photoId: tagged ? tagged.id : "",
        photoTitle: tagged ? tagged.title : "",
        text: text || "Voice Reply",
        audioUrl,
        timestamp: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      });
      if (input && textOverride === null) input.value = "";
      saveState();
      renderGalleryChatDrawer();
      renderGalleryChatButton();
    };

    let gchatRecording = false;
    let gchatRecorder = null;
    let gchatChunks = [];
    let gchatSec = 0;
    let gchatInterval = null;

    async function toggleGalleryVoiceRecording() {
      const btn = document.getElementById("gchat-voice-btn");
      const timerEl = document.getElementById("gchat-record-timer");
      if (!btn || !timerEl) return;

      if (gchatRecording) {
        gchatRecording = false;
        clearInterval(gchatInterval);
        btn.classList.remove("rec-active");
        btn.textContent = "🎙 Voice";
        timerEl.classList.add("hidden");
        if (gchatRecorder && gchatRecorder.state !== "inactive") {
          gchatRecorder.stop();
        } else {
          const freq = state.currentUser.role === "client" ? 440 : 520;
          const wavUrl = createSampleVoiceWavDataUrl(freq, Math.max(0.7, Math.min(1.5, gchatSec || 0.8)));
          sendGalleryChat({ textOverride: `Voice Reply (${gchatSec || 1}s)`, audioUrl: wavUrl });
          showToast("Audio reply sent.");
        }
        return;
      }

      gchatRecording = true;
      gchatSec = 0;
      btn.classList.add("rec-active");
      btn.textContent = "■ Stop";
      timerEl.textContent = "0:00";
      timerEl.classList.remove("hidden");
      gchatInterval = setInterval(() => {
        gchatSec += 1;
        timerEl.textContent = `0:${String(gchatSec).padStart(2, "0")}`;
      }, 1000);

      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          gchatChunks = [];
          gchatRecorder = new MediaRecorder(stream);
          gchatRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) gchatChunks.push(e.data);
          };
          gchatRecorder.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            const blob = new Blob(gchatChunks, { type: "audio/webm" });
            const reader = new FileReader();
            reader.onloadend = () => {
              sendGalleryChat({ textOverride: `Voice Reply (${Math.max(1, gchatSec)}s)`, audioUrl: reader.result });
              showToast("Audio reply sent.");
            };
            reader.readAsDataURL(blob);
          };
          gchatRecorder.start();
          return;
        } catch (_) {
          gchatRecorder = null;
        }
      }
    }

    document.getElementById("gchat-voice-btn")?.addEventListener("click", toggleGalleryVoiceRecording);
    document.getElementById("gchat-send-btn")?.addEventListener("click", () => sendGalleryChat());
    document.getElementById("gchat-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendGalleryChat();
      }
    });

    document.getElementById("gchat-send-review-btn")?.addEventListener("click", () => {
      const ev = state.events.find((x) => x.id === gchatUi.eventId) || getGalleryChatEvent();
      if (!ev) return;
      ev.driveStage = "client_review";
      saveState();
      renderAll();
      showToast(`Sent updated album for "${ev.title}" to Client Drive for review.`);
    });

    document.getElementById("gchat-messages")?.addEventListener("change", (e) => {
      const replaceInput = e.target.closest("[data-gchat-replace]");
      const file = replaceInput && replaceInput.files && replaceInput.files[0];
      const ev = state.events.find((x) => x.id === gchatUi.eventId) || getGalleryChatEvent();
      if (!replaceInput || !file || !ev) return;
      const photoId = replaceInput.dataset.gchatReplace;
      const reader = new FileReader();
      reader.onload = () => {
        const pCur = (ev.aiCuratedPhotos || []).find((x) => x.id === photoId);
        if (pCur) {
          pCur.src = reader.result;
          pCur.title = file.name;
        }
        const pRaw = (ev.photos || []).find((x) => x.id === photoId);
        if (pRaw) {
          pRaw.src = reader.result;
          pRaw.title = file.name;
        }
        ev.driveStage = "client_review";
        saveState();
        renderGalleryChatDrawer();
        renderAll();
        showToast(`Replaced photo with "${file.name}" & notified Client Drive.`);
      };
      reader.readAsDataURL(file);
    });

    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) {
        state = loadState();
        renderAll();
        if (document.getElementById("galleryChatDrawer")?.classList.contains("show")) {
          renderGalleryChatDrawer();
        }
      }
    });

    const newFolderBar = document.getElementById("gallery-new-folder-bar");
    const newFolderInput = document.getElementById("gallery-new-folder-input");
    document.getElementById("gallery-new-folder-btn")?.addEventListener("click", () => {
      newFolderBar?.classList.remove("hidden");
      if (newFolderInput) {
        newFolderInput.value = "";
        newFolderInput.focus();
      }
    });
    document.getElementById("gallery-create-folder-cancel")?.addEventListener("click", () => {
      newFolderBar?.classList.add("hidden");
    });
    document.getElementById("gallery-create-folder-confirm")?.addEventListener("click", () => {
      const name = (newFolderInput?.value || "").trim();
      if (!name) return;
      const customFolders = ensureCustomFolders();
      const id = `cf-${Date.now()}`;
      customFolders.push({ id, parentId: galleryUi.activeNodeId, name, files: [] });
      galleryUi.expandedIds.add(galleryUi.activeNodeId);
      newFolderBar?.classList.add("hidden");
      saveState();
      renderGalleryPage();
      showToast(`Created folder "${name}".`);
    });

    document.getElementById("gallery-upload-input")?.addEventListener("change", (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      const nodeMap = buildGalleryNodes();
      const activeNode = nodeMap[galleryUi.activeNodeId] || nodeMap.root;
      const targetEv = activeNode.eventId ? state.events.find((x) => x.id === activeNode.eventId) : state.events[0];
      if (targetEv && !getCurrentUserEventGalleryPerms(targetEv).upload) {
        showToast(`Upload permission is disabled for your role on "${targetEv.title}".`);
        e.target.value = "";
        return;
      }

      Promise.all(
        files.map(
          (file) =>
            new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  id: `gph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  title: file.name,
                  src: reader.result,
                  status: "clean",
                  issue: "",
                  selectedByClient: false,
                  note: `${Math.max(1, Math.round(file.size / 1024))} KB`
                });
              reader.readAsDataURL(file);
            })
        )
      ).then((uploaded) => {
        if (activeNode.isCustom) {
          const cf = ensureCustomFolders().find((c) => c.id === activeNode.id);
          if (cf) cf.files.push(...uploaded);
        } else {
          const targetEventId = activeNode.eventId || state.events[0]?.id;
          const ev = state.events.find((x) => x.id === targetEventId);
          if (ev) {
            ev.photos.push(...uploaded);
          } else {
            const cf = { id: `cf-${Date.now()}`, parentId: "root", name: "Uploaded Photos", files: uploaded };
            ensureCustomFolders().push(cf);
          }
        }
        saveState();
        renderAll();
        showToast(`Added ${uploaded.length} photo(s) to Gallery.`);
        e.target.value = "";
      });
    });
    document.getElementById("event-table-body").addEventListener("click", (e) => {
      const infoBtn = e.target.closest("[data-info-event]");
      if (infoBtn) {
        const ev = state.events.find((x) => x.id === infoBtn.dataset.infoEvent);
        if (ev) openEventDetailsDrawer(ev);
        return;
      }

      const editBtn = e.target.closest("[data-edit-event]");
      if (editBtn) {
        const ev = state.events.find((x) => x.id === editBtn.dataset.editEvent);
        if (ev) openBookingModal(ev);
        return;
      }

      const cycleBtn = e.target.closest("[data-cycle-status]");
      if (cycleBtn) {
        const ev = state.events.find((x) => x.id === cycleBtn.dataset.cycleStatus);
        if (!ev) return;
        const isCompleted = ev.approvals.client && ev.approvals.employee && ev.approvals.owner;
        if (!ev.folderApproved && !isCompleted) {
          ev.folderApproved = true;
          const folderName = ensureEventGalleryFolder(ev);
          showToast(`Status changed to Confirmed & created Gallery folder "${folderName}".`);
        } else if (ev.folderApproved && !isCompleted) {
          ev.approvals = { client: true, employee: true, owner: true };
          showToast(`Status changed to Completed for "${ev.title}".`);
        } else {
          ev.folderApproved = false;
          ev.approvals = { client: false, employee: false, owner: false };
          showToast(`Status changed to Preparation for "${ev.title}".`);
        }
        saveState();
        renderAll();
        return;
      }

      const delBtn = e.target.closest("[data-delete-event]");
      if (delBtn) {
        const idx = state.events.findIndex((x) => x.id === delBtn.dataset.deleteEvent);
        if (idx === -1) return;
        const [removed] = state.events.splice(idx, 1);
        if (state.activeEventId === removed.id) {
          state.activeEventId = state.events[0] ? state.events[0].id : null;
        }
        saveState();
        renderAll();
        showToast(`Deleted "${removed.title}".`);
        return;
      }

      const row = e.target.closest("[data-select-event]");
      if (!row) return;
      state.activeEventId = row.dataset.selectEvent;
      saveState();
      switchPage("upload");
    });

    // Staff actions
    document.getElementById("staff-table-body").addEventListener("click", (e) => {
      const infoBtn = e.target.closest("[data-info-emp]");
      if (infoBtn) {
        const emp = state.employees.find((x) => x.id === infoBtn.dataset.infoEmp);
        if (emp) openStaffDetailsDrawer(emp);
        return;
      }

      const editBtn = e.target.closest("[data-edit-emp]");
      if (editBtn) {
        const emp = state.employees.find((x) => x.id === editBtn.dataset.editEmp);
        if (emp) openStaffDrawer(emp);
        return;
      }

      const delBtn = e.target.closest("[data-delete-emp]");
      if (delBtn) {
        const idx = state.employees.findIndex((x) => x.id === delBtn.dataset.deleteEmp);
        if (idx === -1) return;
        const [removed] = state.employees.splice(idx, 1);
        state.events.forEach((ev) => {
          ev.assignedStaffIds = ev.assignedStaffIds.filter((id) => id !== removed.id);
        });
        saveState();
        renderAll();
        showToast(`Removed ${removed.name}.`);
      }
    });

    document.getElementById("employee-switch-select").addEventListener("change", (e) => {
      const emp = state.employees.find((x) => x.id === e.target.value);
      if (!emp) return;
      state.currentUser = { role: "employee", id: emp.id, name: emp.name, label: emp.role };
      if (window.StudioAuth) window.StudioAuth.setSession(state.currentUser);
      saveState();
      renderAll();
    });

    // Final Approval
    document.getElementById("approval").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-approve-step]");
      const ev = getActiveEvent();
      if (!btn || !ev) return;
      const step = btn.dataset.approveStep;
      ev.approvals[step] = true;

      if (step === "owner" && ev.approvals.client && ev.approvals.employee) {
        const finals = ev.photos
          .filter((p) => (p.status === "clean" || p.status === "kept") && p.selectedByClient)
          .map((p) => ({
            id: "drv-" + p.id,
            title: p.title,
            dataUrl: p.dataUrl,
            edits: { ...(p.edits || { brightness: 100, contrast: 100, saturate: 100, rotate: 0 }) }
          }));
        if (!state.drive.folders.some((f) => f.eventId === ev.id)) {
          const newId = "drv-" + Date.now();
          state.drive.folders.unshift({ id: newId, eventId: ev.id, name: `${ev.title} (Final)`, shared: false, photos: finals });
          state.drive.activeFolderId = newId;
        }
        showToast("Event closed & published to Client Cloud Drive!");
      } else {
        showToast(`${step.charAt(0).toUpperCase() + step.slice(1)} approved.`);
      }
      saveState();
      renderAll();
    });

    // Cloud Drive & Built-In Photo Tools
    document.querySelectorAll("[data-device-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.drive.deviceMode = btn.dataset.deviceMode;
        saveState();
        renderDrivePage();
      });
    });

    document.getElementById("drive-folder-grid")?.addEventListener("click", (e) => {
      const card = e.target.closest("[data-open-folder]");
      if (!card) return;
      state.drive.activeFolderId = card.dataset.openFolder;
      saveState();
      renderDrivePage();
    });

    document.getElementById("new-folder-btn").addEventListener("click", () => {
      const name = prompt("New personal folder name:");
      if (!name || !name.trim()) return;
      const id = "drv-" + Date.now();
      state.drive.folders.push({ id, name: name.trim(), shared: false, photos: [] });
      state.drive.activeFolderId = id;
      saveState();
      renderDrivePage();
      showToast(`Created "${name.trim()}".`);
    });

    document.getElementById("share-drive-folder-btn").addEventListener("click", () => {
      const folder = state.drive.folders.find((f) => f.id === state.drive.activeFolderId);
      if (!folder) return;
      folder.shared = true;
      saveState();
      renderDrivePage();
      showToast(`Share link enabled for "${folder.name}".`);
    });

    document.getElementById("drive-plans-grid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-select-plan]");
      if (!btn) return;
      state.drive.plan = btn.dataset.selectPlan;
      saveState();
      renderDrivePage();
      showToast(`Cloud plan updated to ${state.drive.plan}.`);
    });

    document.getElementById("drive-photo-grid")?.addEventListener("click", (e) => {
      const card = e.target.closest("[data-open-editor]");
      if (card) openPhotoEditor(card.dataset.openEditor);
    });

    ["brightness", "contrast", "saturate"].forEach((prop) => {
      document.getElementById(`edit-${prop}`).addEventListener("input", (e) => {
        tempEdits[prop] = Number(e.target.value);
        syncEditorControls();
      });
    });

    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = btn.dataset.preset;
        if (p === "original") tempEdits = { ...tempEdits, brightness: 100, contrast: 100, saturate: 100 };
        if (p === "warm") tempEdits = { ...tempEdits, brightness: 106, contrast: 108, saturate: 122 };
        if (p === "vivid") tempEdits = { ...tempEdits, brightness: 104, contrast: 120, saturate: 145 };
        if (p === "bw") tempEdits = { ...tempEdits, brightness: 102, contrast: 125, saturate: 0 };
        syncEditorControls();
      });
    });

    document.getElementById("rotate-photo-btn").addEventListener("click", () => {
      tempEdits.rotate = (tempEdits.rotate + 90) % 360;
      syncEditorControls();
    });
    document.getElementById("reset-photo-edit-btn").addEventListener("click", () => {
      tempEdits = { brightness: 100, contrast: 100, saturate: 100, rotate: 0 };
      syncEditorControls();
    });
    document.getElementById("viewer-prev-btn").addEventListener("click", () => stepPhotoEditor(-1));
    document.getElementById("viewer-next-btn").addEventListener("click", () => stepPhotoEditor(1));
    document.getElementById("save-photo-edit-btn").addEventListener("click", () => {
      if (!editingDrivePhotoRef) return;
      const folder = state.drive.folders.find((f) => f.id === editingDrivePhotoRef.folderId);
      const photo = folder && folder.photos.find((p) => p.id === editingDrivePhotoRef.photoId);
      if (photo) {
        photo.edits = { ...tempEdits };
        saveState();
        renderDrivePage();
        document.getElementById("photo-editor-modal").classList.remove("show");
        showToast("Edits saved to Cloud Drive.");
      }
    });
    document.getElementById("download-edited-btn").addEventListener("click", downloadEditedPhoto);
  }

  const bdate = document.getElementById("bdate");
  if (bdate) bdate.value = "2027-01-12";

  applySessionAndRoute();
  initEvents();
  renderAll();
  if (typeof initEvents._openInviteFromUrl === "function") {
    initEvents._openInviteFromUrl();
  }
})();

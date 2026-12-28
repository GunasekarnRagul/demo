(() => {
  "use strict";

  const SESSION_KEY = "studiopro_session_v1";
  const STATE_KEY = "studiopro_state_v3";
  const ACCOUNTS_KEY = "studiopro_accounts_v1";

  const DEFAULT_OWNER = {
    id: "owner-1",
    name: "Vikram Rao",
    email: "owner@studiopro.app",
    password: "owner123",
    studioName: "Olive Studio"
  };

  const DEFAULT_EMPLOYEES = [
    { id: "emp-1", name: "Arun Kumar", role: "Traditional photographer", email: "arun@studiopro.app", password: "staff123" },
    { id: "emp-2", name: "Sneha Prakash", role: "Photo editor", email: "sneha@studiopro.app", password: "staff123" },
    { id: "emp-3", name: "Ravi Varma", role: "Candid photographer", email: "ravi@studiopro.app", password: "staff123" }
  ];

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function getSession() {
    const s = readJson(SESSION_KEY, null);
    if (!s || !s.role || !s.name) return null;
    return s;
  }

  function setSession(user) {
    writeJson(SESSION_KEY, {
      ...user,
      signedInAt: new Date().toISOString()
    });
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (_) {
      // Ignore
    }
  }

  function requireAuth() {
    const search = typeof window !== "undefined" && window.location ? window.location.search : "";
    const params = new URLSearchParams(search);
    if (params.has("invite")) {
      return getSession() || { role: "invite_pending", id: "pending", name: "Invited Staff", label: "Pending Verification" };
    }
    if (params.has("client")) {
      return getSession() || { role: "client", id: "client-link", name: "Client Viewer", label: "Client Preview" };
    }
    const session = getSession();
    if (!session) {
      window.location.replace("login.html");
      return null;
    }
    return session;
  }

  function signOut() {
    clearSession();
    window.location.href = "login.html";
  }

  function getKnownDirectory() {
    const appState = readJson(STATE_KEY, null);
    const extraAccounts = readJson(ACCOUNTS_KEY, { owners: [] });

    const owners = [
      appState && appState.owner ? appState.owner : DEFAULT_OWNER,
      ...(extraAccounts.owners || [])
    ];
    const employees = appState && Array.isArray(appState.employees) ? appState.employees : DEFAULT_EMPLOYEES;

    return { appState, owners, employees, extraAccounts };
  }

  function authenticateStudio(emailInput, passwordInput) {
    const email = String(emailInput || "").trim().toLowerCase();
    const password = String(passwordInput || "");
    const { appState, owners, employees } = getKnownDirectory();

    const matchedOwner = owners.find((o) => o.email.toLowerCase() === email && o.password === password);
    if (matchedOwner) {
      const user = {
        role: "owner",
        id: matchedOwner.id || "owner-1",
        name: matchedOwner.name,
        email: matchedOwner.email,
        studioName: matchedOwner.studioName || "Olive Studio",
        label: "Studio Owner"
      };
      if (appState) {
        appState.owner = { ...appState.owner, ...matchedOwner };
        appState.currentUser = user;
        appState.activeView = "dashboard";
        writeJson(STATE_KEY, appState);
      }
      setSession(user);
      return { ok: true, redirect: "index.html#dashboard", user };
    }

    const matchedEmp = employees.find((e) => e.email.toLowerCase() === email && e.password === password);
    if (matchedEmp) {
      const user = {
        role: "employee",
        id: matchedEmp.id,
        name: matchedEmp.name,
        email: matchedEmp.email,
        label: matchedEmp.role
      };
      if (appState) {
        appState.currentUser = user;
        appState.activeView = "dashboard";
        writeJson(STATE_KEY, appState);
      }
      setSession(user);
      return { ok: true, redirect: "index.html#dashboard", user };
    }

    return { ok: false, error: "Invalid email or password. Please check your credentials and try again." };
  }

  function registerOwner(payload) {
    const name = String(payload.name || "").trim();
    const studioName = String(payload.studioName || "").trim();
    const email = String(payload.email || "").trim().toLowerCase();
    const password = String(payload.password || "");

    if (!name || !studioName || !email || !password) {
      return { ok: false, error: "Please fill out all required fields." };
    }
    if (password.length < 6) {
      return { ok: false, error: "Password must be at least 6 characters." };
    }

    const { appState, owners, employees, extraAccounts } = getKnownDirectory();
    const exists =
      owners.some((o) => o.email.toLowerCase() === email) ||
      employees.some((e) => e.email.toLowerCase() === email);

    if (exists) {
      return { ok: false, error: "An account with this email already exists. Please sign in instead." };
    }

    const newOwner = {
      id: "owner-" + Date.now(),
      name,
      studioName,
      email,
      password
    };
    extraAccounts.owners = [...(extraAccounts.owners || []), newOwner];
    writeJson(ACCOUNTS_KEY, extraAccounts);

    const user = {
      role: "owner",
      id: newOwner.id,
      name: newOwner.name,
      email: newOwner.email,
      studioName: newOwner.studioName,
      label: "Studio Owner"
    };
    if (appState) {
      appState.owner = newOwner;
      appState.currentUser = user;
      appState.activeView = "dashboard";
      writeJson(STATE_KEY, appState);
    }
    setSession(user);
    return { ok: true, redirect: "studio-setup.html", user };
  }

  function saveStudioProfile(profile) {
    const session = getSession() || { role: "owner", id: "owner-1", label: "Studio Owner" };
    const { appState, extraAccounts } = getKnownDirectory();
    const rawEmail = String(profile.email || "").trim().toLowerCase();
    const existingOwnerRecord =
      (extraAccounts.owners || []).find((o) => o.id === session.id || (rawEmail && String(o.email || "").toLowerCase() === rawEmail)) ||
      (appState && appState.owner) ||
      DEFAULT_OWNER;

    const studioName = String(profile.studioName || "").trim() || existingOwnerRecord.studioName || session.studioName || "Olive Studio";
    const ownerName = String(profile.ownerName || "").trim() || existingOwnerRecord.name || session.name || "Studio Owner";
    const email = rawEmail || existingOwnerRecord.email || session.email || "";
    const phone = String(profile.phone || "").trim();
    const address = String(profile.address || "").trim();
    const city = String(profile.city || "").trim();
    const stateRegion = String(profile.state || "").trim();

    const updatedOwner = {
      ...existingOwnerRecord,
      id: session.id || existingOwnerRecord.id || "owner-1",
      name: ownerName,
      studioName,
      email,
      password: existingOwnerRecord.password,
      phone,
      tagline: String(profile.tagline || "").trim(),
      category: profile.category || "Weddings & Events",
      teamSize: profile.teamSize || "3-6 members",
      years: Number(profile.years) || 0,
      studioCode: String(profile.studioCode || "OLV").trim().toUpperCase(),
      coverage: profile.coverage || "Statewide",
      services: Array.isArray(profile.services) ? profile.services : [],
      website: String(profile.website || "").trim(),
      instagram: String(profile.instagram || "").trim(),
      senderName: String(profile.senderName || "").trim(),
      address,
      city,
      state: stateRegion,
      postal: String(profile.postal || "").trim(),
      currency: profile.currency || "$",
      basePrice: Number(profile.basePrice) || 0,
      taxId: String(profile.taxId || "").trim(),
      namingPattern: profile.namingPattern || "{Client}_{Event}_{001}",
      watermark: profile.watermark || "Corner Studio Logo",
      deposit: profile.deposit || "30%",
      turnaroundDays: Number(profile.turnaroundDays) || 14,
      pickLimit: Number(profile.pickLimit) || 120,
      openTime: profile.openTime || "09:00",
      closeTime: profile.closeTime || "20:00",
      preferences: {
        autosort: Boolean(profile.autosort),
        privacy: Boolean(profile.privacy),
        drive: Boolean(profile.drive)
      }
    };

    extraAccounts.owners = (extraAccounts.owners || []).map((o) =>
      o.id === updatedOwner.id || (email && String(o.email || "").toLowerCase() === email) ? { ...o, ...updatedOwner } : o
    );
    writeJson(ACCOUNTS_KEY, extraAccounts);

    if (appState) {
      appState.owner = updatedOwner;
      appState.currentUser = {
        role: "owner",
        id: updatedOwner.id,
        name: updatedOwner.name,
        label: "Studio Owner"
      };
      appState.activeView = "dashboard";
      writeJson(STATE_KEY, appState);
    }

    setSession({
      ...session,
      name: updatedOwner.name,
      email: updatedOwner.email,
      studioName: updatedOwner.studioName,
      studioProfile: updatedOwner
    });

    return { ok: true, redirect: "index.html#dashboard", owner: updatedOwner };
  }

  function wirePasswordToggles() {
    document.querySelectorAll("[data-toggle-pass]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.getElementById(btn.dataset.togglePass);
        if (!input) return;
        const nextType = input.type === "password" ? "text" : "password";
        input.type = nextType;
        btn.textContent = nextType === "password" ? "Show" : "Hide";
      });
    });
  }

  function renderShowcaseAnimation() {
    const stage = document.getElementById("auth-motion-stage");
    if (!stage) return;

    stage.innerHTML = `
      <svg class="studio-motion-svg" viewBox="0 0 380 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="photoGrad1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#8eb897"/>
            <stop offset="100%" stop-color="#356b50"/>
          </linearGradient>
          <linearGradient id="photoGrad2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f3b84b"/>
            <stop offset="100%" stop-color="#5b7c65"/>
          </linearGradient>
          <linearGradient id="photoGrad3" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#6d9b7b"/>
            <stop offset="100%" stop-color="#202522"/>
          </linearGradient>
          <filter id="cardShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#14221a" flood-opacity="0.25"/>
          </filter>
        </defs>

        <!-- Soft backdrop ring -->
        <circle cx="190" cy="120" r="98" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>

        <!-- SCENE 1: Photo Folder Upload & Album Download -->
        <g class="motion-layer layer-upload">
          <!-- Dotted flight path -->
          <path class="upload-arc" d="M 94 155 Q 160 65 256 78" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2" stroke-linecap="round"/>

          <!-- Flying photo print 1 -->
          <g class="fly-card-1" filter="url(#cardShadow)">
            <rect x="66" y="124" width="52" height="44" rx="6" fill="#ffffff"/>
            <rect x="71" y="129" width="42" height="28" rx="3" fill="url(#photoGrad1)"/>
            <circle cx="92" cy="140" r="5" fill="#fff8ec"/>
            <path d="M75 157 Q92 143 109 157 Z" fill="#202522" opacity="0.5"/>
          </g>

          <!-- Flying photo print 2 -->
          <g class="fly-card-2" filter="url(#cardShadow)">
            <rect x="66" y="124" width="52" height="44" rx="6" fill="#ffffff"/>
            <rect x="71" y="129" width="42" height="28" rx="3" fill="url(#photoGrad2)"/>
            <circle cx="86" cy="141" r="4" fill="#ffffff" opacity="0.9"/>
            <circle cx="98" cy="142" r="4" fill="#ffffff" opacity="0.9"/>
          </g>

          <!-- Flying photo print 3 -->
          <g class="fly-card-3" filter="url(#cardShadow)">
            <rect x="66" y="124" width="52" height="44" rx="6" fill="#ffffff"/>
            <rect x="71" y="129" width="42" height="28" rx="3" fill="url(#photoGrad3)"/>
            <polygon points="75,157 90,136 105,157" fill="#e7f0e9" opacity="0.75"/>
          </g>

          <!-- Bottom-left Studio Folder -->
          <g filter="url(#cardShadow)">
            <path d="M38 148 h34 l9 10 h45 a10 10 0 0 1 10 10 v42 a10 10 0 0 1 -10 10 h-88 a10 10 0 0 1 -10 -10 v-52 a10 10 0 0 1 10 -10 z" fill="#ffffff"/>
            <rect x="40" y="168" width="84" height="40" rx="6" fill="#e7f0e9"/>
            <path d="M82 198 v-18 m-7 7 l7 -7 l7 7" fill="none" stroke="#356b50" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          </g>

          <!-- Top-right Cloud Vault -->
          <g filter="url(#cardShadow)">
            <path d="M236 106 h76 a20 20 0 0 0 4 -39 a28 28 0 0 0 -53 -10 a22 22 0 0 0 -27 21 a16 16 0 0 0 0 28 z" fill="#ffffff"/>
            <path d="M276 92 v-22 m-8 8 l8 -8 l8 8" fill="none" stroke="#356b50" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          </g>

          <!-- Download Drop Badge -->
          <g class="download-drop" filter="url(#cardShadow)">
            <rect x="234" y="144" width="96" height="58" rx="12" fill="#e7f0e9" stroke="#ffffff" stroke-width="2"/>
            <rect x="246" y="154" width="38" height="38" rx="6" fill="#ffffff"/>
            <rect x="250" y="158" width="30" height="22" rx="3" fill="url(#photoGrad1)"/>
            <circle cx="304" cy="173" r="14" fill="#356b50"/>
            <path d="M304 166 v13 m-5 -5 l5 5 l5 -5" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
        </g>

        <!-- SCENE 2: Blur Fix, Duplicate Fix & Layout Fix -->
        <g class="motion-layer layer-fix">
          <!-- Left Photo: Blur to Sharp -->
          <g filter="url(#cardShadow)">
            <rect x="24" y="48" width="98" height="120" rx="10" fill="#ffffff"/>
            <g class="blur-target">
              <rect x="32" y="56" width="82" height="84" rx="6" fill="url(#photoGrad1)"/>
              <circle cx="73" cy="86" r="14" fill="#fff8ec"/>
              <path d="M48 140 C52 108 94 108 98 140 Z" fill="#202522" opacity="0.72"/>
            </g>
            <rect x="32" y="148" width="52" height="7" rx="3.5" fill="#dce6de"/>
          </g>
          <g class="fix-check">
            <circle cx="106" cy="152" r="11" fill="#356b50"/>
            <path d="M101 152 l3.5 3.5 l6.5 -7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          </g>

          <!-- Center Photo: Duplicate Separation -->
          <g class="dup-ghost" filter="url(#cardShadow)">
            <rect x="141" y="48" width="98" height="120" rx="10" fill="#e7f0e9" stroke="#cbd9ce" stroke-width="1.5"/>
            <rect x="149" y="56" width="82" height="84" rx="6" fill="url(#photoGrad2)" opacity="0.65"/>
          </g>
          <g filter="url(#cardShadow)">
            <rect x="141" y="48" width="98" height="120" rx="10" fill="#ffffff"/>
            <rect x="149" y="56" width="82" height="84" rx="6" fill="url(#photoGrad2)"/>
            <circle cx="177" cy="86" r="11" fill="#fff8ec"/>
            <circle cx="203" cy="88" r="10" fill="#ffffff" opacity="0.9"/>
            <path d="M158 140 C162 110 218 110 222 140 Z" fill="#202522" opacity="0.68"/>
            <rect x="149" y="148" width="52" height="7" rx="3.5" fill="#dce6de"/>
          </g>
          <g class="fix-check">
            <circle cx="223" cy="152" r="11" fill="#356b50"/>
            <path d="M218 152 l3.5 3.5 l6.5 -7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          </g>

          <!-- Right Photo: Tilted Layout Alignment -->
          <g class="tilt-target" filter="url(#cardShadow)">
            <rect x="258" y="48" width="98" height="120" rx="10" fill="#ffffff"/>
            <rect x="266" y="56" width="82" height="84" rx="6" fill="url(#photoGrad3)"/>
            <polygon points="270,140 296,94 322,140" fill="#e7f0e9" opacity="0.82"/>
            <polygon points="298,140 322,102 344,140" fill="#8eb897" opacity="0.85"/>
            <circle cx="326" cy="74" r="8" fill="#f3b84b"/>
            <rect x="266" y="148" width="52" height="7" rx="3.5" fill="#dce6de"/>
          </g>
          <g class="fix-check">
            <circle cx="340" cy="152" r="11" fill="#356b50"/>
            <path d="M335 152 l3.5 3.5 l6.5 -7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          </g>

          <!-- Glowing Laser Scanner Sweep -->
          <g class="laser-sweep">
            <rect x="40" y="34" width="4" height="146" rx="2" fill="#e7f0e9"/>
            <rect x="34" y="34" width="16" height="146" fill="#e7f0e9" opacity="0.24"/>
          </g>
        </g>

        <!-- SCENE 3: Generate Private Link & Send to Client -->
        <g class="motion-layer layer-link">
          <!-- Dotted flight path from link card to client phone -->
          <path class="upload-arc" d="M 164 114 Q 210 68 256 96" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>

          <!-- Left Studio Link Generator Card -->
          <g filter="url(#cardShadow)">
            <rect x="30" y="62" width="134" height="114" rx="12" fill="#ffffff"/>
            <circle cx="56" cy="90" r="14" fill="#e7f0e9"/>
            <!-- Chain link vector icon -->
            <path d="M51 94 l4 -4 m2 -2 l4 -4 M49 88 a5 5 0 0 1 7 0 l2 2 M63 92 a5 5 0 0 1 -7 0 l-2 -2" fill="none" stroke="#356b50" stroke-width="2.2" stroke-linecap="round"/>
            <!-- Lock/privacy pill -->
            <rect x="78" y="83" width="68" height="14" rx="7" fill="#e7f0e9"/>
            <rect x="86" y="88" width="52" height="4" rx="2" fill="#356b50" opacity="0.65"/>

            <!-- Generated link bar -->
            <rect x="44" y="116" width="106" height="20" rx="6" fill="#f5f7f4" stroke="#dce6de" stroke-width="1"/>
            <rect class="link-bar-fill" x="50" y="123" width="14" height="6" rx="3" fill="#356b50"/>

            <!-- Subtle bottom status line -->
            <rect x="44" y="146" width="66" height="14" rx="7" fill="#356b50"/>
            <path d="M72 153 h12 m-4 -3.5 l4 3.5 l-4 3.5" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </g>

          <!-- Flying Paper Plane / Private Link Invite -->
          <g class="send-plane" filter="url(#cardShadow)">
            <circle cx="156" cy="116" r="16" fill="#ffffff"/>
            <polygon points="148,116 164,109 158,125 155,118" fill="#356b50"/>
          </g>

          <!-- Right Client Smartphone -->
          <g filter="url(#cardShadow)">
            <rect x="252" y="38" width="96" height="164" rx="16" fill="#202522"/>
            <rect x="258" y="46" width="84" height="148" rx="11" fill="#ffffff"/>
            <rect x="288" y="51" width="24" height="4" rx="2" fill="#dce6de"/>

            <!-- Incoming Client Gallery Preview Card -->
            <g class="client-phone-card">
              <rect x="266" y="66" width="68" height="96" rx="8" fill="#f5f7f4"/>
              <rect x="271" y="72" width="58" height="54" rx="5" fill="url(#photoGrad2)"/>
              <circle cx="292" cy="92" r="7" fill="#fff8ec"/>
              <circle cx="308" cy="94" r="6.5" fill="#ffffff" opacity="0.9"/>
              <path d="M279 126 C284 106 316 106 321 126 Z" fill="#202522" opacity="0.65"/>
              <rect x="273" y="134" width="38" height="6" rx="3" fill="#356b50" opacity="0.45"/>
              <rect x="273" y="144" width="50" height="5" rx="2.5" fill="#dce6de"/>
            </g>

            <!-- Client Delivered Badge -->
            <g class="client-phone-badge">
              <circle cx="338" cy="54" r="14" fill="#ffffff"/>
              <circle cx="338" cy="54" r="11" fill="#356b50"/>
              <path d="M333 54 l3.5 3.5 l6.5 -7" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
            </g>
          </g>
        </g>

        <!-- SCENE 4: Photo Album Edit & Color Illumination -->
        <g class="motion-layer layer-edit">
          <!-- Open Photo Album Book -->
          <g filter="url(#cardShadow)">
            <rect x="46" y="28" width="288" height="154" rx="12" fill="#e7f0e9"/>
            <rect x="52" y="34" width="136" height="142" rx="6" fill="#ffffff"/>
            <rect x="192" y="34" width="136" height="142" rx="6" fill="#ffffff"/>
            <rect x="188" y="32" width="4" height="146" fill="#d0ddd3"/>

            <!-- Album Photo Left & Right -->
            <g class="album-photo-tone">
              <rect x="64" y="46" width="112" height="92" rx="6" fill="url(#photoGrad1)"/>
              <circle cx="120" cy="78" r="16" fill="#fff8ec"/>
              <path d="M84 138 C90 104 150 104 156 138 Z" fill="#202522" opacity="0.72"/>

              <rect x="204" y="46" width="112" height="92" rx="6" fill="url(#photoGrad2)"/>
              <circle cx="244" cy="80" r="13" fill="#fff8ec"/>
              <circle cx="276" cy="82" r="12" fill="#ffffff" opacity="0.92"/>
              <path d="M220 138 C226 106 294 106 300 138 Z" fill="#202522" opacity="0.68"/>
            </g>

            <!-- Album page caption bars -->
            <rect x="64" y="148" width="70" height="6" rx="3" fill="#dce6de"/>
            <rect x="204" y="148" width="84" height="6" rx="3" fill="#dce6de"/>
          </g>

          <!-- Minimalist Adjustment Slider Track -->
          <g filter="url(#cardShadow)">
            <rect x="108" y="198" width="164" height="22" rx="11" fill="#ffffff"/>
            <rect x="120" y="206" width="140" height="6" rx="3" fill="#e7f0e9"/>
            <rect class="slider-fill-anim" x="120" y="206" width="22" height="6" rx="3" fill="#356b50"/>
            <circle class="slider-knob-anim" cx="132" cy="209" r="7" fill="#356b50" stroke="#ffffff" stroke-width="2.5"/>
          </g>

          <!-- Floating Edit Complete Seal -->
          <g class="album-done-seal" filter="url(#cardShadow)">
            <circle cx="332" cy="40" r="17" fill="#ffffff"/>
            <circle cx="332" cy="40" r="13" fill="#356b50"/>
            <path d="M326 40 l4 4 l8 -8" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
        </g>
      </svg>

      <div class="motion-caption-bar" aria-live="polite">
        <span class="motion-caption c1">Photo Album Upload &amp; Download</span>
        <span class="motion-caption c2">Blur, Duplicate &amp; Layout Fix</span>
        <span class="motion-caption c3">Generate Private Link &amp; Send to Client</span>
        <span class="motion-caption c4">Photo Album Edit &amp; Color Polish</span>
      </div>
    `;
  }

  function initLoginPage() {
    wirePasswordToggles();
    renderShowcaseAnimation();

    const emailInput = document.getElementById("login-email");
    const passInput = document.getElementById("login-password");
    const alertBox = document.getElementById("auth-alert");

    document.getElementById("studio-login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const res = authenticateStudio(emailInput.value, passInput.value);
      if (!res.ok) {
        alertBox.textContent = res.error;
        alertBox.classList.remove("hidden");
        return;
      }
      window.location.href = res.redirect;
    });
  }

  function initSignupPage() {
    wirePasswordToggles();
    renderShowcaseAnimation();

    const alertBox = document.getElementById("signup-alert");

    document.getElementById("signup-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const res = registerOwner({
        name: document.getElementById("signup-name").value,
        studioName: document.getElementById("signup-studio").value,
        email: document.getElementById("signup-email").value,
        password: document.getElementById("signup-password").value
      });
      if (!res.ok) {
        alertBox.textContent = res.error;
        alertBox.classList.remove("hidden");
        return;
      }
      window.location.href = res.redirect;
    });
  }

  function initStudioSetupPage() {
    const session = requireAuth();
    if (!session) return;

    const { appState } = getKnownDirectory();
    const existing = session.studioProfile || (appState && appState.owner) || {};

    const fill = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined && val !== null && val !== "") el.value = val;
    };

    fill("setup-studio-name", session.studioName || existing.studioName);
    fill("setup-owner-name", session.name || existing.name);
    fill("setup-email", session.email || existing.email);
    fill("setup-tagline", existing.tagline);
    fill("setup-category", existing.category);
    fill("setup-team-size", existing.teamSize);
    fill("setup-years", existing.years);
    fill("setup-studio-code", existing.studioCode);
    fill("setup-coverage", existing.coverage);
    fill("setup-phone", existing.phone);
    fill("setup-website", existing.website);
    fill("setup-instagram", existing.instagram);
    fill("setup-sender-name", existing.senderName);
    fill("setup-address", existing.address);
    fill("setup-city", existing.city);
    fill("setup-state", existing.state);
    fill("setup-postal", existing.postal);
    fill("setup-currency", existing.currency);
    fill("setup-base-price", existing.basePrice);
    fill("setup-tax-id", existing.taxId);
    fill("setup-naming-pattern", existing.namingPattern);
    fill("setup-watermark", existing.watermark);
    fill("setup-deposit", existing.deposit);
    fill("setup-turnaround", existing.turnaroundDays);
    fill("setup-pick-limit", existing.pickLimit);
    fill("setup-open-time", existing.openTime);
    fill("setup-close-time", existing.closeTime);

    if (Array.isArray(existing.services)) {
      document.querySelectorAll('input[name="studioServices"]').forEach((cb) => {
        cb.checked = existing.services.includes(cb.value);
      });
    }

    document.getElementById("setup-logout-btn").addEventListener("click", signOut);

    // Left-Right Hide/Show Stepper & Live Preview Card
    let activeStep = 1;
    const stepBtns = Array.from(document.querySelectorAll("[data-step-nav]"));
    const stepPanels = Array.from(document.querySelectorAll("[data-step-panel]"));
    const prevBtn = document.getElementById("prev-step-btn");
    const nextBtn = document.getElementById("next-step-btn");
    const helperNote = document.getElementById("setup-helper-note");

    function updateLivePreview() {
      const sName = document.getElementById("setup-studio-name").value.trim() || "Your Photo Studio";
      const sTag = document.getElementById("setup-tagline").value.trim() || document.getElementById("setup-category").value || "Wedding & Candid Photography";
      const sCode = (document.getElementById("setup-studio-code").value.trim() || "OLV").toUpperCase();
      const sCity = document.getElementById("setup-city").value.trim() || "City pending";
      const sCur = document.getElementById("setup-currency").value || "$";
      const sPrice = Number(document.getElementById("setup-base-price").value) || 0;
      const sPattern = document.getElementById("setup-naming-pattern").value || "{Client}_{Event}_{001}";

      document.getElementById("preview-studio-name").textContent = sName;
      document.getElementById("preview-studio-tagline").textContent = sTag;
      document.getElementById("preview-studio-code").textContent = sCode;
      document.getElementById("preview-studio-city").textContent = sCity;
      document.getElementById("preview-studio-price").textContent = `${sCur}${sPrice.toLocaleString()}+`;
      document.getElementById("preview-naming-pattern").textContent = sPattern;
    }

    function renderStepVisibility() {
      stepBtns.forEach((btn) => {
        btn.classList.toggle("active", Number(btn.dataset.stepNav) === activeStep);
      });

      stepPanels.forEach((panel) => {
        const stepNum = Number(panel.dataset.stepPanel);
        const visible = stepNum === activeStep;
        panel.classList.toggle("hidden", !visible);
        if (visible) {
          panel.classList.remove("collapsed");
          const tog = panel.querySelector("[data-toggle-section]");
          if (tog) tog.textContent = "Hide";
        }
      });

      if (prevBtn) prevBtn.classList.toggle("hidden", activeStep === 1);
      if (nextBtn) nextBtn.classList.toggle("hidden", activeStep === 3);
      if (helperNote) {
        helperNote.textContent =
          activeStep === 1
            ? "Fill Step 1, then click Next Step."
            : activeStep === 2
              ? "Add your studio contact & address."
              : "Click Save Studio & Go to Main Page.";
      }
    }

    stepBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeStep = Number(btn.dataset.stepNav);
        renderStepVisibility();
      });
    });

    document.querySelectorAll("[data-toggle-section]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const panel = document.querySelector(`[data-step-panel="${btn.dataset.toggleSection}"]`);
        if (!panel) return;
        const isCollapsed = panel.classList.toggle("collapsed");
        btn.textContent = isCollapsed ? "Show" : "Hide";
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (activeStep > 1) {
          activeStep -= 1;
          renderStepVisibility();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (activeStep < 3) {
          activeStep += 1;
          renderStepVisibility();
        }
      });
    }

    ["setup-studio-name", "setup-tagline", "setup-category", "setup-studio-code", "setup-city", "setup-currency", "setup-base-price", "setup-naming-pattern"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", updateLivePreview);
    });

    updateLivePreview();
    renderStepVisibility();

    const alertBox = document.getElementById("setup-alert");
    if (alertBox) alertBox.classList.add("hidden");
    document.getElementById("studio-setup-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const services = Array.from(document.querySelectorAll('input[name="studioServices"]:checked')).map((cb) => cb.value);
      const res = saveStudioProfile({
        studioName: document.getElementById("setup-studio-name").value,
        ownerName: document.getElementById("setup-owner-name").value,
        tagline: document.getElementById("setup-tagline").value,
        category: document.getElementById("setup-category").value,
        teamSize: document.getElementById("setup-team-size").value,
        years: document.getElementById("setup-years").value,
        studioCode: document.getElementById("setup-studio-code").value,
        coverage: document.getElementById("setup-coverage").value,
        services,
        email: document.getElementById("setup-email").value,
        phone: document.getElementById("setup-phone").value,
        website: document.getElementById("setup-website").value,
        instagram: document.getElementById("setup-instagram").value,
        senderName: document.getElementById("setup-sender-name").value,
        address: document.getElementById("setup-address").value,
        city: document.getElementById("setup-city").value,
        state: document.getElementById("setup-state").value,
        postal: document.getElementById("setup-postal").value,
        currency: document.getElementById("setup-currency").value,
        basePrice: document.getElementById("setup-base-price").value,
        taxId: document.getElementById("setup-tax-id").value,
        namingPattern: document.getElementById("setup-naming-pattern").value,
        watermark: document.getElementById("setup-watermark").value,
        deposit: document.getElementById("setup-deposit").value,
        turnaroundDays: document.getElementById("setup-turnaround").value,
        pickLimit: document.getElementById("setup-pick-limit").value,
        openTime: document.getElementById("setup-open-time").value,
        closeTime: document.getElementById("setup-close-time").value,
        autosort: document.getElementById("pref-autosort").checked,
        privacy: document.getElementById("pref-privacy").checked,
        drive: document.getElementById("pref-drive").checked
      });
      window.location.href = res.redirect;
    });
  }

  window.StudioAuth = {
    SESSION_KEY,
    STATE_KEY,
    ACCOUNTS_KEY,
    getSession,
    setSession,
    clearSession,
    requireAuth,
    signOut,
    authenticateStudio,
    registerOwner,
    saveStudioProfile,
    initLoginPage,
    initSignupPage,
    initStudioSetupPage
  };
})();

(() => {
  "use strict";

  const STORAGE_KEY = "studiopro_state_v3";
  let filterMode = "all";
  let activePhotoId = null;
  let brushColor = "#e11d48";
  let isDrawing = false;
  let hasDrawn = false;
  let drawHistory = [];
  let pendingVoiceUrl = "";
  let isRecording = false;
  let recorder = null;
  let recChunks = [];
  let recSec = 0;
  let recTimer = null;

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeFallbackSvg(label, bg) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="440"><rect width="640" height="440" fill="${bg}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#356b50">${label}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function createFallbackState() {
    return {
      owner: { studioName: "Olive Studio", city: "Bengaluru" },
      events: [
        {
          id: "evt-101",
          title: "Arjun & Meera — Wedding",
          clientName: "Meera Kapoor",
          date: "2026-12-30",
          venue: "Grand Palace",
          privateToken: "prv_m8k29a",
          clientDriveToken: "prv_m8k29a",
          aiCuratedFolderCreated: true,
          selectionSubmitted: false,
          driveStage: "select",
          approvals: { client: false, employee: false, owner: false },
          chatMessages: [],
          aiCuratedPhotos: [
            { id: "p1", title: "Bridal_Portrait_01.jpg", src: makeFallbackSvg("Bridal Portrait 01", "#e7f0e9"), selectedByClient: false },
            { id: "p2", title: "Couple_Walk_02.jpg", src: makeFallbackSvg("Couple Walk 02", "#edf3ef"), selectedByClient: false },
            { id: "p3", title: "Ceremony_Vows_03.jpg", src: makeFallbackSvg("Ceremony Vows 03", "#e4ede7"), selectedByClient: false }
          ],
          photos: []
        }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return createFallbackState();
  }

  function saveState(st) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (_) {}
  }

  function getTargetEvent(st) {
    const params = new URLSearchParams(window.location.search || "");
    const evId = params.get("event");
    const list = st.events || [];
    return (
      list.find((e) => e.id === evId) ||
      list.find((e) => e.aiCuratedFolderCreated) ||
      list[0] ||
      null
    );
  }

  function getAlbumPhotos(ev) {
    if (!ev) return [];
    if (Array.isArray(ev.aiCuratedPhotos) && ev.aiCuratedPhotos.length) return ev.aiCuratedPhotos;
    return (ev.photos || []).filter((p) => p.status !== "deleted");
  }

  function showToast(msg) {
    const el = document.getElementById("drv-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), 2800);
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

  function render() {
    const st = loadState();
    const ev = getTargetEvent(st);
    if (!ev) return;

    const params = new URLSearchParams(window.location.search || "");
    const storeCode = params.get("store") || (st.owner && st.owner.studioCode) || "OLV-01";
    const studioName = (st.owner && st.owner.studioName) || "Olive Studio";
    document.getElementById("drv-folder-header-name").textContent = ev.title || "Client Folder";
    document.getElementById("drv-studio-sub").textContent = `${studioName} (${storeCode}) · Private Drive`;

    const photos = getAlbumPhotos(ev);
    const selectedCount = photos.filter((p) => p.selectedByClient).length;
    document.getElementById("drv-sel-count").textContent = selectedCount;
    document.getElementById("drv-count-all").textContent = photos.length;
    document.getElementById("drv-count-sel").textContent = selectedCount;

    const visiblePhotos = filterMode === "selected" ? photos.filter((p) => p.selectedByClient) : photos;
    const grid = document.getElementById("drv-photo-grid");
    grid.innerHTML = visiblePhotos.length
      ? visiblePhotos
          .map((p) => `
            <div class="drv-photo-card ${p.selectedByClient ? "selected" : ""}">
              <div class="drv-photo-thumb" data-drv-toggle="${escapeHtml(p.id)}">
                <img src="${escapeHtml(p.src || p.dataUrl)}" alt="${escapeHtml(p.title || "Photo")}" />
                <span class="drv-pick-badge">${p.selectedByClient ? "♥ Selected" : "♡ Select"}</span>
              </div>
              <div class="drv-photo-foot">
                <b>${escapeHtml(p.title || "Photo.jpg")}</b>
                <div class="drv-photo-btns">
                  <button type="button" class="btn sm ${p.selectedByClient ? "soft" : "light"}" data-drv-toggle="${escapeHtml(p.id)}">${p.selectedByClient ? "Marked" : "Mark"}</button>
                  <button type="button" class="btn sm light" data-drv-annotate="${escapeHtml(p.id)}">✎ Draw &amp; Note</button>
                </div>
              </div>
            </div>
          `)
          .join("")
      : '<p class="muted">No photos in this view yet.</p>';

    // Feedback list
    const fbList = document.getElementById("drv-feedback-list");
    const msgs = ev.chatMessages || [];
    fbList.innerHTML = msgs.length
      ? msgs
          .map((m) => `
            <div class="drv-fb-card ${m.senderRole === "client" ? "client" : ""}">
              <div class="drv-fb-head">
                <b>${escapeHtml(m.senderName)}</b>
                <span class="muted">${escapeHtml(m.timestamp || "")}</span>
              </div>
              ${m.photoTitle ? `<span class="drv-fb-tag">${escapeHtml(m.photoTitle)}</span>` : ""}
              ${m.drawingDataUrl ? `<img class="drv-fb-drawing" src="${escapeHtml(m.drawingDataUrl)}" alt="Markup drawing" />` : ""}
              <p>${escapeHtml(m.text)}</p>
              ${m.audioUrl ? `<audio controls src="${escapeHtml(m.audioUrl)}"></audio>` : ""}
            </div>
          `)
          .join("")
      : '<p class="muted">No feedback yet. Click <strong>Draw &amp; Note</strong> on any photo to highlight an issue or record a voice note.</p>';
  }

  function openAnnotator(photoId) {
    const st = loadState();
    const ev = getTargetEvent(st);
    const photo = getAlbumPhotos(ev).find((p) => p.id === photoId);
    if (!photo) return;
    activePhotoId = photo.id;
    hasDrawn = false;
    drawHistory = [];
    pendingVoiceUrl = "";
    document.getElementById("drv-ann-title").textContent = `Review: ${photo.title || "Photo"}`;
    document.getElementById("drv-comment-input").value = "";
    document.getElementById("drv-voice-preview").innerHTML = "";
    document.getElementById("drv-voice-status").textContent = "Optional audio note";

    const canvas = document.getElementById("drv-draw-canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      drawHistory = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
    };
    img.src = photo.src || photo.dataUrl;

    document.getElementById("drvAnnotateModal").classList.add("show");
  }

  function bindCanvasDrawing() {
    const canvas = document.getElementById("drv-draw-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return {
        x: ((pt.clientX - rect.left) / rect.width) * canvas.width,
        y: ((pt.clientY - rect.top) / rect.height) * canvas.height
      };
    };

    const start = (e) => {
      isDrawing = true;
      hasDrawn = true;
      const p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    };

    const move = (e) => {
      if (!isDrawing) return;
      const p = getPos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };

    const end = () => {
      if (!isDrawing) return;
      isDrawing = false;
      drawHistory.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    };

    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", move);
    window.addEventListener("mouseup", end);
    canvas.addEventListener("touchstart", (e) => { e.preventDefault(); start(e); }, { passive: false });
    canvas.addEventListener("touchmove", (e) => { e.preventDefault(); move(e); }, { passive: false });
    canvas.addEventListener("touchend", end);

    document.querySelectorAll("[data-brush-color]").forEach((dot) => {
      dot.addEventListener("click", () => {
        brushColor = dot.dataset.brushColor;
        document.querySelectorAll("[data-brush-color]").forEach((d) => d.classList.toggle("active", d === dot));
      });
    });

    document.getElementById("drv-undo-draw-btn").addEventListener("click", () => {
      if (drawHistory.length > 1) {
        drawHistory.pop();
        ctx.putImageData(drawHistory[drawHistory.length - 1], 0, 0);
      }
    });

    document.getElementById("drv-clear-draw-btn").addEventListener("click", () => {
      if (drawHistory.length > 0) {
        drawHistory = [drawHistory[0]];
        ctx.putImageData(drawHistory[0], 0, 0);
        hasDrawn = false;
      }
    });
  }

  async function toggleVoice() {
    const btn = document.getElementById("drv-voice-btn");
    const timer = document.getElementById("drv-voice-timer");
    const status = document.getElementById("drv-voice-status");
    const preview = document.getElementById("drv-voice-preview");

    if (isRecording) {
      isRecording = false;
      clearInterval(recTimer);
      btn.classList.remove("rec-active");
      btn.textContent = "🎙 Record Voice";
      timer.classList.add("hidden");
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      } else {
        pendingVoiceUrl = createSampleWavUrl(440, Math.max(0.7, Math.min(1.5, recSec || 0.8)));
        status.textContent = `Voice note ready (${recSec || 1}s)`;
        preview.innerHTML = `<audio controls src="${pendingVoiceUrl}" style="width:100%;height:32px;margin-top:6px;"></audio>`;
      }
      return;
    }

    isRecording = true;
    recSec = 0;
    btn.classList.add("rec-active");
    btn.textContent = "■ Stop";
    timer.textContent = "0:00";
    timer.classList.remove("hidden");
    recTimer = setInterval(() => {
      recSec += 1;
      timer.textContent = `0:${String(recSec).padStart(2, "0")}`;
    }, 1000);

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recChunks = [];
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => { if (e.data.size > 0) recChunks.push(e.data); };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(recChunks, { type: "audio/webm" });
          const reader = new FileReader();
          reader.onloadend = () => {
            pendingVoiceUrl = reader.result;
            status.textContent = `Voice note ready (${Math.max(1, recSec)}s)`;
            preview.innerHTML = `<audio controls src="${pendingVoiceUrl}" style="width:100%;height:32px;margin-top:6px;"></audio>`;
          };
          reader.readAsDataURL(blob);
        };
        recorder.start();
      } catch (_) {
        recorder = null;
      }
    }
  }

  function init() {
    bindCanvasDrawing();

    document.getElementById("drv-photo-grid").addEventListener("click", (e) => {
      const toggleEl = e.target.closest("[data-drv-toggle]");
      if (toggleEl) {
        const st = loadState();
        const ev = getTargetEvent(st);
        const photos = getAlbumPhotos(ev);
        const p = photos.find((x) => x.id === toggleEl.dataset.drvToggle);
        if (p) {
          p.selectedByClient = !p.selectedByClient;
          const orig = (ev.photos || []).find((x) => x.id === p.id);
          if (orig) orig.selectedByClient = p.selectedByClient;
          saveState(st);
          render();
        }
        return;
      }
      const annEl = e.target.closest("[data-drv-annotate]");
      if (annEl) openAnnotator(annEl.dataset.drvAnnotate);
    });

    document.querySelectorAll("[data-drv-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filterMode = btn.dataset.drvFilter;
        document.querySelectorAll("[data-drv-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        render();
      });
    });

    document.getElementById("drv-select-all-btn").addEventListener("click", () => {
      const st = loadState();
      const ev = getTargetEvent(st);
      getAlbumPhotos(ev).forEach((p) => { p.selectedByClient = true; });
      saveState(st);
      render();
    });

    document.getElementById("drv-clear-sel-btn").addEventListener("click", () => {
      const st = loadState();
      const ev = getTargetEvent(st);
      getAlbumPhotos(ev).forEach((p) => { p.selectedByClient = false; });
      saveState(st);
      render();
    });

    document.getElementById("drv-confirm-sel-btn").addEventListener("click", () => {
      const st = loadState();
      const ev = getTargetEvent(st);
      const count = getAlbumPhotos(ev).filter((p) => p.selectedByClient).length;
      if (!count) {
        showToast("Please select at least 1 photo before confirming.");
        return;
      }
      ev.selectionSubmitted = true;
      ev.driveStage = "editing_in_progress";
      saveState(st);
      render();
      showToast(`Confirmed ${count} photo(s) & sent to Studio Employee for editing!`);
    });

    document.getElementById("drv-approve-album-btn").addEventListener("click", () => {
      const st = loadState();
      const ev = getTargetEvent(st);
      ev.approvals = ev.approvals || { client: false, employee: false, owner: false };
      ev.approvals.client = true;
      if (ev.approvals.client && ev.approvals.employee && ev.approvals.owner) {
        ev.driveStage = "finished";
      }
      saveState(st);
      render();
      showToast("Client Final Approval saved!");
    });

    document.getElementById("drv-share-family-btn").addEventListener("click", () => {
      const st = loadState();
      const ev = getTargetEvent(st);
      ev.sharedFamily = true;
      saveState(st);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(window.location.href).catch(() => {});
      }
      render();
      showToast("Family share link copied!");
    });

    document.getElementById("drv-ann-close").addEventListener("click", () => {
      document.getElementById("drvAnnotateModal").classList.remove("show");
    });

    document.getElementById("drv-voice-btn").addEventListener("click", toggleVoice);

    // Direct Message & Voice Composer in Feedback Panel
    const sendPanelMessage = (textOverride = null, audioUrl = "") => {
      const input = document.getElementById("drv-panel-msg-input");
      const text = textOverride !== null ? textOverride : (input?.value || "").trim();
      if (!text && !audioUrl) return;
      const st = loadState();
      const ev = getTargetEvent(st);
      if (!ev) return;
      ev.chatMessages = ev.chatMessages || [];
      ev.chatMessages.push({
        id: "drvmsg-" + Date.now(),
        senderRole: "client",
        senderName: `${ev.clientName || "Client"} (Client Drive)`,
        photoId: "",
        photoTitle: "",
        text: text || "Voice message",
        drawingDataUrl: "",
        audioUrl,
        timestamp: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      });
      if (input && textOverride === null) input.value = "";
      saveState(st);
      render();
      showToast("Message sent to editor!");
    };

    document.getElementById("drv-panel-send-btn")?.addEventListener("click", () => sendPanelMessage());
    document.getElementById("drv-panel-msg-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendPanelMessage();
      }
    });

    let panelRec = false;
    let panelRecObj = null;
    let panelChunks = [];
    let panelSec = 0;
    let panelTimer = null;

    document.getElementById("drv-panel-voice-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("drv-panel-voice-btn");
      const timer = document.getElementById("drv-panel-voice-timer");
      if (!btn || !timer) return;

      if (panelRec) {
        panelRec = false;
        clearInterval(panelTimer);
        btn.classList.remove("rec-active");
        btn.textContent = "🎙";
        timer.classList.add("hidden");
        if (panelRecObj && panelRecObj.state !== "inactive") {
          panelRecObj.stop();
        } else {
          const wav = createSampleWavUrl(440, Math.max(0.7, Math.min(1.5, panelSec || 0.8)));
          sendPanelMessage(`Voice Note (${panelSec || 1}s)`, wav);
        }
        return;
      }

      panelRec = true;
      panelSec = 0;
      btn.classList.add("rec-active");
      btn.textContent = "■";
      timer.textContent = "0:00";
      timer.classList.remove("hidden");
      panelTimer = setInterval(() => {
        panelSec += 1;
        timer.textContent = `0:${String(panelSec).padStart(2, "0")}`;
      }, 1000);

      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          panelChunks = [];
          panelRecObj = new MediaRecorder(stream);
          panelRecObj.ondataavailable = (e) => { if (e.data.size > 0) panelChunks.push(e.data); };
          panelRecObj.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            const blob = new Blob(panelChunks, { type: "audio/webm" });
            const reader = new FileReader();
            reader.onloadend = () => sendPanelMessage(`Voice Note (${Math.max(1, panelSec)}s)`, reader.result);
            reader.readAsDataURL(blob);
          };
          panelRecObj.start();
        } catch (_) {
          panelRecObj = null;
        }
      }
    });

    document.getElementById("drv-download-photo-btn").addEventListener("click", () => {
      const st = loadState();
      const ev = getTargetEvent(st);
      const photo = getAlbumPhotos(ev).find((p) => p.id === activePhotoId);
      if (!photo) return;
      const a = document.createElement("a");
      a.href = photo.src || photo.dataUrl;
      a.download = photo.title || "photo.jpg";
      a.click();
      showToast("Downloading photo...");
    });

    document.getElementById("drv-send-feedback-btn").addEventListener("click", () => {
      const st = loadState();
      const ev = getTargetEvent(st);
      const photo = getAlbumPhotos(ev).find((p) => p.id === activePhotoId);
      const comment = (document.getElementById("drv-comment-input").value || "").trim();
      if (!comment && !hasDrawn && !pendingVoiceUrl) {
        showToast("Draw an issue, write a comment, or record a voice note first.");
        return;
      }
      const canvas = document.getElementById("drv-draw-canvas");
      const drawingDataUrl = hasDrawn && canvas ? canvas.toDataURL("image/png") : "";
      ev.chatMessages = ev.chatMessages || [];
      ev.chatMessages.push({
        id: "drvmsg-" + Date.now(),
        senderRole: "client",
        senderName: `${ev.clientName || "Client"} (Client Drive)`,
        photoId: photo ? photo.id : "",
        photoTitle: photo ? photo.title : "",
        text: comment || (hasDrawn ? "Marked issue on photo" : "Voice feedback"),
        drawingDataUrl,
        audioUrl: pendingVoiceUrl,
        timestamp: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      });
      ev.driveStage = "revision_requested";
      saveState(st);
      document.getElementById("drvAnnotateModal").classList.remove("show");
      render();
      showToast("Feedback (drawing, comment & voice) sent to Employee!");
    });

    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) render();
    });

    // Studio Code + Token Security Verification Gate
    const st = loadState();
    const ev = getTargetEvent(st);
    const params = new URLSearchParams(window.location.search || "");
    const storeCode = params.get("store") || (st.owner && st.owner.studioCode) || "OLV-01";
    let decodedUrlToken = "";
    try {
      const rawK = params.get("k");
      if (rawK && typeof atob === "function") decodedUrlToken = atob(rawK);
    } catch (_) {}

    const validTokens = Array.from(
      new Set(
        [
          ev && ev.clientDriveToken,
          ev && ev.privateToken,
          decodedUrlToken,
          !ev ? "prv_m8k29a" : ""
        ].filter(Boolean)
      )
    );
    const primaryToken = validTokens[0] || "prv_m8k29a";
    const verifyKey = ev ? `studiopro_drive_verified_${ev.id}` : "studiopro_drive_verified_demo";

    const unlockDrive = () => {
      document.getElementById("drv-app-shell")?.classList.remove("locked");
      document.getElementById("drvAuthModal")?.classList.remove("show");
      render();
    };

    const lockDrive = () => {
      document.getElementById("drv-app-shell")?.classList.add("locked");
      document.getElementById("drv-auth-title").textContent = (st.owner && st.owner.studioName) || "Olive Studio";
      document.getElementById("drv-auth-store-code").textContent = storeCode;
      document.getElementById("drv-auth-folder-label").textContent = (ev && ev.title) || "Private Album";
      document.getElementById("drv-auth-client-name").textContent = (ev && ev.clientName) || "Client";
      document.getElementById("drv-auth-album-name").textContent = "05 · AI Curated (Client Ready)";
      document.getElementById("drvAuthModal")?.classList.add("show");
    };

    let alreadyVerified = false;
    try {
      const savedTok = sessionStorage.getItem(verifyKey);
      alreadyVerified = Boolean(savedTok && validTokens.includes(savedTok));
    } catch (_) {}

    if (alreadyVerified) {
      unlockDrive();
    } else {
      lockDrive();
    }

    const verifyTokenAction = () => {
      const entered = (document.getElementById("drv-auth-token-input")?.value || "").trim();
      const errEl = document.getElementById("drv-auth-error");
      if (!entered || !validTokens.includes(entered)) {
        if (errEl) {
          errEl.textContent = "Invalid access token. Please enter the token shared by your studio.";
          errEl.classList.remove("hidden");
        }
        return;
      }
      if (errEl) errEl.classList.add("hidden");
      try {
        sessionStorage.setItem(verifyKey, entered);
      } catch (_) {}
      unlockDrive();
      showToast("Token verified! Folder unlocked.");
    };

    document.getElementById("drv-auth-verify-btn")?.addEventListener("click", verifyTokenAction);
    document.getElementById("drv-auth-token-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        verifyTokenAction();
      }
    });
  }

  init();
})();

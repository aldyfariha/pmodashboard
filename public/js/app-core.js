"use strict";

const IDLE_LIMIT_MS = 15 * 60 * 1000; // 15 minutes
    const STORAGE_TOKEN_KEY = "bajau_pmo_token_v3";
    const STORAGE_ACT_KEY = "bajau_pmo_last_act_v3";
    const UNIDENTIFIED_STATUSES = new Set(["Pending", "Freeze"]);
    const isBaRejected = s => /^ba\s*reject/i.test(String(s || "").trim());
    const TEST_STATUSES = ["Not Started Yet", "ON Progress", "Success", "Success with Notes", "Partially Success", "DONE", "Pending", "Freeze", "BA Rejected", "Internal MTSI"];
    const PLATFORMS = ["Android & iOS", "Android", "iOS", "Web Browser", "TV", "Android & iOS, Web Browser"];
    const CLASSIFICATIONS = ["Assessment", "Development", "Testing", "Deployment", "Provisioning", "Hardening", "Support Maintenance"];
    const ROLES_LIST = ["Admin", "Project Admin", "Project Manager", "Guest"];

    let bootInfo = { dbReady: true, detectedGoogleEmail: "" };
    let currentUser = null;
    let sessionToken = "";
    let lastActivityTs = Date.now();
    let lastTouchSentTs = 0;
    let idleWarned = false;
    let db = { today: new Date().toISOString().slice(0, 10), pmos: [], pmoHistory: [], projects: [], requests: [], allUsers: [], logs: [] };
    let pendingMigrationObj = null;
    let editingReqSnapshot = null;
    let isMutating = false;

    function ensureDbShape(raw) {
      const next = raw || {};
      if (!Array.isArray(next.pmos)) next.pmos = [];
      if (!Array.isArray(next.pmoHistory)) next.pmoHistory = [];
      if (!Array.isArray(next.projects)) next.projects = [];
      if (!Array.isArray(next.requests)) next.requests = [];
      if (!Array.isArray(next.allUsers)) next.allUsers = [];
      if (!Array.isArray(next.logs)) next.logs = [];
      return next;
    }

    async function runMutation(fn) {
      if (isMutating) {
        showToast("Another save is still finishing, please wait a moment...", true);
        return;
      }
      isMutating = true;
      try {
        await fn();
      } finally {
        isMutating = false;
      }
    }

    let ui = {
      page: "grand",
      activeProjectId: null,
      activePmoId: null,
      adminTab: "users",
      ganttZoom: "month",
      collapsedGroups: new Set(),
      advOpen: false,
      year: "ALL",
      reqSort: "period_desc",
      reqGroupByQuarter: true,
      prjSort: "name_asc"
    };

    const isAdmin = () => currentUser && currentUser.role === "Admin";
    const canWrite = () => currentUser && ["Admin", "Project Admin", "Project Manager"].includes(currentUser.role);
    const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    // Safe Storage Helpers (immune to Brave Shields third-party storage blocks)
    function safeStoreGet(k) {
      try { const v = window.localStorage.getItem(k); if (v !== null) return v; } catch (e) {}
      try { return window.sessionStorage.getItem(k); } catch (e) {}
      return null;
    }
    function safeStoreSet(k, v) {
      try { window.localStorage.setItem(k, v); } catch (e) {}
      try { window.sessionStorage.setItem(k, v); } catch (e) {}
    }
    function safeStoreRemove(k) {
      try { window.localStorage.removeItem(k); } catch (e) {}
      try { window.sessionStorage.removeItem(k); } catch (e) {}
    }

    function setBusy(on, text) {
      if (text) document.getElementById("busy-text").textContent = text;
      document.getElementById("busy-overlay").classList.toggle("show", !!on);
    }

    let toastTimer;
    function showToast(msg, isErr) {
      const el = document.getElementById("toast");
      el.textContent = msg;
      el.classList.toggle("err", !!isErr);
      el.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove("show"), 3400);
    }

    async function callServer(fnName, args, busyMsg) {
      if (busyMsg) setBusy(true, busyMsg);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      try {
        const resp = await fetch("/api/rpc", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fn: fnName, args: args || [] }),
          signal: controller.signal
        });
        const data = await resp.json().catch(() => ({ ok: false, message: "Invalid server response." }));
        if (!resp.ok) {
          const msg = data.error || data.message || `Server error (${resp.status})`;
          if (msg.indexOf("SESSION_EXPIRED") !== -1 || resp.status === 401) {
            signOut("Session expired after 15 minutes of inactivity. Please sign in again.", "warn");
            throw new Error(msg);
          }
          throw new Error(msg);
        }
        return data;
      } catch (err) {
        if (err && err.name === "AbortError") {
          throw new Error("Request timed out. Please check your connection and try again.");
        }
        throw err;
      } finally {
        clearTimeout(timer);
        setBusy(false);
      }
    }

    // ==================== 15-MINUTE INACTIVITY AUTO-LOGOUT ====================
    function recordActivity() {
      if (!currentUser || !sessionToken) return;
      const now = Date.now();
      if (now - lastActivityTs > 10000) {
        lastActivityTs = now;
        idleWarned = false;
        safeStoreSet(STORAGE_ACT_KEY, String(now));
      }
      // Sliding server keep-alive every 5 minutes while user is active
      if (now - lastTouchSentTs > 5 * 60 * 1000) {
        lastTouchSentTs = now;
        callServer("touchSession", [sessionToken], null).then(res => {
          if (res && res.expired) signOut("Session expired after 15 minutes of inactivity.", "warn");
        }).catch(() => {});
      }
    }

    ["click", "mousemove", "keydown", "scroll", "touchstart"].forEach(evName => {
      document.addEventListener(evName, recordActivity, { passive: true });
    });

    setInterval(() => {
      if (!currentUser || !sessionToken) return;
      const storedAct = Number(safeStoreGet(STORAGE_ACT_KEY) || lastActivityTs);
      const idleMs = Date.now() - Math.max(lastActivityTs, storedAct);
      if (idleMs >= IDLE_LIMIT_MS) {
        signOut("Auto-logged out due to 15 minutes of inactivity.", "warn");
      } else if (idleMs >= IDLE_LIMIT_MS - 60000 && !idleWarned) {
        idleWarned = true;
        showToast("Idle warning: Auto-logout in 1 minute unless you interact.", true);
      }
    }, 15000);

    // ==================== LOGIN & SESSION FLOW ====================
    function setLoginMode(mode) {
      document.getElementById("ltab-sso").classList.toggle("active", mode === "SSO");
      document.getElementById("ltab-admin").classList.toggle("active", mode === "ADMIN");
      document.getElementById("panel-sso").classList.toggle("hidden", mode !== "SSO");
      document.getElementById("panel-admin").classList.toggle("hidden", mode !== "ADMIN");
      showLoginAlert("");
      if (mode === "ADMIN") document.getElementById("admin-username").focus();
    }

    function showLoginAlert(msg, type) {
      document.getElementById("login-alert-slot").innerHTML = msg ? `<div class="login-alert ${type || 'err'}">${esc(msg)}</div>` : "";
    }

    async function doPasswordLogin() {
      showLoginAlert("");
      const identifier = (document.getElementById("user-identifier").value || "").trim();
      const password = document.getElementById("user-password").value || "";
      if (!identifier || !password) {
        showLoginAlert("Please enter your registered Email/Username and Password.", "warn");
        return;
      }
      try {
        const res = await callServer("loginWithPassword", [{ identifier, password }], "Signing in...");
        if (!res || !res.ok) {
          showLoginAlert((res && res.message) || "Sign in failed.", "err");
          return;
        }
        enterApp(res);
        showToast(`Halo, ${currentUser.firstName}! Signed in as ${currentUser.role}.`);
      } catch (err) {
        showLoginAlert(err.message, "err");
      }
    }

    async function handleGoogleCredential(response) {
      showLoginAlert("");
      if (!response || !response.credential) {
        showLoginAlert("Google sign-in did not return a credential.", "err");
        return;
      }
      try {
        const res = await callServer("loginWithGoogle", [{ idToken: response.credential }], "Verifying Google SSO...");
        if (!res || !res.ok) {
          showLoginAlert((res && res.message) || "Google SSO sign-in failed.", "err");
          return;
        }
        enterApp(res);
        showToast(`Halo, ${currentUser.firstName}! Signed in via Google SSO.`);
      } catch (err) {
        showLoginAlert(err.message, "err");
      }
    }

    function initGoogleSsoButton(clientId) {
      if (!clientId) return;
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google && window.google.accounts && window.google.accounts.id) {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: handleGoogleCredential
          });
          const slot = document.getElementById("google-sso-slot");
          if (slot) {
            slot.innerHTML = "";
            window.google.accounts.id.renderButton(slot, {
              theme: "outline", size: "large", width: 380, text: "continue_with", shape: "rectangular"
            });
          }
        }
      };
      document.head.appendChild(script);
    }

    async function doAdminLogin() {
      showLoginAlert("");
      const username = document.getElementById("admin-username").value.trim();
      const password = document.getElementById("admin-password").value;
      if (!username || !password) {
        showLoginAlert("Please enter Admin username and password.", "warn");
        return;
      }
      try {
        const res = await callServer("loginAdmin", [{ username, password }], "Signing in as Administrator...");
        if (!res || !res.ok) {
          showLoginAlert((res && res.message) || "Invalid Admin credentials.", "err");
          return;
        }
        enterApp(res);
        showToast(`Halo, ${currentUser.firstName}! Signed in as Admin.`);
      } catch (err) {
        showLoginAlert(err.message, "err");
      }
    }

    function enterApp(res) {
      sessionToken = res.token;
      lastActivityTs = Date.now();
      lastTouchSentTs = Date.now();
      idleWarned = false;
      safeStoreSet(STORAGE_TOKEN_KEY, sessionToken);
      safeStoreSet(STORAGE_ACT_KEY, String(lastActivityTs));

      currentUser = res.user;
      db = ensureDbShape(res.appData);
      document.getElementById("login-screen").style.display = "none";
      document.getElementById("app-shell").style.display = "block";
      populateDynamicFilterOptions();
      render();
    }

    async function signOut(reasonMsg, alertType) {
      const tok = sessionToken;
      sessionToken = "";
      currentUser = null;
      safeStoreRemove(STORAGE_TOKEN_KEY);
      safeStoreRemove(STORAGE_ACT_KEY);
      if (tok) { try { callServer("logoutSession", [tok], null).catch(() => {}); } catch (e) {} }
      ui.page = "grand";
      ui.activeProjectId = null;
      ui.activePmoId = null;
      closeModal();
      document.getElementById("app-shell").style.display = "none";
      document.getElementById("login-screen").style.display = "flex";
      document.getElementById("admin-password").value = "";
      const upw = document.getElementById("user-password"); if (upw) upw.value = "";
      showLoginAlert(reasonMsg || "You have signed out cleanly.", alertType || "ok");
    }

    async function refreshFromServer() {
      try {
        const res = await callServer("getAppData", [sessionToken], "Refreshing latest data...");
        currentUser = res.user;
        db = ensureDbShape(res.appData);
        populateDynamicFilterOptions();
        render();
        showToast("Data refreshed from PostgreSQL.");
      } catch (err) {
        showToast(err.message, true);
      }
    }

    async function boot() {
      try {
        const b = await callServer("getBootInfo", [], null);
        if (b && b.ok) bootInfo = b;
      } catch (e) {}

      if (bootInfo.googleClientId) {
        initGoogleSsoButton(bootInfo.googleClientId);
      }

      // Restore session across refresh if within 15 minutes of activity
      const savedToken = safeStoreGet(STORAGE_TOKEN_KEY);
      const savedAct = Number(safeStoreGet(STORAGE_ACT_KEY) || 0);
      if (savedToken) {
        if (savedAct && (Date.now() - savedAct >= IDLE_LIMIT_MS)) {
          safeStoreRemove(STORAGE_TOKEN_KEY);
          safeStoreRemove(STORAGE_ACT_KEY);
          showLoginAlert("Session expired after 15 minutes of inactivity. Please sign in again.", "warn");
          return;
        }
        try {
          const res = await callServer("resumeSession", [savedToken], "Restoring your session...");
          if (res && res.ok) {
            enterApp(res);
            return;
          }
          safeStoreRemove(STORAGE_TOKEN_KEY);
          safeStoreRemove(STORAGE_ACT_KEY);
        } catch (e) {
          safeStoreRemove(STORAGE_TOKEN_KEY);
        }
      }
    }

    // ==================== DATE & HEALTH ENGINE ====================
    function daysDiffInclusive(s, e) { if (!s || !e) return null; return Math.floor((Date.parse(e) - Date.parse(s)) / 86400000) + 1; }
    function yearOf(d) { return d && /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : null; }
    function quarterOf(d) { if (!d || d.length < 7) return "Q1"; const m = Number(d.slice(5, 7)); return m <= 3 ? "Q1" : (m <= 6 ? "Q2" : (m <= 9 ? "Q3" : "Q4")); }

    function computeMetrics(req, parentProject) {
      const TODAY = db.today || new Date().toISOString().slice(0, 10);
      const baseStart = req.planStart || req.actualStart || req.nodinDate || TODAY;
      const originYear = yearOf(baseStart) || yearOf(TODAY);
      const quarter = quarterOf(baseStart);
      const batch = baseStart.slice(0, 7);
      const planDur = daysDiffInclusive(req.planStart, req.planEnd);
      const actDur = daysDiffInclusive(req.actualStart, req.actualEnd);

      let expectedPct = null;
      if (req.planStart && req.planEnd && planDur > 0) {
        if (TODAY > req.planEnd) expectedPct = 100;
        else if (TODAY < req.planStart) expectedPct = 0;
        else expectedPct = Math.round(Math.max(0, Math.min(100, (daysDiffInclusive(req.planStart, TODAY) / planDur) * 100)));
      }

      const progress = isBaRejected(req.testStatus) ? 100 : Number(req.progress || 0);
      let projStatus = "NOT STARTED";
      if (progress >= 100) projStatus = "COMPLETED";
      else if (UNIDENTIFIED_STATUSES.has(req.testStatus)) projStatus = "UNIDENTIFIED";
      else if (req.testStatus === "Not Started Yet") projStatus = "NOT STARTED";
      else if (req.actualStart || progress > 0 || req.testStatus === "ON Progress") projStatus = "ON PROGRESS";

      let health = "UNASSESSED";
      if (projStatus === "COMPLETED") {
        health = (planDur !== null && actDur !== null && actDur > planDur) ? "OVERDUE" : "ON TRACK";
      } else if (projStatus === "ON PROGRESS") {
        if (req.planEnd && TODAY > req.planEnd) health = "OVERDUE";
        else if (expectedPct !== null) health = (progress >= expectedPct - 5) ? "ON TRACK" : "AT RISK";
      }

      let delivery = "Undefined";
      const target = req.promisedDate || req.planEnd;
      if (target && req.actualEnd) delivery = req.actualEnd <= target ? "On Time" : "Delayed";
      else if (target && projStatus === "ON PROGRESS" && TODAY > target) delivery = "Delayed";

      const yearsNum = [req.planStart, req.planEnd, req.actualStart, req.actualEnd].filter(Boolean).map(yearOf).filter(Boolean);
      if (projStatus === "ON PROGRESS" && yearsNum.length) yearsNum.push(yearOf(TODAY));
      const minY = yearsNum.length ? Math.min(...yearsNum) : originYear;
      const maxY = yearsNum.length ? Math.max(...yearsNum) : originYear;
      const activeYears = [];
      for (let y = minY; y <= maxY; y++) activeYears.push(y);

      let outOfHorizon = false;
      if (parentProject) {
        if (parentProject.horizonStart && req.planStart && req.planStart < parentProject.horizonStart) outOfHorizon = true;
        if (parentProject.horizonEnd && req.planEnd && req.planEnd > parentProject.horizonEnd) outOfHorizon = true;
      }

      return { originYear, quarter, batch, planDur, actDur, expectedPct, projStatus, health, delivery, activeYears, carryover: activeYears.length > 1, outOfHorizon };
    }

    const getProject = id => db.projects.find(p => p.id === id);
    const getPMO = id => db.pmos.find(p => p.userId === id) || { userId: "", fullName: "Unassigned", role: "", avatarColor: "#7b94a0" };
    const getAssignablePmos = () => db.pmos.filter(m => m.role === "Project Admin" && m.status === "Active");

    function computeProjectRollup(pReqs) {
      const count = pReqs.length;
      const done = pReqs.filter(r => r.m.projStatus === "COMPLETED").length;
      const active = pReqs.filter(r => r.m.projStatus === "ON PROGRESS").length;
      const avgProgress = count
        ? Math.round(pReqs.reduce((sum, r) => sum + (isBaRejected(r.testStatus) ? 100 : Number(r.progress || 0)), 0) / count)
        : null;
      let rollupHealth = "ON TRACK";
      if (pReqs.some(x => x.m.projStatus === "ON PROGRESS" && x.m.health === "OVERDUE")) rollupHealth = "OVERDUE";
      else if (pReqs.some(x => x.m.projStatus === "ON PROGRESS" && x.m.health === "AT RISK")) rollupHealth = "AT RISK";
      else if (!count || pReqs.every(x => x.m.health === "UNASSESSED")) rollupHealth = "UNASSESSED";
      return { count, done, active, avgProgress, rollupHealth };
    }

    function getProjectPmoHistory(projectId) {
      return (db.pmoHistory || [])
        .filter(h => h.projectId === projectId)
        .sort((a, b) => (a.effectiveFrom || "").localeCompare(b.effectiveFrom || ""));
    }

    function resolveRequestPmo(project, req) {
      const fallbackId = (project && project.pmoId) ? project.pmoId : "";
      const refDate = (req && (req.planStart || req.nodinDate || req.actualStart)) || db.today || "";
      if (!project || !project.id) {
        return { pmoId: fallbackId, pmo: getPMO(fallbackId), fromHistory: false, refDate, entry: null };
      }
      const hist = getProjectPmoHistory(project.id);
      if (!hist.length) {
        return { pmoId: fallbackId, pmo: getPMO(fallbackId), fromHistory: false, refDate, entry: null };
      }
      let chosen = null;
      for (let i = 0; i < hist.length; i++) {
        if (!hist[i].effectiveFrom || hist[i].effectiveFrom <= refDate) chosen = hist[i];
      }
      if (!chosen) chosen = hist[0];
      return {
        pmoId: chosen.pmoId || "",
        pmo: getPMO(chosen.pmoId),
        fromHistory: hist.length > 1,
        refDate,
        entry: chosen
      };
    }

    // ==================== FILTERS & DYNAMIC YEAR BAR ====================
    function renderDynamicYearBar(enrichedAll) {
      const yearSet = new Set();
      enrichedAll.forEach(r => r.m.activeYears.forEach(y => yearSet.add(y)));
      const allYearsDesc = Array.from(yearSet).sort((a, b) => b - a);
      const latest3 = allYearsDesc.slice(0, 3).sort((a, b) => a - b);
      const olderYears = allYearsDesc.slice(3);
      const olderSelected = olderYears.includes(Number(ui.year));

      const pills = `<div class="year-pills"><button type="button" data-action="setYear" data-id="ALL" class="year-btn ${ui.year==='ALL'?'active':''}">All</button>${latest3.map(y => `<button type="button" data-action="setYear" data-id="${y}" class="year-btn ${String(ui.year)===String(y)?'active':''}">${y}</button>`).join("")}</div>`;
      const older = olderYears.length ? `<select id="f-older-year" class="${olderSelected?'older-active':''}"><option value="">Older (${olderYears.length})</option>${olderYears.map(y => `<option value="${y}" ${String(ui.year)===String(y)?'selected':''}>${y}</option>`).join("")}</select>` : "";
      document.getElementById("dynamic-year-bar").innerHTML = pills + older;
    }

    function populateDynamicFilterOptions() {
      const keep = (id, html) => {
        const el = document.getElementById(id);
        if (!el) return;
        const prev = el.value;
        el.innerHTML = html;
        if ([...el.options].some(o => o.value === prev)) el.value = prev;
      };
      keep("f-pmo", `<option value="ALL">All PMO</option><option value="__UNASSIGNED__">Unassigned</option>` + db.pmos.map(p => `<option value="${esc(p.userId)}">${esc(p.fullName)}</option>`).join(""));
      keep("f-project", `<option value="ALL">All Projects</option>` + db.projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join(""));
      const clients = Array.from(new Set(db.projects.map(p => p.client).filter(Boolean))).sort();
      keep("f-client", `<option value="ALL">All Clients</option>` + clients.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join(""));
      keep("f-tstatus", `<option value="ALL">All Item Status</option>` + TEST_STATUSES.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join(""));
      keep("f-platform", `<option value="ALL">All Platforms</option>` + PLATFORMS.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join(""));
      keep("f-class", `<option value="ALL">All Classifications</option>` + CLASSIFICATIONS.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join(""));
    }

    function getFilters() {
      const gv = (id, def) => (document.getElementById(id)?.value ?? def);
      return {
        search: gv("f-search", "").trim().toLowerCase(),
        year: ui.year,
        mode: gv("f-mode", "ACTIVE"),
        pmo: gv("f-pmo", "ALL"),
        health: gv("f-health", "ALL"),
        pstatus: gv("f-pstatus", "ALL"),
        quarter: gv("f-quarter", "ALL"),
        batch: gv("f-batch", ""),
        project: gv("f-project", "ALL"),
        client: gv("f-client", "ALL"),
        category: gv("f-category", "ALL"),
        template: gv("f-template", "ALL"),
        delivery: gv("f-delivery", "ALL"),
        tstatus: gv("f-tstatus", "ALL"),
        platform: gv("f-platform", "ALL"),
        testtype: gv("f-testtype", "ALL"),
        cls: gv("f-class", "ALL"),
        archived: gv("f-archived", "OPEN")
      };
    }

    function getFilteredData() {
      const f = getFilters();
      const enrichedAll = db.requests.map(r => {
        const p = getProject(r.projectId) || { name: "Unknown", client: "", category: "", template: "IMPLEMENTATION", status: "Open", pmoId: "" };
        const resPmo = resolveRequestPmo(p, r);
        return { ...r, p, pmo: resPmo.pmo, effectivePmoId: resPmo.pmoId, pmoFromHistory: resPmo.fromHistory, m: computeMetrics(r, p) };
      });
      const projects = db.projects.filter(p => {
        if (f.archived === "OPEN" && p.status === "Archived") return false;
        if (f.archived === "ARCHIVED" && p.status !== "Archived") return false;
        if (f.pmo === "__UNASSIGNED__") {
          const hasUnassignedReq = enrichedAll.some(r => r.projectId === p.id && !r.effectivePmoId);
          if (p.pmoId && !hasUnassignedReq) return false;
        } else if (f.pmo !== "ALL") {
          const histMatch = getProjectPmoHistory(p.id).some(h => h.pmoId === f.pmo);
          if (p.pmoId !== f.pmo && !histMatch) return false;
        }
        if (f.project !== "ALL" && p.id !== f.project) return false;
        if (f.client !== "ALL" && p.client !== f.client) return false;
        if (f.category !== "ALL" && p.category !== f.category) return false;
        if (f.template !== "ALL" && p.template !== f.template) return false;
        return true;
      });
      const validIds = new Set(projects.map(p => p.id));
      const requests = enrichedAll.filter(r => {
        if (!validIds.has(r.projectId)) return false;
        if (f.pmo === "__UNASSIGNED__" && r.effectivePmoId) return false;
        if (f.pmo !== "ALL" && f.pmo !== "__UNASSIGNED__" && r.effectivePmoId !== f.pmo) return false;
        if (f.search) {
          const hay = [r.id, r.title, r.nodin, r.p.name, r.p.client, r.pmo.fullName, r.remarks, r.classification, r.platform].join(" ").toLowerCase();
          if (!hay.includes(f.search)) return false;
        }
        if (f.mode === "CARRYOVER" && !r.m.carryover) return false;
        if (f.year !== "ALL") {
          const yNum = Number(f.year);
          if (f.mode === "ORIGIN") { if (r.m.originYear !== yNum) return false; }
          else { if (!r.m.activeYears.includes(yNum)) return false; }
        }
        if (f.health !== "ALL" && r.m.health !== f.health) return false;
        if (f.pstatus !== "ALL" && r.m.projStatus !== f.pstatus) return false;
        if (f.quarter !== "ALL" && r.m.quarter !== f.quarter) return false;
        if (f.batch && r.m.batch !== f.batch) return false;
        if (f.delivery !== "ALL" && r.m.delivery !== f.delivery) return false;
        if (f.tstatus !== "ALL" && r.testStatus !== f.tstatus) return false;
        if (f.platform !== "ALL" && r.platform !== f.platform) return false;
        if (f.testtype !== "ALL" && r.testType !== f.testtype) return false;
        if (f.cls !== "ALL" && r.classification !== f.cls) return false;
        return true;
      });
      const hasReqFilter = Boolean(
        f.year !== "ALL" ||
        f.mode !== "ACTIVE" ||
        f.search ||
        f.health !== "ALL" ||
        f.pstatus !== "ALL" ||
        f.quarter !== "ALL" ||
        f.batch ||
        f.delivery !== "ALL" ||
        f.tstatus !== "ALL" ||
        f.platform !== "ALL" ||
        f.testtype !== "ALL" ||
        f.cls !== "ALL"
      );
      const reqProjectIds = new Set(requests.map(r => r.projectId));
      const visibleProjects = projects.filter(p => {
        if (hasReqFilter) return reqProjectIds.has(p.id);
        if (f.pmo !== "ALL" && f.pmo !== "__UNASSIGNED__" && p.pmoId !== f.pmo) return reqProjectIds.has(p.id);
        return true;
      });
      return { f, projects: visibleProjects, requests, enrichedAll };
    }

    function renderFilterChips(f) {
      const chips = [];
      const add = (lbl, key) => chips.push(`<span class="chip">${esc(lbl)} <button type="button" data-action="clearChip" data-id="${key}">×</button></span>`);
      if (f.search) add(`Search: "${f.search}"`, "f-search");
      if (f.year !== "ALL") add(`Year: ${f.year}`, "year");
      if (f.mode !== "ACTIVE") add(`Mode: ${f.mode}`, "f-mode");
      if (f.pmo !== "ALL") add(`PMO: ${f.pmo==='__UNASSIGNED__'?'Unassigned':getPMO(f.pmo).fullName}`, "f-pmo");
      if (f.health !== "ALL") add(`Health: ${f.health}`, "f-health");
      if (f.pstatus !== "ALL") add(`Stage: ${f.pstatus}`, "f-pstatus");
      if (f.quarter !== "ALL") add(`Quarter: ${f.quarter}`, "f-quarter");
      if (f.batch) add(`Batch: ${f.batch}`, "f-batch");
      if (f.project !== "ALL") add(`Project: ${getProject(f.project)?.name}`, "f-project");
      if (f.client !== "ALL") add(`Client: ${f.client}`, "f-client");
      if (f.category !== "ALL") add(`Category: ${f.category}`, "f-category");
      if (f.template !== "ALL") add(`Template: ${f.template}`, "f-template");
      if (f.delivery !== "ALL") add(`Delivery: ${f.delivery}`, "f-delivery");
      if (f.tstatus !== "ALL") add(`Status: ${f.tstatus}`, "f-tstatus");
      if (f.platform !== "ALL") add(`Platform: ${f.platform}`, "f-platform");
      if (f.testtype !== "ALL") add(`Test Type: ${f.testtype}`, "f-testtype");
      if (f.cls !== "ALL") add(`Class: ${f.cls}`, "f-class");
      if (f.archived !== "OPEN") add(`Projects: ${f.archived}`, "f-archived");

      const el = document.getElementById("active-chips");
      document.getElementById("btn-reset-filters").style.display = chips.length ? "inline-block" : "none";
      if (chips.length) { el.style.display = "flex"; el.innerHTML = `<span class="muted" style="margin:0;">Active (${chips.length}):</span>` + chips.join(""); }
      else el.style.display = "none";
    }

    function resetFilters() {
      ui.year = "ALL";
      ["f-search", "f-batch"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
      ["f-pmo", "f-health", "f-pstatus", "f-quarter", "f-project", "f-client", "f-category", "f-template", "f-delivery", "f-tstatus", "f-platform", "f-testtype", "f-class"].forEach(id => { const el = document.getElementById(id); if (el) el.value = "ALL"; });
      document.getElementById("f-mode").value = "ACTIVE";
      document.getElementById("f-archived").value = "OPEN";
      render();
    }

    function exportFilteredCSV() {
      const { requests, f } = getFilteredData();
      if (!requests.length) { showToast("No filtered requests to export.", true); return; }
      const headers = ["Request ID","Project ID","Project Name","Client","Category","Template","Responsible PMO","Request Title","Origin Year","Active Years","Carryover","Quarter","Batch","Out of Horizon","Plan Start","Plan Finish","Plan Days","Actual Start","Actual Finish","Actual Days","Progress %","Expected %","Project Status","Project Health","Delivery Time","Test Status","NDE/E-Nodin","Nodin Date","Promised Date","Features","Test Cases","Platform","Test Type","RFC/ITR Nodin","Classification","Milestone Link","Remarks"];
      const csvCell = v => { const s = String(v ?? ""); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      const rows = requests.map(r => [r.id,r.projectId,r.p.name,r.p.client,r.p.category,r.p.template,r.pmo.fullName,r.title,r.m.originYear,r.m.activeYears.join(" / "),r.m.carryover?"YES":"NO",r.m.quarter,r.m.batch,r.m.outOfHorizon?"YES":"NO",r.planStart,r.planEnd,r.m.planDur??"",r.actualStart||"",r.actualEnd||"",r.m.actDur??"",r.progress,r.m.expectedPct??"",r.m.projStatus,r.m.health,r.m.delivery,r.testStatus,r.nodin||"",r.nodinDate||"",r.promisedDate||"",r.features||"",r.testCases||"",r.platform||"",r.testType||"",r.rfcNodin||"",r.classification||"",r.milestoneLink||"",r.remarks||""]);
      const csv = "\uFEFF" + [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `BAJAU_Projects_Export_${f.year==="ALL"?"AllYears":f.year}_${db.today}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Exported ${requests.length} filtered requests to CSV.`);
    }

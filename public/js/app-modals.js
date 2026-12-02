"use strict";

// ==================== MODALS (NO <form>, PURE BUTTON SUBMITS!) ====================
    function openProfileModal() {
      const u = currentUser;
      document.getElementById("modal-title").textContent = "Edit My Profile";
      document.getElementById("modal-sub").textContent = `Google Email: ${u.email} · Role: ${u.role}`;
      document.getElementById("modal-body").innerHTML = `
        <div id="m-profile" class="form-grid">
          <label>First Name *<input id="mp-fn" type="text" value="${esc(u.firstName)}"></label>
          <label>Last Name<input id="mp-ln" type="text" value="${esc(u.lastName)}"></label>
          <label>Username *<input id="mp-un" type="text" value="${esc(u.username)}"></label>
          <label>Avatar Color<select id="mp-col">${[["#075e53","Bajau Teal"],["#0b7d5e","Emerald"],["#185aa0","Ocean Blue"],["#6b3fa0","Royal Purple"],["#b55d0a","Amber"],["#b3261e","Crimson"]].map(([h,l])=>`<option value="${h}" ${u.avatarColor===h?'selected':''}>${l}</option>`).join("")}</select></label>
          <label class="full">Change Password (leave blank to keep current)<input id="mp-pw" type="password" placeholder="Min 6 characters"></label>
        </div>
        <div class="modal-foot"><span class="muted">Role is managed by Admin.</span><div style="display:flex;gap:8px;"><button type="button" class="btn" data-action="closeModal">Cancel</button><button type="button" class="btn btn-primary" data-action="saveProfile">Save Profile</button></div></div>
      `;
      showModal();
    }

    function openAdminUserModal(userId) {
      const existing = userId ? (db.allUsers || []).find(u => u.userId === userId) : null;
      const u = existing || { email: "", firstName: "", lastName: "", username: "", role: "Project Manager", status: "Active", avatarColor: "#0b7d5e" };
      document.getElementById("modal-title").textContent = existing ? `Edit User · ${existing.userId}` : "Register SSO User";
      document.getElementById("modal-sub").textContent = "Register Google Email + Role. Set a Password so users can sign in immediately (and via Google SSO once GOOGLE_CLIENT_ID is enabled).";
      document.getElementById("modal-body").innerHTML = `
        <div class="form-grid">
          <input type="hidden" id="mu-id" value="${esc(existing ? existing.userId : '')}" />
          <label>Google Email *<input id="mu-em" type="email" value="${esc(u.email)}" placeholder="colleague@gmail.com"></label>
          <label>Username *<input id="mu-un" type="text" value="${esc(u.username)}" placeholder="auto from email if blank"></label>
          <label>First Name *<input id="mu-fn" type="text" value="${esc(u.firstName)}"></label>
          <label>Last Name<input id="mu-ln" type="text" value="${esc(u.lastName)}"></label>
          <label>Role *<select id="mu-role">${ROLES_LIST.map(r=>`<option value="${r}" ${u.role===r?'selected':''}>${r}</option>`).join("")}</select></label>
          <label>Status *<select id="mu-st">${["Active","Disabled"].map(s=>`<option value="${s}" ${u.status===s?'selected':''}>${s}</option>`).join("")}</select></label>
          <label class="full">Password (Min 6 chars — required for Email/Password &amp; Admin login; leave blank when editing to keep current)<input id="mu-pw" type="password" placeholder="Set password for user login"></label>
          <label class="full">Avatar Color<select id="mu-col">${[["#075e53","Bajau Teal"],["#0b7d5e","Emerald"],["#185aa0","Ocean Blue"],["#6b3fa0","Royal Purple"],["#b55d0a","Amber"],["#b3261e","Crimson"]].map(([h,l])=>`<option value="${h}" ${u.avatarColor===h?'selected':''}>${l}</option>`).join("")}</select></label>
        </div>
        <div class="modal-foot"><div></div><div style="display:flex;gap:8px;"><button type="button" class="btn" data-action="closeModal">Cancel</button><button type="button" class="btn btn-primary" data-action="saveAdminUser">${existing?"Save User":"Register SSO User"}</button></div></div>
      `;
      showModal();
    }

    function openProjectModal(projectId) {
      if (!canWrite()) return;
      const existing = projectId ? getProject(projectId) : null;
      const p = existing || { name: "", client: "Telkomsel", category: "External Project", service: "Managed Services", template: "QA_DELIVERY", pmoId: "", status: "Open", horizonStart: db.today, horizonEnd: "2027-12-31", notes: "" };
      const hist = existing ? getProjectPmoHistory(existing.id) : [];
      const hasHandoverHist = hist.length >= 2;
      const assignablePmos = getAssignablePmos();
      const pmoOptions = assignablePmos.slice();
      if (p.pmoId && !pmoOptions.some(m => m.userId === p.pmoId)) {
        const cur = db.pmos.find(m => m.userId === p.pmoId);
        if (cur) pmoOptions.push(cur);
      }
      document.getElementById("modal-title").textContent = existing ? `Edit Project · ${existing.id}` : "Create New Project";
      document.getElementById("modal-sub").textContent = "Responsible PMO is assigned at Project level (Project Admin only) with optional dated Handover History.";
      document.getElementById("modal-body").innerHTML = `
        <div class="form-grid">
          <input type="hidden" id="mpj-id" value="${esc(existing ? existing.id : '')}" />
          <label>Project Name *<input id="mpj-name" type="text" value="${esc(p.name)}" placeholder="e.g., MTSI - FUT"></label>
          <label>Client Name *<input id="mpj-client" type="text" value="${esc(p.client)}"></label>
          <label>Responsible PMO${hasHandoverHist?" (Managed via Handover History)":""}
            <select id="mpj-pmo" ${hasHandoverHist?"disabled":""}><option value="">— Unassigned —</option>${pmoOptions.map(m=>`<option value="${esc(m.userId)}" ${m.userId===p.pmoId?'selected':''}>${esc(m.fullName)} (${esc(m.role)})</option>`).join("")}</select>
            ${existing?`<div style="margin-top:4px;"><button type="button" class="btn btn-sm" data-action="openPmoHistory" data-id="${esc(existing.id)}">Manage PMO Handover &amp; History (${hist.length}) →</button></div>`:""}
          </label>
          <label>Template *<select id="mpj-tmpl"><option value="QA_DELIVERY" ${p.template==='QA_DELIVERY'?'selected':''}>QA / RFS-RFI Delivery</option><option value="IMPLEMENTATION" ${p.template==='IMPLEMENTATION'?'selected':''}>Implementation / Control Items</option><option value="INTERNAL_PRODUCT" ${p.template==='INTERNAL_PRODUCT'?'selected':''}>Internal Product / Milestones</option></select></label>
          <label>Category<select id="mpj-cat"><option value="External Project" ${p.category==='External Project'?'selected':''}>External Project</option><option value="Internal Project" ${p.category==='Internal Project'?'selected':''}>Internal Project</option></select></label>
          <label>Service Type<select id="mpj-svc">${["Managed Services","Implementation","Development","RnD","Support"].map(s=>`<option value="${s}" ${p.service===s?'selected':''}>${s}</option>`).join("")}</select></label>
          <label>Time Horizon Start *<input id="mpj-hs" type="date" value="${esc(p.horizonStart)}"></label>
          <label>Time Horizon End *<input id="mpj-he" type="date" value="${esc(p.horizonEnd)}"></label>
          <label class="full">Status<select id="mpj-st">${["Open","On Hold","Archived"].map(s=>`<option value="${s}" ${p.status===s?'selected':''}>${s}</option>`).join("")}</select></label>
          <label class="full">Notes / Scope<textarea id="mpj-notes">${esc(p.notes||"")}</textarea></label>
        </div>
        <div class="modal-foot"><div>${existing?`<button type="button" class="btn btn-danger" data-action="deleteProject" data-id="${esc(existing.id)}">Delete Project</button>`:""}</div><div style="display:flex;gap:8px;"><button type="button" class="btn" data-action="closeModal">Cancel</button><button type="button" class="btn btn-primary" data-action="saveProject">${existing?"Save Changes":"Create Project"}</button></div></div>
      `;
      showModal();
    }

    function openPmoHistoryModal(projectId, editHistoryId) {
      const p = getProject(projectId);
      if (!p) return;
      const w = canWrite();
      const hist = getProjectPmoHistory(p.id);
      const editEntry = editHistoryId ? hist.find(h => h.id === editHistoryId) : null;
      const prjReqs = db.requests.filter(r => r.projectId === p.id);

      const countForEntry = entry => prjReqs.filter(r => {
        const res = resolveRequestPmo(p, r);
        return res.entry && res.entry.id === entry.id;
      }).length;

      const timelineRows = hist.map((h, idx) => {
        const isCurrent = idx === hist.length - 1;
        const reqCnt = countForEntry(h);
        return `<tr>
          <td class="mono"><strong>${esc(h.effectiveFrom)}</strong> → ${h.effectiveTo ? esc(h.effectiveTo) : `<span class="pill p-green">Present</span>`}</td>
          <td>${pmoBadge(getPMO(h.pmoId))}</td>
          <td><strong>${reqCnt}</strong> reqs</td>
          <td class="muted">${esc(h.note || "—")}</td>
          ${w ? `<td style="display:flex;gap:5px;white-space:nowrap;">
            <button type="button" class="btn btn-sm" data-action="editPmoHandover" data-id="${esc(p.id)}" data-hid="${esc(h.id)}">Edit</button>
            <button type="button" class="btn btn-sm btn-danger" data-action="deletePmoHandover" data-id="${esc(h.id)}">Remove</button>
          </td>` : ""}
        </tr>`;
      }).join("");

      const seedInfo = (!hist.length && p.pmoId) ? `
        <div class="login-alert ok" style="margin-bottom:12px;">
          <strong>Current Owner: ${esc(getPMO(p.pmoId).fullName)}</strong> (since ${esc(p.horizonStart || "start")}).
          When you log a handover date below, ${esc(getPMO(p.pmoId).fullName)} will automatically be preserved for all earlier requests up to the day before the handover!
        </div>
      ` : "";

      const formHtml = w ? `
        <div class="card" style="margin-top:14px;background:#f7fbfb;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h2 style="font-size:13.5px;">${editEntry ? "Edit Ownership Period" : "+ Record PMO Handover / Backfill Period"}</h2>
            ${editEntry ? `<button type="button" class="btn btn-sm" data-action="openPmoHistory" data-id="${esc(p.id)}">Cancel Edit</button>` : ""}
          </div>
          <div class="form-grid">
            <input type="hidden" id="pmh-prj" value="${esc(p.id)}" />
            <input type="hidden" id="pmh-hid" value="${esc(editEntry ? editEntry.id : '')}" />
            <label>Responsible PMO (Project Admin) *
              <select id="pmh-pmo">
                <option value="">— Select Project Admin —</option>
                ${getAssignablePmos().map(m => `<option value="${esc(m.userId)}" ${(editEntry ? editEntry.pmoId : '') === m.userId ? 'selected' : ''}>${esc(m.fullName)} (${esc(m.role)})</option>`).join("")}
              </select>
            </label>
            <label>Effective From Date *
              <input id="pmh-from" type="date" value="${esc(editEntry ? editEntry.effectiveFrom : db.today)}" />
            </label>
            <label class="full">Handover Note
              <input id="pmh-note" type="text" value="${esc(editEntry ? editEntry.note : '')}" placeholder="e.g., Handover from Aldy to Gustia" />
            </label>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap;">
            <span class="muted">End dates auto-chain chronologically (1 day before next handover). Latest PMO becomes active owner.</span>
            <button type="button" class="btn btn-primary" data-action="savePmoHandover">${editEntry ? "Update Period" : "Save Handover"}</button>
          </div>
        </div>
      ` : "";

      document.getElementById("modal-title").textContent = `PMO Handover & History · ${p.name}`;
      document.getElementById("modal-sub").textContent = `${p.id} · Only one PMO owns the project at any date. Requests match automatically by Planned Start date.`;
      document.getElementById("modal-body").innerHTML = `
        ${seedInfo}
        <div class="table-card" style="margin-bottom:0;">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Effective Period</th><th>Responsible PMO</th><th>Matched Reqs</th><th>Note</th>${w?"<th>Actions</th>":""}</tr></thead>
              <tbody>${timelineRows || `<tr><td colspan="${w?5:4}" class="muted">No dated handovers recorded yet. Current owner: ${esc(getPMO(p.pmoId).fullName)}.</td></tr>`}</tbody>
            </table>
          </div>
        </div>
        ${formHtml}
      `;
      showModal();
    }

    function openReadOnlyRequestModal(requestId) {
      const r = db.requests.find(x => x.id === requestId);
      if (!r) return;
      const p = getProject(r.projectId) || {}, resPmo = resolveRequestPmo(p, r), pmo = resPmo.pmo, m = computeMetrics(r, p);
      document.getElementById("modal-title").textContent = r.title;
      document.getElementById("modal-sub").textContent = `${r.id} · ${p.name} · View-Only (${currentUser.role})`;
      document.getElementById("modal-body").innerHTML = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;">${healthPill(m.health)} ${deliveryPill(m.delivery)} <span class="pill p-gray">${m.projStatus}</span> ${carryoverPill(m)}</div>
        <div class="detail-grid">
          <div><span class="lbl">Responsible PMO${resPmo.fromHistory?" (Auto on "+esc(resPmo.refDate)+")":""}</span><strong>${esc(pmo.fullName)}</strong></div>
          <div><span class="lbl">Period (Auto)</span><strong>${m.originYear} ${m.quarter} · ${m.batch}</strong></div>
          <div><span class="lbl">Planned</span><strong>${esc(r.planStart)} → ${esc(r.planEnd)} (${m.planDur??"—"}d)</strong></div>
          <div><span class="lbl">Actual</span><strong>${esc(r.actualStart||"—")} → ${esc(r.actualEnd||"—")} ${m.actDur?`(${m.actDur}d)`:""}</strong></div>
          <div><span class="lbl">Progress</span><strong>${r.progress}%</strong> (Exp: ${m.expectedPct??"—"}%)</div>
          <div><span class="lbl">Status</span><strong>${esc(r.testStatus)}</strong></div>
          ${p.template==="QA_DELIVERY"?`<div><span class="lbl">NDE / E-Nodin</span><strong class="mono">${esc(r.nodin||"—")}</strong></div><div><span class="lbl">Scope &amp; Platform</span><strong>${r.features} Feat · ${r.testCases} TC · ${esc(r.platform||"—")} (${esc(r.testType||"Manual")})</strong></div>`:""}
          ${p.template==="IMPLEMENTATION"?`<div style="grid-column:1/-1;"><span class="lbl">Classification</span><strong>${esc(r.classification||"—")}</strong></div>`:""}
          ${p.template==="INTERNAL_PRODUCT"?`<div style="grid-column:1/-1;"><span class="lbl">Milestone Link</span><strong>${r.milestoneLink?`<a href="${esc(r.milestoneLink)}" target="_blank">${esc(r.milestoneLink)}</a>`:"—"}</strong></div>`:""}
        </div>
        <div><span class="muted" style="font-weight:700;">Remarks / Issues</span><div style="background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:4px;white-space:pre-wrap;font-size:12.5px;">${esc(r.remarks||"No remarks.")}</div></div>
      `;
      showModal();
    }

    function openRequestModal(requestId, preselectedProjectId) {
      if (!canWrite()) { if (requestId) openReadOnlyRequestModal(requestId); return; }
      if (!db.projects.length) { showToast("Create a Project first.", true); openProjectModal(); return; }
      const existing = requestId ? db.requests.find(r => r.id === requestId) : null;
      const defaultPrj = getProject(existing?.projectId || preselectedProjectId || db.projects[0].id) || db.projects[0];
      const r = existing || { projectId: defaultPrj.id, title: "", planStart: db.today, planEnd: db.today, actualStart: "", actualEnd: "", progress: 0, testStatus: "Not Started Yet", nodin: "", nodinDate: db.today, promisedDate: db.today, features: 1, testCases: 0, platform: "Android & iOS", testType: "Manual", rfcNodin: "", classification: "Development", milestoneLink: "", remarks: "" };
      editingReqSnapshot = r;

      document.getElementById("modal-title").textContent = existing ? `Edit Request · ${existing.id}` : "Create New Request";
      document.getElementById("modal-sub").textContent = "PMO is auto-resolved from Project handover history based on Planned Start date.";
      document.getElementById("modal-body").innerHTML = `
        <div class="form-grid">
          <input type="hidden" id="rf-id" value="${esc(existing ? existing.id : '')}" />
          <div class="live-preview-box" id="req-live-preview"></div>
          <div class="horizon-warn" id="req-horizon-warn" style="display:none;"></div>
          <label>Project *<select id="rf-prj">${db.projects.map(p=>`<option value="${esc(p.id)}" ${p.id===r.projectId?'selected':''}>${esc(p.name)} [${p.template}]</option>`).join("")}</select></label>
          <label>Responsible PMO (Auto by Date)<div class="inherited-pmo-box" id="rf-inherited-pmo"></div></label>
          <label class="full">Request / Item Title *<input id="rf-title" type="text" value="${esc(r.title)}"></label>
          <div class="form-section">Schedule, Progress &amp; Status</div>
          <label>Planned Start *<input id="rf-ps" data-live="1" type="date" value="${esc(r.planStart)}"></label>
          <label>Planned Finish *<input id="rf-pe" data-live="1" type="date" value="${esc(r.planEnd)}"></label>
          <label>Actual Start<input id="rf-as" data-live="1" type="date" value="${esc(r.actualStart||'')}"></label>
          <label>Actual Finish<input id="rf-ae" data-live="1" type="date" value="${esc(r.actualEnd||'')}"></label>
          <label>Progress (%) *<span id="rf-pr-hint" style="font-weight:500;color:var(--primary);"></span><input id="rf-pr" data-live="1" type="number" min="0" max="100" value="${esc(isBaRejected(r.testStatus) ? 100 : r.progress)}"></label>
          <label>Test / Item Status *<select id="rf-ts" data-live="1">${TEST_STATUSES.map(s=>`<option value="${esc(s)}" ${r.testStatus===s?'selected':''}>${esc(s)}</option>`).join("")}</select></label>
          <div id="rf-adaptive-wrap" class="full form-grid" style="margin-top:2px;"></div>
          <div class="form-section">Remarks &amp; Issues</div>
          <label class="full">Remarks / Update Log / Issues<textarea id="rf-rem">${esc(r.remarks||"")}</textarea></label>
        </div>
        <div class="modal-foot"><div>${existing?`<button type="button" class="btn btn-danger" data-action="deleteRequest" data-id="${esc(existing.id)}">Delete Request</button>`:""}</div><div style="display:flex;gap:8px;"><button type="button" class="btn" data-action="closeModal">Cancel</button><button type="button" class="btn btn-primary" data-action="saveRequest">${existing?"Save Changes":"Create Request"}</button></div></div>
      `;
      syncRequestProjectUI();
      showModal();
    }

    function syncRequestProjectUI() {
      const prj = getProject(document.getElementById("rf-prj").value);
      if (!prj) return;
      const wrap = document.getElementById("rf-adaptive-wrap"), r = editingReqSnapshot || {};
      if (prj.template === "QA_DELIVERY") {
        wrap.innerHTML = `<div class="form-section">QA / RFS-RFI Delivery Fields</div><label>NDE / E-Nodin<input id="rf-nodin" type="text" value="${esc(r.nodin||'')}"></label><label>Promised Date<input id="rf-prom" data-live="1" type="date" value="${esc(r.promisedDate||'')}"></label><label>RFS/RFI Date<input id="rf-ndate" type="date" value="${esc(r.nodinDate||'')}"></label><label>RFC/ITR Nodin<input id="rf-rfc" type="text" value="${esc(r.rfcNodin||'')}"></label><label>Features<input id="rf-feat" type="number" min="0" value="${esc(r.features??1)}"></label><label>Test Cases (TC)<input id="rf-tc" type="number" min="0" value="${esc(r.testCases??0)}"></label><label>Platform<select id="rf-plat">${PLATFORMS.map(x=>`<option value="${esc(x)}" ${r.platform===x?'selected':''}>${esc(x)}</option>`).join("")}</select></label><label>Test Type<select id="rf-ttype">${["Manual","Automation","Hybrid"].map(x=>`<option value="${x}" ${r.testType===x?'selected':''}>${x}</option>`).join("")}</select></label>`;
      } else if (prj.template === "IMPLEMENTATION") {
        wrap.innerHTML = `<div class="form-section">Implementation Fields</div><label class="full">Classification<select id="rf-cls">${CLASSIFICATIONS.map(x=>`<option value="${esc(x)}" ${r.classification===x?'selected':''}>${esc(x)}</option>`).join("")}</select></label>`;
      } else {
        wrap.innerHTML = `<div class="form-section">Internal Product Fields</div><label class="full">Milestone Link (URL)<input id="rf-link" type="url" value="${esc(r.milestoneLink||'')}" placeholder="Enter milestone URL"></label>`;
      }
      updateReqLivePreview();
    }

    function updateReqLivePreview() {
      const prj = getProject(document.getElementById("rf-prj")?.value);
      const tsVal = document.getElementById("rf-ts")?.value || "Not Started Yet";
      const prInput = document.getElementById("rf-pr");
      const prHint = document.getElementById("rf-pr-hint");
      if (prInput) {
        if (isBaRejected(tsVal)) {
          prInput.value = "100";
          prInput.readOnly = true;
          prInput.style.background = "#eef6f5";
          if (prHint) prHint.textContent = " (Auto 100% for BA Rejected)";
        } else {
          prInput.readOnly = false;
          prInput.style.background = "";
          if (prHint) prHint.textContent = "";
        }
      }
      const sample = { planStart: document.getElementById("rf-ps")?.value||"", planEnd: document.getElementById("rf-pe")?.value||"", actualStart: document.getElementById("rf-as")?.value||"", actualEnd: document.getElementById("rf-ae")?.value||"", promisedDate: document.getElementById("rf-prom")?.value||"", progress: Number(prInput?.value||0), testStatus: tsVal };
      const pmoSlot = document.getElementById("rf-inherited-pmo");
      if (pmoSlot && prj) {
        const resPmo = resolveRequestPmo(prj, sample);
        const tag = resPmo.fromHistory ? `<span class="pill p-purple">on ${esc(resPmo.refDate)}</span>` : `<span class="mono muted">${esc(prj.horizonStart)}→${esc(prj.horizonEnd)}</span>`;
        pmoSlot.innerHTML = `${pmoBadge(resPmo.pmo)} ${tag}`;
      }
      const m = computeMetrics(sample, prj);
      const box = document.getElementById("req-live-preview");
      if (box) box.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><span class="muted" style="margin:0;font-weight:700;">Live:</span><span class="pill p-gray">${m.projStatus}</span>${healthPill(m.health)}${deliveryPill(m.delivery)}${carryoverPill(m)}</div><div class="muted" style="margin:0;">Plan: <strong>${m.planDur??"—"}d</strong> · Act: <strong>${m.actDur??"—"}d</strong> · Exp: <strong>${m.expectedPct??"—"}%</strong></div></div><div class="muted" style="margin:0;">Auto Period: <strong>${m.originYear} · ${m.quarter} · ${m.batch}</strong> (Years: <strong>${m.activeYears.join(", ")}</strong>)</div>`;
      const warn = document.getElementById("req-horizon-warn");
      if (warn) {
        if (m.outOfHorizon && prj) { warn.style.display = "flex"; warn.innerHTML = `<div><strong>Outside Project Time Horizon:</strong> Request (${sample.planStart} → ${sample.planEnd}) extends beyond <strong>${esc(prj.name)}</strong> (${prj.horizonStart} → ${prj.horizonEnd}).</div><label><input type="checkbox" id="rf-ext" checked> Auto-extend Time Horizon for ${esc(prj.name)} on Save</label>`; }
        else { warn.style.display = "none"; warn.innerHTML = ""; }
      }
    }

    function showModal() { document.getElementById("modal-backdrop").classList.add("open"); }
    function closeModal() { document.getElementById("modal-backdrop").classList.remove("open"); }

    // ==================== MAIN RENDER ====================
    function renderSidebarUser() {
      const u = currentUser;
      const initials = (u.fullName || "U").split(" ").map(x => x[0]).slice(0, 2).join("").toUpperCase();
      document.getElementById("sidebar-user-card").innerHTML = `
        <div class="user-hello-top">
          <span class="avatar" style="background:${u.avatarColor||'#075e53'};width:32px;height:32px;font-size:12px;">${esc(initials)}</span>
          <div style="min-width:0;"><div class="user-hello-name">Halo, ${esc(u.firstName)}!</div><div class="user-hello-sub">@${esc(u.username)}</div></div>
        </div>
        <div class="role-tag-dark role-${esc(u.role.replace(/\s+/g,''))}">${esc(u.role)}</div>
        <div class="user-hello-actions">
          <button type="button" class="btn-ghost-dark" data-action="editProfile">Edit Profile</button>
          <button type="button" class="btn-ghost-dark" data-action="signOut">Sign Out</button>
        </div>
      `;
      document.getElementById("admin-nav-section").style.display = isAdmin() ? "block" : "none";
      document.querySelectorAll(".write-only").forEach(el => { el.style.display = canWrite() ? "" : "none"; });
    }

    function render() {
      if (!currentUser) return;
      renderSidebarUser();
      document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
      const activeNav = document.getElementById("nav-" + ui.page);
      if (activeNav) activeNav.classList.add("active");

      const data = getFilteredData();
      renderDynamicYearBar(data.enrichedAll);
      renderFilterChips(data.f);

      const excCount = data.requests.filter(r => r.m.projStatus==="ON PROGRESS" && (r.m.health==="OVERDUE" || r.m.health==="AT RISK")).length;
      document.getElementById("badge-exc").textContent = excCount;
      document.getElementById("badge-prj").textContent = data.projects.length;
      document.getElementById("badge-req").textContent = data.requests.length;
      document.getElementById("badge-pmo").textContent = db.pmos.length;
      if (isAdmin()) document.getElementById("badge-users").textContent = (db.allUsers || []).length;

      const hideFilters = ui.page === "schema" || ui.page === "admin" || ui.page.startsWith("soon-");
      document.getElementById("global-filter-shell").style.display = hideFilters ? "none" : "flex";

      const root = document.getElementById("page-root");
      if (ui.page === "grand") root.innerHTML = renderGrandDashboard(data);
      else if (ui.page === "gantt") root.innerHTML = renderGanttView(data);
      else if (ui.page === "projects") root.innerHTML = renderProjectsPage(data);
      else if (ui.page === "requests") root.innerHTML = renderAllRequests(data);
      else if (ui.page === "pmo") root.innerHTML = renderPMOPerformance(data);
      else if (ui.page === "admin") root.innerHTML = renderAdminPanel();
      else if (ui.page === "schema") root.innerHTML = renderSchemaPage();
      else {
        const title = ui.page === "soon-timesheet" ? "Timesheet" : "Finance Requestor";
        root.innerHTML = `<div class="card"><span class="pill p-amber" style="margin-bottom:8px;">Coming Soon</span><h1>${title}</h1><p class="muted" style="margin-top:6px;">Reserved module for future BAJAU PROJECTS DASHBOARD phases.</p></div>`;
      }
    }

    // ==================== UNIFIED DELEGATED EVENT LISTENERS (100% CSP-SAFE!) ====================
    document.addEventListener("click", async function (ev) {
      const navEl = ev.target.closest("[data-page]");
      if (navEl) {
        ui.page = navEl.dataset.page;
        ui.activeProjectId = null;
        ui.activePmoId = null;
        render();
        return;
      }

      const actEl = ev.target.closest("[data-action]");
      if (!actEl) return;
      const act = actEl.dataset.action;
      const id = actEl.dataset.id || "";

      if (act === "modalBackdrop") { if (ev.target === actEl) closeModal(); return; }
      if (act === "closeModal") { closeModal(); return; }
      if (act === "loginTab") { setLoginMode(actEl.dataset.mode); return; }
      if (act === "doPasswordLogin") { await doPasswordLogin(); return; }
      if (act === "googleSsoHint") { showLoginAlert("Google SSO is ready to activate: add GOOGLE_CLIENT_ID in Vercel Environment Variables and redeploy. Meanwhile, sign in using your registered Email & Password above or Admin Login.", "warn"); return; }
      if (act === "doAdminLogin") { await doAdminLogin(); return; }
      if (act === "signOut") { await signOut(); return; }
      if (act === "syncServer") { await refreshFromServer(); return; }
      if (act === "editProfile") { openProfileModal(); return; }
      if (act === "exportCsv") { exportFilteredCSV(); return; }
      if (act === "toggleAdvFilters") {
        ui.advOpen = !ui.advOpen;
        document.getElementById("filter-adv").classList.toggle("open", ui.advOpen);
        document.getElementById("btn-more-filters").textContent = ui.advOpen ? "Hide Filters" : "More Filters";
        return;
      }
      if (act === "resetFilters") { resetFilters(); return; }
      if (act === "setYear") { ui.year = id; render(); return; }
      if (act === "clearChip") {
        if (id === "year") ui.year = "ALL";
        else if (id === "f-search" || id === "f-batch") document.getElementById(id).value = "";
        else if (id === "f-mode") document.getElementById(id).value = "ACTIVE";
        else if (id === "f-archived") document.getElementById(id).value = "OPEN";
        else document.getElementById(id).value = "ALL";
        render();
        return;
      }
      if (act === "openProject") { ui.page = "projects"; ui.activeProjectId = id; render(); return; }
      if (act === "backProjects") { ui.activeProjectId = null; render(); return; }
      if (act === "newProject") { openProjectModal(null); return; }
      if (act === "editProject") { ev.stopPropagation(); openProjectModal(id); return; }
      if (act === "openPmoHistory") { ev.stopPropagation(); openPmoHistoryModal(id, null); return; }
      if (act === "editPmoHandover") { ev.stopPropagation(); openPmoHistoryModal(id, actEl.dataset.hid || null); return; }
      if (act === "newRequest") { openRequestModal(null, null); return; }
      if (act === "newRequestForProject") { ev.stopPropagation(); openRequestModal(null, id); return; }
      if (act === "openRequest") { ev.stopPropagation(); openRequestModal(id, null); return; }
      if (act === "ganttZoom") { ui.ganttZoom = id; render(); return; }
      if (act === "toggleGanttGroup") { ui.collapsedGroups.has(id) ? ui.collapsedGroups.delete(id) : ui.collapsedGroups.add(id); render(); return; }
      if (act === "jumpToday") { const sc = document.getElementById("gantt-scroller"); if (sc) sc.scrollTo({ left: Math.max(0, Number(id) - 220), behavior: "smooth" }); return; }
      if (act === "selectPmo") { ui.activePmoId = id; render(); return; }
      if (act === "closePmoProfile") { ui.activePmoId = null; render(); return; }
      if (act === "filterPmo") { ev.stopPropagation(); document.getElementById("f-pmo").value = id; ui.page = "grand"; render(); return; }
      if (act === "adminTab") { ui.adminTab = id; render(); return; }
      if (act === "goAdminImport") { ui.page = "admin"; ui.adminTab = "import"; render(); return; }
      if (act === "goAdminUsers") { ui.page = "admin"; ui.adminTab = "users"; render(); return; }
      if (act === "newAdminUser") { openAdminUserModal(null); return; }
      if (act === "editAdminUser") { openAdminUserModal(id); return; }

      // Server write actions (fast delta patching + in-flight guard)
      if (act === "saveProfile") {
        await runMutation(async () => {
          try {
            const res = await callServer("updateOwnProfile", [sessionToken, {
              firstName: document.getElementById("mp-fn").value,
              lastName: document.getElementById("mp-ln").value,
              username: document.getElementById("mp-un").value,
              avatarColor: document.getElementById("mp-col").value,
              newPassword: document.getElementById("mp-pw") ? document.getElementById("mp-pw").value : ""
            }], "Saving profile...");
            if (res.user) currentUser = res.user;
            if (Array.isArray(res.pmos)) db.pmos = res.pmos;
            if (res.user && Array.isArray(db.allUsers)) {
              const uIdx = db.allUsers.findIndex(u => u.userId === res.user.userId);
              if (uIdx !== -1) db.allUsers[uIdx] = res.user;
            }
            closeModal(); populateDynamicFilterOptions(); render(); showToast("Profile updated!");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "saveAdminUser") {
        await runMutation(async () => {
          try {
            const res = await callServer("adminSaveUser", [sessionToken, {
              userId: document.getElementById("mu-id").value,
              email: document.getElementById("mu-em").value,
              username: document.getElementById("mu-un").value,
              firstName: document.getElementById("mu-fn").value,
              lastName: document.getElementById("mu-ln").value,
              role: document.getElementById("mu-role").value,
              status: document.getElementById("mu-st").value,
              password: document.getElementById("mu-pw").value,
              avatarColor: document.getElementById("mu-col").value
            }], "Saving user...");
            if (res.user) currentUser = res.user;
            if (Array.isArray(res.allUsers)) db.allUsers = res.allUsers;
            if (Array.isArray(res.pmos)) db.pmos = res.pmos;
            closeModal(); populateDynamicFilterOptions(); render(); showToast("User saved!");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "deleteAdminUser") {
        if (!confirm("Remove this SSO user?")) return;
        await runMutation(async () => {
          try {
            const res = await callServer("adminDeleteUser", [sessionToken, id], "Removing user...");
            if (Array.isArray(res.allUsers)) db.allUsers = res.allUsers;
            if (Array.isArray(res.pmos)) db.pmos = res.pmos;
            populateDynamicFilterOptions(); render(); showToast("User removed.");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "saveProject") {
        await runMutation(async () => {
          try {
            const existingId = document.getElementById("mpj-id").value;
            const res = await callServer("saveProject", [sessionToken, {
              id: existingId, name: document.getElementById("mpj-name").value, client: document.getElementById("mpj-client").value,
              pmoId: document.getElementById("mpj-pmo").value, template: document.getElementById("mpj-tmpl").value,
              category: document.getElementById("mpj-cat").value, service: document.getElementById("mpj-svc").value,
              horizonStart: document.getElementById("mpj-hs").value, horizonEnd: document.getElementById("mpj-he").value,
              status: document.getElementById("mpj-st").value, notes: document.getElementById("mpj-notes").value
            }], "Saving project...");
            if (res.project) {
              const pIdx = db.projects.findIndex(p => p.id === res.project.id);
              if (pIdx !== -1) db.projects[pIdx] = res.project;
              else db.projects.push(res.project);
            }
            if (Array.isArray(res.pmoHistory)) db.pmoHistory = res.pmoHistory;
            closeModal(); populateDynamicFilterOptions();
            if (!existingId && res.projectId) { ui.page = "projects"; ui.activeProjectId = res.projectId; }
            render(); showToast(existingId ? "Project updated." : "Project created!");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "savePmoHandover") {
        await runMutation(async () => {
          try {
            const projectId = document.getElementById("pmh-prj").value;
            const historyId = document.getElementById("pmh-hid").value;
            const pmoId = document.getElementById("pmh-pmo").value;
            const effectiveFrom = document.getElementById("pmh-from").value;
            const note = document.getElementById("pmh-note").value;
            if (!pmoId || !effectiveFrom) { showToast("Select a PMO and Effective From date.", true); return; }
            const res = await callServer("saveProjectPmoHandover", [sessionToken, {
              projectId, historyId, pmoId, effectiveFrom, note
            }], "Saving PMO handover...");
            const prj = getProject(res.projectId || projectId);
            if (prj) prj.pmoId = res.latestPmoId || "";
            if (Array.isArray(res.pmoHistory)) db.pmoHistory = res.pmoHistory;
            populateDynamicFilterOptions();
            render();
            openPmoHistoryModal(projectId, null);
            showToast(historyId ? "PMO period updated!" : "PMO handover saved!");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "deletePmoHandover") {
        if (!confirm("Remove this PMO ownership period?")) return;
        await runMutation(async () => {
          try {
            const res = await callServer("deleteProjectPmoHandover", [sessionToken, id], "Removing PMO period...");
            const prj = getProject(res.projectId);
            if (prj) prj.pmoId = res.latestPmoId || "";
            if (Array.isArray(res.pmoHistory)) db.pmoHistory = res.pmoHistory;
            populateDynamicFilterOptions();
            render();
            if (res.projectId) openPmoHistoryModal(res.projectId, null);
            showToast("PMO period removed.");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "archiveProject") {
        await runMutation(async () => {
          try {
            const res = await callServer("toggleArchiveProject", [sessionToken, id], "Updating project...");
            const prj = getProject(res.projectId || id);
            if (prj && res.status) prj.status = res.status;
            render(); showToast("Project availability updated.");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "deleteProject") {
        if (!confirm("Delete this project and all linked requests?")) return;
        await runMutation(async () => {
          try {
            const res = await callServer("deleteProject", [sessionToken, id], "Deleting project...");
            const delId = res.deletedProjectId || id;
            db.projects = db.projects.filter(p => p.id !== delId);
            db.requests = db.requests.filter(r => r.projectId !== delId);
            db.pmoHistory = db.pmoHistory.filter(h => h.projectId !== delId);
            if (ui.activeProjectId === delId) ui.activeProjectId = null;
            closeModal(); populateDynamicFilterOptions(); render(); showToast("Project deleted.");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "saveRequest") {
        await runMutation(async () => {
          try {
            const existingId = document.getElementById("rf-id").value;
            const gv = eid => document.getElementById(eid) ? document.getElementById(eid).value : "";
            const res = await callServer("saveRequest", [sessionToken, {
              id: existingId, projectId: gv("rf-prj"), title: gv("rf-title"),
              planStart: gv("rf-ps"), planEnd: gv("rf-pe"), actualStart: gv("rf-as"), actualEnd: gv("rf-ae"),
              progress: Number(gv("rf-pr") || 0), testStatus: gv("rf-ts"),
              autoExtendHorizon: !!(document.getElementById("rf-ext") && document.getElementById("rf-ext").checked),
              nodin: gv("rf-nodin"), nodinDate: gv("rf-ndate"), promisedDate: gv("rf-prom"), rfcNodin: gv("rf-rfc"),
              features: Number(gv("rf-feat") || 0), testCases: Number(gv("rf-tc") || 0),
              platform: gv("rf-plat"), testType: gv("rf-ttype"), classification: gv("rf-cls"),
              milestoneLink: gv("rf-link"), remarks: gv("rf-rem")
            }], "Saving request...");
            if (res.request) {
              const rIdx = db.requests.findIndex(r => r.id === res.request.id);
              if (rIdx !== -1) db.requests[rIdx] = res.request;
              else db.requests.push(res.request);
            }
            if (res.extendedBounds) {
              const prj = getProject(res.extendedBounds.projectId);
              if (prj) {
                prj.horizonStart = res.extendedBounds.horizonStart;
                prj.horizonEnd = res.extendedBounds.horizonEnd;
              }
            }
            closeModal(); populateDynamicFilterOptions(); render(); showToast(existingId ? "Request updated." : "Request created!");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "deleteRequest") {
        if (!confirm("Delete this request permanently?")) return;
        await runMutation(async () => {
          try {
            const res = await callServer("deleteRequest", [sessionToken, id], "Deleting request...");
            const delId = res.deletedRequestId || id;
            db.requests = db.requests.filter(r => r.id !== delId);
            closeModal(); populateDynamicFilterOptions(); render(); showToast("Request deleted.");
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "runMigrationImport") {
        if (!pendingMigrationObj) return;
        const mode = document.getElementById("migration-mode").value;
        if (mode === "REPLACE" && db.requests.length > 0 && !confirm(`Replace all ${db.projects.length} projects and ${db.requests.length} requests?`)) return;
        await runMutation(async () => {
          try {
            const res = await callServer("adminImportMigration", [sessionToken, pendingMigrationObj, mode], "Importing 2025 & 2026 data...");
            db = ensureDbShape(res.appData); pendingMigrationObj = null; populateDynamicFilterOptions(); ui.page = "grand"; render();
            showToast(`Imported ${res.importedProjects} projects and ${res.importedRequests} requests!`);
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
      if (act === "recalculateAll") {
        await runMutation(async () => {
          try {
            const res = await callServer("adminRecalculateAll", [sessionToken], "Recalculating all Health & Years...");
            db = ensureDbShape(res.appData); render(); showToast(`Recalculated ${res.updatedCount} requests.`);
          } catch (err) { showToast(err.message, true); }
        });
        return;
      }
    });

    document.addEventListener("change", function (ev) {
      const t = ev.target;
      if (t.id === "f-older-year") { if (t.value) { ui.year = t.value; render(); } return; }
      if (t.id === "req-sort-select") { ui.reqSort = t.value; render(); return; }
      if (t.id === "req-group-toggle") { ui.reqGroupByQuarter = !!t.checked; render(); return; }
      if (t.id === "prj-sort-select") { ui.prjSort = t.value; render(); return; }
      if (t.dataset && t.dataset.filter) { render(); return; }
      if (t.id === "rf-prj") { syncRequestProjectUI(); return; }
      if (t.dataset && t.dataset.live) { updateReqLivePreview(); return; }
      if (t.id === "migration-file-input") {
        const file = t.files && t.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const obj = JSON.parse(reader.result);
            if (!Array.isArray(obj.projects) || !Array.isArray(obj.requests)) throw new Error("Missing projects or requests arrays.");
            pendingMigrationObj = obj;
            document.getElementById("migration-preview-box").innerHTML = `<span class="pill p-green">Valid File</span> <strong>${obj.projects.length} Projects</strong> &amp; <strong>${obj.requests.length} Requests</strong> ready!`;
            document.getElementById("migration-controls").style.display = "flex";
          } catch (err) {
            pendingMigrationObj = null;
            document.getElementById("migration-preview-box").innerHTML = `<span style="color:var(--error);font-weight:700;">Invalid JSON: ${esc(err.message)}</span>`;
            document.getElementById("migration-controls").style.display = "none";
          }
        };
        reader.readAsText(file);
      }
    });

    document.addEventListener("input", function (ev) {
      const t = ev.target;
      if (t.id === "f-search") { render(); return; }
      if (t.dataset && t.dataset.live) { updateReqLivePreview(); return; }
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter") return;
      if (ev.target.id === "admin-username" || ev.target.id === "admin-password") { ev.preventDefault(); doAdminLogin(); }
      else if (ev.target.id === "user-identifier" || ev.target.id === "user-password") { ev.preventDefault(); doPasswordLogin(); }
    });

    boot();

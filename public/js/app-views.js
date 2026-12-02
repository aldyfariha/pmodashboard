"use strict";

// ==================== VISUAL HELPERS & SVG CHARTS ====================
    const healthPill = h => ({ "ON TRACK": `<span class="pill p-green">● ON TRACK</span>`, "AT RISK": `<span class="pill p-amber">▲ AT RISK</span>`, "OVERDUE": `<span class="pill p-red">● OVERDUE</span>`, "UNASSESSED": `<span class="pill p-gray">○ UNASSESSED</span>` }[h] || `<span class="pill p-gray">—</span>`);
    const deliveryPill = d => ({ "On Time": `<span class="pill p-green">On Time</span>`, "Delayed": `<span class="pill p-red">Delayed</span>`, "Undefined": `<span class="pill p-gray">Undefined</span>` }[d]);
    const templatePill = t => ({ QA_DELIVERY: `<span class="pill p-teal">QA / RFS-RFI</span>`, IMPLEMENTATION: `<span class="pill p-blue">Implementation</span>`, INTERNAL_PRODUCT: `<span class="pill p-purple">Internal</span>` }[t]);
    const carryoverPill = m => m.carryover ? `<span class="pill p-purple">↪ ${m.activeYears.join("→")}</span>` : "";
    const horizonPill = m => m.outOfHorizon ? `<span class="pill p-amber">Outside Horizon</span>` : "";

    function statusPill(ts) {
      const s = String(ts || "Not Started Yet").trim();
      if (s === "Success" || s === "DONE") return `<span class="pill p-green">✓ ${esc(s)}</span>`;
      if (s === "Success with Notes") return `<span class="pill p-teal">✓ ${esc(s)}</span>`;
      if (s === "Partially Success") return `<span class="pill p-lime">◐ ${esc(s)}</span>`;
      if (s === "ON Progress") return `<span class="pill p-blue">▶ ${esc(s)}</span>`;
      if (isBaRejected(s)) return `<span class="pill p-rose">✕ ${esc(s)}</span>`;
      if (s === "Pending") return `<span class="pill p-amber">⏸ ${esc(s)}</span>`;
      if (s === "Freeze") return `<span class="pill p-slate">❄ ${esc(s)}</span>`;
      if (s === "Internal MTSI") return `<span class="pill p-purple">★ ${esc(s)}</span>`;
      return `<span class="pill p-gray">○ ${esc(s)}</span>`;
    }

    function reqRowClass(r) {
      if (isBaRejected(r.testStatus)) return "req-row req-barej";
      if (r.m.projStatus === "ON PROGRESS" && r.m.health === "OVERDUE") return "req-row req-overdue-act";
      if (r.m.health === "OVERDUE") return "req-row req-overdue-done";
      if (r.m.health === "AT RISK") return "req-row req-risk";
      if (r.m.projStatus === "UNIDENTIFIED") return "req-row req-hold";
      if (r.m.projStatus === "COMPLETED") return "req-row req-done";
      if (r.m.projStatus === "ON PROGRESS") return "req-row req-active";
      return "req-row req-notstarted";
    }

    function progColorFor(r) {
      if (isBaRejected(r.testStatus)) return "#9d174d";
      if (r.m.health === "OVERDUE") return "#b3261e";
      if (r.m.health === "AT RISK") return "#d9820b";
      if (r.progress >= 100) return "#0b7d5e";
      return "#185aa0";
    }

    function prjRowClass(p, roll) {
      if (p.status === "Archived") return "prj-row prj-archived";
      if (roll.rollupHealth === "OVERDUE") return "prj-row prj-overdue";
      if (roll.rollupHealth === "AT RISK") return "prj-row prj-risk";
      if (roll.rollupHealth === "ON TRACK" && roll.avgProgress === 100) return "prj-row prj-done";
      if (roll.rollupHealth === "ON TRACK") return "prj-row prj-ontrack";
      return "prj-row prj-unassessed";
    }

    const HEALTH_RANK = { "OVERDUE": 0, "AT RISK": 1, "ON TRACK": 2, "UNASSESSED": 3 };
    const QTR_MONTHS = { Q1: "Jan – Mar", Q2: "Apr – Jun", Q3: "Jul – Sep", Q4: "Oct – Dec" };

    function sortRequestsList(list, sortKey) {
      const arr = list.slice();
      const cmp = (a, b) => {
        if (sortKey === "period_asc") return (a.planStart || "").localeCompare(b.planStart || "") || a.title.localeCompare(b.title);
        if (sortKey === "plan_end_asc") return (a.planEnd || "9999").localeCompare(b.planEnd || "9999");
        if (sortKey === "health_prio") {
          const ha = (a.m.projStatus === "ON PROGRESS" && a.m.health === "OVERDUE") ? -1 : (HEALTH_RANK[a.m.health] ?? 4);
          const hb = (b.m.projStatus === "ON PROGRESS" && b.m.health === "OVERDUE") ? -1 : (HEALTH_RANK[b.m.health] ?? 4);
          return (ha - hb) || (b.planStart || "").localeCompare(a.planStart || "");
        }
        if (sortKey === "progress_asc") return (a.progress - b.progress) || (b.planStart || "").localeCompare(a.planStart || "");
        if (sortKey === "progress_desc") return (b.progress - a.progress) || (b.planStart || "").localeCompare(a.planStart || "");
        if (sortKey === "status_asc") return (a.testStatus || "").localeCompare(b.testStatus || "") || (b.planStart || "").localeCompare(a.planStart || "");
        if (sortKey === "title_asc") return (a.title || "").localeCompare(b.title || "");
        return (b.planStart || "").localeCompare(a.planStart || "") || a.title.localeCompare(b.title);
      };
      arr.sort(cmp);
      return arr;
    }

    function renderReqListToolbar(count) {
      const s = ui.reqSort || "period_desc";
      return `
        <div class="list-toolbar">
          <div class="list-toolbar-group">
            <span>Showing <strong style="color:var(--ink);">${count}</strong> requests</span>
            <label class="toggle-pill"><input type="checkbox" id="req-group-toggle" ${ui.reqGroupByQuarter ? "checked" : ""}/> Group by Year &amp; Quarter</label>
          </div>
          <div class="list-toolbar-group">
            <span>Sort by:</span>
            <select id="req-sort-select">
              <option value="period_desc" ${s==="period_desc"?"selected":""}>Quarter &amp; Start Date (Newest First)</option>
              <option value="period_asc" ${s==="period_asc"?"selected":""}>Quarter &amp; Start Date (Oldest First)</option>
              <option value="plan_end_asc" ${s==="plan_end_asc"?"selected":""}>Planned Finish (Earliest First)</option>
              <option value="health_prio" ${s==="health_prio"?"selected":""}>Health Priority (Overdue → At Risk)</option>
              <option value="progress_asc" ${s==="progress_asc"?"selected":""}>Progress % (Lowest → Highest)</option>
              <option value="progress_desc" ${s==="progress_desc"?"selected":""}>Progress % (Highest → Lowest)</option>
              <option value="status_asc" ${s==="status_asc"?"selected":""}>Item Status (A → Z)</option>
              <option value="title_asc" ${s==="title_asc"?"selected":""}>Title (A → Z)</option>
            </select>
          </div>
        </div>
      `;
    }

    function buildGroupedRequestRows(reqs, colSpan, renderRowFn) {
      if (!reqs.length) return `<tr><td colspan="${colSpan}" class="muted">No requests match current filters.</td></tr>`;
      const sortKey = ui.reqSort || "period_desc";
      if (!ui.reqGroupByQuarter) {
        return sortRequestsList(reqs, sortKey).map(r => renderRowFn(r, false)).join("");
      }
      const groups = new Map();
      reqs.forEach(r => {
        const key = `${r.m.originYear}-${r.m.quarter}`;
        if (!groups.has(key)) groups.set(key, { year: r.m.originYear, quarter: r.m.quarter, items: [] });
        groups.get(key).items.push(r);
      });
      const ascGroups = sortKey === "period_asc" || sortKey === "plan_end_asc";
      const orderedGroups = Array.from(groups.values()).sort((a, b) => {
        const cmp = (a.year - b.year) || a.quarter.localeCompare(b.quarter);
        return ascGroups ? cmp : -cmp;
      });
      return orderedGroups.map(g => {
        const sortedItems = sortRequestsList(g.items, sortKey);
        const avg = Math.round(sortedItems.reduce((sum, x) => sum + (isBaRejected(x.testStatus) ? 100 : Number(x.progress || 0)), 0) / sortedItems.length);
        const ot = sortedItems.filter(x => x.m.health === "ON TRACK").length;
        const ar = sortedItems.filter(x => x.m.health === "AT RISK").length;
        const od = sortedItems.filter(x => x.m.health === "OVERDUE").length;
        const divider = `<tr class="q-divider-row"><td colspan="${colSpan}"><div class="q-divider-inner"><div class="q-badge"><span>${g.year} · ${g.quarter}</span><span class="q-months">(${QTR_MONTHS[g.quarter] || ""})</span></div><div class="q-meta"><span class="pill p-gray"><strong>${sortedItems.length}</strong> reqs</span><span class="pill p-teal">Avg <strong>${avg}%</strong></span>${ot?`<span class="pill p-green">${ot} On Track</span>`:""}${ar?`<span class="pill p-amber">${ar} At Risk</span>`:""}${od?`<span class="pill p-red">${od} Overdue</span>`:""}</div></div></td></tr>`;
        return divider + sortedItems.map(r => renderRowFn(r, true)).join("");
      }).join("");
    }

    function pmoBadge(pmo) {
      const name = pmo.fullName || "Unassigned";
      const initials = name.split(" ").map(x => x[0]).slice(0, 2).join("").toUpperCase();
      return `<span style="display:inline-flex;align-items:center;gap:6px;"><span class="avatar" style="background:${pmo.avatarColor||'#7b94a0'};width:22px;height:22px;font-size:10px;">${esc(initials)}</span><span>${esc(name)}</span></span>`;
    }

    function svgDonut(segments, centerTop, centerBottom, size) {
      const s = size || 128, r = 46, cx = s / 2, cy = s / 2, circ = 2 * Math.PI * r;
      const total = segments.reduce((sum, x) => sum + x.value, 0);
      let offset = 0;
      const arcs = total ? segments.filter(x => x.value > 0).map(x => {
        const dash = (x.value / total) * circ;
        const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${x.color}" stroke-width="15" stroke-dasharray="${dash} ${circ - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(x.label)}: ${x.value}</title></circle>`;
        offset += dash;
        return el;
      }).join("") : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#dce7ea" stroke-width="15"/>`;
      return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" style="flex-shrink:0;"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#edf4f5" stroke-width="15"/>${arcs}<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="18" font-weight="800" fill="var(--ink)">${esc(centerTop)}</text><text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--muted)">${esc(centerBottom)}</text></svg>`;
    }

    function svgQuarterlyChart(reqs) {
      const buckets = {};
      reqs.forEach(r => {
        const key = `${r.m.originYear} ${r.m.quarter}`;
        if (!buckets[key]) buckets[key] = { onTrack: 0, risk: 0, overdue: 0, other: 0 };
        if (r.m.health === "ON TRACK") buckets[key].onTrack++;
        else if (r.m.health === "AT RISK") buckets[key].risk++;
        else if (r.m.health === "OVERDUE") buckets[key].overdue++;
        else buckets[key].other++;
      });
      const keys = Object.keys(buckets).sort();
      if (!keys.length) return `<p class="muted" style="padding:20px 0;">No quarterly trend data yet.</p>`;
      const maxVal = Math.max(...keys.map(k => buckets[k].onTrack + buckets[k].risk + buckets[k].overdue + buckets[k].other), 1);
      const w = Math.max(360, keys.length * 64), h = 156, padB = 28, padT = 16, chartH = h - padB - padT;
      const bars = keys.map((k, idx) => {
        const b = buckets[k];
        const total = b.onTrack + b.risk + b.overdue + b.other;
        const x = 18 + idx * ((w - 36) / keys.length) + 8;
        const bw = Math.min(34, ((w - 36) / keys.length) - 16);
        let y = padT + chartH;
        const rects = [{ v: b.onTrack, c: "#0b7d5e" }, { v: b.risk, c: "#e39b16" }, { v: b.overdue, c: "#b3261e" }, { v: b.other, c: "#a8bec6" }].map(p => {
          if (!p.v) return "";
          const bh = (p.v / maxVal) * chartH;
          y -= bh;
          return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="2" fill="${p.c}"><title>${k}: ${p.v}</title></rect>`;
        }).join("");
        return `${rects}<text x="${x+bw/2}" y="${y-4}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--ink)">${total}</text><text x="${x+bw/2}" y="${h-8}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--muted)">${k}</text>`;
      }).join("");
      return `<div style="overflow-x:auto;"><svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet"><line x1="12" y1="${padT+chartH}" x2="${w-12}" y2="${padT+chartH}" stroke="var(--border)" stroke-width="1"/>${bars}</svg></div>`;
    }

    // ==================== VIEWS ====================
    function renderGrandDashboard(data) {
      const { requests: reqs, projects: prjs } = data;
      const total = reqs.length;
      const completed = reqs.filter(r => r.m.projStatus === "COMPLETED").length;
      const inProg = reqs.filter(r => r.m.projStatus === "ON PROGRESS").length;
      const exceptions = reqs.filter(r => r.m.projStatus === "ON PROGRESS" && (r.m.health === "OVERDUE" || r.m.health === "AT RISK"));
      const carryovers = reqs.filter(r => r.m.carryover).length;
      const totalTC = reqs.reduce((s, r) => s + Number(r.testCases || 0), 0);
      const onTrack = reqs.filter(r => r.m.health === "ON TRACK").length;
      const atRisk = reqs.filter(r => r.m.health === "AT RISK").length;
      const overdue = reqs.filter(r => r.m.health === "OVERDUE").length;
      const unassessed = reqs.filter(r => r.m.health === "UNASSESSED").length;
      const delEval = reqs.filter(r => r.m.delivery !== "Undefined");
      const onTime = delEval.filter(r => r.m.delivery === "On Time").length;
      const otdRate = delEval.length ? Math.round((onTime / delEval.length) * 100) : 0;
      const overallProgress = total
        ? Math.round(reqs.reduce((sum, r) => sum + (isBaRejected(r.testStatus) ? 100 : Number(r.progress || 0)), 0) / total)
        : 0;

      const emptyBanner = (!db.projects.length && isAdmin()) ? `
        <div class="card" style="margin-bottom:14px;border:2px dashed var(--primary);background:#f3fbf9;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div><h2>Database is Clean &amp; Ready!</h2><p class="muted">Upload <code>bajau_migration_2025_2026.json</code> in the Admin Panel to populate all 19 projects and 557 requests in seconds.</p></div>
          <button type="button" class="btn btn-primary" data-action="goAdminImport">Open 1-Click Data Importer →</button>
        </div>
      ` : "";

      const scorecard = prjs.map(p => {
        const pReqs = reqs.filter(r => r.projectId === p.id);
        const roll = computeProjectRollup(pReqs);
        const pCarry = pReqs.filter(r => r.m.carryover).length;
        const pDel = pReqs.filter(r => r.m.delivery !== "Undefined");
        const pOtd = pDel.length ? Math.round((pDel.filter(r => r.m.delivery === "On Time").length / pDel.length) * 100) + "%" : "—";
        const pTC = pReqs.reduce((s, r) => s + Number(r.testCases || 0), 0);
        const years = Array.from(new Set(pReqs.flatMap(r => r.m.activeYears))).sort();
        const progCell = roll.avgProgress !== null
          ? `<div class="prog-wrap"><div class="prog-bar"><div class="prog-fill" style="width:${roll.avgProgress}%;background:${roll.avgProgress>=100?'var(--success)':'var(--primary)'};"></div></div><strong>${roll.avgProgress}%</strong></div>`
          : `<span class="muted">—</span>`;

        const hist = getProjectPmoHistory(p.id);
        const histTag = hist.length > 1 ? ` <span class="pill p-purple" title="Has dated PMO handover history">+${hist.length - 1} prev</span>` : "";
        const scRowCls = roll.rollupHealth === "OVERDUE" ? "req-row req-overdue-act"
          : (roll.rollupHealth === "AT RISK" ? "req-row req-risk"
          : (roll.rollupHealth === "ON TRACK" && roll.avgProgress === 100 ? "req-row req-done"
          : (roll.rollupHealth === "ON TRACK" ? "req-row req-active" : "req-row req-notstarted")));
        return `<tr class="clickable ${scRowCls}" data-action="openProject" data-id="${esc(p.id)}">
          <td><div class="link-title">${esc(p.name)}</div><div class="sub-line">${esc(p.id)} · ${esc(p.client)}</div></td>
          <td><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${pmoBadge(getPMO(p.pmoId))}${histTag}</div></td><td>${templatePill(p.template)}</td><td class="mono">${years.length?years.join(", "):"—"}</td>
          <td><strong>${roll.count}</strong>${pCarry?` <span class="muted">(${pCarry} ↪)</span>`:""}</td>
          <td>${progCell}</td>
          <td><strong>${roll.done}</strong> Done · <strong>${roll.active}</strong> Active</td><td><strong>${pOtd}</strong></td>
          <td class="muted">${p.template==="QA_DELIVERY"?pTC.toLocaleString()+" TCs":esc(p.service)}</td><td>${healthPill(roll.rollupHealth)}</td>
        </tr>`;
      }).join("");

      return `
        <div class="page-head">
          <div><h1>Halo, ${esc(currentUser.firstName)}! — BAJAU PROJECTS DASHBOARD</h1><p class="muted">Role: <strong>${esc(currentUser.role)}</strong>${!canWrite()?" (View-Only Mode)":""} · Multi-year executive portfolio overview.</p></div>
          <div class="mono" style="color:var(--muted);">Date: ${esc(db.today)} (WIB)</div>
        </div>
        ${emptyBanner}
        <div class="kpi-grid">
          <div class="card"><div class="kpi-label">Projects in Scope</div><div class="kpi-val">${prjs.length}</div><div class="kpi-sub">${prjs.filter(p=>p.category==='External Project').length} Ext · ${prjs.filter(p=>p.category==='Internal Project').length} Int</div></div>
          <div class="card">
            <div class="kpi-label">Overall Progress</div>
            <div class="kpi-val" style="color:${overallProgress>=100?'var(--success)':'var(--primary)'};">${overallProgress}%</div>
            <div class="prog-bar" style="height:6px;margin:5px 0 4px;"><div class="prog-fill" style="width:${overallProgress}%;background:${overallProgress>=100?'var(--success)':'var(--primary)'};"></div></div>
            <div class="kpi-sub">${completed}/${total} requests completed</div>
          </div>
          <div class="card"><div class="kpi-label">Total Requests</div><div class="kpi-val">${total}</div><div class="kpi-sub">${completed} Done · ${inProg} Active${carryovers?` · ${carryovers} ↪`:""}</div></div>
          <div class="card"><div class="kpi-label">Needs Attention</div><div class="kpi-val" style="color:var(--error);">${exceptions.length}</div><div class="kpi-sub">Active At Risk / Overdue</div></div>
          <div class="card"><div class="kpi-label">On-Time Delivery</div><div class="kpi-val" style="color:var(--success);">${otdRate}%</div><div class="kpi-sub">${onTime}/${delEval.length} evaluated</div></div>
          <div class="card"><div class="kpi-label">Total QA Test Cases</div><div class="kpi-val" style="color:var(--blue);">${totalTC.toLocaleString()}</div><div class="kpi-sub">Across filtered scope</div></div>
        </div>
        <div class="grid-3">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;"><h2>Project Health Mix</h2><button type="button" class="btn btn-sm" data-page="schema">Formula</button></div>
            <p class="muted">Reconciled 5% tolerance &amp; duration rule</p>
            <div class="chart-flex">
              ${svgDonut([{label:"On Track",value:onTrack,color:"#0b7d5e"},{label:"At Risk",value:atRisk,color:"#e39b16"},{label:"Overdue",value:overdue,color:"#b3261e"},{label:"Unassessed",value:unassessed,color:"#b5c7ce"}], total?Math.round((onTrack/total)*100)+"%":"0%", "On Track")}
              <div class="legend-col">
                <div class="legend-row"><span><span class="dot" style="background:#0b7d5e"></span>On Track</span><strong>${onTrack}</strong></div>
                <div class="legend-row"><span><span class="dot" style="background:#e39b16"></span>At Risk</span><strong>${atRisk}</strong></div>
                <div class="legend-row"><span><span class="dot" style="background:#b3261e"></span>Overdue</span><strong>${overdue}</strong></div>
                <div class="legend-row"><span><span class="dot" style="background:#b5c7ce"></span>Unassessed</span><strong>${unassessed}</strong></div>
              </div>
            </div>
          </div>
          <div class="card"><h2>Quarterly Volume &amp; Health Trend</h2><p class="muted">Auto-grouped from Plan Start date</p><div style="margin-top:8px;">${svgQuarterlyChart(reqs)}</div></div>
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;"><h2>Exception Inbox</h2><span class="pill p-red">${exceptions.length} Active</span></div>
            <p class="muted">Active At Risk &amp; Overdue requests</p>
            ${exceptions.length ? `<div class="exc-list">${exceptions.map(r => `<div class="exc-item" data-action="openRequest" data-id="${esc(r.id)}"><div style="min-width:0;"><div style="font-weight:700;font-size:12.5px;">${esc(r.title)} ${carryoverPill(r.m)}</div><div class="sub-line">${esc(r.p.name)} · ${esc(r.pmo.fullName)} · ${r.progress}% (Exp ${r.m.expectedPct}%)</div></div>${healthPill(r.m.health)}</div>`).join("")}</div>` : `<p class="muted" style="padding:24px 0;">All active requests are on track.</p>`}
          </div>
        </div>
        <div class="table-card">
          <div class="table-head"><div><h2>Grand Project Summary Scorecard</h2><p class="muted">Click any project to drill into its adaptive table. Progress shows average completion across requests in scope.</p></div><button type="button" class="btn btn-sm" data-page="gantt">Open Gantt View →</button></div>
          <div class="table-wrap"><table><thead><tr><th>Project &amp; Client</th><th>Responsible PMO</th><th>Template</th><th>Active Years</th><th>Requests</th><th>Progress</th><th>Status Mix</th><th>On-Time %</th><th>Volume / Service</th><th>Rollup Health</th></tr></thead><tbody>${scorecard || `<tr><td colspan="10" class="muted">No projects match current filters.</td></tr>`}</tbody></table></div>
        </div>
      `;
    }

    function renderGanttView(data) {
      const { requests: reqs, projects: prjs } = data;
      const validReqs = reqs.filter(r => r.planStart && r.planEnd);
      const TODAY = db.today;
      let minMs = Date.parse("2025-01-01"), maxMs = Date.parse("2027-03-31");
      if (validReqs.length) {
        const allDates = validReqs.flatMap(r => [r.planStart, r.planEnd, r.actualStart, r.actualEnd].filter(Boolean)).map(d => Date.parse(d));
        const dMin = new Date(Math.min(...allDates)), dMax = new Date(Math.max(...allDates));
        minMs = Date.UTC(dMin.getUTCFullYear(), dMin.getUTCMonth(), 1);
        maxMs = Date.UTC(dMax.getUTCFullYear(), dMax.getUTCMonth() + 2, 0);
      }
      const zoom = ui.ganttZoom;
      const pxPerDay = zoom === "day" ? 26 : (zoom === "week" ? 9 : 3.2);
      const totalDays = Math.max(30, Math.ceil((maxMs - minMs) / 86400000) + 1);
      const timelineW = Math.round(totalDays * pxPerDay);
      const xOf = ds => ((Date.parse(ds) - minMs) / 86400000) * pxPerDay;
      let topCells = [], subCells = [], gridLines = [], yearLines = [];
      const cursor = new Date(minMs), endD = new Date(maxMs);
      const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
      for (let y = cursor.getUTCFullYear(); y <= endD.getUTCFullYear(); y++) {
        const yStart = Date.UTC(y, 0, 1);
        if (yStart >= minMs && yStart <= maxMs) yearLines.push(`<div class="gantt-yearline" style="left:${((yStart-minMs)/86400000)*pxPerDay}px;"></div>`);
      }
      if (zoom === "month") {
        for (let y = cursor.getUTCFullYear(); y <= endD.getUTCFullYear(); y++) {
          const s = Math.max(minMs, Date.UTC(y,0,1)), e = Math.min(maxMs, Date.UTC(y,11,31));
          const w = ((e-s)/86400000+1)*pxPerDay;
          topCells.push(`<div class="gantt-top-cell" style="width:${w}px;min-width:${w}px;">${y}</div>`);
        }
        let mCur = new Date(minMs);
        while (mCur.getTime() <= maxMs) {
          const y = mCur.getUTCFullYear(), m = mCur.getUTCMonth();
          const w = new Date(Date.UTC(y,m+1,0)).getUTCDate()*pxPerDay;
          const left = ((mCur.getTime()-minMs)/86400000)*pxPerDay;
          subCells.push(`<div class="gantt-sub-cell" style="width:${w}px;min-width:${w}px;">${monthNames[m]}</div>`);
          gridLines.push(`<div class="gantt-gridline" style="left:${left+w}px;"></div>`);
          mCur = new Date(Date.UTC(y,m+1,1));
        }
      } else if (zoom === "week") {
        let mCur = new Date(minMs);
        while (mCur.getTime() <= maxMs) {
          const y = mCur.getUTCFullYear(), m = mCur.getUTCMonth(), w = new Date(Date.UTC(y,m+1,0)).getUTCDate()*pxPerDay;
          topCells.push(`<div class="gantt-top-cell" style="width:${w}px;min-width:${w}px;">${monthNames[m]} ${y}</div>`);
          mCur = new Date(Date.UTC(y,m+1,1));
        }
        let wCur = minMs;
        while (wCur <= maxMs) {
          const d = new Date(wCur), w = 7*pxPerDay, left = ((wCur-minMs)/86400000)*pxPerDay;
          subCells.push(`<div class="gantt-sub-cell" style="width:${w}px;min-width:${w}px;">${d.getUTCDate()}/${d.getUTCMonth()+1}</div>`);
          gridLines.push(`<div class="gantt-gridline" style="left:${left+w}px;"></div>`);
          wCur += 7*86400000;
        }
      } else {
        let mCur = new Date(minMs);
        while (mCur.getTime() <= maxMs) {
          const y = mCur.getUTCFullYear(), m = mCur.getUTCMonth(), w = new Date(Date.UTC(y,m+1,0)).getUTCDate()*pxPerDay;
          topCells.push(`<div class="gantt-top-cell" style="width:${w}px;min-width:${w}px;">${monthNames[m]} ${y}</div>`);
          mCur = new Date(Date.UTC(y,m+1,1));
        }
        for (let i = 0; i < totalDays; i++) {
          const d = new Date(minMs + i*86400000), wknd = d.getUTCDay()===0 || d.getUTCDay()===6;
          subCells.push(`<div class="gantt-sub-cell" style="width:${pxPerDay}px;min-width:${pxPerDay}px;${wknd?'background:#f0f4f5;':''}">${d.getUTCDate()}</div>`);
          gridLines.push(`<div class="gantt-gridline" style="left:${(i+1)*pxPerDay}px;"></div>`);
        }
      }
      const todayX = xOf(TODAY), todayInBounds = todayX >= 0 && todayX <= timelineW;
      let rowsHtml = "";
      prjs.forEach(p => {
        const pReqs = validReqs.filter(r => r.projectId === p.id).sort((a, b) => a.planStart.localeCompare(b.planStart));
        if (!pReqs.length) return;
        const collapsed = ui.collapsedGroups.has(p.id);
        rowsHtml += `<div class="gantt-row group-row"><div class="gantt-left" data-action="toggleGanttGroup" data-id="${esc(p.id)}"><div style="display:flex;align-items:center;gap:6px;min-width:0;"><span>${collapsed?"▸":"▾"}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.name)}</span></div><span class="pill p-gray">${pReqs.length}</span></div><div class="gantt-track" style="width:${timelineW}px;min-width:${timelineW}px;">${gridLines.join("")}${yearLines.join("")}${todayInBounds?`<div class="gantt-today" style="left:${todayX}px;"></div>`:""}</div></div>`;
        if (!collapsed) {
          pReqs.forEach(r => {
            const pLeft = xOf(r.planStart), pWidth = Math.max(8, ((Date.parse(r.planEnd)-Date.parse(r.planStart))/86400000+1)*pxPerDay);
            const aStart = r.actualStart || r.planStart, aEnd = r.actualEnd || (r.m.projStatus==="ON PROGRESS"?TODAY:r.planEnd);
            const aLeft = xOf(aStart), rawActW = Math.max(10, ((Date.parse(aEnd)-Date.parse(aStart))/86400000+1)*pxPerDay);
            const hCls = "health-" + r.m.health.replace(/\s+/g, "_");
            rowsHtml += `<div class="gantt-row"><div class="gantt-left" style="cursor:pointer;" data-action="openRequest" data-id="${esc(r.id)}"><div style="font-weight:650;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(r.title)}">${esc(r.title)}</div><div class="sub-line" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;"><span>${esc(r.pmo.fullName)}</span> · <span>${r.progress}%</span> ${carryoverPill(r.m)}</div></div><div class="gantt-track" style="width:${timelineW}px;min-width:${timelineW}px;" data-action="openRequest" data-id="${esc(r.id)}">${gridLines.join("")}${yearLines.join("")}${todayInBounds?`<div class="gantt-today" style="left:${todayX}px;"></div>`:""}<div class="gantt-plan-bar" style="left:${pLeft}px;width:${pWidth}px;" title="Plan: ${r.planStart} → ${r.planEnd}"></div>${r.actualStart||r.progress>0?`<div class="gantt-actual-bar ${hCls}" style="left:${aLeft}px;width:${rawActW}px;">${r.progress}% · ${r.m.health}</div>`:`<div class="gantt-actual-bar health-UNASSESSED" style="left:${pLeft}px;width:${pWidth}px;opacity:0.55;">${esc(r.testStatus)}</div>`}</div></div>`;
          });
        }
      });

      return `
        <div class="page-head"><div><h1>Interactive Gantt Timeline</h1><p class="muted">Top dates and left items stay frozen while scrolling. Click any bar to ${canWrite()?"edit":"view"}.</p></div></div>
        <div class="table-card">
          <div class="gantt-toolbar">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:12px;font-weight:700;color:var(--muted);">Zoom:</span>
              <div class="year-pills">
                <button type="button" class="year-btn ${zoom==='month'?'active':''}" data-action="ganttZoom" data-id="month">Month</button>
                <button type="button" class="year-btn ${zoom==='week'?'active':''}" data-action="ganttZoom" data-id="week">Week</button>
                <button type="button" class="year-btn ${zoom==='day'?'active':''}" data-action="ganttZoom" data-id="day">Day</button>
              </div>
              <button type="button" class="btn btn-sm" data-action="jumpToday" data-id="${Math.round(todayX)}">Jump to Today (${esc(TODAY)})</button>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11.5px;color:var(--muted);">
              <span><span class="dot" style="background:#dce9ed;border:1px solid #9ab8c2;"></span>Plan</span>
              <span><span class="dot" style="background:var(--success)"></span>On Track</span>
              <span><span class="dot" style="background:#d9820b"></span>At Risk</span>
              <span><span class="dot" style="background:var(--error)"></span>Overdue</span>
              <span style="color:var(--purple);font-weight:700;">¦ Year Line</span>
            </div>
          </div>
          <div class="gantt-scroller" id="gantt-scroller">
            ${rowsHtml ? `<div class="gantt-canvas"><div class="gantt-header"><div class="gantt-corner"><span>Project / Request Item</span><span class="muted">${validReqs.length} items</span></div><div class="gantt-time-head" style="width:${timelineW}px;min-width:${timelineW}px;"><div class="gantt-top-tier">${topCells.join("")}</div><div class="gantt-sub-tier">${subCells.join("")}</div>${todayInBounds?`<div class="gantt-today-tag" style="left:${todayX}px;">TODAY</div>`:""}</div></div>${rowsHtml}</div>` : `<p class="muted" style="padding:28px;">No scheduled requests match current filters.</p>`}
          </div>
        </div>
      `;
    }

    function renderProjectsPage(data) {
      const { requests: reqs, projects: prjs } = data;
      const w = canWrite();
      if (ui.activeProjectId) {
        const p = getProject(ui.activeProjectId);
        if (!p) { ui.activeProjectId = null; return renderProjectsPage(data); }
        const pReqs = reqs.filter(r => r.projectId === p.id);
        const pmo = getPMO(p.pmoId);
        const hist = getProjectPmoHistory(p.id);
        const hasMultiPmo = hist.length > 1;
        const reqPmoTag = r => hasMultiPmo ? ` <span class="pill p-teal" title="Auto-resolved PMO on ${esc(r.planStart)}">${esc(r.pmo.fullName)}</span>` : "";
        const actBtn = r => `<button type="button" class="btn btn-sm" data-action="openRequest" data-id="${esc(r.id)}">${w?"Edit":"View"}</button>`;
        const periodBadge = (r, grouped) => grouped ? carryoverPill(r.m) : `<span class="mono">${r.m.originYear} ${r.m.quarter}</span> ${carryoverPill(r.m)}`;
        let headers = [], renderRow;
        if (p.template === "QA_DELIVERY") {
          headers = ui.reqGroupByQuarter
            ? ["Request & Nodin","Features & TC","Platform & Type","Plan vs Actual","Progress","Item Status","Health","Delivery","Action"]
            : ["Request & Nodin","Period","Features & TC","Platform & Type","Plan vs Actual","Progress","Item Status","Health","Delivery","Action"];
          renderRow = (r, grouped) => `<tr class="clickable ${reqRowClass(r)}" data-action="openRequest" data-id="${esc(r.id)}">
            <td><div class="link-title">${esc(r.title)}</div><div class="sub-line mono">${esc(r.nodin||"—")} ${reqPmoTag(r)} ${grouped?carryoverPill(r.m):""} ${horizonPill(r.m)}</div></td>
            ${grouped ? "" : `<td>${periodBadge(r, false)}</td>`}
            <td>${r.features||0} Feat · <strong>${r.testCases||0} TC</strong></td>
            <td>${esc(r.platform||"—")}<div class="sub-line">${esc(r.testType||"Manual")}</div></td>
            <td class="mono"><div>P: ${r.planStart}→${r.planEnd} (${r.m.planDur}d)</div><div class="sub-line">A: ${r.actualStart||"—"}→${r.actualEnd||"—"} ${r.m.actDur?`(${r.m.actDur}d)`:""}</div></td>
            <td><div class="prog-wrap"><div class="prog-bar"><div class="prog-fill" style="width:${r.progress}%;background:${progColorFor(r)};"></div></div><strong>${r.progress}%</strong></div></td>
            <td>${statusPill(r.testStatus)}</td><td>${healthPill(r.m.health)}</td><td>${deliveryPill(r.m.delivery)}</td><td>${actBtn(r)}</td>
          </tr>`;
        } else if (p.template === "IMPLEMENTATION") {
          headers = ui.reqGroupByQuarter
            ? ["Control Item","Classification","Plan vs Actual","Progress","Item Status","Health","Delivery","Remarks","Action"]
            : ["Control Item","Period","Classification","Plan vs Actual","Progress","Item Status","Health","Delivery","Remarks","Action"];
          renderRow = (r, grouped) => `<tr class="clickable ${reqRowClass(r)}" data-action="openRequest" data-id="${esc(r.id)}">
            <td><div class="link-title">${esc(r.title)}</div><div class="sub-line">${esc(r.id)} ${reqPmoTag(r)} ${grouped?carryoverPill(r.m):""} ${horizonPill(r.m)}</div></td>
            ${grouped ? "" : `<td>${periodBadge(r, false)}</td>`}
            <td><span class="pill p-gray">${esc(r.classification||"General")}</span></td>
            <td class="mono"><div>P: ${r.planStart}→${r.planEnd} (${r.m.planDur}d)</div><div class="sub-line">A: ${r.actualStart||"—"}→${r.actualEnd||"—"} ${r.m.actDur?`(${r.m.actDur}d)`:""}</div></td>
            <td><div class="prog-wrap"><div class="prog-bar"><div class="prog-fill" style="width:${r.progress}%;background:${progColorFor(r)};"></div></div><strong>${r.progress}%</strong></div></td>
            <td>${statusPill(r.testStatus)}</td><td>${healthPill(r.m.health)}</td><td>${deliveryPill(r.m.delivery)}</td>
            <td class="muted" style="max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(r.remarks)}">${esc(r.remarks||"—")}</td><td>${actBtn(r)}</td>
          </tr>`;
        } else {
          headers = ui.reqGroupByQuarter
            ? ["Milestone Item","Milestone Link","Plan vs Actual","Progress","Item Status","Health","Remarks","Action"]
            : ["Milestone Item","Period","Milestone Link","Plan vs Actual","Progress","Item Status","Health","Remarks","Action"];
          renderRow = (r, grouped) => `<tr class="clickable ${reqRowClass(r)}" data-action="openRequest" data-id="${esc(r.id)}">
            <td><div class="link-title">${esc(r.title)}</div><div class="sub-line">${esc(r.id)} ${reqPmoTag(r)} ${grouped?carryoverPill(r.m):""} ${horizonPill(r.m)}</div></td>
            ${grouped ? "" : `<td>${periodBadge(r, false)}</td>`}
            <td>${r.milestoneLink?`<a href="${esc(r.milestoneLink)}" target="_blank" style="color:var(--primary);font-weight:600;">Open Link ↗</a>`:"—"}</td>
            <td class="mono"><div>P: ${r.planStart}→${r.planEnd} (${r.m.planDur}d)</div><div class="sub-line">A: ${r.actualStart||"—"}→${r.actualEnd||"—"} ${r.m.actDur?`(${r.m.actDur}d)`:""}</div></td>
            <td><div class="prog-wrap"><div class="prog-bar"><div class="prog-fill" style="width:${r.progress}%;background:${progColorFor(r)};"></div></div><strong>${r.progress}%</strong></div></td>
            <td>${statusPill(r.testStatus)}</td><td>${healthPill(r.m.health)}</td>
            <td class="muted" style="max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(r.remarks)}">${esc(r.remarks||"—")}</td><td>${actBtn(r)}</td>
          </tr>`;
        }
        const rowsHtml = buildGroupedRequestRows(pReqs, headers.length, renderRow);
        const roll = computeProjectRollup(pReqs);
        return `
          <div class="page-head">
            <div>
              <button type="button" class="btn btn-sm" style="margin-bottom:7px;" data-action="backProjects">← Back to Projects</button>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><h1>${esc(p.name)}</h1> ${templatePill(p.template)} <span class="pill ${p.status==='Archived'?'p-amber':'p-green'}">${esc(p.status)}</span> ${roll.avgProgress!==null?`<span class="pill p-teal" style="font-weight:800;">Progress: ${roll.avgProgress}%</span>`:""} ${healthPill(roll.rollupHealth)}</div>
              <p class="muted">${esc(p.id)} · Client: ${esc(p.client)} · Horizon: <span class="mono">${esc(p.horizonStart)} → ${esc(p.horizonEnd)}</span> · Current PMO: <strong>${esc(pmo.fullName)}</strong>${hasMultiPmo?` <span class="pill p-purple">${hist.length} PMO Periods</span>`:""}</p>
            </div>
            <div style="display:flex;gap:7px;flex-wrap:wrap;">
              <button type="button" class="btn" data-action="openPmoHistory" data-id="${esc(p.id)}">PMO Handover${hist.length>1?` (${hist.length})`:""}</button>
              ${w ? `<button type="button" class="btn" data-action="editProject" data-id="${esc(p.id)}">Edit Project</button><button type="button" class="btn" data-action="archiveProject" data-id="${esc(p.id)}">${p.status==="Archived"?"Reopen":"Archive"}</button><button type="button" class="btn btn-primary" data-action="newRequestForProject" data-id="${esc(p.id)}">+ Add Request</button>` : ""}
            </div>
          </div>
          <div class="table-card">
            ${renderReqListToolbar(pReqs.length)}
            <div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rowsHtml}</tbody></table></div>
          </div>
        `;
      }

      const prjItems = prjs.map(p => {
        const pReqs = reqs.filter(r => r.projectId === p.id);
        const roll = computeProjectRollup(pReqs);
        const carry = pReqs.filter(r => r.m.carryover).length;
        const pDel = pReqs.filter(r => r.m.delivery !== "Undefined");
        const otd = pDel.length ? Math.round((pDel.filter(r => r.m.delivery === "On Time").length / pDel.length) * 100) : null;
        const hist = getProjectPmoHistory(p.id);
        return { p, pReqs, roll, carry, otd, hist };
      });

      const ps = ui.prjSort || "name_asc";
      prjItems.sort((a, b) => {
        if (ps === "prog_desc") return (b.roll.avgProgress ?? -1) - (a.roll.avgProgress ?? -1) || a.p.name.localeCompare(b.p.name);
        if (ps === "prog_asc") return (a.roll.avgProgress ?? 999) - (b.roll.avgProgress ?? 999) || a.p.name.localeCompare(b.p.name);
        if (ps === "health_prio") return ((HEALTH_RANK[a.roll.rollupHealth] ?? 4) - (HEALTH_RANK[b.roll.rollupHealth] ?? 4)) || a.p.name.localeCompare(b.p.name);
        if (ps === "reqs_desc") return (b.pReqs.length - a.pReqs.length) || a.p.name.localeCompare(b.p.name);
        if (ps === "horizon_desc") return (b.p.horizonEnd || "").localeCompare(a.p.horizonEnd || "");
        return a.p.name.localeCompare(b.p.name);
      });

      return `
        <div class="page-head">
          <div><h1>Projects Catalog (${prjItems.length})</h1><p class="muted">Master project portfolio list — click any project row to open its requests, or manage PMO handover history.</p></div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <select id="prj-sort-select" title="Sort Projects">
              <option value="name_asc" ${ps==="name_asc"?"selected":""}>Sort: Name (A → Z)</option>
              <option value="health_prio" ${ps==="health_prio"?"selected":""}>Sort: Health (Overdue First)</option>
              <option value="prog_desc" ${ps==="prog_desc"?"selected":""}>Sort: Progress (High → Low)</option>
              <option value="prog_asc" ${ps==="prog_asc"?"selected":""}>Sort: Progress (Low → High)</option>
              <option value="reqs_desc" ${ps==="reqs_desc"?"selected":""}>Sort: Most Requests</option>
              <option value="horizon_desc" ${ps==="horizon_desc"?"selected":""}>Sort: Latest Horizon</option>
            </select>
            ${w?`<button type="button" class="btn btn-primary" data-action="newProject">+ New Project</button>`:""}
          </div>
        </div>
        <div class="prj-list">
          ${prjItems.map(({ p, pReqs, roll, carry, otd, hist }) => {
            const progColor = roll.avgProgress === null ? "var(--muted)"
              : (roll.rollupHealth === "OVERDUE" ? "#b3261e"
              : (roll.rollupHealth === "AT RISK" ? "#d9820b"
              : (roll.avgProgress >= 100 ? "var(--success)" : "var(--primary)")));
            const statusCls = p.status === "Archived" ? "p-amber" : (p.status === "On Hold" ? "p-slate" : "p-green");
            return `<div class="${prjRowClass(p, roll)}" data-action="openProject" data-id="${esc(p.id)}">
              <div class="prj-main">
                <div class="prj-meta-top">
                  <span class="pill p-gray mono" style="font-weight:750;">${esc(p.id)}</span>
                  <strong style="color:var(--ink);">${esc(p.client)}</strong>
                  ${templatePill(p.template)}
                  <span class="pill ${statusCls}">${esc(p.status)}</span>
                  <span>${esc(p.category)} · ${esc(p.service)}</span>
                </div>
                <div class="prj-name">${esc(p.name)}</div>
                <div class="prj-meta-bottom">
                  <span style="display:inline-flex;align-items:center;gap:6px;">${pmoBadge(getPMO(p.pmoId))}${hist.length>1?`<span class="pill p-purple">${hist.length} PMO periods</span>`:""}</span>
                  <span class="mono">Horizon: <strong>${esc(p.horizonStart)}</strong> → <strong>${esc(p.horizonEnd)}</strong></span>
                  <span><strong>${pReqs.length}</strong> reqs · <strong>${roll.done}</strong> Done · <strong>${roll.active}</strong> Active${carry?` · <span style="color:var(--purple);font-weight:700;">${carry} ↪</span>`:""}</span>
                  ${otd !== null ? `<span>OTD: <strong style="color:${otd>=80?'var(--success)':(otd>=60?'var(--warning)':'var(--error)')};">${otd}%</strong></span>` : ""}
                </div>
              </div>
              <div class="prj-right">
                <div class="prj-metric-col">
                  <div class="prj-pct" style="color:${progColor};">${roll.avgProgress!==null?roll.avgProgress+"%":"—"}</div>
                  ${roll.avgProgress!==null?`<div class="prog-bar" style="width:128px;height:7px;"><div class="prog-fill" style="width:${roll.avgProgress}%;background:${progColor};"></div></div>`:""}
                  ${healthPill(roll.rollupHealth)}
                </div>
                <div class="prj-actions">
                  <button type="button" class="btn btn-sm" data-action="openPmoHistory" data-id="${esc(p.id)}">PMO History${hist.length>1?` (${hist.length})`:""}</button>
                  ${w ? `<div class="prj-actions-row"><button type="button" class="btn btn-sm" style="flex:1;" data-action="editProject" data-id="${esc(p.id)}">Edit</button><button type="button" class="btn btn-sm btn-primary" style="flex:1;" data-action="newRequestForProject" data-id="${esc(p.id)}">+ Req</button></div>` : ""}
                </div>
              </div>
            </div>`;
          }).join("") || `<div class="card"><p class="muted" style="margin:0;">No projects match current filters.</p></div>`}
        </div>
      `;
    }

    function renderAllRequests(data) {
      const { requests: reqs } = data;
      const headers = ui.reqGroupByQuarter
        ? ["Request & Project","PMO","Template","Schedule","Progress","Item Status","Health","Delivery","Remarks"]
        : ["Request & Project","PMO","Template","Period / Travel","Progress","Item Status","Health","Delivery","Remarks"];
      const renderRow = (r, grouped) => `<tr class="clickable ${reqRowClass(r)}" data-action="openRequest" data-id="${esc(r.id)}">
        <td><div class="link-title">${esc(r.title)}</div><div class="sub-line">${esc(r.id)} · <strong>${esc(r.p.name)}</strong> (${esc(r.p.client)}) ${grouped?carryoverPill(r.m):""} ${horizonPill(r.m)}</div></td>
        <td>${pmoBadge(r.pmo)}</td>
        <td>${templatePill(r.p.template)}</td>
        ${grouped
          ? `<td class="mono"><div>${r.planStart} → ${r.planEnd}</div><div class="sub-line">${r.m.planDur??"—"}d plan</div></td>`
          : `<td>${r.m.originYear} ${r.m.quarter}<div>${carryoverPill(r.m)}</div></td>`}
        <td><div class="prog-wrap"><div class="prog-bar"><div class="prog-fill" style="width:${r.progress}%;background:${progColorFor(r)};"></div></div><strong>${r.progress}%</strong></div></td>
        <td>${statusPill(r.testStatus)}</td>
        <td>${healthPill(r.m.health)}</td>
        <td>${deliveryPill(r.m.delivery)}</td>
        <td class="muted" style="max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(r.remarks)}">${esc(r.remarks||"—")}</td>
      </tr>`;
      const rows = buildGroupedRequestRows(reqs, headers.length, renderRow);
      return `
        <div class="page-head"><div><h1>All Requests Ledger</h1><p class="muted">Unified multi-year ledger across all projects with quarter separators and sorting.</p></div><div style="display:flex;gap:7px;"><button type="button" class="btn" data-action="exportCsv">Export Filtered CSV (${reqs.length})</button>${canWrite()?`<button type="button" class="btn btn-primary" data-action="newRequest">+ New Request</button>`:""}</div></div>
        <div class="table-card">
          ${renderReqListToolbar(reqs.length)}
          <div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>
        </div>
      `;
    }

    function renderPMOPerformance(data) {
      const { requests: reqs, projects: prjs } = data;
      const list = db.pmos.slice();
      if (prjs.some(p => !p.pmoId)) list.push({ userId: "", fullName: "Unassigned Projects", role: "Assign in Projects Catalog", email: "", avatarColor: "#7b94a0" });
      const stats = list.map(pmo => {
        const currentPrjs = prjs.filter(p => (p.pmoId || "") === pmo.userId);
        const myReqs = reqs.filter(r => (r.effectivePmoId || "") === pmo.userId);
        const touchedPrjIds = new Set(currentPrjs.map(p => p.id));
        myReqs.forEach(r => touchedPrjIds.add(r.projectId));
        const myPrjs = prjs.filter(p => touchedPrjIds.has(p.id));
        const histOnlyCount = Math.max(0, myPrjs.length - currentPrjs.length);
        const total = myReqs.length, done = myReqs.filter(r => r.m.projStatus==="COMPLETED").length, act = myReqs.filter(r => r.m.projStatus==="ON PROGRESS").length;
        const onTrack = myReqs.filter(r => r.m.health==="ON TRACK").length, atRisk = myReqs.filter(r => r.m.health==="AT RISK").length, overdue = myReqs.filter(r => r.m.health==="OVERDUE").length, unassessed = myReqs.filter(r => r.m.health==="UNASSESSED").length;
        const evalH = onTrack+atRisk+overdue, healthScore = evalH ? Math.round((onTrack/evalH)*100) : 0;
        const delEval = myReqs.filter(r => r.m.delivery!=="Undefined"), onTime = delEval.filter(r => r.m.delivery==="On Time").length, otdRate = delEval.length ? Math.round((onTime/delEval.length)*100) : 0;
        const totalTC = myReqs.reduce((s, r) => s + Number(r.testCases||0), 0), totalFeat = myReqs.reduce((s, r) => s + Number(r.features||0), 0), carryovers = myReqs.filter(r => r.m.carryover).length;
        return { pmo, myPrjs, currentPrjs, histOnlyCount, total, done, act, onTrack, atRisk, overdue, unassessed, healthScore, otdRate, totalTC, totalFeat, carryovers };
      });
      const stackedBars = stats.map(s => {
        const pOT = s.total ? (s.onTrack / s.total) * 100 : 0;
        const pAR = s.total ? (s.atRisk / s.total) * 100 : 0;
        const pOD = s.total ? (s.overdue / s.total) * 100 : 0;
        const pUN = s.total ? Math.max(0, 100 - pOT - pAR - pOD) : 0;
        const barInner = s.total
          ? `<div style="width:${pOT}%;background:#0b7d5e;" title="On Track: ${s.onTrack} (${Math.round(pOT)}%)"></div><div style="width:${pAR}%;background:#e39b16;" title="At Risk: ${s.atRisk} (${Math.round(pAR)}%)"></div><div style="width:${pOD}%;background:#b3261e;" title="Overdue: ${s.overdue} (${Math.round(pOD)}%)"></div><div style="width:${pUN}%;background:#b5c7ce;" title="Unassessed: ${s.unassessed} (${Math.round(pUN)}%)"></div>`
          : `<div style="width:100%;background:#e7eff1;" title="No requests in current filter"></div>`;
        return `<div style="margin-bottom:12px;cursor:pointer;" data-action="selectPmo" data-id="${esc(s.pmo.userId)}"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><span>${pmoBadge(s.pmo)}</span><span class="muted"><strong>${s.total}</strong> reqs · <strong style="color:var(--success);">${s.healthScore}%</strong> On Track · <strong>${s.totalTC.toLocaleString()}</strong> TCs</span></div><div style="height:16px;background:var(--bg);border:1px solid var(--border);border-radius:999px;overflow:hidden;display:flex;">${barInner}</div></div>`;
      }).join("");
      const otdBars = stats.map(s => `<div style="margin-bottom:12px;"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><strong>${esc(s.pmo.fullName)}</strong><span style="font-weight:700;color:${s.otdRate>=80?'var(--success)':(s.otdRate>=60?'var(--warning)':'var(--error)')};">${s.otdRate}% On-Time</span></div><div style="height:11px;background:var(--bg);border-radius:999px;overflow:hidden;border:1px solid var(--border);"><div style="height:100%;width:${s.otdRate}%;background:${s.pmo.avatarColor||'#075e53'};border-radius:999px;"></div></div></div>`).join("");
      const selected = ui.activePmoId !== null ? stats.find(s => s.pmo.userId === ui.activePmoId) : null;
      const drilldown = selected ? `<div class="card" style="margin-bottom:14px;border:2px solid var(--primary);"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;"><div><h2 style="font-size:16px;">${esc(selected.pmo.fullName)} — Performance Profile</h2><p class="muted">${esc(selected.pmo.role)} ${selected.pmo.email?'· '+esc(selected.pmo.email):''}</p></div><div style="display:flex;gap:7px;"><button type="button" class="btn btn-sm" data-action="filterPmo" data-id="${esc(selected.pmo.userId||'__UNASSIGNED__')}">Filter Dashboard</button><button type="button" class="btn btn-sm" data-action="closePmoProfile">Close</button></div></div><div class="kpi-grid" style="margin-bottom:0;"><div class="card" style="background:var(--bg);"><div class="kpi-label">Projects</div><div class="kpi-val">${selected.myPrjs.length}</div></div><div class="card" style="background:var(--bg);"><div class="kpi-label">Requests</div><div class="kpi-val">${selected.total}</div><div class="kpi-sub">${selected.done} Done · ${selected.act} Active</div></div><div class="card" style="background:var(--bg);"><div class="kpi-label">On-Track</div><div class="kpi-val" style="color:var(--success);">${selected.healthScore}%</div></div><div class="card" style="background:var(--bg);"><div class="kpi-label">On-Time</div><div class="kpi-val" style="color:var(--primary);">${selected.otdRate}%</div></div><div class="card" style="background:var(--bg);"><div class="kpi-label">QA TCs</div><div class="kpi-val" style="color:var(--blue);">${selected.totalTC.toLocaleString()}</div></div><div class="card" style="background:var(--bg);"><div class="kpi-label">Carryovers</div><div class="kpi-val" style="color:var(--purple);">${selected.carryovers}</div></div></div></div>` : "";

      return `
        <div class="page-head"><div><h1>PMO Team &amp; Performance Analytics</h1><p class="muted">Tracks Project Admins assigned to Projects (including historical PMO handover periods).</p></div>${isAdmin()?`<button type="button" class="btn btn-primary" data-action="goAdminUsers">Manage SSO Users</button>`:""}</div>
        ${drilldown}
        <div class="grid-2"><div class="card"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;"><h2>Workload &amp; Health by PMO</h2><div style="display:flex;align-items:center;gap:9px;flex-wrap:wrap;font-size:11px;color:var(--muted);"><span><span class="dot" style="background:#0b7d5e"></span>On Track</span><span><span class="dot" style="background:#e39b16"></span>At Risk</span><span><span class="dot" style="background:#b3261e"></span>Overdue</span><span><span class="dot" style="background:#b5c7ce"></span>Unassessed</span></div></div><p class="muted" style="margin-bottom:12px;">100% health mix per PMO — click any bar to view detailed profile.</p>${stackedBars}</div><div class="card"><h2>On-Time Delivery Rate</h2><p class="muted" style="margin-bottom:12px;">Evaluated requests delivered on/before Target.</p>${otdBars}</div></div>
        <div class="table-card"><div class="table-wrap"><table><thead><tr><th>Responsible PMO</th><th>Role</th><th>Projects</th><th>Requests (Done/Act)</th><th>Health</th><th>On-Track %</th><th>On-Time %</th><th>Features / TCs</th><th>Action</th></tr></thead><tbody>${stats.map(s=>`<tr class="clickable" data-action="selectPmo" data-id="${esc(s.pmo.userId)}"><td>${pmoBadge(s.pmo)}</td><td><span class="pill p-teal">${esc(s.pmo.role||"Unassigned")}</span></td><td><strong>${s.myPrjs.length}</strong>${s.histOnlyCount?` <span class="muted">(${s.currentPrjs.length} active, ${s.histOnlyCount} prev)</span>`:""}</td><td><strong>${s.total}</strong> <span class="muted">(${s.done}/${s.act})</span></td><td><span class="pill p-green">${s.onTrack}</span> <span class="pill p-amber">${s.atRisk}</span> <span class="pill p-red">${s.overdue}</span></td><td><strong>${s.healthScore}%</strong></td><td><strong>${s.otdRate}%</strong></td><td>${s.totalFeat} Feat · <strong>${s.totalTC.toLocaleString()} TC</strong></td><td><button type="button" class="btn btn-sm" data-action="filterPmo" data-id="${esc(s.pmo.userId||'__UNASSIGNED__')}">Filter</button></td></tr>`).join("")}</tbody></table></div></div>
      `;
    }

    function renderAdminPanel() {
      if (!isAdmin()) return `<div class="card"><h2>Access Denied</h2><p class="muted">Admin role required.</p></div>`;
      const users = db.allUsers || [];
      let content = "";
      if (ui.adminTab === "users") {
        content = `
          <div class="table-card">
            <div class="table-head"><div><h2>Registered SSO Users &amp; Roles (${users.length})</h2><p class="muted">Register a user&apos;s Google Email here so they can log in via 1-Click SSO. Passwords are only required for Admin accounts.</p></div><button type="button" class="btn btn-primary" data-action="newAdminUser">+ Register SSO User</button></div>
            <div class="table-wrap"><table><thead><tr><th>User</th><th>Google Email</th><th>Username</th><th>Role</th><th>Status</th><th>Last Login (WIB)</th><th>Actions</th></tr></thead><tbody>${users.map(u=>`<tr><td>${pmoBadge(u)}</td><td class="mono">${esc(u.email)}</td><td class="mono">@${esc(u.username)}</td><td><span class="pill ${u.role==='Admin'?'p-purple':(u.role==='Guest'?'p-gray':'p-teal')}">${esc(u.role)}</span></td><td><span class="pill ${u.status==='Active'?'p-green':'p-red'}">${esc(u.status)}</span></td><td class="mono muted">${esc(u.lastLoginAt||"Never")}</td><td style="display:flex;gap:5px;flex-wrap:wrap;"><button type="button" class="btn btn-sm" data-action="editAdminUser" data-id="${esc(u.userId)}">Edit</button>${u.userId!==currentUser.userId?`<button type="button" class="btn btn-sm btn-danger" data-action="deleteAdminUser" data-id="${esc(u.userId)}">Remove</button>`:""}</td></tr>`).join("")}</tbody></table></div>
          </div>
        `;
      } else if (ui.adminTab === "import") {
        content = `
          <div class="card" style="display:flex;flex-direction:column;gap:14px;">
            <div><h2>Fast 1-Click Migration Importer (2025 &amp; 2026 Excel JSON)</h2><p class="muted">Upload <code>bajau_migration_2025_2026.json</code> to import all 19 Projects &amp; 557 Requests in one fast batch.</p></div>
            <div class="drop-zone">
              <div style="font-weight:700;">Select Migration JSON File</div>
              <input type="file" id="migration-file-input" accept=".json,application/json" />
              <div id="migration-preview-box" class="muted">No file selected yet.</div>
            </div>
            <div id="migration-controls" style="display:none;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding-top:8px;border-top:1px solid var(--border);">
              <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:650;">Import Mode:
                <select id="migration-mode"><option value="REPLACE">Replace Existing Projects &amp; Requests (Recommended)</option><option value="APPEND">Append / Merge into Existing Data</option></select>
              </label>
              <button type="button" class="btn btn-primary" data-action="runMigrationImport">Import Data into PostgreSQL Now</button>
            </div>
          </div>
        `;
      } else {
        const logs = db.logs || [];
        content = `
          <div class="card" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;"><div><h2>Health &amp; Multi-Year Recalculation</h2><p class="muted">Recomputes Health, Delivery Time, Horizon, and Carryover across every row in <code>DB_Requests</code>.</p></div><button type="button" class="btn btn-primary" data-action="recalculateAll">Recalculate All Now</button></div>
          <div class="table-card"><div class="table-head"><h2>Activity Audit Log (Latest ${logs.length})</h2></div><div class="table-wrap"><table><thead><tr><th>Time (WIB)</th><th>Actor</th><th>Entity</th><th>Action</th><th>Summary</th></tr></thead><tbody>${logs.map(l=>`<tr><td class="mono">${esc(l.timestamp_wib)}</td><td><strong>${esc(l.actor_name)}</strong><div class="sub-line mono">${esc(l.actor_email)}</div></td><td><span class="pill p-gray">${esc(l.entity_type)} · ${esc(l.entity_id)}</span></td><td><strong>${esc(l.action)}</strong></td><td>${esc(l.summary)}</td></tr>`).join("") || `<tr><td colspan="5" class="muted">No audit events yet.</td></tr>`}</tbody></table></div></div>
        `;
      }
      return `
        <div class="page-head"><div><h1>Admin Panel</h1><p class="muted">Manage SSO Users, Roles, 2025/2026 Data Migration, and System Logs.</p></div></div>
        <div class="subtabs">
          <button type="button" class="subtab-btn ${ui.adminTab==='users'?'active':''}" data-action="adminTab" data-id="users">SSO Users &amp; Roles (${users.length})</button>
          <button type="button" class="subtab-btn ${ui.adminTab==='import'?'active':''}" data-action="adminTab" data-id="import">1-Click Migration Importer</button>
          <button type="button" class="subtab-btn ${ui.adminTab==='logs'?'active':''}" data-action="adminTab" data-id="logs">System Tools &amp; Audit Log</button>
        </div>
        ${content}
      `;
    }

    function renderSchemaPage() {
      return `
        <div class="page-head"><div><h1>Project Health &amp; Delivery Time Formula</h1><p class="muted">Exact reconciled logic powering BAJAU PROJECTS DASHBOARD.</p></div></div>
        <div class="grid-2">
          <div class="card"><h2>Step 1 — High-Level Project Status</h2><ul style="padding-left:18px;margin:8px 0 0;font-size:12.5px;line-height:1.7;"><li><strong>COMPLETED</strong>: Progress is <code>100%</code>. <em>Special Case:</em> <code>BA Rejected</code> automatically sets Progress to <code>100%</code> and marks status <strong>COMPLETED</strong> (even if nothing was delivered).</li><li><strong>UNIDENTIFIED</strong>: Not complete AND Item Status is <code>Pending</code> or <code>Freeze</code>.</li><li><strong>ON PROGRESS</strong>: Not complete/unidentified AND has Actual Start, Progress &gt; 0%, or <code>ON Progress</code>.</li><li><strong>NOT STARTED</strong>: Item Status is <code>Not Started Yet</code> (when not 100%), or no Actual Start &amp; 0% progress.</li></ul></div>
          <div class="card"><h2>Step 2 — Detailed Project Health (5% Tolerance)</h2><ul style="padding-left:18px;margin:8px 0 0;font-size:12.5px;line-height:1.7;"><li><strong>When COMPLETED</strong>: <code>Actual Days &le; Plan Days</code> → <span class="pill p-green">ON TRACK</span>, else <span class="pill p-red">OVERDUE</span>.</li><li><strong>When ON PROGRESS</strong>: If <code>TODAY &gt; Plan Finish</code> → <span class="pill p-red">OVERDUE</span>. Else <code>Expected % = ((TODAY - Plan Start + 1) / Plan Days) * 100</code>. If <code>Actual % &ge; Expected % - 5%</code> → <span class="pill p-green">ON TRACK</span>, else <span class="pill p-amber">AT RISK</span>.</li><li><strong>When UNIDENTIFIED / NOT STARTED</strong>: <span class="pill p-gray">UNASSESSED</span>.</li></ul></div>
        </div>
      `;
    }

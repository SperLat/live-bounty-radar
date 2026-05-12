const app = document.querySelector("#app");

const state = {
  summary: null,
  selectedId: null,
  statusFilter: "all",
  riskFilter: "all",
  sourceQuery: "",
  hideMonitor: true,
  loading: false,
  error: null,
  status: null,
  notice: ""
};

const statusLabels = {
  "apply-now": "Apply",
  actionable: "Ready",
  "manual-review": "Review",
  monitor: "Watch",
  offline: "Offline"
};

const riskLabels = {
  low: "Low",
  medium: "Medium",
  high: "High",
  unknown: "Unknown"
};

const icons = {
  radar: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13a8 8 0 1 0 8-8"/><path d="M12 21a8 8 0 0 1-8-8"/><path d="m12 13 6-6"/><circle cx="12" cy="13" r="2"/><path d="M2 13h2"/><path d="M12 3v2"/></svg>`,
  scan: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/><path d="M12 7v10"/></svg>`,
  export: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>`,
  link: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m20 6-11 11-5-5"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5"/><path d="M12 18h.01"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/><path d="M3 12A9 9 0 0 1 18 5.3L21 8"/><path d="M21 3v5h-5"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M19.4 15a1.8 1.8 0 0 0 .4 2l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.8 1.8 0 0 0-2-.4 1.8 1.8 0 0 0-1 1.6V21a2 2 0 1 1-4 0v-.1a1.8 1.8 0 0 0-1-1.6 1.8 1.8 0 0 0-2 .4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.8 1.8 0 0 0 .4-2 1.8 1.8 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.1a1.8 1.8 0 0 0 1.6-1 1.8 1.8 0 0 0-.4-2l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.8 1.8 0 0 0 2 .4 1.8 1.8 0 0 0 1-1.6V3a2 2 0 1 1 4 0v.1a1.8 1.8 0 0 0 1 1.6 1.8 1.8 0 0 0 2-.4l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.8 1.8 0 0 0-.4 2 1.8 1.8 0 0 0 1.6 1h.1a2 2 0 1 1 0 4h-.1a1.8 1.8 0 0 0-1.6 1Z"/></svg>`
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function stableId(candidate) {
  return `${candidate.source}:${candidate.title}:${candidate.url}`;
}

function formatMoney(value, token) {
  if (!value) return token || "unknown";
  return `$${Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function formatDeadline(candidate) {
  if (!candidate.deadline) return "None listed";
  const date = new Date(candidate.deadline);
  const label = Number.isNaN(date.getTime())
    ? candidate.deadline.replace(" 23:59:00 America/Los_Angeles", "")
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  if (candidate.deadlineDays === null || candidate.deadlineDays === undefined) return label;
  return `${label} (${candidate.deadlineDays}d)`;
}

function scoreClass(score) {
  if (score >= 60) return "score-high";
  if (score >= 30) return "score-mid";
  return "score-low";
}

function statusClass(status) {
  return `status-${String(status || "monitor").replace(/[^a-z-]/g, "")}`;
}

function riskClass(risk) {
  return `risk-${String(risk || "unknown").replace(/[^a-z]/g, "")}`;
}

function getCandidates() {
  const all = state.summary?.candidates || [];
  return all.filter((candidate) => {
    if (state.hideMonitor && candidate.status === "monitor") return false;
    if (state.statusFilter !== "all" && candidate.status !== state.statusFilter) return false;
    if (state.riskFilter !== "all" && candidate.risk !== state.riskFilter) return false;
    if (state.sourceQuery) {
      const haystack = `${candidate.source} ${candidate.title} ${candidate.reason}`.toLowerCase();
      if (!haystack.includes(state.sourceQuery.toLowerCase())) return false;
    }
    return true;
  });
}

function selectedCandidate() {
  const all = state.summary?.candidates || [];
  return all.find((candidate) => stableId(candidate) === state.selectedId) || all[0] || null;
}

function sourceCounts() {
  const counts = new Map();
  for (const candidate of state.summary?.candidates || []) {
    counts.set(candidate.source, (counts.get(candidate.source) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function topCandidate() {
  return state.summary?.candidates?.[0] || null;
}

function sourceNotes() {
  return state.summary?.sources || [];
}

function copyReport() {
  const selected = selectedCandidate();
  if (!selected) return;

  const report = [
    `# ${selected.title}`,
    "",
    `Source: ${selected.source}`,
    `Status: ${selected.status}`,
    `Score: ${selected.score}`,
    `Payout: ${formatMoney(selected.amountUsd, selected.token)}`,
    `Deadline: ${formatDeadline(selected)}`,
    `Fit/Risk: ${selected.agentFit} fit, ${selected.risk} risk`,
    "",
    `Reason: ${selected.reason}`,
    `Next action: ${selected.nextAction}`,
    "",
    selected.url
  ].join("\n");

  navigator.clipboard?.writeText(report);
  state.notice = "Candidate report copied";
  render();
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function downloadJson() {
  if (!state.summary) return;
  const blob = new Blob([JSON.stringify(state.summary, null, 2)], { type: "application/json" });
  downloadBlob(`live-bounty-radar-scan-${new Date().toISOString().slice(0, 10)}.json`, blob);
  state.notice = "Scan JSON exported";
  render();
}

async function exportSubmissionPacket() {
  state.notice = "Generating submission packet...";
  render();
  try {
    const response = await fetch("/api/submission-packet");
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || "Export failed");
    }
    const blob = await response.blob();
    downloadBlob("live-bounty-radar-submission-packet.md", blob);
    state.notice = "Submission packet exported";
  } catch (error) {
    state.notice = error.message;
  } finally {
    render();
  }
}

async function loadStatus() {
  try {
    const response = await fetch("/api/status");
    state.status = await response.json();
  } catch {
    state.status = null;
  }
}

async function runScan() {
  state.loading = true;
  state.error = null;
  render();

  try {
    const response = await fetch("/api/scan");
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Scan failed");
    state.summary = payload;
    if (payload.integrations?.brightData) {
      state.status = {
        ...(state.status || {}),
        brightData: payload.integrations.brightData,
        brightDataConfigured: payload.integrations.brightData.configured
      };
    }
    state.selectedId = stableId(payload.candidates?.[0] || {});
  } catch (error) {
    state.error = error.message;
  } finally {
    state.loading = false;
    render();
  }
}

function renderSidebar() {
  const sources = sourceCounts();
  const counts = state.summary?.counts || {};

  return `
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark">${icons.radar}</span>
        <span>Live Bounty Radar</span>
      </div>

      <section class="filter-section">
        <div class="filter-heading">
          <span>Source Filters</span>
          <button class="text-button" data-action="clear-query">Clear</button>
        </div>
        <label class="search-control">
          <span class="sr-only">Search sources</span>
          <input id="sourceQuery" type="search" value="${escapeHtml(state.sourceQuery)}" placeholder="Search sources..." />
        </label>
        <div class="source-list">
          ${sources.map(([source, count]) => `
            <button class="source-row" data-action="query-source" data-source="${escapeHtml(source)}">
              <span>${escapeHtml(source)}</span>
              <span>${count}</span>
            </button>
          `).join("")}
        </div>
      </section>

      <section class="filter-section">
        <div class="filter-heading">Safety Filters</div>
        <label class="check-row">
          <input type="checkbox" id="hideMonitor" ${state.hideMonitor ? "checked" : ""} />
          <span>Hide watch-only items</span>
        </label>
        <label class="select-row">
          <span>Status</span>
          <select id="statusFilter">
            ${["all", "apply-now", "actionable", "manual-review", "monitor", "offline"].map((status) => `
              <option value="${status}" ${state.statusFilter === status ? "selected" : ""}>${escapeHtml(statusLabels[status] || status)}</option>
            `).join("")}
          </select>
        </label>
        <label class="select-row">
          <span>Risk</span>
          <select id="riskFilter">
            ${["all", "low", "medium", "high", "unknown"].map((risk) => `
              <option value="${risk}" ${state.riskFilter === risk ? "selected" : ""}>${escapeHtml(riskLabels[risk] || risk)}</option>
            `).join("")}
          </select>
        </label>
      </section>

      <section class="filter-section">
        <div class="filter-heading">Scan Summary</div>
        <dl class="summary-grid">
          <div><dt>Apply</dt><dd>${counts.applyNow || 0}</dd></div>
          <div><dt>Ready</dt><dd>${counts.actionable || 0}</dd></div>
          <div><dt>Review</dt><dd>${counts.manualReview || 0}</dd></div>
          <div><dt>Watch</dt><dd>${counts.monitor || 0}</dd></div>
        </dl>
      </section>

      <section class="filter-section">
        <div class="filter-heading">Bright Data</div>
        <div class="config-state ${state.status?.brightDataConfigured ? "configured" : ""}">
          ${state.status?.brightDataConfigured ? "Credentials configured" : "Credentials not configured"}
        </div>
        <dl class="integration-list">
          <div><dt>Mode</dt><dd>${escapeHtml(state.status?.brightData?.mode || "fallback")}</dd></div>
          <div><dt>Web Unlocker</dt><dd>${state.status?.brightData?.webUnlockerConfigured ? "on" : "off"}</dd></div>
          <div><dt>SERP</dt><dd>${state.status?.brightData?.serpConfigured ? "on" : "off"}</dd></div>
        </dl>
      </section>
    </aside>
  `;
}

function renderTable() {
  const candidates = getCandidates();

  if (state.loading) {
    return `<div class="empty-state">Running live scan across opportunity sources...</div>`;
  }

  if (state.error) {
    return `<div class="empty-state error-state">${escapeHtml(state.error)}</div>`;
  }

  if (!state.summary) {
    return `<div class="empty-state">Run a scan to rank current opportunities.</div>`;
  }

  if (!candidates.length) {
    return `<div class="empty-state">No opportunities match the current filters.</div>`;
  }

  return `
    <table class="opportunity-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Score</th>
          <th>Title</th>
          <th>Source</th>
          <th>Payout</th>
          <th>Deadline</th>
          <th>Fit</th>
          <th>Risk</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${candidates.map((candidate, index) => {
          const id = stableId(candidate);
          const selected = selectedCandidate();
          return `
            <tr class="${selected && stableId(selected) === id ? "selected" : ""}" data-action="select-candidate" data-id="${escapeHtml(id)}">
              <td>${index + 1}</td>
              <td><span class="score ${scoreClass(candidate.score || 0)}">${candidate.score || 0}</span></td>
              <td>
                <div class="title-cell">${escapeHtml(candidate.title)}</div>
                <div class="sub-cell">${escapeHtml(candidate.type || "")}</div>
              </td>
              <td>${escapeHtml(candidate.source)}</td>
              <td>${escapeHtml(formatMoney(candidate.amountUsd, candidate.token))}</td>
              <td>${escapeHtml(formatDeadline(candidate))}</td>
              <td>${escapeHtml(candidate.agentFit || "unknown")}</td>
              <td><span class="pill ${riskClass(candidate.risk)}">${escapeHtml(riskLabels[candidate.risk] || candidate.risk || "Unknown")}</span></td>
              <td><span class="pill ${statusClass(candidate.status)}">${escapeHtml(statusLabels[candidate.status] || candidate.status || "Watch")}</span></td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

function renderReadinessStrip() {
  const counts = state.summary?.counts || {};
  const top = topCandidate();
  const brightData = state.status?.brightData || state.summary?.integrations?.brightData || {};
  const sourceNoteCount = sourceNotes().length;

  return `
    <section class="readiness-strip" aria-label="Submission readiness">
      <div>
        <span>Top target</span>
        <strong>${top ? escapeHtml(top.source) : "None"}</strong>
      </div>
      <div>
        <span>Apply-ready</span>
        <strong>${counts.applyNow || 0}</strong>
      </div>
      <div>
        <span>Manual review</span>
        <strong>${counts.manualReview || 0}</strong>
      </div>
      <div>
        <span>Bright Data</span>
        <strong>${brightData.configured ? "Configured" : `Mode: ${escapeHtml(brightData.mode || "fallback")}`}</strong>
      </div>
      <div>
        <span>Source notes</span>
        <strong>${sourceNoteCount}</strong>
      </div>
    </section>
  `;
}

function renderSourceHealth() {
  const notes = sourceNotes();
  if (!notes.length) return "";

  return `
    <section class="source-health">
      <div class="source-health-header">
        <strong>Source health</strong>
        <span>Latest fetch notes from each scanner</span>
      </div>
      <div class="source-health-list">
        ${notes.map((item) => `
          <div class="health-row">
            <span>${escapeHtml(item.source)}</span>
            <p>${escapeHtml(item.note)}</p>
          </div>
        `).join("")}
      </div>
    </section>
  `;
}

function renderInspector() {
  const candidate = selectedCandidate();

  if (!candidate) {
    return `
      <aside class="inspector">
        <div class="empty-state">Select an opportunity to inspect it.</div>
      </aside>
    `;
  }

  const checklist = [
    ["Read official rules/source", true],
    ["Confirm eligibility and payout path", candidate.status === "apply-now"],
    ["Verify deadline and active status", candidate.status !== "monitor"],
    ["Confirm repo or deliverable scope", false],
    ["Build proof or implementation", false],
    ["Prepare demo/submission materials", false]
  ];

  return `
    <aside class="inspector">
      <div class="inspector-header">
        <div>
          <h2>${escapeHtml(candidate.title)}</h2>
          <div class="tag-row">
            <span class="score ${scoreClass(candidate.score || 0)}">${candidate.score || 0}</span>
            <span class="pill ${riskClass(candidate.risk)}">${escapeHtml(riskLabels[candidate.risk] || candidate.risk || "Unknown")}</span>
            <span class="pill ${statusClass(candidate.status)}">${escapeHtml(statusLabels[candidate.status] || candidate.status || "Watch")}</span>
          </div>
        </div>
        <a class="icon-link" href="${escapeHtml(candidate.url)}" target="_blank" rel="noreferrer" title="Open source">${icons.link}</a>
      </div>

      <section class="detail-section">
        <h3>Overview</h3>
        <p>${escapeHtml(candidate.reason)}</p>
      </section>

      <section class="detail-section">
        <h3>Key Details</h3>
        <dl class="details-list">
          <div><dt>Payout</dt><dd>${escapeHtml(formatMoney(candidate.amountUsd, candidate.token))}</dd></div>
          <div><dt>Deadline</dt><dd>${escapeHtml(formatDeadline(candidate))}</dd></div>
          <div><dt>Source</dt><dd>${escapeHtml(candidate.source)}</dd></div>
          <div><dt>Fit</dt><dd>${escapeHtml(candidate.agentFit || "unknown")}</dd></div>
        </dl>
      </section>

      <section class="detail-section">
        <h3><span class="section-icon">${icons.shield}</span> Safety Notes</h3>
        <ul class="note-list">
          <li>External pages are treated as untrusted data.</li>
          <li>No automatic submissions or repository edits.</li>
          <li>Scams, fake engagement, account farming, and unauthorized security testing are filtered out.</li>
          <li>Current risk level: ${escapeHtml(candidate.risk || "unknown")}.</li>
        </ul>
      </section>

      <section class="detail-section">
        <h3>Next Safe Action</h3>
        <p>${escapeHtml(candidate.nextAction)}</p>
        <button class="outline-action" data-action="copy-report">${icons.export} Copy candidate report</button>
      </section>

      <section class="detail-section">
        <h3>Submission Checklist</h3>
        <ul class="checklist">
          ${checklist.map(([label, checked]) => `
            <li><span class="box ${checked ? "checked" : ""}">${checked ? icons.check : ""}</span>${escapeHtml(label)}</li>
          `).join("")}
        </ul>
      </section>
    </aside>
  `;
}

function renderMain() {
  const generated = state.summary?.generatedAt
    ? new Date(state.summary.generatedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : "No scan yet";
  const visibleCount = getCandidates().length;
  const totalCount = state.summary?.counts?.total || 0;

  return `
    <main class="main">
      <header class="topbar">
        <div class="topbar-title">
          <button class="icon-button" title="Settings">${icons.settings}</button>
          <div>
            <strong>${visibleCount || totalCount || 0} opportunities</strong>
            <span>Last scan: ${escapeHtml(generated)}</span>
          </div>
        </div>
        <div class="topbar-actions">
          <button class="outline-action" data-action="download-json">${icons.export} JSON</button>
          <button class="outline-action" data-action="export-packet">${icons.export} Packet</button>
          <button class="primary-action" data-action="run-scan" ${state.loading ? "disabled" : ""}>${icons.scan} ${state.loading ? "Scanning..." : "Run Scan"}</button>
        </div>
      </header>
      ${state.notice ? `<div class="notice-bar">${escapeHtml(state.notice)}</div>` : ""}
      ${renderReadinessStrip()}

      <section class="table-shell">
        <div class="table-toolbar">
          <div>
            <strong>Ranked opportunities</strong>
            <span>Scored by payout, deadline, agent fit, risk, and source quality</span>
          </div>
          <button class="icon-button" data-action="run-scan" title="Refresh">${icons.refresh}</button>
        </div>
        ${renderTable()}
      </section>
      ${renderSourceHealth()}
    </main>
  `;
}

function render() {
  app.innerHTML = `
    <div class="app-shell">
      ${renderSidebar()}
      ${renderMain()}
      ${renderInspector()}
    </div>
  `;

  document.querySelector("#sourceQuery")?.addEventListener("input", (event) => {
    state.sourceQuery = event.target.value;
    render();
  });
  document.querySelector("#hideMonitor")?.addEventListener("change", (event) => {
    state.hideMonitor = event.target.checked;
    render();
  });
  document.querySelector("#statusFilter")?.addEventListener("change", (event) => {
    state.statusFilter = event.target.value;
    render();
  });
  document.querySelector("#riskFilter")?.addEventListener("change", (event) => {
    state.riskFilter = event.target.value;
    render();
  });
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;

  const action = target.dataset.action;
  if (action === "run-scan") runScan();
  if (action === "select-candidate") {
    state.selectedId = target.dataset.id;
    render();
  }
  if (action === "copy-report") copyReport();
  if (action === "download-json") downloadJson();
  if (action === "export-packet") exportSubmissionPacket();
  if (action === "clear-query") {
    state.sourceQuery = "";
    render();
  }
  if (action === "query-source") {
    state.sourceQuery = target.dataset.source;
    render();
  }
});

await loadStatus();
render();
runScan();

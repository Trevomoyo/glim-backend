// ── Config ──────────────────────────────────────────────
// Set this to your deployed backend URL
const API = window.GLIM_API || "http://localhost:3000/api";

// ── State ───────────────────────────────────────────────
const state = {
  activeEvent: null,
  currentPage: "dashboard",
};

// ── API Helpers ─────────────────────────────────────────
async function api(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

const get = (path) => api(path);
const post = (path, body) => api(path, { method: "POST", body: JSON.stringify(body) });
const patch = (path, body) => api(path, { method: "PATCH", body: body ? JSON.stringify(body) : undefined });
const del = (path) => api(path, { method: "DELETE" });

// ── Toast ────────────────────────────────────────────────
function toast(msg, type = "default", duration = 3200) {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${msg}</span>`;
  document.getElementById("toast-container").appendChild(el);
  setTimeout(() => el.remove(), duration);
}

// ── Navigation ───────────────────────────────────────────
function navigate(page) {
  state.currentPage = page;
  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
  document.getElementById(`page-${page}`)?.classList.add("active");
  document.querySelector(`.nav-item[data-page="${page}"]`)?.classList.add("active");
  document.getElementById("topbar-title").textContent = pageTitles[page] || "GLIM";
  pageInit[page]?.();
}

const pageTitles = {
  dashboard: "Dashboard",
  members: "Members",
  events: "Events",
  attendance: "Attendance",
  scanner: "QR Scanner",
  reports: "Reports & Analytics",
};

// ── Modal helpers ────────────────────────────────────────
function openModal(id) {
  document.getElementById(id).classList.add("open");
}
function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

// ── Active Event ─────────────────────────────────────────
async function loadActiveEvent() {
  try {
    state.activeEvent = await get("/events/active");
    const el = document.getElementById("sidebar-session-name");
    if (state.activeEvent) {
      el.textContent = state.activeEvent.name;
      el.classList.remove("none");
    } else {
      el.textContent = "No active session";
      el.classList.add("none");
    }
  } catch (e) {
    console.error(e);
  }
}

// ── PAGE: Dashboard ──────────────────────────────────────
async function initDashboard() {
  try {
    const [members, events, analytics] = await Promise.all([
      get("/members"),
      get("/events"),
      get("/reports/analytics"),
    ]);

    document.getElementById("stat-members").textContent = members.length;
    document.getElementById("stat-events").textContent = events.length;

    const totalAttendance = analytics.reduce((s, a) => s + a.total, 0);
    document.getElementById("stat-attendance").textContent = totalAttendance;

    const totalFirst = analytics.reduce((s, a) => s + a.firstTime, 0);
    document.getElementById("stat-firsttime").textContent = totalFirst;

    // Chart
    renderDashboardChart(analytics);
  } catch (e) {
    toast("Failed to load dashboard data", "error");
  }
}

function renderDashboardChart(analytics) {
  const canvas = document.getElementById("dashboard-chart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  if (window._dashChart) window._dashChart.destroy();

  window._dashChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: analytics.map((a) => a.eventName),
      datasets: [
        {
          label: "Total",
          data: analytics.map((a) => a.total),
          backgroundColor: "rgba(75,0,130,0.75)",
          borderRadius: 6,
        },
        {
          label: "First-Time",
          data: analytics.map((a) => a.firstTime),
          backgroundColor: "rgba(0,188,212,0.7)",
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "top" } },
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1 } },
        x: { grid: { display: false } },
      },
    },
  });
}

// ── PAGE: Members ────────────────────────────────────────
let allMembers = [];

async function initMembers() {
  try {
    allMembers = await get("/members");
    renderMembers(allMembers);
  } catch (e) {
    toast("Failed to load members", "error");
  }
}

function renderMembers(members) {
  const tbody = document.getElementById("members-tbody");
  if (!members.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><p>No members yet. Register the first one!</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = members
    .map(
      (m) => `
    <tr>
      <td><strong>${m.firstName} ${m.surname}</strong></td>
      <td>${m.glimId}</td>
      <td>${m.assembly || "—"}</td>
      <td>${m.gender || "—"}</td>
      <td>${m.isFirstTimeVisitor ? '<span class="badge badge-cyan">First Timer</span>' : '<span class="badge badge-purple">Member</span>'}</td>
      <td>
        <button class="btn btn-sm btn-outline" onclick="viewMemberCard('${m.id}')">ID Card</button>
        <button class="btn btn-sm btn-danger" onclick="deleteMember('${m.id}')">Delete</button>
      </td>
    </tr>`
    )
    .join("");
}

async function deleteMember(id) {
  if (!confirm("Delete this member?")) return;
  try {
    await del(`/members/${id}`);
    toast("Member deleted", "success");
    initMembers();
  } catch (e) {
    toast(e.message, "error");
  }
}

async function viewMemberCard(id) {
  const m = allMembers.find((x) => x.id === id);
  if (!m) return;
  document.getElementById("qr-card-content").innerHTML = `
    <div class="qr-card">
      <div class="org">GLIM Ministry</div>
      <div class="name">${m.firstName} ${m.surname}</div>
      <div class="assembly">${m.assembly || "Member"}</div>
      <img src="${m.qrDataUrl}" alt="QR Code" />
      <div class="glim-id">${m.glimId}</div>
    </div>
    <div style="display:flex;gap:10px;margin-top:16px;justify-content:center;flex-wrap:wrap;">
      <button class="btn btn-primary" onclick="downloadQR('${m.glimId}', '${m.firstName} ${m.surname}')">Download</button>
      <button class="btn btn-outline" onclick="printQR()">Print</button>
      ${navigator.share ? `<button class="btn btn-cyan" onclick="shareQR('${m.glimId}')">Share</button>` : ""}
    </div>`;
  openModal("modal-qr-card");
}

function downloadQR(glimId, name) {
  const img = document.querySelector("#qr-card-content img");
  const a = document.createElement("a");
  a.href = img.src;
  a.download = `GLIM-ID-${glimId}.png`;
  a.click();
}

function printQR() {
  const content = document.getElementById("qr-card-content").innerHTML;
  const win = window.open("", "_blank");
  win.document.write(`<html><body style="display:flex;justify-content:center;align-items:center;min-height:100vh;">${content}</body></html>`);
  win.print();
  win.close();
}

async function shareQR(glimId) {
  const img = document.querySelector("#qr-card-content img");
  const blob = await (await fetch(img.src)).blob();
  const file = new File([blob], `${glimId}.png`, { type: "image/png" });
  await navigator.share({ title: "GLIM ID Card", files: [file] });
}

// Member registration form
async function submitMemberForm() {
  const form = document.getElementById("member-form");
  const fd = new FormData(form);
  const body = {
    firstName: fd.get("firstName"),
    surname: fd.get("surname"),
    assembly: fd.get("assembly"),
    contact: fd.get("contact"),
    gender: fd.get("gender"),
    dob: fd.get("dob"),
    isFirstTimeVisitor: document.getElementById("firstTimeToggle").checked,
  };

  const btn = document.getElementById("member-submit-btn");
  btn.disabled = true;
  btn.textContent = "Saving…";

  try {
    await post("/members", body);
    toast("Member registered!", "success");
    form.reset();
    document.getElementById("firstTimeToggle").checked = false;
    closeModal("modal-add-member");
    initMembers();
  } catch (e) {
    toast(e.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Register Member";
  }
}

// ── PAGE: Events ─────────────────────────────────────────
async function initEvents() {
  try {
    const events = await get("/events");
    const tbody = document.getElementById("events-tbody");
    if (!events.length) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><p>No events yet.</p></div></td></tr>`;
      return;
    }
    tbody.innerHTML = events
      .map(
        (e) => `
      <tr>
        <td><strong>${e.name}</strong></td>
        <td>${e.date}</td>
        <td>${e.description || "—"}</td>
        <td>${e.isActive ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-warn">Inactive</span>'}</td>
        <td>
          ${!e.isActive ? `<button class="btn btn-sm btn-cyan" onclick="activateEvent('${e.id}')">Set Active</button>` : ""}
          <button class="btn btn-sm btn-outline" onclick="viewEventQR('${e.id}')">QR</button>
          <button class="btn btn-sm btn-danger" onclick="deleteEvent('${e.id}')">Delete</button>
        </td>
      </tr>`
      )
      .join("");
  } catch (err) {
    toast("Failed to load events", "error");
  }
}

async function activateEvent(id) {
  try {
    await patch(`/events/${id}/activate`);
    toast("Session activated!", "success");
    await loadActiveEvent();
    initEvents();
  } catch (e) {
    toast(e.message, "error");
  }
}

async function deleteEvent(id) {
  if (!confirm("Delete this event?")) return;
  try {
    await del(`/events/${id}`);
    toast("Event deleted", "success");
    await loadActiveEvent();
    initEvents();
  } catch (e) {
    toast(e.message, "error");
  }
}

let allEvents = [];

async function viewEventQR(id) {
  const events = await get("/events");
  const ev = events.find((e) => e.id === id);
  if (!ev) return;
  document.getElementById("event-qr-content").innerHTML = `
    <div style="text-align:center;">
      <h4 style="margin-bottom:8px">${ev.name}</h4>
      <p style="font-size:12px;color:var(--text-muted);margin-bottom:16px">Scan to self check-in</p>
      <img src="${ev.qrDataUrl}" style="width:220px;height:220px;border-radius:8px" />
      <p style="font-size:11px;margin-top:10px;color:var(--text-muted)">${ev.date}</p>
    </div>`;
  openModal("modal-event-qr");
}

async function submitEventForm() {
  const fd = new FormData(document.getElementById("event-form"));
  const btn = document.getElementById("event-submit-btn");
  btn.disabled = true; btn.textContent = "Saving…";
  try {
    await post("/events", { name: fd.get("name"), date: fd.get("date"), description: fd.get("description") });
    toast("Event created!", "success");
    document.getElementById("event-form").reset();
    closeModal("modal-add-event");
    initEvents();
  } catch (e) {
    toast(e.message, "error");
  } finally {
    btn.disabled = false; btn.textContent = "Create Event";
  }
}

// ── PAGE: Attendance ─────────────────────────────────────
async function initAttendance() {
  if (!state.activeEvent) {
    document.getElementById("attendance-content").innerHTML = `
      <div class="empty-state">
        <p>No active session. Go to <strong>Events</strong> and set one active.</p>
      </div>`;
    return;
  }

  document.getElementById("att-event-name").textContent = state.activeEvent.name;

  try {
    const records = await get(`/attendance?eventId=${state.activeEvent.id}`);
    renderAttendanceTable(records);
    document.getElementById("att-count").textContent = records.length;
    document.getElementById("att-first").textContent = records.filter((r) => r.isFirstTimeVisitor).length;
  } catch (e) {
    toast("Failed to load attendance", "error");
  }
}

function renderAttendanceTable(records) {
  const tbody = document.getElementById("attendance-tbody");
  if (!records.length) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><p>No attendees marked yet.</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = records
    .map(
      (r) => `
    <tr>
      <td><strong>${r.memberName}</strong></td>
      <td>${r.glimId}</td>
      <td>${r.memberAssembly || "—"}</td>
      <td>${r.isFirstTimeVisitor ? '<span class="badge badge-cyan">First Timer</span>' : '<span class="badge badge-purple">Member</span>'}</td>
      <td><span class="badge badge-success">${r.method === "qr" ? "QR Scan" : "Manual"}</span></td>
    </tr>`
    )
    .join("");
}

// Member search for manual attendance
async function searchMembersForAttendance(query) {
  if (!query) { document.getElementById("member-search-results").innerHTML = ""; return; }
  try {
    const members = await get(`/members?search=${encodeURIComponent(query)}`);
    const el = document.getElementById("member-search-results");
    if (!members.length) { el.innerHTML = `<p style="font-size:13px;color:var(--text-muted);padding:8px">No members found</p>`; return; }
    el.innerHTML = members.map((m) => `
      <div class="search-result-item" onclick="markPresent('${m.id}')">
        <strong>${m.firstName} ${m.surname}</strong>
        <span>${m.glimId} · ${m.assembly || "—"}</span>
      </div>`).join("");
  } catch (e) {}
}

async function markPresent(memberId) {
  if (!state.activeEvent) { toast("No active session", "error"); return; }
  try {
    await post("/attendance", { memberId, eventId: state.activeEvent.id, method: "manual" });
    toast("Marked present!", "success");
    document.getElementById("att-search-input").value = "";
    document.getElementById("member-search-results").innerHTML = "";
    initAttendance();
  } catch (e) {
    if (e.message.includes("Already")) toast("Already marked present", "warn");
    else toast(e.message, "error");
  }
}

// ── PAGE: Scanner ────────────────────────────────────────
let html5Scanner = null;

async function initScanner() {
  if (html5Scanner) {
    try { await html5Scanner.stop(); } catch(e) {}
    html5Scanner = null;
  }

  if (!state.activeEvent) {
    document.getElementById("scanner-status").textContent = "No active session. Set one in Events first.";
    return;
  }

  document.getElementById("scanner-event").textContent = state.activeEvent.name;
  document.getElementById("scanner-status").textContent = "Point camera at a member QR code";

  html5Scanner = new Html5Qrcode("qr-reader");
  try {
    await html5Scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      async (text) => {
        await html5Scanner.pause();
        await handleQRScan(text);
        setTimeout(() => html5Scanner?.resume(), 2500);
      },
      () => {}
    );
  } catch (e) {
    document.getElementById("scanner-status").textContent = "Camera access denied. Please allow camera permissions.";
  }
}

async function handleQRScan(text) {
  const el = document.getElementById("scanner-status");

  // Event self check-in QR
  if (text.startsWith("EVENT:")) {
    el.textContent = "✓ Session QR scanned. Check-in session confirmed.";
    toast("Session QR scanned", "success");
    return;
  }

  // Member QR: text is the glimId
  try {
    const members = await get(`/members?search=${encodeURIComponent(text)}`);
    const member = members.find((m) => m.glimId === text);
    if (!member) { el.textContent = "❌ Member not found: " + text; toast("Member not found", "error"); return; }

    await post("/attendance", { memberId: member.id, eventId: state.activeEvent.id, method: "qr" });
    el.textContent = `✓ ${member.firstName} ${member.surname} checked in!`;
    toast(`${member.firstName} ${member.surname} checked in!`, "success");
  } catch (e) {
    if (e.message.includes("Already")) { el.textContent = "⚠ Already checked in"; toast("Already checked in", "warn"); }
    else { el.textContent = "Error: " + e.message; toast(e.message, "error"); }
  }
}

// ── PAGE: Reports ────────────────────────────────────────
async function initReports() {
  try {
    const [events, analytics] = await Promise.all([get("/events"), get("/reports/analytics")]);

    // Populate event selector
    const sel = document.getElementById("report-event-select");
    sel.innerHTML = `<option value="">Select an event…</option>` +
      events.map((e) => `<option value="${e.id}">${e.name} (${e.date})</option>`).join("");

    renderAnalyticsChart(analytics);
  } catch (e) {
    toast("Failed to load reports", "error");
  }
}

function renderAnalyticsChart(analytics) {
  const canvas = document.getElementById("analytics-chart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (window._analyticsChart) window._analyticsChart.destroy();

  window._analyticsChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: analytics.map((a) => a.eventName),
      datasets: [
        {
          label: "Total Attendance",
          data: analytics.map((a) => a.total),
          borderColor: "#4B0082",
          backgroundColor: "rgba(75,0,130,0.08)",
          tension: 0.4,
          fill: true,
          pointBackgroundColor: "#4B0082",
        },
        {
          label: "First-Time Visitors",
          data: analytics.map((a) => a.firstTime),
          borderColor: "#00BCD4",
          backgroundColor: "rgba(0,188,212,0.08)",
          tension: 0.4,
          fill: true,
          pointBackgroundColor: "#00BCD4",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "top" } },
      scales: { y: { beginAtZero: true } },
    },
  });
}

async function generateReport() {
  const eventId = document.getElementById("report-event-select").value;
  if (!eventId) { toast("Select an event first", "warn"); return; }

  try {
    const data = await get(`/reports/event/${eventId}`);
    document.getElementById("report-preview").innerHTML = `
      <div style="padding:16px">
        <h3 style="color:var(--primary);margin-bottom:4px">${data.event.name}</h3>
        <p style="font-size:12px;color:var(--text-muted);margin-bottom:16px">${data.event.date}</p>
        <div class="stats-grid" style="margin-bottom:16px">
          <div class="stat-card"><div class="value">${data.totalAttendance}</div><div class="label">Total</div></div>
          <div class="stat-card"><div class="value">${data.firstTimeVisitors}</div><div class="label">First-Timers</div></div>
        </div>
        <table>
          <thead><tr><th>#</th><th>Name</th><th>GLIM ID</th><th>Assembly</th><th>Type</th><th>Method</th></tr></thead>
          <tbody>${data.attendees.map((a, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${a.memberName}</td>
              <td>${a.glimId}</td>
              <td>${a.memberAssembly || "—"}</td>
              <td>${a.isFirstTimeVisitor ? "First Timer" : "Member"}</td>
              <td>${a.method}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>`;

    document.getElementById("report-export-btns").style.display = "flex";
    window._reportData = data;
  } catch (e) {
    toast("Failed to load report", "error");
  }
}

function exportExcel() {
  const data = window._reportData;
  if (!data) return;
  const rows = [
    ["Name", "GLIM ID", "Assembly", "Type", "Method", "Time"],
    ...data.attendees.map((a) => [a.memberName, a.glimId, a.memberAssembly, a.isFirstTimeVisitor ? "First Timer" : "Member", a.method, a.timestamp]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Attendance");
  XLSX.writeFile(wb, `GLIM-${data.event.name}-${data.event.date}.xlsx`);
}

async function exportPDF() {
  const data = window._reportData;
  if (!data) return;
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF();

  pdf.setFontSize(18);
  pdf.setTextColor(75, 0, 130);
  pdf.text("GLIM Attendance Report", 14, 20);

  pdf.setFontSize(12);
  pdf.setTextColor(0, 0, 0);
  pdf.text(`Event: ${data.event.name}`, 14, 32);
  pdf.text(`Date: ${data.event.date}`, 14, 40);
  pdf.text(`Total Attendance: ${data.totalAttendance}`, 14, 48);
  pdf.text(`First-Time Visitors: ${data.firstTimeVisitors}`, 14, 56);

  const rows = data.attendees.map((a, i) => [i + 1, a.memberName, a.glimId, a.memberAssembly || "—", a.isFirstTimeVisitor ? "First Timer" : "Member"]);

  pdf.autoTable({
    startY: 66,
    head: [["#", "Name", "GLIM ID", "Assembly", "Type"]],
    body: rows,
    headStyles: { fillColor: [75, 0, 130] },
    alternateRowStyles: { fillColor: [248, 244, 255] },
  });

  pdf.save(`GLIM-${data.event.name}-${data.event.date}.pdf`);
}

async function shareReport() {
  const data = window._reportData;
  if (!data || !navigator.share) { toast("Share not supported on this browser", "warn"); return; }
  await navigator.share({
    title: `GLIM Report: ${data.event.name}`,
    text: `Attendance: ${data.totalAttendance} | First-Timers: ${data.firstTimeVisitors}`,
  });
}

// ── Page init map ────────────────────────────────────────
const pageInit = {
  dashboard: initDashboard,
  members: initMembers,
  events: initEvents,
  attendance: initAttendance,
  scanner: initScanner,
  reports: initReports,
};

// ── Bootstrap ────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  await loadActiveEvent();
  navigate("dashboard");

  // Nav clicks
  document.querySelectorAll(".nav-item[data-page]").forEach((el) => {
    el.addEventListener("click", () => navigate(el.dataset.page));
  });

  // Member search debounce
  let searchTimer;
  document.getElementById("att-search-input")?.addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => searchMembersForAttendance(e.target.value.trim()), 300);
  });

  document.getElementById("members-search-input")?.addEventListener("input", (e) => {
    const q = e.target.value.toLowerCase();
    const filtered = allMembers.filter(
      (m) => `${m.firstName} ${m.surname}`.toLowerCase().includes(q) || m.glimId.toLowerCase().includes(q)
    );
    renderMembers(filtered);
  });
});

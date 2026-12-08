const $ = id => document.getElementById(id);
let authMode = "login";
let currentUser = null;

function setView(loggedIn) {
  $("authView").classList.toggle("hidden", loggedIn);
  $("appView").classList.toggle("hidden", !loggedIn);
  $("logoutBtn").classList.toggle("hidden", !loggedIn);
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
async function api(url, options = {}) {
  const res = await fetch(url, { credentials: "same-origin", ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
function refreshDashboard(data) {
  if (!data) return;
  currentUser = data.user || currentUser;
  if (currentUser) $("userLabel").textContent = currentUser.username.toUpperCase();
  $("aiStatus").textContent = data.aiConfigured ? "READY" : "NOT CONFIGURED";
  $("engineStatus").textContent = data.aiConfigured ? "CONNECTED" : "OFFLINE";
  $("engineStatus").className = data.aiConfigured ? "green" : "";
  $("countAnalyzed").textContent = data.stats?.analyzed ?? 0;
  const list = $("activityList");
  const recent = data.stats?.recent || [];
  list.innerHTML = recent.length ? recent.map(x => `<div class="activity-item"><span>${escapeHtml(x.platform)} · ${escapeHtml(x.created_at)}</span><span>${escapeHtml(x.status.toUpperCase())}</span></div>`).join("") : '<div class="activity-empty">No activity recorded yet.</div>';
}
async function checkSession() {
  try {
    const data = await api("/api/status");
    if (data.user) { setView(true); refreshDashboard(data); }
    else setView(false);
  } catch { setView(false); }
}
document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  tab.classList.add("active");
  authMode = tab.dataset.mode;
  $("authSubmit").innerHTML = authMode === "login" ? 'ACCESS DASHBOARD <span>↗</span>' : 'CREATE SECURE ACCOUNT <span>↗</span>';
  $("password").autocomplete = authMode === "login" ? "current-password" : "new-password";
  $("authError").textContent = "";
}));
$("authForm").addEventListener("submit", async e => {
  e.preventDefault(); $("authError").textContent = "";
  const btn = $("authSubmit"); btn.disabled = true; btn.textContent = "AUTHENTICATING...";
  try {
    const data = await api(`/api/${authMode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: $("username").value, password: $("password").value }) });
    currentUser = data.user; setView(true); const status = await api("/api/status"); refreshDashboard(status);
  } catch (err) { $("authError").textContent = err.message; }
  finally { btn.disabled = false; btn.innerHTML = authMode === "login" ? 'ACCESS DASHBOARD <span>↗</span>' : 'CREATE SECURE ACCOUNT <span>↗</span>'; }
});
$("logoutBtn").addEventListener("click", async () => { try { await api("/api/logout", { method: "POST" }); } finally { currentUser = null; setView(false); } });
function handleImageChoice(source, other) {
  source.addEventListener("change", () => {
    const file = source.files[0];
    if (file) other.value = "";
    $("fileName").textContent = file?.name || $("imageInput").files[0]?.name || $("cameraInput").files[0]?.name || "No image selected";
  });
}
handleImageChoice($("imageInput"), $("cameraInput"));
handleImageChoice($("cameraInput"), $("imageInput"));
$("solveBtn").addEventListener("click", async () => {
  $("solveError").textContent = "";
  const file = $("cameraInput").files[0] || $("imageInput").files[0];
  if (!$("question").value.trim() && !file) { $("solveError").textContent = "Paste a question or upload a screenshot first."; return; }
  const form = new FormData();
  form.append("platform", $("platform").value);
  form.append("language", $("language").value);
  form.append("question", $("question").value);
  if (file) form.append("image", file);
  $("solveBtn").disabled = true; $("processingStatus").textContent = "PROCESSING";
  $("emptyState").classList.add("hidden"); $("answer").classList.add("hidden"); $("loader").classList.remove("hidden"); $("outputTag").textContent = "AI PROCESSING";
  try {
    const data = await api("/api/solve", { method: "POST", body: form });
    $("answer").textContent = data.answer; $("answer").classList.remove("hidden"); $("outputTag").textContent = "ANALYSIS COMPLETE";
  } catch (err) {
    $("solveError").textContent = err.message; $("outputTag").textContent = "REQUEST FAILED"; $("emptyState").classList.remove("hidden");
  } finally {
    $("loader").classList.add("hidden"); $("solveBtn").disabled = false; $("processingStatus").textContent = "IDLE";
    try { refreshDashboard(await api("/api/status")); } catch {}
  }
});

// Decorative matrix background only; it does not represent AI processing.
const canvas = $("matrix"), ctx = canvas.getContext("2d");
let drops = [];
function resizeMatrix() { canvas.width = innerWidth; canvas.height = innerHeight; drops = Array(Math.ceil(canvas.width / 18)).fill(1); }
function drawMatrix() {
  ctx.fillStyle = "rgba(5,9,13,0.08)"; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = "#28f59a"; ctx.font = "13px monospace";
  drops.forEach((y,i) => { ctx.fillText(Math.random() > .5 ? "1" : "0", i*18, y*18); if (y*18 > canvas.height && Math.random() > .975) drops[i] = 0; drops[i]++; });
  requestAnimationFrame(drawMatrix);
}
addEventListener("resize", resizeMatrix); resizeMatrix(); drawMatrix();
checkSession();

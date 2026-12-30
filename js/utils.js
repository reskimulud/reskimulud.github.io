export const byId = (id) => document.getElementById(id);

export function usesCommandKey(nav = typeof navigator === "undefined" ? null : navigator) {
  const platform = nav?.userAgentData?.platform || nav?.platform || nav?.userAgent || "";
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function searchShortcutHint(nav) {
  return usesCommandKey(nav) ? "⌘ K" : "Ctrl + Space";
}

const VALID_THEMES = new Set(["midnight", "tokyo", "catppuccin", "amber"]);

export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeUrl(raw) {
  try {
    const parsed = new URL(String(raw || "").trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    // Fallback below
  }
  return "#";
}

export function formatDate(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

let toastTimer = null;
export function showToast(message) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 2600);
}

export function applyTheme(theme) {
  const chosen = VALID_THEMES.has(theme) ? theme : "midnight";
  document.documentElement.setAttribute("data-theme", chosen);
  byId("theme-select").value = chosen;
  try {
    localStorage.setItem("gado-theme", chosen);
  } catch {
    // Ignore storage restriction
  }
}

export function setupModal(modal, closeBtn, onClose) {
  const open = () => modal.classList.remove("hidden");
  const close = () => {
    modal.classList.add("hidden");
    if (onClose) onClose();
  };
  closeBtn.addEventListener("click", close);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) close();
  });
  return { open, close };
}

let sharedAudioCtx = null;
export function getAudioCtx() {
  if (!sharedAudioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playChime() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + i * 0.14);
    gain.gain.setValueAtTime(0.0001, now + i * 0.14);
    gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.55);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + i * 0.14);
    osc.stop(now + i * 0.14 + 0.6);
  });
}

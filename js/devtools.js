import { byId, showToast, setupModal } from "./utils.js";

export function encodeBase64(text) {
  const bytes = new TextEncoder().encode(String(text));
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

export function decodeBase64(value) {
  const binary = atob(String(value).trim());
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function parseUnixInput(raw) {
  const s = String(raw ?? "").trim();
  if (!/^-?\d{1,16}$/.test(s)) return null;
  const n = Number(s);
  const ms = s.replace("-", "").length >= 12 ? n : n * 1000;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function wibInputToMs(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    String(value || "").trim()
  );
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) - 7 * 3600000;
}

export function formatWib(ms, withSeconds = true) {
  const w = new Date(ms + 7 * 3600000);
  const pad = (v) => String(v).padStart(2, "0");
  const base = `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())} ${pad(
    w.getUTCHours()
  )}:${pad(w.getUTCMinutes())}`;
  return withSeconds ? `${base}:${pad(w.getUTCSeconds())} WIB` : `${base} WIB`;
}

export function generateUuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function setupDevToolbox() {
  const modal = byId("devtool-modal");
  const { open, close } = setupModal(modal, byId("devtool-close"));
  const tabBtns = modal.querySelectorAll(".tool-tab-btn");
  const panes = modal.querySelectorAll(".tool-pane");

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      panes.forEach((pane) => pane.classList.toggle("hidden", pane.dataset.pane !== btn.dataset.tool));
    });
  });

  const copyOut = async (el) => {
    try {
      await navigator.clipboard.writeText(el.textContent);
      showToast("Copied to clipboard!");
    } catch {
      showToast("Copy failed.");
    }
  };

  // Timestamp
  const tsInput = byId("ts-input");
  const tsOut = byId("ts-out");
  const renderTs = () => {
    const raw = tsInput.value.trim();
    if (!raw) {
      tsOut.textContent = "Enter a Unix timestamp or press Now.";
      return;
    }
    const date = parseUnixInput(raw);
    if (!date) {
      tsOut.textContent = "Not a valid Unix timestamp.";
      return;
    }
    tsOut.textContent = `WIB : ${formatWib(date.getTime())}\nUTC : ${date.toISOString()}`;
  };
  tsInput.addEventListener("input", renderTs);
  byId("ts-now-btn").addEventListener("click", () => {
    tsInput.value = String(Math.floor(Date.now() / 1000));
    renderTs();
  });

  const wibInput = byId("ts-wib-input");
  const wibOut = byId("ts-wib-out");
  byId("ts-convert-btn").addEventListener("click", () => {
    const ms = wibInputToMs(wibInput.value);
    if (Number.isNaN(ms)) {
      wibOut.textContent = "Pick a WIB date & time first.";
      return;
    }
    wibOut.textContent = `Seconds: ${Math.floor(ms / 1000)}\nMillis : ${ms}`;
  });
  renderTs();

  // Base64 / URL codec
  const codecInput = byId("codec-input");
  const codecOut = byId("codec-out");
  const runCodec = (kind) => {
    const value = codecInput.value;
    try {
      if (kind === "b64-enc") codecOut.textContent = encodeBase64(value);
      else if (kind === "b64-dec") codecOut.textContent = decodeBase64(value);
      else if (kind === "url-enc") codecOut.textContent = encodeURIComponent(value);
      else codecOut.textContent = decodeURIComponent(value);
    } catch {
      codecOut.textContent = "Invalid input for that conversion.";
    }
  };
  modal.querySelectorAll("[data-codec]").forEach((btn) => {
    btn.addEventListener("click", () => runCodec(btn.dataset.codec));
  });
  byId("codec-copy-btn").addEventListener("click", () => copyOut(codecOut));

  // UUID
  const uuidOut = byId("uuid-out");
  byId("uuid-gen-btn").addEventListener("click", () => {
    uuidOut.textContent = generateUuid();
  });
  byId("uuid-copy-btn").addEventListener("click", () => copyOut(uuidOut));
  uuidOut.textContent = generateUuid();

  return {
    open: () => {
      open();
      setTimeout(() => tsInput.focus(), 30);
    },
    close,
  };
}

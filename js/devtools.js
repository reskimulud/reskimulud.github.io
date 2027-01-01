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

export function formatJson(text, minify = false) {
  const value = JSON.parse(String(text));
  return minify ? JSON.stringify(value) : JSON.stringify(value, null, 2);
}

function decodeBase64Url(segment) {
  const b64 = String(segment).replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  return decodeBase64(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
}

export function decodeJwt(token) {
  const parts = String(token ?? "").trim().split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1]) throw new Error("Not a JWT");
  return {
    header: JSON.parse(decodeBase64Url(parts[0])),
    payload: JSON.parse(decodeBase64Url(parts[1])),
  };
}

export function parseIsoDate(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const ms = Date.parse(s);
  return Number.isNaN(ms) ? null : new Date(ms);
}

export async function sha256Hex(text) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text)));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const clampColor = (n) => Math.min(255, Math.max(0, Math.round(n)));

export function rgbToHex({ r, g, b }) {
  return `#${[r, g, b].map((v) => clampColor(v).toString(16).padStart(2, "0")).join("")}`;
}

export function hslToRgb({ h, s, l }) {
  const hh = (((h % 360) + 360) % 360) / 360;
  const ss = Math.min(100, Math.max(0, s)) / 100;
  const ll = Math.min(100, Math.max(0, l)) / 100;
  if (ss === 0) {
    const v = clampColor(ll * 255);
    return { r: v, g: v, b: v };
  }
  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
  const p = 2 * ll - q;
  const hue = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return {
    r: clampColor(hue(hh + 1 / 3) * 255),
    g: clampColor(hue(hh) * 255),
    b: clampColor(hue(hh - 1 / 3) * 255),
  };
}

export function rgbToHsl({ r, g, b }) {
  const rn = clampColor(r) / 255;
  const gn = clampColor(g) / 255;
  const bn = clampColor(b) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return { h: Math.round(h) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function parseColor(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s) || /^([0-9a-f]{6})$/.exec(s);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = [...h].map((c) => c + c).join("");
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/.exec(s);
  if (rgb) {
    const vals = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    if (vals.some((v) => v > 255)) return null;
    return { r: vals[0], g: vals[1], b: vals[2] };
  }
  const hsl = /^hsla?\(\s*(-?\d+(?:\.\d+)?)(?:deg)?\s*[, ]\s*(\d+(?:\.\d+)?)%\s*[, ]\s*(\d+(?:\.\d+)?)%\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/.exec(s);
  if (hsl) return hslToRgb({ h: Number(hsl[1]), s: Number(hsl[2]), l: Number(hsl[3]) });
  return null;
}

function relativeLuminance({ r, g, b }) {
  const [rn, gn, bn] = [r, g, b].map((v) => {
    const c = clampColor(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rn + 0.7152 * gn + 0.0722 * bn;
}

export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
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

  // JSON
  const jsonInput = byId("json-input");
  const jsonOut = byId("json-out");
  modal.querySelectorAll("[data-json]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!jsonInput.value.trim()) {
        jsonOut.textContent = "Paste some JSON first.";
        return;
      }
      try {
        jsonOut.textContent = formatJson(jsonInput.value, btn.dataset.json === "minify");
      } catch (err) {
        jsonOut.textContent = `Invalid JSON: ${err.message}`;
      }
    });
  });
  byId("json-copy-btn").addEventListener("click", () => copyOut(jsonOut));

  // JWT
  const jwtInput = byId("jwt-input");
  const jwtOut = byId("jwt-out");
  byId("jwt-decode-btn").addEventListener("click", () => {
    if (!jwtInput.value.trim()) {
      jwtOut.textContent = "Paste a JWT first.";
      return;
    }
    try {
      const { header, payload } = decodeJwt(jwtInput.value);
      const lines = [
        "Header:",
        JSON.stringify(header, null, 2),
        "",
        "Payload:",
        JSON.stringify(payload, null, 2),
      ];
      if (typeof payload.exp === "number") {
        const ms = payload.exp * 1000;
        lines.push("", `Exp : ${formatWib(ms)}${ms < Date.now() ? " (expired)" : ""}`);
      }
      lines.push("", "Signature not verified.");
      jwtOut.textContent = lines.join("\n");
    } catch (err) {
      jwtOut.textContent = `Invalid JWT: ${err.message}`;
    }
  });
  byId("jwt-copy-btn").addEventListener("click", () => copyOut(jwtOut));

  // ISO time
  const isoInput = byId("iso-input");
  const isoOut = byId("iso-out");
  const renderIso = () => {
    if (!isoInput.value.trim()) {
      isoOut.textContent = "Enter an ISO date or press Now.";
      return;
    }
    const date = parseIsoDate(isoInput.value);
    if (!date) {
      isoOut.textContent = "Not a valid date string.";
      return;
    }
    const ms = date.getTime();
    isoOut.textContent = [
      `UTC    : ${date.toISOString()}`,
      `WIB    : ${formatWib(ms)}`,
      `Seconds: ${Math.floor(ms / 1000)}`,
      `Millis : ${ms}`,
    ].join("\n");
  };
  isoInput.addEventListener("input", renderIso);
  byId("iso-now-btn").addEventListener("click", () => {
    isoInput.value = new Date().toISOString();
    renderIso();
  });
  renderIso();

  // SHA-256
  const hashInput = byId("hash-input");
  const hashOut = byId("hash-out");
  const renderHash = async () => {
    const value = hashInput.value;
    if (!value) {
      hashOut.textContent = "Type text to hash.";
      return;
    }
    try {
      const hex = await sha256Hex(value);
      if (hashInput.value === value) hashOut.textContent = hex;
    } catch {
      hashOut.textContent = "Hashing is not supported in this browser.";
    }
  };
  hashInput.addEventListener("input", renderHash);
  byId("hash-copy-btn").addEventListener("click", () => copyOut(hashOut));
  renderHash();

  // Color converter
  const colorInput = byId("color-input");
  const colorPicker = byId("color-picker");
  const colorSwatch = byId("color-swatch");
  const colorOut = byId("color-out");
  let currentHex = "";
  const renderColor = () => {
    const rgb = parseColor(colorInput.value);
    if (!rgb) {
      currentHex = "";
      colorSwatch.style.background = "transparent";
      colorOut.textContent = colorInput.value.trim()
        ? "Not a valid HEX, RGB, or HSL color."
        : "Enter a color to convert.";
      return;
    }
    currentHex = rgbToHex(rgb);
    const hsl = rgbToHsl(rgb);
    colorSwatch.style.background = currentHex;
    colorPicker.value = currentHex;
    const white = contrastRatio(rgb, { r: 255, g: 255, b: 255 });
    const black = contrastRatio(rgb, { r: 0, g: 0, b: 0 });
    colorOut.textContent = [
      `HEX: ${currentHex}`,
      `RGB: rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
      `HSL: hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
      `Contrast: ${white}:1 vs white · ${black}:1 vs black`,
    ].join("\n");
  };
  colorInput.addEventListener("input", renderColor);
  colorPicker.addEventListener("input", () => {
    colorInput.value = colorPicker.value;
    renderColor();
  });
  byId("color-copy-btn").addEventListener("click", async () => {
    if (!currentHex) {
      showToast("Enter a valid color first.");
      return;
    }
    try {
      await navigator.clipboard.writeText(currentHex);
      showToast(`Copied ${currentHex}`);
    } catch {
      showToast("Copy failed.");
    }
  });
  colorInput.value = "#38bdf8";
  renderColor();

  return {
    open: () => {
      open();
      setTimeout(() => tsInput.focus(), 30);
    },
    close,
  };
}

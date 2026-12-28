import { byId, showToast, setupModal } from "./utils.js";

const SIZE = 16;
const STORAGE_KEY = "gado-pixel-pad";
const COLORS = ["#f3f4f6", "#38bdf8", "#a78bfa", "#34d399", "#fbbf24", "#fb7185", "#f97316", "#64748b"];
const BG = "#07090d";
const GRID = "rgba(255, 255, 255, 0.06)";

export function setupSketchpad() {
  const modal = byId("sketch-modal");
  const { open, close } = setupModal(modal, byId("sketch-close"));
  const canvas = byId("sketch-canvas");
  const ctx = canvas.getContext("2d");
  const paletteEl = byId("sketch-palette");
  const eraseBtn = byId("sketch-erase-btn");

  let cells = Array(SIZE * SIZE).fill("");
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(saved) && saved.length === SIZE * SIZE) {
      cells = saved.map((c) => (COLORS.includes(c) ? c : ""));
    }
  } catch {
    // ignore corrupt storage
  }

  let color = COLORS[1];
  let erasing = false;
  let drawing = false;
  let lastX = -1;
  let lastY = -1;

  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cells));
    } catch {
      // ignore storage restriction
    }
  };

  const draw = () => {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const cell = canvas.width / SIZE;
    cells.forEach((c, i) => {
      if (!c) return;
      ctx.fillStyle = c;
      ctx.fillRect((i % SIZE) * cell, Math.floor(i / SIZE) * cell, cell, cell);
    });
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let i = 1; i < SIZE; i += 1) {
      const p = i * cell;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(canvas.width, p);
      ctx.stroke();
    }
  };

  const selectSwatch = (btn) => {
    paletteEl.querySelectorAll(".sketch-swatch").forEach((b) => b.classList.toggle("active", b === btn));
  };

  COLORS.forEach((c, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sketch-swatch" + (idx === 1 ? " active" : "");
    btn.style.backgroundColor = c;
    btn.setAttribute("aria-label", `Color ${c}`);
    btn.addEventListener("click", () => {
      color = c;
      erasing = false;
      eraseBtn.classList.remove("active");
      eraseBtn.setAttribute("aria-pressed", "false");
      selectSwatch(btn);
    });
    paletteEl.appendChild(btn);
  });

  eraseBtn.addEventListener("click", () => {
    erasing = !erasing;
    eraseBtn.classList.toggle("active", erasing);
    eraseBtn.setAttribute("aria-pressed", String(erasing));
    if (erasing) {
      paletteEl.querySelectorAll(".sketch-swatch").forEach((b) => b.classList.remove("active"));
    } else {
      selectSwatch(paletteEl.children[COLORS.indexOf(color)]);
    }
  });

  const paintCell = (x, y) => {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const idx = y * SIZE + x;
    const next = erasing ? "" : color;
    if (cells[idx] === next) return;
    cells[idx] = next;
    draw();
  };

  const paint = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const x = Math.floor(((clientX - rect.left) / rect.width) * SIZE);
    const y = Math.floor(((clientY - rect.top) / rect.height) * SIZE);
    if (lastX < 0 || lastY < 0) {
      paintCell(x, y);
    } else {
      // Bresenham line so fast strokes don't leave gaps
      let x0 = lastX;
      let y0 = lastY;
      const dx = Math.abs(x - x0);
      const dy = Math.abs(y - y0);
      const sx = x0 < x ? 1 : -1;
      const sy = y0 < y ? 1 : -1;
      let err = dx - dy;
      while (true) {
        paintCell(x0, y0);
        if (x0 === x && y0 === y) break;
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x0 += sx;
        }
        if (e2 < dx) {
          err += dx;
          y0 += sy;
        }
      }
    }
    lastX = x;
    lastY = y;
  };

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    drawing = true;
    lastX = -1;
    lastY = -1;
    canvas.setPointerCapture?.(e.pointerId);
    paint(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drawing) paint(e.clientX, e.clientY);
  });
  const stopDrawing = () => {
    if (!drawing) return;
    drawing = false;
    lastX = -1;
    lastY = -1;
    save();
  };
  canvas.addEventListener("pointerup", stopDrawing);
  canvas.addEventListener("pointercancel", stopDrawing);

  byId("sketch-clear-btn").addEventListener("click", () => {
    cells = Array(SIZE * SIZE).fill("");
    draw();
    save();
  });

  byId("sketch-save-btn").addEventListener("click", () => {
    const out = document.createElement("canvas");
    out.width = SIZE * 16;
    out.height = SIZE * 16;
    const octx = out.getContext("2d");
    const cell = out.width / SIZE;
    cells.forEach((c, i) => {
      if (!c) return;
      octx.fillStyle = c;
      octx.fillRect((i % SIZE) * cell, Math.floor(i / SIZE) * cell, cell, cell);
    });
    out.toBlob((blob) => {
      if (!blob) {
        showToast("Could not export PNG.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pixel-pad.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  });

  draw();

  return {
    open: () => {
      open();
      draw();
    },
    close,
  };
}

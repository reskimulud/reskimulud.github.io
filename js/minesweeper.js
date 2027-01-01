import { byId, setupModal } from "./utils.js";

export const MINES_ROWS = 9;
export const MINES_COLS = 9;
export const MINES_COUNT = 10;
const STORAGE_KEY = "gado-mines-best";

export function createMinesweeper(rows = MINES_ROWS, cols = MINES_COLS, mines = MINES_COUNT) {
  return {
    rows,
    cols,
    mineCount: mines,
    cells: Array.from({ length: rows * cols }, () => ({
      mine: false,
      adjacent: 0,
      revealed: false,
      flagged: false,
    })),
    status: "ready",
    flags: 0,
    revealedSafe: 0,
  };
}

function neighborIndexes(rows, cols, index) {
  const x = index % cols;
  const y = Math.floor(index / cols);
  const out = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) out.push(ny * cols + nx);
    }
  }
  return out;
}

function placeMines(game, safeIndex, rng) {
  const blocked = new Set([safeIndex, ...neighborIndexes(game.rows, game.cols, safeIndex)]);
  let candidates = [];
  for (let i = 0; i < game.cells.length; i += 1) {
    if (!blocked.has(i)) candidates.push(i);
  }
  if (candidates.length < game.mineCount) {
    candidates = [];
    for (let i = 0; i < game.cells.length; i += 1) {
      if (i !== safeIndex) candidates.push(i);
    }
  }
  for (let i = 0; i < game.mineCount; i += 1) {
    const j = i + Math.floor(rng() * (candidates.length - i));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    game.cells[candidates[i]].mine = true;
  }
  for (let i = 0; i < game.cells.length; i += 1) {
    if (game.cells[i].mine) continue;
    game.cells[i].adjacent = neighborIndexes(game.rows, game.cols, i).filter(
      (n) => game.cells[n].mine
    ).length;
  }
  game.status = "playing";
}

export function revealCell(game, index, rng = Math.random) {
  if (game.status === "won" || game.status === "lost") return game;
  const cell = game.cells[index];
  if (!cell || cell.flagged || cell.revealed) return game;
  if (game.status === "ready") placeMines(game, index, rng);
  if (cell.mine) {
    cell.revealed = true;
    game.status = "lost";
    return game;
  }
  const stack = [index];
  while (stack.length) {
    const i = stack.pop();
    const c = game.cells[i];
    if (c.revealed || c.flagged || c.mine) continue;
    c.revealed = true;
    game.revealedSafe += 1;
    if (c.adjacent === 0) {
      for (const n of neighborIndexes(game.rows, game.cols, i)) {
        const next = game.cells[n];
        if (!next.revealed && !next.flagged && !next.mine) stack.push(n);
      }
    }
  }
  if (game.revealedSafe >= game.cells.length - game.mineCount) game.status = "won";
  return game;
}

export function toggleFlag(game, index) {
  if (game.status === "won" || game.status === "lost") return game;
  const cell = game.cells[index];
  if (!cell || cell.revealed) return game;
  if (cell.flagged) {
    cell.flagged = false;
    game.flags -= 1;
  } else if (game.flags < game.mineCount) {
    cell.flagged = true;
    game.flags += 1;
  }
  return game;
}

export function setupMinesweeper() {
  const modal = byId("mines-modal");
  const board = byId("mines-board");
  const leftEl = byId("mines-left");
  const timerEl = byId("mines-timer");
  const bestEl = byId("mines-best");
  const statusEl = byId("mines-status");
  const flagBtn = byId("mines-flag-btn");

  let best = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const n = parseInt(raw, 10);
      if (Number.isFinite(n) && n >= 0) best = n;
    }
  } catch {
    // ignore storage restriction
  }

  let game = createMinesweeper();
  let flagMode = false;
  let startedAt = 0;
  let endedAt = 0;

  const elapsedSec = () => {
    if (game.status === "ready") return 0;
    const end = game.status === "playing" ? Date.now() : endedAt;
    return Math.max(0, Math.floor((end - startedAt) / 1000));
  };

  const updateTimer = () => {
    timerEl.textContent = String(elapsedSec()).padStart(3, "0");
  };

  const saveBest = () => {
    try {
      localStorage.setItem(STORAGE_KEY, String(best));
    } catch {
      // ignore storage restriction
    }
  };

  const render = () => {
    board.style.gridTemplateColumns = `repeat(${game.cols}, 1fr)`;
    board.innerHTML = game.cells
      .map((cell, i) => {
        let content = "";
        let cls = "mines-cell";
        const showFlag = cell.flagged || (game.status === "won" && cell.mine);
        if (game.status === "lost" && cell.revealed && cell.mine) {
          cls += " is-mine";
          content = "💣";
        } else if (showFlag) {
          cls += " is-flagged";
          content = "🚩";
        } else if (cell.revealed) {
          cls += " is-revealed";
          if (cell.adjacent) {
            cls += ` num-${cell.adjacent}`;
            content = String(cell.adjacent);
          }
        }
        return `<button type="button" class="${cls}" data-index="${i}" role="gridcell" aria-label="Cell ${i + 1}">${content}</button>`;
      })
      .join("");
    leftEl.textContent = String(Math.max(0, game.mineCount - game.flags));
    bestEl.textContent = best === null ? "—" : `${best}s`;
    if (game.status === "ready") {
      statusEl.textContent = "First click is always safe · right-click or flag mode to mark";
    } else if (game.status === "playing") {
      statusEl.textContent = `Find all ${game.mineCount} mines.`;
    } else if (game.status === "won") {
      statusEl.textContent = `🎉 Cleared in ${elapsedSec()}s!`;
    } else {
      statusEl.textContent = "💥 Boom! Hit New Game to retry.";
    }
    updateTimer();
  };

  const finishIfNeeded = (prevStatus) => {
    if (prevStatus === "ready" && game.status !== "ready") startedAt = Date.now();
    if ((game.status === "won" || game.status === "lost") && prevStatus !== game.status) {
      endedAt = Date.now();
      if (game.status === "won") {
        const secs = elapsedSec();
        if (best === null || secs < best) {
          best = secs;
          saveBest();
        }
      }
    }
  };

  const revealAt = (index) => {
    const prev = game.status;
    revealCell(game, index);
    finishIfNeeded(prev);
    render();
  };

  const flagAt = (index) => {
    const prev = game.status;
    toggleFlag(game, index);
    if (prev === game.status) render();
  };

  const newGame = () => {
    game = createMinesweeper();
    startedAt = 0;
    endedAt = 0;
    render();
  };

  const setFlagMode = (on) => {
    flagMode = on;
    flagBtn.setAttribute("aria-pressed", String(on));
    flagBtn.textContent = on ? "🚩 Flag: ON" : "🚩 Flag Mode";
  };

  const { open, close } = setupModal(modal, byId("mines-close"));

  board.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-index]");
    if (!btn) return;
    const idx = Number(btn.dataset.index);
    if (flagMode) flagAt(idx);
    else revealAt(idx);
  });

  board.addEventListener("contextmenu", (e) => {
    const btn = e.target.closest("[data-index]");
    if (!btn) return;
    e.preventDefault();
    flagAt(Number(btn.dataset.index));
  });

  byId("mines-new-btn").addEventListener("click", newGame);
  flagBtn.addEventListener("click", () => setFlagMode(!flagMode));
  setInterval(updateTimer, 250);
  render();

  return {
    open: () => {
      open();
      render();
    },
    close,
  };
}

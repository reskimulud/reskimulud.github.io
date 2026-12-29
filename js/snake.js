import { byId, setupModal } from "./utils.js";

export const SNAKE_GRID = 20;
export const SNAKE_DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const STORAGE_KEY = "gado-snake-hs";
const LCD_BG = "#a8b86b";
const LCD_INK = "#1f2a12";
const SNAKE_BASE_MS = 200;
const SNAKE_MIN_MS = 105;

export function snakeSpeedMs(length) {
  return Math.max(SNAKE_MIN_MS, SNAKE_BASE_MS - Math.max(0, length - 3) * 3);
}

export function stepSnake({ snake, dir, food, grid = SNAKE_GRID }) {
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  if (head.x < 0 || head.y < 0 || head.x >= grid || head.y >= grid) {
    return { snake, eaten: false, dead: true };
  }
  const eating = Boolean(food && head.x === food.x && head.y === food.y);
  // Tail moves away on a normal step, so only check the remaining body.
  const body = eating ? snake : snake.slice(0, -1);
  if (body.some((seg) => seg.x === head.x && seg.y === head.y)) {
    return { snake, eaten: false, dead: true };
  }
  return { snake: [head, ...body], eaten: eating, dead: false };
}

export function pickFood(snake, grid = SNAKE_GRID, rng = Math.random) {
  const free = [];
  for (let y = 0; y < grid; y += 1) {
    for (let x = 0; x < grid; x += 1) {
      if (!snake.some((seg) => seg.x === x && seg.y === y)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.floor(rng() * free.length)];
}

export function setupSnake() {
  const modal = byId("snake-modal");
  const canvas = byId("snake-canvas");
  const ctx = canvas.getContext("2d");
  const overlay = byId("snake-overlay");
  const overlayTitle = byId("snake-overlay-title");
  const overlayText = byId("snake-overlay-text");
  const scoreEl = byId("snake-score");
  const highEl = byId("snake-highscore");
  const startBtn = byId("snake-start-btn");
  const pauseBtn = byId("snake-pause-btn");

  const cell = canvas.width / SNAKE_GRID;
  let highScore = 0;
  try {
    highScore = Math.max(0, parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10) || 0);
  } catch {
    // ignore storage restriction
  }

  let snake = [];
  let dir = SNAKE_DIRS.right;
  let nextDir = dir;
  let food = null;
  let score = 0;
  let active = false;
  let paused = false;
  let over = false;
  let timerId = null;

  const saveHighScore = () => {
    try {
      localStorage.setItem(STORAGE_KEY, String(highScore));
    } catch {
      // ignore storage restriction
    }
  };

  const setOverlay = (title, text) => {
    if (!title) {
      overlay.classList.add("hidden");
      return;
    }
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlay.classList.remove("hidden");
  };

  const updateScores = () => {
    scoreEl.textContent = String(score);
    highEl.textContent = String(highScore);
  };

  const updateButtons = () => {
    startBtn.textContent = active || over ? "Restart" : "Start";
    pauseBtn.textContent = paused ? "Resume" : "Pause";
  };

  const draw = () => {
    ctx.fillStyle = LCD_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (food) {
      const fx = food.x * cell;
      const fy = food.y * cell;
      ctx.fillStyle = LCD_INK;
      ctx.fillRect(fx + cell * 0.38, fy + cell * 0.18, cell * 0.24, cell * 0.64);
      ctx.fillRect(fx + cell * 0.18, fy + cell * 0.38, cell * 0.64, cell * 0.24);
    }

    ctx.fillStyle = LCD_INK;
    snake.forEach((seg, i) => {
      const pad = i === 0 ? 0.5 : 1.5;
      ctx.fillRect(seg.x * cell + pad, seg.y * cell + pad, cell - pad * 2, cell - pad * 2);
    });

    if (snake.length) {
      const head = snake[0];
      const hx = head.x * cell;
      const hy = head.y * cell;
      ctx.fillStyle = LCD_BG;
      if (dir.x !== 0) {
        const ex = dir.x > 0 ? hx + cell * 0.56 : hx + cell * 0.16;
        ctx.fillRect(ex, hy + cell * 0.26, cell * 0.22, cell * 0.22);
        ctx.fillRect(ex, hy + cell * 0.54, cell * 0.22, cell * 0.22);
      } else {
        const ey = dir.y > 0 ? hy + cell * 0.56 : hy + cell * 0.16;
        ctx.fillRect(hx + cell * 0.26, ey, cell * 0.22, cell * 0.22);
        ctx.fillRect(hx + cell * 0.54, ey, cell * 0.22, cell * 0.22);
      }
    }
  };

  const stopLoop = () => {
    clearTimeout(timerId);
    timerId = null;
  };

  const speedMs = () => snakeSpeedMs(snake.length);

  const finishGame = (title, text) => {
    stopLoop();
    active = false;
    over = true;
    paused = false;
    if (score > highScore) {
      highScore = score;
      saveHighScore();
    }
    updateScores();
    updateButtons();
    setOverlay(title, text);
    draw();
  };

  const tick = () => {
    if (!active || paused) return;
    dir = nextDir;
    const res = stepSnake({ snake, dir, food });
    if (res.dead) {
      finishGame("GAME OVER", `Score ${score} · Enter or tap to restart`);
      return;
    }
    snake = res.snake;
    if (res.eaten) {
      score += 1;
      food = pickFood(snake);
      updateScores();
      if (!food) {
        finishGame("YOU WIN", `Perfect board · Score ${score}`);
        return;
      }
    }
    draw();
    timerId = setTimeout(tick, speedMs());
  };

  const startGame = () => {
    stopLoop();
    const mid = Math.floor(SNAKE_GRID / 2);
    snake = [
      { x: mid, y: mid },
      { x: mid - 1, y: mid },
      { x: mid - 2, y: mid },
    ];
    dir = SNAKE_DIRS.right;
    nextDir = dir;
    score = 0;
    food = pickFood(snake);
    active = true;
    paused = false;
    over = false;
    updateScores();
    updateButtons();
    setOverlay("", "");
    draw();
    timerId = setTimeout(tick, speedMs());
  };

  const togglePause = () => {
    if (!active) return;
    paused = !paused;
    if (paused) {
      stopLoop();
      setOverlay("PAUSED", "Space or P to resume");
    } else {
      setOverlay("", "");
      timerId = setTimeout(tick, speedMs());
    }
    updateButtons();
  };

  const setDirection = (name) => {
    const next = SNAKE_DIRS[name];
    if (!next) return;
    if (next.x === -dir.x && next.y === -dir.y) return;
    nextDir = next;
  };

  const base = setupModal(modal, byId("snake-close"), () => {
    if (active && !paused) {
      paused = true;
      stopLoop();
      setOverlay("PAUSED", "Space or P to resume");
      updateButtons();
    }
  });

  const KEY_DIRS = {
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
  };

  document.addEventListener("keydown", (e) => {
    if (modal.classList.contains("hidden")) return;
    const direction = KEY_DIRS[e.code];
    if (direction) {
      e.preventDefault();
      if (!active) startGame();
      setDirection(direction);
      return;
    }
    if (e.code === "Enter" || e.code === "Space") {
      e.preventDefault();
      if (!active) startGame();
      else togglePause();
    } else if (e.code === "KeyP" && active) {
      togglePause();
    }
  });

  startBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);

  document.querySelectorAll(".snake-dpad-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!active) startGame();
      setDirection(btn.dataset.dir || "");
    });
  });

  overlay.addEventListener("click", () => {
    if (paused) togglePause();
    else if (!active) startGame();
  });

  let swipeStart = null;
  canvas.addEventListener("pointerdown", (e) => {
    swipeStart = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!swipeStart) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    const name =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    if (!active) startGame();
    setDirection(name);
  });
  canvas.addEventListener("pointercancel", () => {
    swipeStart = null;
  });

  const mid = Math.floor(SNAKE_GRID / 2);
  snake = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
  ];
  food = pickFood(snake);
  updateScores();
  updateButtons();
  draw();

  return {
    open: () => {
      base.open();
      updateScores();
      updateButtons();
      draw();
      if (active && paused) setOverlay("PAUSED", "Space or P to resume");
      else if (!active && over) setOverlay("GAME OVER", `Score ${score} · Enter or tap to restart`);
      else if (!active) setOverlay("SNAKE", "Press Enter or tap Start");
    },
    close: base.close,
  };
}

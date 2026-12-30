import { byId, setupModal } from "./utils.js";

export const CATRUN_WIDTH = 360;
export const CATRUN_HEIGHT = 120;
export const GROUND_Y = 100;
export const PLAYER_X = 40;
export const STAND_W = 24;
export const STAND_H = 24;
export const DUCK_W = 30;
export const DUCK_H = 13;
export const GRAVITY = 700;
export const JUMP_V = -245;
export const BASE_SPEED = 130;
export const MAX_SPEED = 330;
export const SPEED_RAMP = 2.5;
export const MIN_GAP_SEC = 1.45;
export const GAP_VARIANCE_SEC = 0.6;

export const OBSTACLE_TYPES = {
  yarn: { w: 17, h: 14, high: false },
  fishbone: { w: 21, h: 9, high: false },
  milk: { w: 12, h: 19, high: false },
  feather: { w: 25, h: 11, high: true },
};
const OBSTACLE_NAMES = Object.keys(OBSTACLE_TYPES);

export function speedForTime(time) {
  return Math.min(MAX_SPEED, BASE_SPEED + SPEED_RAMP * Math.max(0, time));
}

function standPlayer() {
  return {
    x: PLAYER_X,
    y: GROUND_Y - STAND_H,
    w: STAND_W,
    h: STAND_H,
    vy: 0,
    onGround: true,
    ducking: false,
    duckHeld: false,
  };
}

export function createGame({ rng = Math.random } = {}) {
  return {
    phase: "idle",
    time: 0,
    distance: 0,
    score: 0,
    speed: BASE_SPEED,
    player: standPlayer(),
    obstacles: [],
    spawnIn: BASE_SPEED * 0.9,
    nextId: 1,
    rng,
  };
}

export function startRun(state) {
  state.phase = "running";
  state.time = 0;
  state.distance = 0;
  state.score = 0;
  state.speed = BASE_SPEED;
  state.player = standPlayer();
  state.obstacles = [];
  state.spawnIn = BASE_SPEED * 0.9;
  state.nextId = 1;
  return state;
}

function applyPose(player) {
  if (!player.onGround) return;
  player.ducking = player.duckHeld;
  player.w = player.ducking ? DUCK_W : STAND_W;
  player.h = player.ducking ? DUCK_H : STAND_H;
  player.y = GROUND_Y - player.h;
}

export function jumpCat(state) {
  const player = state.player;
  if (state.phase !== "running" || !player.onGround) return false;
  player.duckHeld = false;
  player.ducking = false;
  player.w = STAND_W;
  player.h = STAND_H;
  player.y = GROUND_Y - STAND_H;
  player.vy = JUMP_V;
  player.onGround = false;
  return true;
}

export function setDuck(state, held) {
  state.player.duckHeld = Boolean(held);
  applyPose(state.player);
}

export function getPlayerHitbox(player) {
  return { x: player.x + 3, y: player.y + 2, w: player.w - 6, h: player.h - 2 };
}

export function getObstacleHitbox(obstacle, type) {
  return { x: obstacle.x + 2, y: obstacle.y + 1, w: type.w - 4, h: type.h - 2 };
}

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function isColliding(state, obstacle) {
  const type = OBSTACLE_TYPES[obstacle.type];
  return rectsOverlap(getPlayerHitbox(state.player), getObstacleHitbox(obstacle, type));
}

function spawnObstacle(state) {
  const typeName = OBSTACLE_NAMES[Math.floor(state.rng() * OBSTACLE_NAMES.length)];
  const type = OBSTACLE_TYPES[typeName];
  state.obstacles.push({
    id: state.nextId++,
    type: typeName,
    x: CATRUN_WIDTH + 12,
    y: type.high ? GROUND_Y - 29 : GROUND_Y - type.h,
  });
  state.spawnIn = state.speed * (MIN_GAP_SEC + state.rng() * GAP_VARIANCE_SEC);
}

export function stepGame(state, dt) {
  if (state.phase !== "running") return state;
  dt = Math.min(Math.max(dt, 0), 0.05);
  if (!dt) return state;

  state.time += dt;
  state.speed = speedForTime(state.time);
  state.distance += state.speed * dt;
  state.score = Math.floor(state.distance / 10);

  const player = state.player;
  if (!player.onGround) {
    player.vy += GRAVITY * dt;
    player.y += player.vy * dt;
    if (player.y + player.h >= GROUND_Y) {
      player.onGround = true;
      player.vy = 0;
      applyPose(player);
    }
  }

  state.spawnIn -= state.speed * dt;
  while (state.spawnIn <= 0) spawnObstacle(state);

  for (const ob of state.obstacles) ob.x -= state.speed * dt;
  state.obstacles = state.obstacles.filter((ob) => ob.x + OBSTACLE_TYPES[ob.type].w > -20);

  if (state.obstacles.some((ob) => isColliding(state, ob))) state.phase = "over";
  return state;
}

/* Pixel Cat Run modal */

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  const read = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
  return {
    bg: read("--bg", "#0b0d12"),
    ink: read("--text", "#f3f4f6"),
    accent: read("--accent", "#38bdf8"),
    accent2: read("--accent-2", "#a78bfa"),
    muted: read("--muted", "#9ca3af"),
  };
}

function drawCat(ctx, player, distance, palette, airborne) {
  const x = Math.round(player.x);
  const y = Math.round(player.y);
  const frame = Math.floor(distance / 9) % 2;

  if (player.ducking) {
    ctx.fillStyle = palette.ink;
    ctx.fillRect(x - 4, y + 1, 3, 5);
    ctx.fillRect(x - 1, y + 4, 4, 3);
    ctx.fillRect(x + 1, y + 5, 20, 6);
    ctx.fillRect(x + 3, y + 4, 16, 3);
    ctx.fillRect(x + 18, y + 3, 10, 8);
    ctx.fillRect(x + 19, y + 1, 3, 3);
    ctx.fillRect(x + 24, y + 1, 3, 3);
    ctx.fillRect(x + 27, y + 5, 3, 4);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(x + 17, y + 8, 3, 2);
    ctx.fillStyle = palette.bg;
    ctx.fillRect(x + 24, y + 5, 2, 2);
    ctx.fillStyle = palette.accent2;
    ctx.fillRect(x + 25, y + 6, 1, 1);
    ctx.fillStyle = palette.ink;
    ctx.fillRect(x + 4, y + 11, 4, 2);
    ctx.fillRect(x + 16, y + 11, 3, 2);
    return;
  }

  ctx.fillStyle = palette.ink;
  ctx.fillRect(x - 6, y + 5, 3, 3);
  ctx.fillRect(x - 7, y + 8, 3, 6);
  ctx.fillRect(x - 4, y + 12, 4, 3);

  ctx.fillRect(x + 2, y + 10, 16, 9);
  ctx.fillRect(x + 4, y + 8, 11, 4);
  ctx.fillRect(x + 1, y + 12, 18, 5);

  ctx.fillRect(x + 13, y + 3, 11, 10);
  ctx.fillRect(x + 14, y, 3, 4);
  ctx.fillRect(x + 20, y, 3, 4);
  ctx.fillRect(x + 22, y + 7, 2, 4);

  ctx.fillStyle = palette.accent;
  ctx.fillRect(x + 12, y + 10, 4, 3);

  ctx.fillStyle = palette.bg;
  ctx.fillRect(x + 19, y + 5, 2, 2);
  ctx.fillStyle = palette.accent2;
  ctx.fillRect(x + 20, y + 6, 1, 1);

  ctx.fillStyle = palette.ink;
  if (airborne) {
    ctx.fillRect(x + 4, y + 19, 4, 3);
    ctx.fillRect(x + 16, y + 19, 4, 3);
  } else if (frame === 0) {
    ctx.fillRect(x + 3, y + 19, 4, 5);
    ctx.fillRect(x + 17, y + 19, 3, 5);
  } else {
    ctx.fillRect(x + 6, y + 19, 4, 4);
    ctx.fillRect(x + 14, y + 19, 3, 5);
  }
}

function drawObstacle(ctx, ob, palette) {
  const x = Math.round(ob.x);
  const y = Math.round(ob.y);

  if (ob.type === "yarn") {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(x + 4, y, 9, 2);
    ctx.fillRect(x + 1, y + 2, 15, 3);
    ctx.fillRect(x, y + 5, 17, 6);
    ctx.fillRect(x + 2, y + 11, 13, 3);
    ctx.fillStyle = palette.bg;
    ctx.fillRect(x + 2, y + 6, 11, 1);
    ctx.fillRect(x + 8, y + 3, 1, 8);
    ctx.fillRect(x + 4, y + 10, 8, 1);
  } else if (ob.type === "fishbone") {
    ctx.fillStyle = palette.accent2;
    ctx.fillRect(x, y + 2, 5, 5);
    ctx.fillRect(x + 5, y + 4, 12, 1);
    ctx.fillRect(x + 17, y + 1, 3, 3);
    ctx.fillRect(x + 17, y + 5, 3, 3);
    ctx.fillRect(x + 8, y + 2, 1, 5);
    ctx.fillRect(x + 11, y + 3, 1, 3);
    ctx.fillRect(x + 14, y + 2, 1, 5);
    ctx.fillStyle = palette.bg;
    ctx.fillRect(x + 2, y + 3, 1, 1);
  } else if (ob.type === "milk") {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(x + 3, y, 6, 2);
    ctx.fillRect(x + 1, y + 2, 10, 2);
    ctx.fillRect(x, y + 4, 12, 15);
    ctx.fillStyle = palette.bg;
    ctx.fillRect(x + 3, y + 8, 6, 5);
    ctx.fillStyle = palette.accent2;
    ctx.fillRect(x + 4, y + 9, 4, 3);
  } else {
    ctx.fillStyle = palette.muted;
    ctx.fillRect(x + 15, y - 10, 1, 10);
    ctx.fillStyle = palette.accent2;
    ctx.fillRect(x + 7, y, 8, 2);
    ctx.fillRect(x + 4, y + 2, 13, 2);
    ctx.fillRect(x + 3, y + 4, 17, 2);
    ctx.fillRect(x + 5, y + 6, 11, 2);
    ctx.fillRect(x + 9, y + 8, 5, 2);
    ctx.fillStyle = palette.bg;
    ctx.fillRect(x + 18, y + 4, 2, 2);
  }
}

export function setupCatRun() {
  const modal = byId("catrun-modal");
  const canvas = byId("catrun-canvas");
  const ctx = canvas.getContext("2d");
  const overlay = byId("catrun-overlay");
  const overlayTitle = byId("catrun-overlay-title");
  const overlayText = byId("catrun-overlay-text");
  const scoreEl = byId("catrun-score");
  const highEl = byId("catrun-highscore");
  const startBtn = byId("catrun-start-btn");
  const pauseBtn = byId("catrun-pause-btn");

  let state = createGame();
  let best = 0;
  try {
    best = Math.max(0, parseInt(localStorage.getItem("gado-catrun-hs") || "0", 10) || 0);
  } catch {
    // ignore storage restriction
  }
  let rafId = null;
  let lastTs = 0;
  let palette = readPalette();

  const saveBest = () => {
    try {
      localStorage.setItem("gado-catrun-hs", String(best));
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

  const showPhaseOverlay = () => {
    if (state.phase === "running") setOverlay("", "");
    else if (state.phase === "paused") setOverlay("PAUSED", "P or tap to resume");
    else if (state.phase === "over") setOverlay("GAME OVER", `Score ${state.score} · Enter or tap to restart`);
    else setOverlay("CAT RUN", "Press Enter or tap to start");
  };

  const syncUi = () => {
    scoreEl.textContent = String(state.score).padStart(5, "0");
    highEl.textContent = String(best).padStart(5, "0");
    startBtn.textContent = state.phase === "idle" ? "Start" : "Restart";
    pauseBtn.textContent = state.phase === "paused" ? "Resume" : "Pause";
    pauseBtn.disabled = state.phase === "idle" || state.phase === "over";
  };

  const draw = () => {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, CATRUN_WIDTH, CATRUN_HEIGHT);

    ctx.fillStyle = palette.muted;
    ctx.fillRect(0, GROUND_Y, CATRUN_WIDTH, 1);
    const offset = state.distance % 32;
    for (let x = -offset; x < CATRUN_WIDTH; x += 32) {
      ctx.fillRect(Math.round(x), GROUND_Y + 4, 10, 1);
    }

    for (const ob of state.obstacles) drawObstacle(ctx, ob, palette);
    drawCat(ctx, state.player, state.distance, palette, !state.player.onGround);
  };

  const stopLoop = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  };

  const finishRun = () => {
    stopLoop();
    if (state.score > best) {
      best = state.score;
      saveBest();
    }
    syncUi();
    showPhaseOverlay();
    draw();
  };

  const frame = (ts) => {
    rafId = null;
    if (state.phase !== "running") return;
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    stepGame(state, dt);
    if (state.phase === "over") {
      finishRun();
      return;
    }
    draw();
    syncUi();
    rafId = requestAnimationFrame(frame);
  };

  const startLoop = () => {
    stopLoop();
    lastTs = performance.now();
    rafId = requestAnimationFrame(frame);
  };

  const startGame = () => {
    stopLoop();
    startRun(state);
    palette = readPalette();
    syncUi();
    setOverlay("", "");
    draw();
    startLoop();
  };

  const pauseGame = () => {
    if (state.phase !== "running") return;
    stopLoop();
    state.phase = "paused";
    setDuck(state, false);
    syncUi();
    showPhaseOverlay();
    draw();
  };

  const resumeGame = () => {
    if (state.phase !== "paused") return;
    state.phase = "running";
    palette = readPalette();
    syncUi();
    setOverlay("", "");
    draw();
    startLoop();
  };

  const onJump = () => {
    if (state.phase === "idle" || state.phase === "over") startGame();
    else if (state.phase === "paused") resumeGame();
    else jumpCat(state);
  };

  const base = setupModal(modal, byId("catrun-close"), () => {
    if (state.phase === "running") {
      stopLoop();
      state.phase = "paused";
      setDuck(state, false);
      syncUi();
    }
  });

  startBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", () => {
    if (state.phase === "paused") resumeGame();
    else pauseGame();
  });
  overlay.addEventListener("click", onJump);
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    onJump();
  });

  const jumpBtn = byId("catrun-jump-btn");
  const duckBtn = byId("catrun-duck-btn");
  jumpBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    onJump();
  });
  duckBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (state.phase === "running") setDuck(state, true);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((name) => {
    duckBtn.addEventListener(name, () => setDuck(state, false));
  });

  document.addEventListener("keydown", (e) => {
    if (modal.classList.contains("hidden")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
      e.preventDefault();
      if (e.repeat) return;
      if (state.phase === "running") jumpCat(state);
      else onJump();
    } else if (code === "ArrowDown" || code === "KeyS") {
      e.preventDefault();
      if (state.phase === "running") setDuck(state, true);
    } else if (code === "Enter") {
      e.preventDefault();
      if (e.repeat) return;
      if (state.phase === "running") jumpCat(state);
      else onJump();
    } else if (code === "KeyP") {
      e.preventDefault();
      if (state.phase === "paused") resumeGame();
      else pauseGame();
    }
  });

  document.addEventListener("keyup", (e) => {
    if (modal.classList.contains("hidden")) return;
    if (e.code === "ArrowDown" || e.code === "KeyS") setDuck(state, false);
  });

  window.addEventListener("blur", () => setDuck(state, false));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseGame();
  });

  syncUi();
  draw();

  return {
    open: () => {
      base.open();
      palette = readPalette();
      syncUi();
      showPhaseOverlay();
      draw();
    },
    close: base.close,
  };
}

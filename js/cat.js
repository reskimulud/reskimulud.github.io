import { byId } from "./utils.js";

const CAT_STORAGE_KEY = "gado-cat";
export const CAT_WIDTH = 76;
const CAT_HOME_X = 20;
const FOCUS_BUBBLE = "psst… my human is focusing. play later! 🐾";
const MIN_SPEED = 45;
const MAX_SPEED = 70;
const CAT_LINES = ["meow", "mrrp", "purr…", "feed me commits", "npm i treats", "pet me again"];

export function clampCatX(x, viewportWidth, catWidth = CAT_WIDTH) {
  const max = Math.max(4, viewportWidth - catWidth - 4);
  return Math.max(4, Math.min(max, x));
}

export function pickDirection(currentX, viewportWidth, rng = Math.random) {
  const margin = 40;
  const canLeft = currentX > margin;
  const canRight = currentX < viewportWidth - CAT_WIDTH - margin;
  if (canLeft && canRight) return rng() < 0.5 ? -1 : 1;
  return canRight ? 1 : -1;
}

export function pickTargetX(currentX, viewportWidth, rng = Math.random) {
  const distance = 80 + rng() * Math.min(260, viewportWidth * 0.35);
  const dir = pickDirection(currentX, viewportWidth, rng);
  let target = clampCatX(currentX + dir * distance, viewportWidth);
  if (Math.abs(target - currentX) < 24) {
    target = clampCatX(currentX - dir * distance, viewportWidth);
  }
  return target;
}

export function pickRestState(rng = Math.random) {
  const roll = rng();
  if (roll < 0.45) return "sleep";
  if (roll < 0.8) return "sit";
  if (roll < 0.92) return "jump";
  return "walk";
}

export function setupCat() {
  const btn = byId("site-cat");
  const sprite = byId("cat-sprite");
  const bubble = byId("cat-bubble");
  const heartsEl = byId("cat-hearts");
  const house = byId("cat-house");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  try {
    enabled = localStorage.getItem(CAT_STORAGE_KEY) !== "0";
  } catch {
    // ignore storage restriction
  }

  let x = clampCatX(Math.random() * Math.max(window.innerWidth - CAT_WIDTH, 1), window.innerWidth);
  let targetX = x;
  let dir = 1;
  let speed = MIN_SPEED;
  let pose = "sit";
  let rafId = null;
  let timerId = null;
  let petTimer = null;
  let jumpTimer = null;
  let lastTs = 0;
  let focusMode = false;

  const render = () => {
    btn.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
  };

  const setDir = (next) => {
    dir = next;
    sprite.style.transform = `scaleX(${dir})`;
  };

  const setPose = (next) => {
    pose = next;
    btn.dataset.pose = next;
  };

  const showBubble = (text) => {
    bubble.textContent = text;
    bubble.classList.remove("hidden");
  };

  const hideBubble = () => bubble.classList.add("hidden");

  const clearTimers = () => {
    clearTimeout(timerId);
    timerId = null;
    clearTimeout(petTimer);
    petTimer = null;
    clearTimeout(jumpTimer);
    jumpTimer = null;
  };

  const stopMotion = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    clearTimers();
  };

  const walk = (ts) => {
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    const remaining = targetX - x;
    const step = dir * speed * dt;
    if (Math.abs(remaining) <= Math.abs(step)) {
      x = targetX;
      render();
      rafId = null;
      rest();
      return;
    }
    x += step;
    render();
    rafId = requestAnimationFrame(walk);
  };

  const startWalk = () => {
    if (!enabled || document.hidden || focusMode) return;
    stopMotion();
    hideBubble();
    x = clampCatX(x, window.innerWidth);
    render();
    if (reducedMotion) {
      setPose("sit");
      return;
    }
    targetX = pickTargetX(x, window.innerWidth);
    setDir(targetX >= x ? 1 : -1);
    speed = MIN_SPEED + Math.random() * (MAX_SPEED - MIN_SPEED);
    setPose("walk");
    lastTs = 0;
    rafId = requestAnimationFrame(walk);
  };

  const startSit = (duration, onDone) => {
    setPose("sit");
    timerId = setTimeout(() => {
      timerId = null;
      onDone();
    }, duration);
  };

  const startJump = (onDone) => {
    setPose("jump");
    jumpTimer = setTimeout(() => {
      jumpTimer = null;
      onDone();
    }, 480);
  };

  const afterRest = () => {
    if (!enabled || document.hidden || reducedMotion) return;
    if (Math.random() < 0.2) startJump(startWalk);
    else startWalk();
  };

  const startSleep = () => {
    setPose("sleep");
    showBubble("💤");
    const duration = 6000 + Math.random() * 10000;
    timerId = setTimeout(() => {
      timerId = null;
      hideBubble();
      if (!enabled || document.hidden || reducedMotion) {
        setPose("sit");
        return;
      }
      startSit(800 + Math.random() * 900, afterRest);
    }, duration);
  };

  const rest = () => {
    if (!enabled || reducedMotion) return;
    const next = pickRestState();
    if (next === "sleep") startSleep();
    else if (next === "sit") startSit(2000 + Math.random() * 3000, afterRest);
    else if (next === "jump") startJump(afterRest);
    else startWalk();
  };

  const spawnHearts = () => {
    for (let i = 0; i < 3; i += 1) {
      const heart = document.createElement("span");
      heart.className = "cat-heart";
      heart.textContent = "♥";
      heart.setAttribute("aria-hidden", "true");
      heart.style.setProperty("--hx", `${(Math.random() - 0.5) * 30}px`);
      heart.style.animationDelay = `${i * 70}ms`;
      heartsEl.appendChild(heart);
      setTimeout(() => heart.remove(), 1200 + i * 70);
    }
  };

  const pet = () => {
    if (!enabled) return;
    if (focusMode) {
      showBubble(FOCUS_BUBBLE);
      return;
    }
    const wasSleeping = pose === "sleep";
    stopMotion();
    setPose("sit");
    spawnHearts();
    showBubble(wasSleeping ? "mrrp?" : CAT_LINES[Math.floor(Math.random() * CAT_LINES.length)]);
    if (reducedMotion) {
      petTimer = setTimeout(hideBubble, 1600);
      return;
    }
    petTimer = setTimeout(() => {
      petTimer = null;
      hideBubble();
      if (!enabled || document.hidden) return;
      if (wasSleeping) startSit(700, afterRest);
      else startWalk();
    }, 1600);
  };

  const jumpNow = () => {
    if (!enabled || reducedMotion || focusMode) return;
    stopMotion();
    hideBubble();
    startJump(() => {
      if (!enabled || document.hidden) return;
      startSit(700 + Math.random() * 600, afterRest);
    });
  };

  const applyEnabled = (state, persist = true) => {
    enabled = Boolean(state);
    if (persist) {
      try {
        localStorage.setItem(CAT_STORAGE_KEY, enabled ? "1" : "0");
      } catch {
        // ignore storage restriction
      }
    }
    if (!enabled) {
      stopMotion();
      hideBubble();
      setPose("sit");
      btn.classList.add("hidden");
      house.classList.add("hidden");
      return false;
    }
    btn.classList.remove("hidden");
    if (focusMode) {
      stopMotion();
      setPose("sit");
      x = clampCatX(CAT_HOME_X, window.innerWidth);
      render();
      house.classList.remove("hidden");
      showBubble(FOCUS_BUBBLE);
      return true;
    }
    house.classList.add("hidden");
    render();
    startWalk();
    return true;
  };

  const setFocus = (state) => {
    focusMode = Boolean(state);
    btn.dataset.focus = String(focusMode);
    stopMotion();
    hideBubble();
    house.classList.toggle("hidden", !focusMode || !enabled);
    if (focusMode) {
      setPose("sit");
      x = clampCatX(CAT_HOME_X, window.innerWidth);
      render();
      if (enabled) showBubble(FOCUS_BUBBLE);
      return;
    }
    if (enabled && !document.hidden) startWalk();
    else setPose("sit");
  };

  btn.addEventListener("click", pet);
  btn.addEventListener("dblclick", jumpNow);

  document.addEventListener("visibilitychange", () => {
    if (!enabled) return;
    if (document.hidden) {
      stopMotion();
      hideBubble();
      setPose("sit");
    } else if (focusMode) {
      house.classList.remove("hidden");
      setPose("sit");
      showBubble(FOCUS_BUBBLE);
    } else {
      startWalk();
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (focusMode) {
        x = clampCatX(CAT_HOME_X, window.innerWidth);
        targetX = x;
        render();
        return;
      }
      x = clampCatX(x, window.innerWidth);
      targetX = clampCatX(targetX, window.innerWidth);
      render();
    }, 150);
  });

  setDir(1);
  setPose("sit");
  applyEnabled(enabled, false);

  const meow = () => {
    if (!enabled) applyEnabled(true, true);
    if (focusMode) {
      showBubble(FOCUS_BUBBLE);
      return;
    }
    pet();
    showBubble("meow!");
  };

  return {
    toggle: () => applyEnabled(!enabled, true),
    pet,
    meow,
    setFocus,
  };
}

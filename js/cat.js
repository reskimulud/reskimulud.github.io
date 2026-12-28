import { byId } from "./utils.js";

const CAT_STORAGE_KEY = "gado-cat";
export const CAT_WIDTH = 44;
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

export function setupCat() {
  const btn = byId("site-cat");
  const sprite = byId("cat-sprite");
  const bubble = byId("cat-bubble");
  const heartsEl = byId("cat-hearts");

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
  let rafId = null;
  let timerId = null;
  let petTimer = null;
  let lastTs = 0;

  const render = () => {
    btn.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
  };

  const setDir = (next) => {
    dir = next;
    sprite.style.transform = `scaleX(${dir})`;
  };

  const showBubble = (text) => {
    bubble.textContent = text;
    bubble.classList.remove("hidden");
  };

  const hideBubble = () => bubble.classList.add("hidden");

  const stopMotion = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    clearTimeout(timerId);
    timerId = null;
    clearTimeout(petTimer);
    petTimer = null;
    btn.classList.remove("walking", "sleeping");
    btn.classList.add("idle");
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
    if (!enabled || document.hidden) return;
    clearTimeout(timerId);
    timerId = null;
    clearTimeout(petTimer);
    petTimer = null;
    btn.classList.remove("idle", "sleeping");
    x = clampCatX(x, window.innerWidth);
    render();
    if (reducedMotion) return;
    targetX = pickTargetX(x, window.innerWidth);
    setDir(targetX >= x ? 1 : -1);
    speed = MIN_SPEED + Math.random() * (MAX_SPEED - MIN_SPEED);
    btn.classList.add("walking");
    lastTs = 0;
    if (!rafId) rafId = requestAnimationFrame(walk);
  };

  const rest = () => {
    btn.classList.remove("walking");
    btn.classList.add("idle");
    if (!enabled || reducedMotion) return;
    if (Math.random() < 0.22) {
      btn.classList.add("sleeping");
      showBubble("💤");
      timerId = setTimeout(() => {
        hideBubble();
        btn.classList.remove("sleeping");
        startWalk();
      }, 5000 + Math.random() * 5000);
    } else {
      timerId = setTimeout(startWalk, 2000 + Math.random() * 4000);
    }
  };

  const spawnHearts = () => {
    for (let i = 0; i < 3; i += 1) {
      const heart = document.createElement("span");
      heart.className = "cat-heart";
      heart.textContent = "♥";
      heart.setAttribute("aria-hidden", "true");
      heart.style.setProperty("--hx", `${(Math.random() - 0.5) * 26}px`);
      heart.style.animationDelay = `${i * 70}ms`;
      heartsEl.appendChild(heart);
      setTimeout(() => heart.remove(), 1200 + i * 70);
    }
  };

  const pet = () => {
    if (!enabled) return;
    stopMotion();
    spawnHearts();
    showBubble(CAT_LINES[Math.floor(Math.random() * CAT_LINES.length)]);
    if (reducedMotion) {
      clearTimeout(petTimer);
      petTimer = setTimeout(hideBubble, 1600);
      return;
    }
    petTimer = setTimeout(() => {
      hideBubble();
      startWalk();
    }, 1600);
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
      btn.classList.add("hidden");
      return false;
    }
    btn.classList.remove("hidden");
    render();
    startWalk();
    return true;
  };

  btn.addEventListener("click", pet);

  document.addEventListener("visibilitychange", () => {
    if (!enabled) return;
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      clearTimeout(timerId);
      timerId = null;
      clearTimeout(petTimer);
      petTimer = null;
      hideBubble();
      btn.classList.remove("walking", "sleeping");
      btn.classList.add("idle");
    } else {
      startWalk();
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      x = clampCatX(x, window.innerWidth);
      targetX = clampCatX(targetX, window.innerWidth);
      render();
    }, 150);
  });

  setDir(1);
  applyEnabled(enabled, false);

  return {
    toggle: () => applyEnabled(!enabled, true),
    pet,
  };
}

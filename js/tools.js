import { byId, showToast, playChime } from "./utils.js";

const LOFI_STREAM_URL = "https://stream.laut.fm/lofi";
const LOFI_META_URL = "https://api.laut.fm/station/lofi/current_song";
const LOFI_POLL_MS = 30000;

export function parseLautTime(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})$/.exec(
    String(str || "").trim()
  );
  if (!m) return NaN;
  const [, y, mo, d, h, mi, s, sign, oh, om] = m;
  const utc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  const offsetMs = (sign === "+" ? 1 : -1) * (+oh * 60 + +om) * 60000;
  return utc - offsetMs;
}

export function formatTrack(meta) {
  const title = String(meta?.title || "").trim().slice(0, 140);
  const artist = String(meta?.artist?.name || meta?.artist || "").trim().slice(0, 100);
  if (artist && title) return `${artist} — ${title}`;
  return title || artist;
}

/* Floating Lofi Radio (laut.fm) */
export function setupLofiRadio() {
  const widget = byId("lofi-widget");
  const playBtn = byId("lofi-play-btn");
  const playIcon = byId("lofi-play-icon");
  const trackEl = byId("lofi-track");
  const progressFill = byId("lofi-progress-fill");

  const audio = new Audio();
  audio.preload = "none";

  let playing = false;
  let hasMeta = false;
  let startedAt = NaN;
  let endsAt = NaN;
  let pollId = null;
  let progressId = null;

  const setTrack = (text) => {
    if (trackEl.textContent === text) return;
    trackEl.textContent = text;
    trackEl.style.setProperty(
      "--lofi-marquee",
      `${Math.max(9, Math.min(28, text.length * 0.38)).toFixed(1)}s`
    );
  };

  const updateProgress = () => {
    const total = endsAt - startedAt;
    const ratio = total > 0 ? Math.min(1, Math.max(0, (Date.now() - startedAt) / total)) : 0;
    progressFill.style.width = `${(ratio * 100).toFixed(1)}%`;
  };

  const fetchMeta = async () => {
    try {
      const res = await fetch(LOFI_META_URL, { cache: "no-store", credentials: "omit" });
      if (!res.ok) throw new Error("meta unavailable");
      const data = await res.json();
      const label = formatTrack(data);
      if (!label) throw new Error("no track");
      hasMeta = true;
      setTrack(label);
      startedAt = parseLautTime(data.started_at);
      endsAt = parseLautTime(data.ends_at);
      updateProgress();
    } catch {
      if (!hasMeta) setTrack("Lofi Radio · Live");
    }
  };

  const startPolling = () => {
    if (pollId) return;
    fetchMeta();
    pollId = setInterval(fetchMeta, LOFI_POLL_MS);
  };

  const stopPolling = () => {
    clearInterval(pollId);
    pollId = null;
  };

  const setPlaying = (state) => {
    playing = state;
    widget.classList.toggle("playing", state);
    playBtn.setAttribute("aria-pressed", String(state));
    playBtn.setAttribute("aria-label", state ? "Pause lofi radio" : "Play lofi radio");
    playIcon.textContent = state ? "❚❚" : "▶";
    if (state) {
      progressId = setInterval(updateProgress, 1000);
      if (!document.hidden) startPolling();
    } else {
      clearInterval(progressId);
      progressId = null;
      stopPolling();
      progressFill.style.width = "0%";
    }
  };

  const togglePlayback = async () => {
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    try {
      audio.src = LOFI_STREAM_URL;
      audio.load();
      await audio.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
      showToast("Lofi radio is unavailable right now.");
    }
  };

  audio.addEventListener("error", () => {
    if (!playing) return;
    setPlaying(false);
    showToast("Lofi radio stream dropped. Try again in a moment.");
  });

  playBtn.addEventListener("click", togglePlayback);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopPolling();
    else if (playing) startPolling();
  });

  fetchMeta();

  return { toggle: togglePlayback };
}

/* Pomodoro Modal & Background Timer */
export function setupPomodoro(closeRight) {
  const modal = byId("pomodoro-modal");
  const openBtn = byId("open-pomodoro-btn");
  const closeBtn = byId("pomo-close");
  const startBtn = byId("pomo-start-btn");
  const resetBtn = byId("pomo-reset-btn");
  const timeEl = byId("pomo-time");
  const labelEl = byId("pomo-label");
  const barEl = byId("pomo-bar-fill");
  const miniTime = byId("pomo-mini-time");
  const miniState = byId("pomo-mini-state");
  const presetBtns = document.querySelectorAll(".pomo-preset-btn");

  const PRESETS = {
    focus: { sec: 25 * 60, label: "Focus session" },
    short: { sec: 5 * 60, label: "Short break" },
    long: { sec: 15 * 60, label: "Long break" },
  };

  let mode = "focus";
  let totalSec = PRESETS.focus.sec;
  let remainingSec = totalSec;
  let timerId = null;

  const formatMmSs = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const render = () => {
    const txt = formatMmSs(remainingSec);
    timeEl.textContent = txt;
    miniTime.textContent = txt;
    labelEl.textContent = PRESETS[mode].label;
    barEl.style.width = `${Math.max(0, (remainingSec / totalSec) * 100)}%`;
    miniState.textContent = timerId ? "Running" : remainingSec < totalSec ? "Paused" : "Ready";
    startBtn.textContent = timerId ? "Pause" : remainingSec < totalSec ? "Resume" : "Start";
  };

  const pause = () => {
    clearInterval(timerId);
    timerId = null;
    render();
  };

  const start = () => {
    if (timerId) {
      pause();
      return;
    }
    if (remainingSec <= 0) remainingSec = totalSec;
    timerId = setInterval(() => {
      remainingSec -= 1;
      if (remainingSec <= 0) {
        remainingSec = 0;
        pause();
        playChime();
        showToast(`🍅 ${PRESETS[mode].label} finished!`);
      } else {
        render();
      }
    }, 1000);
    render();
  };

  const reset = () => {
    pause();
    remainingSec = totalSec;
    render();
  };

  const openModal = () => {
    closeRight();
    modal.classList.remove("hidden");
  };
  const closeModal = () => modal.classList.add("hidden");

  openBtn.addEventListener("click", openModal);
  closeBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  startBtn.addEventListener("click", start);
  resetBtn.addEventListener("click", reset);

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.dataset.preset || "focus";
      totalSec = PRESETS[mode].sec;
      presetBtns.forEach((b) => b.classList.toggle("active", b === btn));
      reset();
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) closeModal();
  });

  render();
  return { openModal };
}

/* Playful Cute Cursor + Sparkle Trail (Desktop Only) */
export function setupCuteCursor() {
  const toggleBtn = byId("cursor-toggle-btn");
  const layer = byId("cursor-sparkle-layer");
  const glyphs = ["✦", "✧", "•", "⋆"];
  const colors = ["var(--accent)", "var(--accent-2)", "#f5c2e7", "#fbbf24"];

  let enabled = true;
  try {
    const saved = localStorage.getItem("gado-cute-cursor");
    if (saved === "0") enabled = false;
  } catch {
    // ignore
  }

  const apply = (state) => {
    enabled = state;
    document.body.classList.toggle("cute-cursor", enabled);
    toggleBtn.setAttribute("aria-pressed", String(enabled));
    toggleBtn.textContent = enabled ? "ON" : "OFF";
    try {
      localStorage.setItem("gado-cute-cursor", enabled ? "1" : "0");
    } catch {
      // ignore
    }
  };

  toggleBtn.addEventListener("click", () => apply(!enabled));
  apply(enabled);

  let lastSpawn = 0;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  document.addEventListener(
    "pointermove",
    (e) => {
      if (!enabled || !finePointer.matches) return;
      const now = performance.now();
      if (now - lastSpawn < 55) return;
      lastSpawn = now;

      const dot = document.createElement("span");
      dot.className = "cursor-sparkle";
      dot.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      dot.style.left = `${e.clientX}px`;
      dot.style.top = `${e.clientY}px`;
      dot.style.color = colors[Math.floor(Math.random() * colors.length)];
      layer.appendChild(dot);
      setTimeout(() => dot.remove(), 680);
    },
    { passive: true }
  );

  return { toggle: () => apply(!enabled) };
}

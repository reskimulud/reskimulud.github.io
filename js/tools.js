import { byId, showToast, playChime } from "./utils.js";

const LOFI_STREAM_URL = "https://stream.laut.fm/lofi";
const LOFI_META_URL = "https://api.laut.fm/station/lofi/current_song";
const LOFI_POLL_MS = 30000;

function collectHttpsUrls(value, out) {
  if (typeof value === "string") {
    if (value.startsWith("https://")) out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectHttpsUrls(item, out);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectHttpsUrls(item, out);
  }
  return out;
}

export function lofiArtwork(meta, fallbackUrl) {
  const urls = [];
  for (const key of ["artwork", "image", "images", "cover", "thumbnail"]) {
    collectHttpsUrls(meta?.[key], urls);
  }
  const unique = [...new Set(urls)].slice(0, 4);
  if (unique.length) return unique.map((src) => ({ src }));
  return [{ src: fallbackUrl, sizes: "512x512", type: "image/png" }];
}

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
  const mediaSession = "mediaSession" in navigator ? navigator.mediaSession : null;
  const fallbackArtwork = new URL("assets/cat-logo.png", document.baseURI).href;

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

  const setMediaMetadata = (data) => {
    if (!mediaSession || typeof MediaMetadata === "undefined") return;
    const title = String(data?.title || "").trim().slice(0, 140);
    const artist = String(data?.artist?.name || data?.artist || "").trim().slice(0, 100);
    mediaSession.metadata = new MediaMetadata({
      title: title || "Lofi Radio · Live",
      artist: artist || "laut.fm",
      album: "Lofi Radio · laut.fm",
      artwork: lofiArtwork(data, fallbackArtwork),
    });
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
      setMediaMetadata(data);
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
    if (mediaSession) mediaSession.playbackState = state ? "playing" : "paused";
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

  setMediaMetadata(null);
  if (mediaSession) {
    mediaSession.playbackState = "none";
    const handlers = {
      play: () => {
        if (!playing) togglePlayback();
      },
      pause: () => {
        if (playing) togglePlayback();
      },
      stop: () => {
        if (playing) togglePlayback();
      },
    };
    for (const [action, handler] of Object.entries(handlers)) {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // unsupported media action
      }
    }
  }

  fetchMeta();

  return { toggle: togglePlayback };
}

/* Pomodoro Modal & Background Timer */
export function isFocusActive(mode, running) {
  return mode === "focus" && Boolean(running);
}

export function setupPomodoro(closeRight, onFocusChange) {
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
  let focusActive = false;

  const syncFocus = () => {
    const next = isFocusActive(mode, timerId !== null);
    if (next === focusActive) return;
    focusActive = next;
    onFocusChange?.(next);
  };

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
    syncFocus();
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
  return { openModal, isFocusing: () => focusActive };
}

/* Developer-style Cursor (Desktop Only) */
export function setupDevCursor() {
  const toggleBtn = byId("cursor-toggle-btn");

  let enabled = true;
  try {
    const saved = localStorage.getItem("gado-dev-cursor");
    if (saved === "0") enabled = false;
  } catch {
    // ignore
  }

  const apply = (state) => {
    enabled = state;
    document.body.classList.toggle("dev-cursor", enabled);
    toggleBtn.setAttribute("aria-pressed", String(enabled));
    toggleBtn.textContent = enabled ? "ON" : "OFF";
    try {
      localStorage.setItem("gado-dev-cursor", enabled ? "1" : "0");
    } catch {
      // ignore
    }
  };

  toggleBtn.addEventListener("click", () => apply(!enabled));
  apply(enabled);

  return { toggle: () => apply(!enabled) };
}

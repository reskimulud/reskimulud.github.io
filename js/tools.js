import { byId, showToast, getAudioCtx, playChime } from "./utils.js";

/* Web Audio Multi-Mode Ambient Synth */
export function setupAmbientPlayer() {
  const widget = byId("ambient-widget");
  const fab = byId("ambient-fab");
  const fabLabel = byId("ambient-fab-label");
  const panel = byId("ambient-panel");
  const collapseBtn = byId("ambient-collapse");
  const playBtn = byId("ambient-play-btn");
  const volInput = byId("ambient-volume");
  const nowPlaying = byId("ambient-now-playing");
  const modeBtns = document.querySelectorAll(".ambient-mode-btn");

  const MODE_LABELS = {
    rain: "Rain",
    vinyl: "Vinyl",
    brown: "Brown Noise",
    lofi: "Lo-fi Pad",
  };

  let currentMode = "rain";
  let isPlaying = false;
  let activeCleanup = null;
  let masterGain = null;

  const createNoiseBuffer = (ctx, type) => {
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    if (type === "pink") {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
        b6 = white * 0.115926;
      }
    } else if (type === "brown") {
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 0.85;
      }
    } else {
      for (let i = 0; i < len; i++) {
        // Vinyl crackle sparse pops + gentle hiss
        const pop = Math.random() > 0.9988 ? (Math.random() * 2 - 1) * 0.55 : 0;
        data[i] = (Math.random() * 2 - 1) * 0.015 + pop;
      }
    }
    return buffer;
  };

  const stopSound = () => {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    isPlaying = false;
    playBtn.textContent = "Play";
    fab.classList.remove("playing");
    fabLabel.textContent = "Ambient";
    nowPlaying.textContent = "Off";
  };

  const startSound = (mode) => {
    stopSound();
    const ctx = getAudioCtx();
    if (!ctx) {
      showToast("Web Audio API is not supported in this browser.");
      return;
    }
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime((Number(volInput.value) / 100) * 0.45, ctx.currentTime);
    masterGain.connect(ctx.destination);

    const nodes = [];
    let intervalId = null;

    if (mode === "rain") {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, "pink");
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1050;
      filter.Q.value = 0.45;
      src.connect(filter).connect(masterGain);
      src.start();
      nodes.push(src);
    } else if (mode === "brown") {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, "brown");
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 340;
      src.connect(filter).connect(masterGain);
      src.start();
      nodes.push(src);
    } else if (mode === "vinyl") {
      const hiss = ctx.createBufferSource();
      hiss.buffer = createNoiseBuffer(ctx, "brown");
      hiss.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 500;
      const hissGain = ctx.createGain();
      hissGain.gain.value = 0.32;
      hiss.connect(lp).connect(hissGain).connect(masterGain);
      hiss.start();

      const crackle = ctx.createBufferSource();
      crackle.buffer = createNoiseBuffer(ctx, "vinyl");
      crackle.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1400;
      const crackleGain = ctx.createGain();
      crackleGain.gain.value = 0.65;
      crackle.connect(hp).connect(crackleGain).connect(masterGain);
      crackle.start();
      nodes.push(hiss, crackle);
    } else if (mode === "lofi") {
      // Soft looping chord drone: Fmaj7 -> Em7 -> Dm7 -> Cmaj7
      const chords = [
        [174.61, 220.0, 261.63, 329.63],
        [164.81, 196.0, 246.94, 293.66],
        [146.83, 174.61, 220.0, 261.63],
        [130.81, 164.81, 196.0, 246.94],
      ];
      let chordIdx = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 620;
      filter.Q.value = 1.1;
      filter.connect(masterGain);

      const triggerChord = () => {
        const now = ctx.currentTime;
        const notes = chords[chordIdx % chords.length];
        chordIdx += 1;
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const noteGain = ctx.createGain();
          osc.type = i % 2 === 0 ? "triangle" : "sine";
          osc.frequency.setValueAtTime(freq, now);
          osc.detune.setValueAtTime((Math.random() - 0.5) * 7, now);
          noteGain.gain.setValueAtTime(0.0001, now);
          noteGain.gain.exponentialRampToValueAtTime(0.09, now + 0.9);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.9);
          osc.connect(noteGain).connect(filter);
          osc.start(now);
          osc.stop(now + 4.1);
        });
      };

      triggerChord();
      intervalId = setInterval(triggerChord, 4000);
    }

    activeCleanup = () => {
      if (intervalId) clearInterval(intervalId);
      nodes.forEach((n) => {
        try {
          n.stop();
        } catch {
          // ignore
        }
      });
      if (masterGain) {
        try {
          masterGain.disconnect();
        } catch {
          // ignore
        }
        masterGain = null;
      }
    };

    currentMode = mode;
    isPlaying = true;
    playBtn.textContent = "Pause";
    fab.classList.add("playing");
    fabLabel.textContent = MODE_LABELS[mode] || mode;
    nowPlaying.textContent = `Playing · ${MODE_LABELS[mode] || mode}`;
  };

  const toggleOpen = (open) => {
    panel.classList.toggle("hidden", !open);
    widget.classList.toggle("collapsed", !open);
    fab.setAttribute("aria-expanded", String(open));
  };

  fab.addEventListener("click", () => toggleOpen(panel.classList.contains("hidden")));
  collapseBtn.addEventListener("click", () => toggleOpen(false));

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.mode || "rain";
      currentMode = mode;
      modeBtns.forEach((b) => b.classList.toggle("active", b === btn));
      if (isPlaying) startSound(mode);
    });
  });

  playBtn.addEventListener("click", () => {
    if (isPlaying) stopSound();
    else startSound(currentMode);
  });

  volInput.addEventListener("input", () => {
    if (masterGain) {
      masterGain.gain.setTargetAtTime((Number(volInput.value) / 100) * 0.45, getAudioCtx().currentTime, 0.05);
    }
  });

  return {
    toggle: () => (isPlaying ? stopSound() : startSound(currentMode)),
  };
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

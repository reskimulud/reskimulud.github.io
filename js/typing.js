import { byId, escapeHtml, showToast } from "./utils.js";

const TYPING_PROMPTS = [
  "it works on my machine nobody touch anything until after the demo and maybe grab a fresh cup of coffee while gradle finishes syncing",
  "first solve the problem then write the code simplicity is prerequisite for reliability and clean git history saves your future self",
  "weeks of coding can save you hours of planning so read the error message carefully before rewriting the whole project at midnight",
  "make it work make it right make it fast small shipping increments beat giant unfinished ideas sitting quietly in a forgotten branch",
  "good software feels effortless to use because someone cared about edge cases keyboard shortcuts clear copy and calm visual hierarchy",
];

export function setupTypingTest(closeRight) {
  const modal = byId("typing-modal");
  const openBtn = byId("open-typing-btn");
  const closeBtn = byId("typing-close");
  const stage = byId("typing-stage");
  const wordsEl = byId("typing-words");
  const input = byId("typing-input");
  const timerEl = byId("typing-timer");
  const wpmEl = byId("typing-wpm");
  const accEl = byId("typing-acc");
  const hintEl = byId("typing-hint");
  const bestEl = byId("typing-best-wpm");
  const restartBtn = byId("typing-restart-btn");
  const newBtn = byId("typing-new-btn");
  const durBtns = document.querySelectorAll(".typing-dur-btn");

  let duration = 15;
  let remaining = duration;
  let promptText = TYPING_PROMPTS[0];
  let started = false;
  let finished = false;
  let timerId = null;
  let startTime = 0;

  const loadBest = () => {
    try {
      const val = Number(localStorage.getItem("gado-typing-best") || 0);
      bestEl.textContent = val > 0 ? val : "—";
      return val;
    } catch {
      return 0;
    }
  };

  const saveBest = (wpm) => {
    const prev = loadBest();
    if (wpm > prev) {
      try {
        localStorage.setItem("gado-typing-best", String(wpm));
      } catch {
        // ignore
      }
      bestEl.textContent = wpm;
      showToast(`🏆 New typing best: ${wpm} WPM!`);
    }
  };

  const renderChars = (typed = "") => {
    wordsEl.innerHTML = promptText
      .split("")
      .map((ch, idx) => {
        let cls = "typing-char";
        if (idx < typed.length) {
          cls += typed[idx] === ch ? " correct" : " incorrect";
        } else if (idx === typed.length && !finished) {
          cls += " current";
        }
        return `<span class="${cls}">${escapeHtml(ch)}</span>`;
      })
      .join("");
  };

  const calcStats = (typed, elapsedSec) => {
    let correct = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === promptText[i]) correct += 1;
    }
    const acc = typed.length ? Math.round((correct / typed.length) * 100) : 100;
    const mins = Math.max(elapsedSec / 60, 1 / 60);
    const wpm = Math.round(correct / 5 / mins);
    return { wpm, acc };
  };

  const finishTest = () => {
    clearInterval(timerId);
    timerId = null;
    finished = true;
    input.disabled = true;
    const elapsed = (Date.now() - startTime) / 1000 || duration;
    const { wpm, acc } = calcStats(input.value, elapsed);
    wpmEl.textContent = wpm;
    accEl.textContent = acc;
    hintEl.textContent = `Done! ${wpm} WPM · ${acc}% accuracy. Press Restart to try again.`;
    renderChars(input.value);
    saveBest(wpm);
  };

  const resetTest = (pickNew = false) => {
    clearInterval(timerId);
    timerId = null;
    started = false;
    finished = false;
    remaining = duration;
    if (pickNew) {
      const others = TYPING_PROMPTS.filter((p) => p !== promptText);
      promptText = others[Math.floor(Math.random() * others.length)] || TYPING_PROMPTS[0];
    }
    input.disabled = false;
    input.value = "";
    timerEl.textContent = duration;
    wpmEl.textContent = "0";
    accEl.textContent = "100";
    hintEl.textContent = "Click the box above and start typing — timer begins on your first keystroke.";
    renderChars("");
  };

  const openModal = () => {
    closeRight();
    modal.classList.remove("hidden");
    resetTest(false);
    setTimeout(() => input.focus(), 40);
  };

  const closeModal = () => {
    clearInterval(timerId);
    timerId = null;
    modal.classList.add("hidden");
  };

  openBtn.addEventListener("click", openModal);
  closeBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  stage.addEventListener("click", () => {
    if (!finished) input.focus();
  });

  input.addEventListener("input", () => {
    if (finished) return;
    const typed = input.value.slice(0, promptText.length);
    if (input.value !== typed) input.value = typed;

    if (!started && typed.length > 0) {
      started = true;
      startTime = Date.now();
      timerId = setInterval(() => {
        remaining -= 1;
        timerEl.textContent = Math.max(0, remaining);
        const { wpm, acc } = calcStats(input.value, (Date.now() - startTime) / 1000);
        wpmEl.textContent = wpm;
        accEl.textContent = acc;
        if (remaining <= 0) finishTest();
      }, 1000);
    }

    renderChars(typed);
    if (started) {
      const { wpm, acc } = calcStats(typed, (Date.now() - startTime) / 1000);
      wpmEl.textContent = wpm;
      accEl.textContent = acc;
    }
    if (typed.length >= promptText.length) finishTest();
  });

  durBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      duration = Number(btn.dataset.duration) || 15;
      durBtns.forEach((b) => b.classList.toggle("active", b === btn));
      resetTest(false);
      input.focus();
    });
  });

  restartBtn.addEventListener("click", () => {
    resetTest(false);
    input.focus();
  });
  newBtn.addEventListener("click", () => {
    resetTest(true);
    input.focus();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) closeModal();
  });

  loadBest();
  renderChars("");
  return { openModal };
}

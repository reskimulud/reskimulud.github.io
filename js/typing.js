import { byId, escapeHtml, showToast } from "./utils.js";

export const TYPING_PROMPTS = [
  "it works on my machine nobody touch anything until after the demo and maybe grab a fresh cup of coffee while gradle finishes syncing",
  "first solve the problem then write the code simplicity is prerequisite for reliability and clean git history saves your future self",
  "weeks of coding can save you hours of planning so read the error message carefully before rewriting the whole project at midnight",
  "make it work make it right make it fast small shipping increments beat giant unfinished ideas sitting quietly in a forgotten branch",
  "good software feels effortless to use because someone cared about edge cases keyboard shortcuts clear copy and calm visual hierarchy",
  "every bug is a tiny mystery with a stack trace read the logs ask the dumb question and write the small test that proves the fix",
  "a good commit message explains why not just what keep the diff focused and let the reviewer follow your reasoning without a meeting",
  "coffee goes in ideas come out the compiler is honest and the tests are the only coworkers who never change their mind",
  "refactor small rename often delete what you no longer need and resist the urge to rewrite everything on a friday afternoon",
  "the terminal is a quiet room with a blinking cursor type the command read the output and try again until the light turns green",
  "documentation is a love letter to your future self write down the strange workaround before the context fades from memory",
  "ship the boring version first measure what users actually do then polish the edges that people touch every single day",
  "dark mode is not a feature it is a lifestyle choose colors with care and keep contrast kind to tired eyes at two in the morning",
  "a static site can do more than you think local storage a few apis and a little curiosity go a long way without a server",
];

export const CHALLENGE_WORD_COUNT = 25;

export function pickPrompt(exclude = "") {
  const pool = TYPING_PROMPTS.filter((p) => p !== exclude);
  const list = pool.length ? pool : TYPING_PROMPTS;
  return list[Math.floor(Math.random() * list.length)];
}

export function pickChallengePrompt(prompts = TYPING_PROMPTS, rng = Math.random, count = CHALLENGE_WORD_COUNT) {
  const words = prompts.flatMap((prompt) => prompt.trim().split(/\s+/).filter(Boolean));
  for (let i = words.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [words[i], words[j]] = [words[j], words[i]];
  }
  return words.slice(0, Math.min(count, words.length)).join(" ");
}

// Counts newly typed characters (including mistakes later erased) so accuracy tracks keystrokes.
export function diffKeystrokes(prev = "", next = "", prompt = "") {
  let start = 0;
  while (start < prev.length && start < next.length && prev[start] === next[start]) start += 1;

  let prevEnd = prev.length;
  let nextEnd = next.length;
  while (prevEnd > start && nextEnd > start && prev[prevEnd - 1] === next[nextEnd - 1]) {
    prevEnd -= 1;
    nextEnd -= 1;
  }

  const added = next.slice(start, nextEnd);
  let correct = 0;
  for (let i = 0; i < added.length; i += 1) {
    if (added[i] === prompt[start + i]) correct += 1;
  }
  return { total: added.length, correct };
}

export function computeTypingStats({ typed = "", prompt = "", elapsedSec = 0, totalKeys = 0, correctKeys = 0 }) {
  let correct = 0;
  for (let i = 0; i < typed.length; i += 1) {
    if (typed[i] === prompt[i]) correct += 1;
  }
  const acc = totalKeys > 0 ? Math.round((correctKeys / totalKeys) * 100) : 100;
  const mins = Math.max(elapsedSec / 60, 1 / 60);
  const wpm = Math.round(correct / 5 / mins);
  return { wpm, acc };
}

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
  const challengeBtn = byId("typing-challenge-btn");
  const randomBtn = byId("typing-random-btn");
  const durBtns = document.querySelectorAll(".typing-dur-btn[data-duration]");

  let duration = 15;
  let remaining = duration;
  let promptText = pickPrompt();
  let started = false;
  let finished = false;
  let timerId = null;
  let startTime = 0;
  let lastValue = "";
  let totalKeys = 0;
  let correctKeys = 0;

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

  const calcStats = (typed, elapsedSec) =>
    computeTypingStats({ typed, prompt: promptText, elapsedSec, totalKeys, correctKeys });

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
    lastValue = "";
    totalKeys = 0;
    correctKeys = 0;
    if (pickNew) promptText = pickPrompt(promptText);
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
    resetTest(true);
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

    const delta = diffKeystrokes(lastValue, typed, promptText);
    totalKeys += delta.total;
    correctKeys += delta.correct;
    lastValue = typed;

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
  challengeBtn.addEventListener("click", () => {
    promptText = pickChallengePrompt();
    resetTest(false);
    input.focus();
  });
  randomBtn.addEventListener("click", () => {
    resetTest(true);
    input.focus();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) closeModal();
  });

  loadBest();
  renderChars("");
  return { openModal, close: closeModal };
}

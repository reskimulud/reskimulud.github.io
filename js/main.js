import { byId, applyTheme, showToast } from "./utils.js";
import { initData, openSurprise, randomQuote, openRandomBookmark } from "./data.js";
import {
  setupDrawers,
  setupScrollToTop,
  setupPawTrail,
  setupEasterEggs,
  setupImageFallbacks,
} from "./navigation.js";
import { setupWorldClock } from "./worldclock.js";
import { setupLofiRadio, setupPomodoro, setupDevCursor } from "./tools.js";
import { setupAstroWidgets } from "./astro.js";
import { setupTypingTest } from "./typing.js";
import { setupDevToolbox } from "./devtools.js";
import { setupTerminal } from "./terminal.js";
import { setupSketchpad } from "./sketch.js";
import { setupSnake } from "./snake.js";
import { setupCatRun } from "./catrun.js";
import { setupMinesweeper } from "./minesweeper.js";
import { setupSearch } from "./search.js";
import { setupCat } from "./cat.js";

const GAME_LOCKED_MESSAGE = "Games are locked during Pomodoro focus mode.";
const GAME_BUTTON_IDS = [
  "open-typing-btn",
  "open-sketch-btn",
  "open-snake-btn",
  "open-catrun-btn",
  "open-mines-btn",
];

async function init() {
  try {
    const savedTheme = localStorage.getItem("gado-theme");
    if (savedTheme) applyTheme(savedTheme);
  } catch {
    // Ignore storage restriction
  }

  byId("theme-select").addEventListener("change", (e) => applyTheme(e.target.value));

  const { closeRight } = setupDrawers();
  setupScrollToTop();
  setupPawTrail();
  const worldClock = setupWorldClock();
  setupAstroWidgets();

  let focusActive = false;
  let typing;
  let sketch;
  let snake;
  let catrun;
  let mines;
  let cat;

  const setGameButtonsLocked = (locked) => {
    GAME_BUTTON_IDS.forEach((id) => {
      const btn = byId(id);
      btn.disabled = locked;
      btn.setAttribute("aria-disabled", String(locked));
    });
  };

  const guardGame = (open) => () => {
    if (focusActive) {
      showToast(GAME_LOCKED_MESSAGE);
      return;
    }
    open();
  };

  const applyFocus = (active) => {
    focusActive = Boolean(active);
    document.body.classList.toggle("focus-mode", focusActive);
    setGameButtonsLocked(focusActive);
    if (focusActive) {
      typing?.close();
      sketch?.close();
      snake?.close();
      catrun?.close();
      mines?.close();
    }
    cat?.setFocus(focusActive);
  };

  const lofi = setupLofiRadio();
  const pomo = setupPomodoro(closeRight, applyFocus);
  typing = setupTypingTest(closeRight);
  const cursor = setupDevCursor();
  const toolbox = setupDevToolbox();
  sketch = setupSketchpad();
  snake = setupSnake();
  catrun = setupCatRun();
  mines = setupMinesweeper();
  cat = setupCat();

  const openTypingGame = guardGame(typing.openModal);
  const openSketchGame = guardGame(sketch.open);
  const openSnakeGame = guardGame(snake.open);
  const openCatRunGame = guardGame(catrun.open);
  const openMinesGame = guardGame(mines.open);
  const isFocusActive = () => focusActive;

  const terminal = setupTerminal({
    applyTheme,
    toggleLofi: lofi.toggle,
    openTyping: openTypingGame,
    openPomodoro: pomo.openModal,
    openToolbox: toolbox.open,
    openSketch: openSketchGame,
    openSnake: openSnakeGame,
    openCatRun: openCatRunGame,
    openMines: openMinesGame,
    worldClock,
    toggleCursor: cursor.toggle,
    toggleCat: cat.toggle,
    isFocusActive,
    randomQuote,
    openSurprise,
    randomBookmark: openRandomBookmark,
  });
  setupSearch({
    applyTheme,
    openTyping: openTypingGame,
    openPomodoro: pomo.openModal,
    openToolbox: toolbox.open,
    openTerminal: terminal.open,
    openSketch: openSketchGame,
    openSnake: openSnakeGame,
    openCatRun: openCatRunGame,
    openMines: openMinesGame,
    openWorldClock: worldClock.open,
    toggleLofi: lofi.toggle,
    toggleCursor: cursor.toggle,
    toggleCat: cat.toggle,
    isFocusActive,
    openSurprise,
    randomQuote,
    randomBookmark: openRandomBookmark,
  });
  byId("open-toolbox-btn").addEventListener("click", () => toolbox.open());
  byId("open-sketch-btn").addEventListener("click", openSketchGame);
  byId("open-snake-btn").addEventListener("click", openSnakeGame);
  byId("open-catrun-btn").addEventListener("click", openCatRunGame);
  byId("open-mines-btn").addEventListener("click", openMinesGame);
  byId("open-terminal-btn").addEventListener("click", () => terminal.open());
  byId("open-terminal-panel-btn").addEventListener("click", () => terminal.open());
  setupEasterEggs({ meow: cat.meow, openSnake: openSnakeGame });
  setupImageFallbacks();

  byId("copy-cmd-btn").addEventListener("click", async () => {
    const btn = byId("copy-cmd-btn");
    const text = byId("terminal-cmd").textContent.trim();
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = "Copy"), 1600);
    } catch {
      btn.textContent = "Failed";
      setTimeout(() => (btn.textContent = "Copy"), 1600);
    }
  });

  initData();
}

init();

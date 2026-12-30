import { byId, applyTheme } from "./utils.js";
import { initData, getLinkPool, openSurprise, randomQuote, openRandomBookmark } from "./data.js";
import {
  setupDrawers,
  setupScrollToTop,
  setupWibClock,
  setupCommandPalette,
  setupEasterEggs,
  setupImageFallbacks,
} from "./navigation.js";
import { setupLofiRadio, setupPomodoro, setupDevCursor } from "./tools.js";
import { setupAstroWidgets } from "./astro.js";
import { setupTypingTest } from "./typing.js";
import { setupDevToolbox } from "./devtools.js";
import { setupTerminal } from "./terminal.js";
import { setupSketchpad } from "./sketch.js";
import { setupSnake } from "./snake.js";
import { setupCatRun } from "./catrun.js";
import { setupSearch } from "./search.js";
import { setupCat } from "./cat.js";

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
  setupWibClock();
  setupAstroWidgets();
  const lofi = setupLofiRadio();
  const pomo = setupPomodoro(closeRight);
  const typing = setupTypingTest(closeRight);
  const cursor = setupDevCursor();
  const toolbox = setupDevToolbox();
  const sketch = setupSketchpad();
  const snake = setupSnake();
  const catrun = setupCatRun();
  const cat = setupCat();
  const terminal = setupTerminal({
    applyTheme,
    toggleLofi: lofi.toggle,
    openTyping: typing.openModal,
    openPomodoro: pomo.openModal,
    openToolbox: toolbox.open,
    openSketch: sketch.open,
    openSnake: snake.open,
    openCatRun: catrun.open,
    toggleCursor: cursor.toggle,
    toggleCat: cat.toggle,
    randomQuote,
    openSurprise,
    randomBookmark: openRandomBookmark,
  });
  const search = setupSearch({
    applyTheme,
    openTyping: typing.openModal,
    openPomodoro: pomo.openModal,
    openToolbox: toolbox.open,
    openTerminal: terminal.open,
    openSketch: sketch.open,
    openSnake: snake.open,
    openCatRun: catrun.open,
    toggleLofi: lofi.toggle,
    toggleCursor: cursor.toggle,
    toggleCat: cat.toggle,
    openSurprise,
    randomQuote,
    randomBookmark: openRandomBookmark,
  });
  byId("open-toolbox-btn").addEventListener("click", () => toolbox.open());
  byId("open-sketch-btn").addEventListener("click", () => sketch.open());
  byId("open-snake-btn").addEventListener("click", () => snake.open());
  byId("open-catrun-btn").addEventListener("click", () => catrun.open());
  byId("open-terminal-btn").addEventListener("click", () => terminal.open());
  byId("open-terminal-panel-btn").addEventListener("click", () => terminal.open());
  setupCommandPalette({
    openPomodoro: pomo.openModal,
    openTyping: typing.openModal,
    openToolbox: toolbox.open,
    openSketch: sketch.open,
    openTerminal: terminal.open,
    openSnake: snake.open,
    openCatRun: catrun.open,
    openSearch: search.open,
    toggleLofi: lofi.toggle,
    toggleCursor: cursor.toggle,
    toggleCat: cat.toggle,
    openSurprise,
    randomQuote,
    randomBookmark: openRandomBookmark,
    getLinks: getLinkPool,
  });
  setupEasterEggs({ meow: cat.meow, openSnake: snake.open });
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

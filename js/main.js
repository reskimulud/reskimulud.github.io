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
  setupCommandPalette({
    openPomodoro: pomo.openModal,
    openTyping: typing.openModal,
    toggleLofi: lofi.toggle,
    toggleCursor: cursor.toggle,
    openSurprise,
    randomQuote,
    randomBookmark: openRandomBookmark,
    getLinks: getLinkPool,
  });
  setupEasterEggs();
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

import { byId, escapeHtml, safeUrl, applyTheme, showToast } from "./utils.js";

const KONAMI = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

/* Navigation Drawers (Left Sidebar + Right Panel) */
export function setupDrawers() {
  const sidebar = byId("sidebar");
  const sidebarBackdrop = byId("sidebar-backdrop");
  const sidebarToggle = byId("sidebar-toggle");
  const sidebarClose = byId("sidebar-close");

  const rightPanel = byId("right-panel");
  const rightBackdrop = byId("right-backdrop");
  const rightToggle = byId("right-panel-toggle");
  const rightClose = byId("right-panel-close");

  const closeSidebar = () => {
    sidebar.classList.remove("open");
    sidebarBackdrop.classList.remove("open");
    sidebarToggle.setAttribute("aria-expanded", "false");
  };

  const closeRight = () => {
    rightPanel.classList.remove("open");
    rightBackdrop.classList.remove("open");
    rightToggle.setAttribute("aria-expanded", "false");
  };

  const openSidebar = () => {
    closeRight();
    sidebar.classList.add("open");
    sidebarBackdrop.classList.add("open");
    sidebarToggle.setAttribute("aria-expanded", "true");
  };

  const openRight = () => {
    closeSidebar();
    rightPanel.classList.add("open");
    rightBackdrop.classList.add("open");
    rightToggle.setAttribute("aria-expanded", "true");
  };

  sidebarToggle.addEventListener("click", () => {
    if (sidebar.classList.contains("open")) closeSidebar();
    else openSidebar();
  });
  sidebarClose.addEventListener("click", closeSidebar);
  sidebarBackdrop.addEventListener("click", closeSidebar);

  rightToggle.addEventListener("click", () => {
    if (rightPanel.classList.contains("open")) closeRight();
    else openRight();
  });
  rightClose.addEventListener("click", closeRight);
  rightBackdrop.addEventListener("click", closeRight);

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", closeSidebar);
  });

  // Active nav highlight while scrolling
  const sections = document.querySelectorAll(".scroll-section");
  const navLinks = document.querySelectorAll(".nav-link");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.getAttribute("id");
          navLinks.forEach((a) => {
            a.classList.toggle("active", a.getAttribute("href") === `#${id}`);
          });
        }
      },
      { rootMargin: "-25% 0px -65% 0px" }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  return { closeRight };
}

export function setupScrollToTop() {
  const btn = byId("scroll-top-btn");
  const onScroll = () => {
    btn.classList.toggle("hidden", window.scrollY < 320);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  onScroll();
}

/* Live WIB Clock + Auto Status */
function getWibStatus(hour) {
  if (hour >= 0 && hour < 5) return { emoji: "🌙", text: "Probably asleep or deep in a bug" };
  if (hour >= 5 && hour < 9) return { emoji: "🌅", text: "Morning coffee & Gradle sync" };
  if (hour >= 9 && hour < 12) return { emoji: "💻", text: "Shipping code & pretending to focus" };
  if (hour >= 12 && hour < 14) return { emoji: "🍜", text: "Lunch break / scrolling memes" };
  if (hour >= 14 && hour < 18) return { emoji: "⚡", text: "Afternoon sprint & PR reviews" };
  if (hour >= 18 && hour < 21) return { emoji: "☕", text: "Winding down or tinkering" };
  return { emoji: "🦉", text: "Late-night side-project hours" };
}

export function setupWibClock() {
  const timeFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const dateFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const hourFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    hour12: false,
  });

  const tick = () => {
    const now = new Date();
    byId("wib-time").textContent = timeFmt.format(now);
    byId("wib-date").textContent = dateFmt.format(now);
    const hour = Number(hourFmt.format(now)) % 24;
    const status = getWibStatus(hour);
    byId("wib-status-emoji").textContent = status.emoji;
    byId("wib-status-text").textContent = status.text;
  };
  tick();
  setInterval(tick, 1000);
}

/* Command Palette, Easter Eggs & Image Fallbacks */
export function setupCommandPalette({
  openPomodoro,
  openTyping,
  openToolbox,
  openSketch,
  openTerminal,
  openSnake,
  openCatRun,
  openSearch,
  toggleLofi,
  toggleCursor,
  toggleCat,
  openSurprise,
  randomQuote,
  randomBookmark,
  getLinks,
}) {
  const modal = byId("cmd-modal");
  const input = byId("cmd-input");
  const results = byId("cmd-results");

  const getActions = () => [
    { label: "Go to Overview", meta: "Section", run: () => (location.hash = "#overview") },
    { label: "Go to Metrics & Graphs", meta: "Section", run: () => (location.hash = "#metrics") },
    { label: "Go to Repo Awards", meta: "Section", run: () => (location.hash = "#awards") },
    { label: "Go to GitHub Pages", meta: "Section", run: () => (location.hash = "#pages") },
    { label: "Go to Other Live URLs", meta: "Section", run: () => (location.hash = "#sites") },
    { label: "Go to Internet Rabbit Hole", meta: "Section", run: () => (location.hash = "#rabbit-hole") },
    { label: "Go to Guestbook", meta: "Section", run: () => (location.hash = "#guestbook") },
    { label: "Open Pomodoro Timer", meta: "Tool", run: openPomodoro },
    { label: "Open Mini Typing Test", meta: "Tool", run: openTyping },
    { label: "Open Dev Toolbox", meta: "Tool", run: openToolbox },
    { label: "Open Mini Terminal", meta: "Tool", run: openTerminal },
    { label: "Open Pixel Sketchpad", meta: "Tool", run: openSketch },
    ...(openSnake ? [{ label: "Open Nokia Snake", meta: "Game", run: openSnake }] : []),
    ...(openCatRun ? [{ label: "Open Cat Run", meta: "Game", run: openCatRun }] : []),
    ...(openSearch ? [{ label: "Search Everything", meta: "Ctrl+Space", run: openSearch }] : []),
    { label: "Toggle Lofi Radio", meta: "Audio", run: toggleLofi },
    { label: "Toggle Dev Cursor", meta: "UI", run: toggleCursor },
    { label: "Toggle Cat", meta: "UI", run: toggleCat },
    { label: "Scroll to Top", meta: "Action", run: () => window.scrollTo({ top: 0, behavior: "smooth" }) },
    { label: "Surprise Me (Random Repo)", meta: "Action", run: openSurprise },
    { label: "Shuffle Quote", meta: "Action", run: randomQuote },
    { label: "Open Random Bookmark", meta: "Action", run: randomBookmark },
    { label: "Theme: Midnight", meta: "Theme", run: () => applyTheme("midnight") },
    { label: "Theme: Tokyo Night", meta: "Theme", run: () => applyTheme("tokyo") },
    { label: "Theme: Catppuccin", meta: "Theme", run: () => applyTheme("catppuccin") },
    { label: "Theme: Retro Amber", meta: "Theme", run: () => applyTheme("amber") },
    ...(getLinks ? getLinks() : []).map((item) => ({
      label: item.name,
      meta: item.isPrivate ? "Private Live" : item.language,
      run: () => window.open(safeUrl(item.url), "_blank", "noopener,noreferrer"),
    })),
  ];

  const renderPalette = (q = "") => {
    const query = q.trim().toLowerCase();
    const matches = getActions()
      .filter((a) => !query || a.label.toLowerCase().includes(query) || String(a.meta).toLowerCase().includes(query))
      .slice(0, 14);

    if (!matches.length) {
      results.innerHTML = `<p class="empty" style="padding:12px;">No matches found.</p>`;
      return;
    }

    results.innerHTML = matches
      .map(
        (m, idx) =>
          `<button type="button" class="cmd-item" data-idx="${idx}"><strong>${escapeHtml(
            m.label
          )}</strong><span>${escapeHtml(m.meta)}</span></button>`
      )
      .join("");

    results.querySelectorAll(".cmd-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = matches[Number(btn.dataset.idx)];
        closePalette();
        picked?.run();
      });
    });
  };

  const openPalette = () => {
    modal.classList.remove("hidden");
    input.value = "";
    renderPalette("");
    input.focus();
  };

  const closePalette = () => {
    modal.classList.add("hidden");
  };

  byId("sidebar-cmd-btn").addEventListener("click", openPalette);
  byId("mobile-cmd-btn").addEventListener("click", openPalette);
  byId("cmd-close").addEventListener("click", closePalette);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closePalette();
  });
  input.addEventListener("input", (e) => renderPalette(e.target.value));

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (modal.classList.contains("hidden")) openPalette();
      else closePalette();
    } else if (e.key === "Escape" && !modal.classList.contains("hidden")) {
      closePalette();
    }
  });
}

export function setupEasterEggs({ meow, openSnake } = {}) {
  let seq = [];
  let typed = "";
  let avatarClicks = 0;
  let clockClicks = 0;
  let clockTimer = null;
  let gadoTimer = null;

  const toggleParty = () => {
    const active = document.body.classList.toggle("party-mode");
    showToast(active ? "🎉 Secret Party Mode activated!" : "Back to serious mode.");
  };

  const gadoMode = () => {
    document.body.classList.add("gado-mode");
    showToast("🥗 Gado-gado mode!");
    clearTimeout(gadoTimer);
    gadoTimer = setTimeout(() => document.body.classList.remove("gado-mode"), 2400);
  };

  document.addEventListener("keydown", (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    seq.push(key);
    seq = seq.slice(-KONAMI.length);
    if (KONAMI.every((k, i) => seq[i] === k)) {
      seq = [];
      toggleParty();
    }

    const target = e.target;
    const isTyping =
      target instanceof HTMLElement &&
      (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if (isTyping || e.ctrlKey || e.metaKey || e.altKey) {
      typed = "";
      return;
    }

    if (e.key.length === 1 && /[a-z]/i.test(e.key)) {
      typed = (typed + e.key.toLowerCase()).slice(-12);
      const words = [
        ["gado", gadoMode],
        ["meow", () => meow?.()],
        ["snake", () => openSnake?.()],
      ];
      for (const [word, run] of words) {
        if (typed.endsWith(word)) {
          typed = "";
          run();
          break;
        }
      }
    } else if (e.key === "Backspace") {
      typed = typed.slice(0, -1);
    } else if (e.key.length > 1 && e.key !== "Shift") {
      typed = "";
    }
  });

  byId("avatar").addEventListener("click", () => {
    avatarClicks += 1;
    if (avatarClicks >= 5) {
      avatarClicks = 0;
      toggleParty();
    }
  });

  byId("wib-time").addEventListener("click", () => {
    clockClicks += 1;
    clearTimeout(clockTimer);
    clockTimer = setTimeout(() => (clockClicks = 0), 900);
    if (clockClicks >= 3) {
      clockClicks = 0;
      clearTimeout(clockTimer);
      showToast("🕰️ WIB o'clock — Jakarta never sleeps.");
    }
  });
}

export function setupImageFallbacks() {
  document.querySelectorAll("img.fallback-hide").forEach((img) => {
    img.addEventListener("error", () => {
      const box = img.closest(".chart-box");
      if (box) box.classList.add("hidden");
    });
  });
}

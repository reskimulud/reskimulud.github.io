import { byId, escapeHtml, safeUrl, searchShortcutHint, setupModal, showToast, usesCommandKey } from "./utils.js";
import { getSearchData } from "./data.js";

const GAME_LOCKED_MESSAGE = "Games are locked during Pomodoro focus mode.";

const SECTIONS = [
  { label: "Overview", hint: "Hero, bio, social links & GitHub snapshot", icon: "🏠", hash: "#overview" },
  { label: "Metrics & Graphs", hint: "GitHub stats, isometric calendar, achievements, sponsors", icon: "📊", hash: "#metrics" },
  { label: "Repo Awards", hint: "Most starred, oldest, biggest, longest name, most forked, freshest push", icon: "🏆", hash: "#awards" },
  { label: "Now & Quote", hint: "Daily quote and currently playing / building", icon: "🕒", hash: "#now" },
  { label: "Topic Cloud", hint: "Repository topics filter", icon: "🏷️", hash: "#topics" },
  { label: "GitHub Pages", hint: "Directory of GitHub Pages projects", icon: "🌐", hash: "#pages" },
  { label: "Other Live URLs", hint: "Live experiments and web apps", icon: "🚀", hash: "#sites" },
  { label: "Releases & Lab", hint: "Published releases and quick terminal snippet", icon: "📦", hash: "#releases" },
  { label: "Activity & Gists", hint: "Recently pushed repos, languages and gists", icon: "📝", hash: "#activity" },
  { label: "Internet Rabbit Hole", hint: "Curated bookmarks and links", icon: "🕳️", hash: "#rabbit-hole" },
  { label: "Guestbook", hint: "Giscus comments backed by GitHub Discussions", icon: "💬", hash: "#guestbook" },
];

const THEMES = [
  { label: "Midnight", id: "midnight" },
  { label: "Tokyo Night", id: "tokyo" },
  { label: "Catppuccin", id: "catppuccin" },
  { label: "Retro Amber", id: "amber" },
];

export function filterSearchItems(items, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return items.slice(0, 14);
  const tokens = q.split(/\s+/);
  return items
    .map((item, idx) => {
      const title = String(item.title || "").toLowerCase();
      const hay = `${title} ${item.subtitle || ""} ${item.keywords || ""} ${item.type || ""}`.toLowerCase();
      if (!tokens.every((token) => hay.includes(token))) return null;
      let score = 5;
      if (title === q) score += 100;
      else if (title.startsWith(q)) score += 60;
      else if (title.includes(q)) score += 30;
      return { item, score, idx };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .slice(0, 40)
    .map((entry) => entry.item);
}

export function isSearchShortcut(e, commandKey) {
  const primary = commandKey ? e.metaKey : e.ctrlKey;
  if (!primary || e.altKey || e.shiftKey) return false;
  const key = String(e.key || "").toLowerCase();
  const isSpace = e.code === "Space" || e.key === " ";
  const isK = e.code === "KeyK" || key === "k";
  return isSpace || isK;
}

export function setupSearch(actions) {
  const modal = byId("search-modal");
  const input = byId("search-input");
  const resultsEl = byId("search-results");
  const base = setupModal(modal, byId("search-close"));
  const commandKey = usesCommandKey();
  const shortcutHint = byId("search-shortcut-hint");
  if (shortcutHint) shortcutHint.textContent = searchShortcutHint();

  let index = [];
  let view = [];
  let active = 0;

  const buildIndex = () => {
    const items = [];

    SECTIONS.forEach((s) => {
      items.push({
        type: "Section",
        icon: s.icon,
        title: s.label,
        subtitle: s.hint,
        keywords: `${s.hash} jump go to`,
        run: () => {
          location.hash = s.hash;
        },
      });
    });

    const tools = [
      { title: "Open Pomodoro Timer", subtitle: "Focus, short and long break presets", icon: "🍅", keywords: "timer focus break", run: actions.openPomodoro },
      { title: "Open Mini Typing Test", subtitle: "Measure WPM and accuracy", icon: "⌨️", keywords: "wpm speed keyboard", run: actions.openTyping, game: true },
      { title: "Open Dev Toolbox", subtitle: "Timestamp, codec, UUID, JSON, JWT, hash, color", icon: "🧰", keywords: "unix base64 uuid converter json jwt hash color hex rgb hsl", run: actions.openToolbox },
      { title: "Open Mini Terminal", subtitle: "Allowlisted shell-like commands", icon: ">_", keywords: "shell cmd console command", run: actions.openTerminal },
      { title: "Open World Clocks", subtitle: "World clock list and custom GMT offsets", icon: "🌍", keywords: "jam dunia waktu gmt timezone clock world", run: actions.openWorldClock },
      { title: "Open Pixel Sketchpad", subtitle: "16×16 pixel drawing with PNG export", icon: "🎨", keywords: "draw pixel art canvas", run: actions.openSketch, game: true },
      { title: "Open Retro Snake", subtitle: "Classic LCD snake mini game", icon: "🐍", keywords: "game ular classic retro snake", run: actions.openSnake, game: true },
      { title: "Open Cat Run", subtitle: "Pixel endless runner with cat obstacles", icon: "🐈", keywords: "game kucing dino runner lompat", run: actions.openCatRun, game: true },
      { title: "Open Minesweeper", subtitle: "9×9 retro minesweeper with flag mode", icon: "💣", keywords: "game bom ranjau mines minesweeper puzzle", run: actions.openMines, game: true },
      { title: "Toggle Lofi Radio", subtitle: "laut.fm stream with now-playing metadata", icon: "🎧", keywords: "music audio stream", run: actions.toggleLofi },
      { title: "Toggle Dev Cursor", subtitle: "Pixel cursor for desktop pointer", icon: "🖱️", keywords: "pointer style", run: actions.toggleCursor },
      { title: "Toggle Cat", subtitle: "Show or hide the wandering cat", icon: "🐈", keywords: "kucing mascot pet", run: actions.toggleCat },
    ];
    tools.forEach((tool) => items.push({ ...tool, type: "Tool" }));

    THEMES.forEach((theme) => {
      items.push({
        type: "Theme",
        icon: "🎨",
        title: `Theme: ${theme.label}`,
        subtitle: `Switch site palette to ${theme.label}`,
        keywords: `color ${theme.id}`,
        run: () => actions.applyTheme(theme.id),
      });
    });

    items.push(
      { type: "Action", icon: "⬆️", title: "Scroll to Top", subtitle: "Back to the top of the page", keywords: "top up scroll", run: () => window.scrollTo({ top: 0, behavior: "smooth" }) },
      { type: "Action", icon: "🎲", title: "Surprise Me", subtitle: "Open a random repo or live site", keywords: "random roulette", run: actions.openSurprise },
      { type: "Action", icon: "📜", title: "Shuffle Quote", subtitle: "Swap the daily quote", keywords: "random wisdom", run: actions.randomQuote },
      { type: "Action", icon: "🔖", title: "Open Random Bookmark", subtitle: "Pick a random Internet Rabbit Hole link", keywords: "rabbit hole random link", run: actions.randomBookmark }
    );

    const data = getSearchData();
    (data.pages || []).forEach((page) => {
      const url = safeUrl(page.url);
      if (url === "#") return;
      items.push({
        type: "Page",
        icon: "🌐",
        title: page.name,
        subtitle: page.description || page.language || "GitHub Page",
        keywords: `${page.language || ""} ${(page.topics || []).join(" ")} ${page.archived ? "archived" : ""}`,
        url,
      });
    });
    (data.sites || []).forEach((site) => {
      const url = safeUrl(site.url);
      if (url === "#") return;
      items.push({
        type: "Live",
        icon: "🚀",
        title: site.name,
        subtitle: site.description || site.language || "Live URL",
        keywords: `${site.language || ""} ${(site.topics || []).join(" ")} ${site.isPrivate ? "private live" : ""}`,
        url,
      });
    });
    (data.releases || []).forEach((rel) => {
      const url = safeUrl(rel.url);
      if (url === "#") return;
      items.push({
        type: "Release",
        icon: "📦",
        title: `${rel.repo} · ${rel.tag}`,
        subtitle: rel.name || "Published release",
        keywords: `${rel.repo} ${rel.tag} release`,
        url,
      });
    });
    (data.recent || []).forEach((repo) => {
      const url = safeUrl(repo.url);
      if (url === "#") return;
      items.push({
        type: "Repo",
        icon: "📁",
        title: repo.name,
        subtitle: repo.description || repo.language || "Recently pushed repo",
        keywords: `${repo.language || ""} recent repository`,
        url,
      });
    });
    (data.gists || []).forEach((gist) => {
      const url = safeUrl(gist.url);
      if (url === "#") return;
      items.push({
        type: "Gist",
        icon: "📝",
        title: gist.title,
        subtitle: gist.description || "Public gist",
        keywords: "snippet gist code",
        url,
      });
    });
    (data.bookmarks || []).forEach((b) => {
      const url = safeUrl(b.url);
      if (url === "#") return;
      items.push({
        type: "Bookmark",
        icon: "🔖",
        title: b.title,
        subtitle: b.note || b.url,
        keywords: `${b.category || ""} rabbit hole link`,
        url,
      });
    });

    return items;
  };

  const render = () => {
    view = filterSearchItems(index, input.value);
    if (active >= view.length) active = Math.max(0, view.length - 1);

    if (!view.length) {
      resultsEl.innerHTML = `<p class="search-empty">No results for “${escapeHtml(input.value.trim())}”.</p>`;
      return;
    }

    const focusLocked = Boolean(actions.isFocusActive?.());
    resultsEl.innerHTML = view
      .map((item, idx) => {
        const locked = focusLocked && item.game;
        return `
      <button type="button" class="search-item${idx === active ? " active" : ""}${locked ? " disabled" : ""}" data-idx="${idx}" role="option" aria-selected="${idx === active}"${locked ? ' aria-disabled="true"' : ""}>
        <span class="search-item-icon" aria-hidden="true">${escapeHtml(item.icon)}</span>
        <span class="search-item-main">
          <strong>${escapeHtml(item.title)}</strong>
          <span>${escapeHtml(locked ? "Locked during focus mode" : item.subtitle || "")}</span>
        </span>
        <span class="search-item-type">${escapeHtml(item.type)}</span>
      </button>`;
      })
      .join("");

    resultsEl.querySelectorAll(".search-item").forEach((btn) => {
      btn.addEventListener("click", () => launch(view[Number(btn.dataset.idx)]));
    });

    resultsEl.querySelector(".search-item.active")?.scrollIntoView({ block: "nearest" });
  };

  const launch = (item) => {
    if (!item) return;
    if (item.game && actions.isFocusActive?.()) {
      showToast(GAME_LOCKED_MESSAGE);
      return;
    }
    base.close();
    if (item.url) {
      window.open(safeUrl(item.url), "_blank", "noopener,noreferrer");
    } else if (item.run) {
      item.run();
    }
  };

  const openSearch = () => {
    base.open();
    index = buildIndex();
    input.value = "";
    active = 0;
    render();
    setTimeout(() => {
      input.focus();
      input.select();
    }, 20);
  };

  const closeSearch = () => base.close();

  byId("sidebar-search-btn")?.addEventListener("click", openSearch);
  byId("mobile-search-btn")?.addEventListener("click", openSearch);

  input.addEventListener("input", () => {
    active = 0;
    render();
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!view.length) return;
      active = (active + 1) % view.length;
      render();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!view.length) return;
      active = (active - 1 + view.length) % view.length;
      render();
    } else if (e.key === "Enter") {
      e.preventDefault();
      launch(view[active]);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (!isSearchShortcut(e, commandKey)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (modal.classList.contains("hidden")) openSearch();
    else closeSearch();
  });

  return { open: openSearch, close: closeSearch };
}

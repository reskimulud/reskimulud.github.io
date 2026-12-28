const byId = (id) => document.getElementById(id);

const VALID_THEMES = new Set(["midnight", "tokyo", "catppuccin", "amber"]);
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

const TYPING_PROMPTS = [
  "it works on my machine nobody touch anything until after the demo and maybe grab a fresh cup of coffee while gradle finishes syncing",
  "first solve the problem then write the code simplicity is prerequisite for reliability and clean git history saves your future self",
  "weeks of coding can save you hours of planning so read the error message carefully before rewriting the whole project at midnight",
  "make it work make it right make it fast small shipping increments beat giant unfinished ideas sitting quietly in a forgotten branch",
  "good software feels effortless to use because someone cared about edge cases keyboard shortcuts clear copy and calm visual hierarchy",
];

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(raw) {
  try {
    const parsed = new URL(String(raw || "").trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    // Fallback below
  }
  return "#";
}

function formatDate(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

let toastTimer = null;
function showToast(message) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 2600);
}

function applyTheme(theme) {
  const chosen = VALID_THEMES.has(theme) ? theme : "midnight";
  document.documentElement.setAttribute("data-theme", chosen);
  byId("theme-select").value = chosen;
  try {
    localStorage.setItem("gado-theme", chosen);
  } catch {
    // Ignore storage restriction
  }
}

/* =====================================================================
 * Data & Directory Rendering
 * ===================================================================== */
let allPages = [];
let allSites = [];
let activeTopic = "";
let allBookmarks = [];
let activeBookmarkCat = "All";

function matchesFilter(item, query, hideArchived = false) {
  if (hideArchived && item.archived) return false;
  const topics = Array.isArray(item.topics) ? item.topics : [];
  if (activeTopic && !topics.map((t) => String(t).toLowerCase()).includes(activeTopic)) {
    return false;
  }
  if (!query) return true;
  return (
    String(item.name || "").toLowerCase().includes(query) ||
    String(item.description || "").toLowerCase().includes(query) ||
    String(item.language || "").toLowerCase().includes(query) ||
    topics.some((t) => String(t).toLowerCase().includes(query))
  );
}

function sortItems(items, mode) {
  const copy = [...items];
  if (mode === "stars") {
    return copy.sort((a, b) => (Number(b.stars) || 0) - (Number(a.stars) || 0));
  }
  if (mode === "name") {
    return copy.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }
  return copy.sort((a, b) => new Date(b.pushedAt) - new Date(a.pushedAt));
}

function renderTiles(containerId, items, emptyMessage) {
  const container = byId(containerId);
  if (!items.length) {
    container.innerHTML = `<p class="empty">${escapeHtml(emptyMessage)}</p>`;
    return;
  }

  container.innerHTML = items
    .map((item) => {
      const href = escapeHtml(safeUrl(item.url));
      const badge = item.isPrivate ? "Private" : escapeHtml(item.language);
      const footLeft = item.isPrivate ? "Live only" : `★ ${Number(item.stars) || 0}`;
      const extraBadges = [];
      if (item.archived) extraBadges.push(`<span class="pill pill-warn">Archived</span>`);
      if (item.license) extraBadges.push(`<span class="pill">${escapeHtml(item.license)}</span>`);

      return `
      <a class="page-tile" href="${href}" target="_blank" rel="noopener noreferrer">
        <div>
          <div class="page-tile-top">
            <strong>${escapeHtml(item.name)}</strong>
            <span class="pill">${badge}</span>
          </div>
          <p>${escapeHtml(item.description)}</p>
          ${extraBadges.length ? `<div class="tile-badges">${extraBadges.join("")}</div>` : ""}
        </div>
        <div class="page-tile-foot">
          <span>${footLeft}</span>
          <span>${formatDate(item.pushedAt)} ↗</span>
        </div>
      </a>`;
    })
    .join("");
}

function applyDirectoryFilters() {
  const pagesQuery = byId("pages-search").value.trim().toLowerCase();
  const sitesQuery = byId("sites-search").value.trim().toLowerCase();
  const sortMode = byId("pages-sort").value;
  const hideArchived = byId("hide-archived").checked;

  const filteredPages = sortItems(
    allPages.filter((p) => matchesFilter(p, pagesQuery, hideArchived)),
    sortMode
  );
  const filteredSites = allSites.filter((s) => matchesFilter(s, sitesQuery, hideArchived));

  renderTiles("pages-list", filteredPages, "No matching GitHub Pages found.");
  renderTiles("sites-list", filteredSites, "No matching live URLs found.");
}

function buildFallbackAwards(data) {
  const pool = [
    ...(Array.isArray(data.pages) ? data.pages : []),
    ...(Array.isArray(data.sites) ? data.sites.filter((s) => !s.isPrivate) : []),
    ...(Array.isArray(data.recent) ? data.recent : []),
  ];
  const unique = [];
  const seen = new Set();
  for (const r of pool) {
    const key = String(r.name || "").toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(r);
  }
  if (!unique.length) return [];

  const awards = [];
  const mostStarred = [...unique].sort((a, b) => (Number(b.stars) || 0) - (Number(a.stars) || 0))[0];
  if (mostStarred) {
    awards.push({
      badge: "Most Starred",
      icon: "★",
      repo: mostStarred.name,
      url: mostStarred.repoUrl || mostStarred.url,
      detail: `${Number(mostStarred.stars) || 0} stars`,
    });
  }

  const longest = [...unique].sort((a, b) => String(b.name).length - String(a.name).length)[0];
  if (longest) {
    awards.push({
      badge: "Longest Name",
      icon: "📏",
      repo: longest.name,
      url: longest.repoUrl || longest.url,
      detail: `${String(longest.name).length} characters`,
    });
  }

  const freshest = [...unique].sort((a, b) => new Date(b.pushedAt) - new Date(a.pushedAt))[0];
  if (freshest && freshest.pushedAt) {
    awards.push({
      badge: "Freshest Push",
      icon: "⚡",
      repo: freshest.name,
      url: freshest.repoUrl || freshest.url,
      detail: formatDate(freshest.pushedAt),
    });
  }

  const oldestPush = [...unique]
    .filter((r) => r.pushedAt)
    .sort((a, b) => new Date(a.pushedAt) - new Date(b.pushedAt))[0];
  if (oldestPush) {
    awards.push({
      badge: "Time Capsule",
      icon: "🏛",
      repo: oldestPush.name,
      url: oldestPush.repoUrl || oldestPush.url,
      detail: `Last push ${formatDate(oldestPush.pushedAt)}`,
    });
  }
  return awards;
}

function renderAwards(items) {
  const container = byId("awards-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">Run Actions sync to calculate Repo Awards.</p>`;
    return;
  }
  container.innerHTML = items
    .map(
      (a) => `
      <a class="award-card" href="${escapeHtml(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer">
        <span class="award-badge">${escapeHtml(a.icon || "🏆")} ${escapeHtml(a.badge)}</span>
        <strong class="award-repo">${escapeHtml(a.repo)}</strong>
        <span class="award-detail">${escapeHtml(a.detail)}</span>
      </a>`
    )
    .join("");
}

function renderTopics(items) {
  const container = byId("topics-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">No public topics found yet.</p>`;
    return;
  }

  container.innerHTML = items
    .map(
      (t) =>
        `<button type="button" class="topic-pill${
          activeTopic === t.name ? " active" : ""
        }" data-topic="${escapeHtml(t.name)}">#${escapeHtml(t.name)} (${Number(t.count) || 0})</button>`
    )
    .join("");

  container.querySelectorAll(".topic-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      const selected = btn.dataset.topic || "";
      activeTopic = activeTopic === selected ? "" : selected;
      byId("clear-topic-btn").classList.toggle("hidden", !activeTopic);
      renderTopics(items);
      applyDirectoryFilters();
    });
  });
}

function renderReleases(items) {
  const container = byId("releases-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">No published releases found yet.</p>`;
    return;
  }
  container.innerHTML = items
    .map(
      (rel) => `
      <a class="mini-item" href="${escapeHtml(safeUrl(rel.url))}" target="_blank" rel="noopener noreferrer">
        <div>
          <strong>${escapeHtml(rel.repo)} · ${escapeHtml(rel.tag)}</strong>
          <p>${escapeHtml(rel.name)}</p>
        </div>
        <span class="pill">${formatDate(rel.publishedAt)}</span>
      </a>`
    )
    .join("");
}

function renderLanguages(items) {
  const container = byId("languages-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">No language data yet.</p>`;
    return;
  }
  container.innerHTML = items
    .map((l) => {
      const pct = Math.min(100, Math.max(0, Number(l.percent) || 0));
      return `
      <div class="lang-row">
        <div class="lang-meta">
          <strong>${escapeHtml(l.name)}</strong>
          <span>${pct}% (${Number(l.count) || 0} repos)</span>
        </div>
        <div class="lang-bar">
          <div class="lang-fill" style="width:${pct}%"></div>
        </div>
      </div>`;
    })
    .join("");
}

function renderRecent(items) {
  const container = byId("recent-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">No recent repository activity yet.</p>`;
    return;
  }
  container.innerHTML = items
    .map(
      (r) => `
      <a class="mini-item" href="${escapeHtml(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer">
        <div>
          <strong>${escapeHtml(r.name)}</strong>
          <p>${escapeHtml(r.description)}</p>
        </div>
        <span class="pill">${formatDate(r.pushedAt)}</span>
      </a>`
    )
    .join("");
}

function renderGists(items) {
  const container = byId("gists-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">No public gists yet.</p>`;
    return;
  }
  container.innerHTML = items
    .map(
      (g) => `
      <a class="mini-item" href="${escapeHtml(safeUrl(g.url))}" target="_blank" rel="noopener noreferrer">
        <div>
          <strong>${escapeHtml(g.title)}</strong>
          <p>${escapeHtml(g.description)}</p>
        </div>
        <span class="pill">Gist ↗</span>
      </a>`
    )
    .join("");
}

function renderBookmarkFilters(categories) {
  const wrap = byId("bookmark-filters");
  wrap.innerHTML = categories
    .map(
      (cat) =>
        `<button type="button" class="topic-pill${
          activeBookmarkCat === cat ? " active" : ""
        }" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
    )
    .join("");

  wrap.querySelectorAll(".topic-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeBookmarkCat = btn.dataset.cat || "All";
      renderBookmarkFilters(categories);
      renderBookmarks();
    });
  });
}

function renderBookmarks() {
  const container = byId("bookmarks-list");
  const filtered =
    activeBookmarkCat === "All"
      ? allBookmarks
      : allBookmarks.filter((b) => b.category === activeBookmarkCat);

  if (!filtered.length) {
    container.innerHTML = `<p class="empty">No bookmarks in this category yet.</p>`;
    return;
  }

  container.innerHTML = filtered
    .map(
      (b) => `
      <a class="page-tile" href="${escapeHtml(safeUrl(b.url))}" target="_blank" rel="noopener noreferrer">
        <div>
          <div class="page-tile-top">
            <strong>${escapeHtml(b.title)}</strong>
            <span class="pill">${escapeHtml(b.category || "Link")}</span>
          </div>
          <p>${escapeHtml(b.note || "")}</p>
        </div>
        <div class="page-tile-foot">
          <span>${escapeHtml(safeUrl(b.url).replace(/^https?:\/\//i, "").replace(/\/$/, ""))}</span>
          <span>Visit ↗</span>
        </div>
      </a>`
    )
    .join("");
}

async function loadBookmarks() {
  try {
    const res = await fetch("./data/bookmarks.json", { cache: "no-store" });
    if (!res.ok) throw new Error("bookmarks missing");
    const data = await res.json();
    allBookmarks = Array.isArray(data.items) ? data.items : [];
    const cats = Array.isArray(data.categories) && data.categories.length
      ? data.categories
      : ["All", ...new Set(allBookmarks.map((b) => b.category).filter(Boolean))];
    renderBookmarkFilters(cats);
    renderBookmarks();
  } catch {
    byId("bookmarks-list").innerHTML =
      `<p class="empty">Add <code>data/bookmarks.json</code> to populate your Internet Rabbit Hole.</p>`;
  }
}

/* =====================================================================
 * Navigation Drawers (Left Sidebar + Right Panel)
 * ===================================================================== */
function setupDrawers() {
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

  const openSidebar = () => {
    closeRight();
    sidebar.classList.add("open");
    sidebarBackdrop.classList.add("open");
    sidebarToggle.setAttribute("aria-expanded", "true");
  };

  const closeRight = () => {
    rightPanel.classList.remove("open");
    rightBackdrop.classList.remove("open");
    rightToggle.setAttribute("aria-expanded", "false");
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

function setupScrollToTop() {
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

/* =====================================================================
 * Live WIB Clock + Auto Status
 * ===================================================================== */
function getWibStatus(hour) {
  if (hour >= 0 && hour < 5) return { emoji: "🌙", text: "Probably asleep or deep in a bug" };
  if (hour >= 5 && hour < 9) return { emoji: "🌅", text: "Morning coffee & Gradle sync" };
  if (hour >= 9 && hour < 12) return { emoji: "💻", text: "Shipping code & pretending to focus" };
  if (hour >= 12 && hour < 14) return { emoji: "🍜", text: "Lunch break / scrolling memes" };
  if (hour >= 14 && hour < 18) return { emoji: "⚡", text: "Afternoon sprint & PR reviews" };
  if (hour >= 18 && hour < 21) return { emoji: "☕", text: "Winding down or tinkering" };
  return { emoji: "🦉", text: "Late-night side-project hours" };
}

function setupWibClock() {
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

/* =====================================================================
 * Web Audio Helper (Shared Chime + Multi-Mode Ambient Synth)
 * ===================================================================== */
let sharedAudioCtx = null;
function getAudioCtx() {
  if (!sharedAudioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playChime() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + i * 0.14);
    gain.gain.setValueAtTime(0.0001, now + i * 0.14);
    gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.55);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + i * 0.14);
    osc.stop(now + i * 0.14 + 0.6);
  });
}

function setupAmbientPlayer() {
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
        b4 = 0.55000 * b4 + white * 0.5329522;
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
    if (masterGain && sharedAudioCtx) {
      masterGain.gain.setTargetAtTime((Number(volInput.value) / 100) * 0.45, sharedAudioCtx.currentTime, 0.05);
    }
  });

  return {
    toggle: () => (isPlaying ? stopSound() : startSound(currentMode)),
  };
}

/* =====================================================================
 * Pomodoro Modal & Background Timer
 * ===================================================================== */
function setupPomodoro(closeRight) {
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

/* =====================================================================
 * Mini Typing Test (Desktop Only — Monkeytype-inspired)
 * ===================================================================== */
function setupTypingTest(closeRight) {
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

/* =====================================================================
 * Playful Cute Cursor + Sparkle Trail (Desktop Only)
 * ===================================================================== */
function setupCuteCursor() {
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

/* =====================================================================
 * Surprise, Command Palette, Easter Eggs & Image Fallbacks
 * ===================================================================== */
function openSurprise() {
  const pool = [...allPages, ...allSites].filter((item) => safeUrl(item.url) !== "#");
  if (!pool.length) return;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  window.open(safeUrl(pick.url), "_blank", "noopener,noreferrer");
}

function setupCommandPalette({ openPomodoro, openTyping, toggleAmbient, toggleCursor }) {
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
    { label: "Toggle Ambient Sound", meta: "Audio", run: toggleAmbient },
    { label: "Toggle Cute Cursor", meta: "UI", run: toggleCursor },
    { label: "Scroll to Top", meta: "Action", run: () => window.scrollTo({ top: 0, behavior: "smooth" }) },
    { label: "Surprise Me (Random Repo)", meta: "Action", run: openSurprise },
    { label: "Theme: Midnight", meta: "Theme", run: () => applyTheme("midnight") },
    { label: "Theme: Tokyo Night", meta: "Theme", run: () => applyTheme("tokyo") },
    { label: "Theme: Catppuccin", meta: "Theme", run: () => applyTheme("catppuccin") },
    { label: "Theme: Retro Amber", meta: "Theme", run: () => applyTheme("amber") },
    ...[...allPages, ...allSites].map((item) => ({
      label: item.name,
      meta: item.isPrivate ? "Private Live" : item.language,
      run: () => window.open(safeUrl(item.url), "_blank", "noopener,noreferrer"),
    })),
  ];

  const renderPalette = (q = "") => {
    const query = q.trim().toLowerCase();
    const matches = getActions()
      .filter((a) => !query || a.label.toLowerCase().includes(query) || a.meta.toLowerCase().includes(query))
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

function setupEasterEggs() {
  let seq = [];
  let avatarClicks = 0;

  const toggleParty = () => {
    const active = document.body.classList.toggle("party-mode");
    showToast(active ? "🎉 Secret Party Mode activated!" : "Back to serious mode.");
  };

  document.addEventListener("keydown", (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    seq.push(key);
    seq = seq.slice(-KONAMI.length);
    if (KONAMI.every((k, i) => seq[i] === k)) {
      seq = [];
      toggleParty();
    }
  });

  byId("avatar").addEventListener("click", () => {
    avatarClicks += 1;
    if (avatarClicks >= 5) {
      avatarClicks = 0;
      toggleParty();
    }
  });
}

function setupImageFallbacks() {
  document.querySelectorAll("img.fallback-hide").forEach((img) => {
    img.addEventListener("error", () => {
      const box = img.closest(".chart-box");
      if (box) box.classList.add("hidden");
    });
  });
}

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
  const ambient = setupAmbientPlayer();
  const pomo = setupPomodoro(closeRight);
  const typing = setupTypingTest(closeRight);
  const cursor = setupCuteCursor();
  setupCommandPalette({
    openPomodoro: pomo.openModal,
    openTyping: typing.openModal,
    toggleAmbient: ambient.toggle,
    toggleCursor: cursor.toggle,
  });
  setupEasterEggs();
  setupImageFallbacks();
  loadBookmarks();

  let topics = [];

  try {
    const res = await fetch("./data/github.json", { cache: "no-store" });
    if (!res.ok) throw new Error("data/github.json is not available yet");
    const data = await res.json();

    if (data.profile) {
      if (data.profile.avatarUrl) byId("avatar").src = safeUrl(data.profile.avatarUrl);
      if (data.profile.bio) byId("profile-bio").textContent = data.profile.bio;
      byId("stat-repos").textContent = data.profile.publicRepos ?? "—";
      byId("stat-stars").textContent = data.profile.totalStars ?? "—";
      byId("stat-followers").textContent = data.profile.followers ?? "—";

      const blog = safeUrl(data.profile.blog);
      if (data.profile.blog && blog !== "#") {
        const link = document.createElement("a");
        link.href = blog;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = `${data.profile.blog.replace(/^https?:\/\//i, "")} ↗`;
        byId("social-links").prepend(link);
      }
    }

    if (data.dailyQuote?.text) {
      byId("daily-quote").textContent = `“${data.dailyQuote.text}”`;
      byId("daily-quote-author").textContent = `— ${data.dailyQuote.author || "Dev Wisdom"}`;
    }

    allPages = Array.isArray(data.pages) ? data.pages : [];
    allSites = Array.isArray(data.sites) ? data.sites : [];
    topics = Array.isArray(data.topics) ? data.topics : [];

    byId("stat-pages").textContent = allPages.length;
    renderAwards(Array.isArray(data.awards) && data.awards.length ? data.awards : buildFallbackAwards(data));
    renderTopics(topics);
    applyDirectoryFilters();
    renderReleases(Array.isArray(data.releases) ? data.releases : []);
    renderLanguages(Array.isArray(data.languages) ? data.languages : []);
    renderRecent(Array.isArray(data.recent) ? data.recent : []);
    renderGists(Array.isArray(data.gists) ? data.gists : []);

    if (data.updatedAt) {
      byId("last-updated").textContent = `Last sync: ${new Date(data.updatedAt).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      })}`;
    }
  } catch {
    byId("sync-status").textContent = "Run Actions to sync data";
    byId("pages-list").innerHTML =
      `<p class="empty"><code>data/github.json</code> is missing. Run the <strong>Sync GitHub Data</strong> workflow in the Actions tab first.</p>`;
    byId("awards-list").innerHTML =
      `<p class="empty"><code>data/github.json</code> is missing yet.</p>`;
  }

  byId("pages-search").addEventListener("input", applyDirectoryFilters);
  byId("sites-search").addEventListener("input", applyDirectoryFilters);
  byId("pages-sort").addEventListener("change", applyDirectoryFilters);
  byId("hide-archived").addEventListener("change", applyDirectoryFilters);
  byId("surprise-btn").addEventListener("click", openSurprise);

  byId("clear-topic-btn").addEventListener("click", () => {
    activeTopic = "";
    byId("clear-topic-btn").classList.add("hidden");
    renderTopics(topics);
    applyDirectoryFilters();
  });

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
}

init();

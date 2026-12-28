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
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 2400);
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

let allPages = [];
let allSites = [];
let activeTopic = "";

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

function setupSidebar() {
  const sidebar = byId("sidebar");
  const backdrop = byId("sidebar-backdrop");
  const toggleBtn = byId("sidebar-toggle");
  const closeBtn = byId("sidebar-close");

  const openSidebar = () => {
    sidebar.classList.add("open");
    backdrop.classList.add("open");
    toggleBtn.setAttribute("aria-expanded", "true");
  };

  const closeSidebar = () => {
    sidebar.classList.remove("open");
    backdrop.classList.remove("open");
    toggleBtn.setAttribute("aria-expanded", "false");
  };

  toggleBtn.addEventListener("click", () => {
    if (sidebar.classList.contains("open")) closeSidebar();
    else openSidebar();
  });
  closeBtn.addEventListener("click", closeSidebar);
  backdrop.addEventListener("click", closeSidebar);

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

function openSurprise() {
  const pool = [...allPages, ...allSites].filter((item) => safeUrl(item.url) !== "#");
  if (!pool.length) return;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  window.open(safeUrl(pick.url), "_blank", "noopener,noreferrer");
}

function setupCommandPalette() {
  const modal = byId("cmd-modal");
  const input = byId("cmd-input");
  const results = byId("cmd-results");

  const getActions = () => [
    { label: "Go to Overview", meta: "Section", run: () => (location.hash = "#overview") },
    { label: "Go to Metrics & Graphs", meta: "Section", run: () => (location.hash = "#metrics") },
    { label: "Go to GitHub Pages", meta: "Section", run: () => (location.hash = "#pages") },
    { label: "Go to Other Live URLs", meta: "Section", run: () => (location.hash = "#sites") },
    { label: "Go to Releases", meta: "Section", run: () => (location.hash = "#releases") },
    { label: "Go to Guestbook", meta: "Section", run: () => (location.hash = "#guestbook") },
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
      .slice(0, 12);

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

  setupSidebar();
  setupScrollToTop();
  setupCommandPalette();
  setupEasterEggs();
  setupImageFallbacks();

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
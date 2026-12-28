import { byId, escapeHtml, safeUrl, formatDate, showToast } from "./utils.js";

const QUOTES = [
  { text: "Replies arrive at roughly the speed of a Gradle sync.", author: "reskimulud" },
  { text: "It works on my machine — and that machine is sacred.", author: "Anonymous dev" },
  { text: "There is no place like 127.0.0.1.", author: "Anonymous dev" },
  { text: "A clean commit history is a love letter to your future self.", author: "Anonymous dev" },
  { text: "Read the error message before rewriting the whole project.", author: "Anonymous dev" },
  { text: "Make it work, make it right, make it fast — in that order.", author: "Kent Beck (paraphrased)" },
  { text: "Weeks of coding can save you hours of planning.", author: "Anonymous dev" },
  { text: "Deleted code is debugged code.", author: "Jeff Sickel" },
  { text: "Simplicity is prerequisite for reliability.", author: "Edsger W. Dijkstra" },
  { text: "Premature optimization is the root of all evil.", author: "Donald Knuth (paraphrased)" },
  { text: "The best error message is the one that never shows up.", author: "Thomas Fuchs" },
  { text: "Talk is cheap. Show me the code.", author: "Linus Torvalds" },
];

let allPages = [];
let allSites = [];
let topics = [];
let activeTopic = "";
let allBookmarks = [];
let activeBookmarkCat = "All";

function matchesFilter(item, query, hideArchived = false) {
  if (hideArchived && item.archived) return false;
  const itemTopics = Array.isArray(item.topics) ? item.topics : [];
  if (activeTopic && !itemTopics.map((t) => String(t).toLowerCase()).includes(activeTopic)) {
    return false;
  }
  if (!query) return true;
  return (
    String(item.name || "").toLowerCase().includes(query) ||
    String(item.description || "").toLowerCase().includes(query) ||
    String(item.language || "").toLowerCase().includes(query) ||
    itemTopics.some((t) => String(t).toLowerCase().includes(query))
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

export function getLinkPool() {
  return [...allPages, ...allSites];
}

export function openSurprise() {
  const pool = getLinkPool().filter((item) => safeUrl(item.url) !== "#");
  if (!pool.length) return;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  window.open(safeUrl(pick.url), "_blank", "noopener,noreferrer");
}

export function randomQuote() {
  if (!QUOTES.length) return null;
  const current = byId("daily-quote").textContent;
  const pool = QUOTES.filter((q) => `“${q.text}”` !== current);
  const pick = pool[Math.floor(Math.random() * pool.length)] || QUOTES[0];
  byId("daily-quote").textContent = `“${pick.text}”`;
  byId("daily-quote-author").textContent = `— ${pick.author}`;
  return pick;
}

export function openRandomBookmark() {
  const pool = allBookmarks.filter((b) => safeUrl(b.url) !== "#");
  if (!pool.length) {
    showToast("No bookmarks to pick from yet.");
    return null;
  }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  window.open(safeUrl(pick.url), "_blank", "noopener,noreferrer");
  return pick;
}

function setupDirectoryControls() {
  byId("pages-search").addEventListener("input", applyDirectoryFilters);
  byId("sites-search").addEventListener("input", applyDirectoryFilters);
  byId("pages-sort").addEventListener("change", applyDirectoryFilters);
  byId("hide-archived").addEventListener("change", applyDirectoryFilters);
  byId("surprise-btn").addEventListener("click", openSurprise);
  byId("shuffle-quote-btn").addEventListener("click", randomQuote);
  byId("random-bookmark-btn").addEventListener("click", openRandomBookmark);

  byId("clear-topic-btn").addEventListener("click", () => {
    activeTopic = "";
    byId("clear-topic-btn").classList.add("hidden");
    renderTopics(topics);
    applyDirectoryFilters();
  });
}

export async function initData() {
  setupDirectoryControls();
  loadBookmarks();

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
}

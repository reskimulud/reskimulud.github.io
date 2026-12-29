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
let allReleases = [];
let allRecent = [];
let allGists = [];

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

const PAGE_SIZES = {
  "awards-list": 6,
  "pages-list": 6,
  "sites-list": 6,
  "bookmarks-list": 6,
  "releases-list": 5,
  "recent-list": 5,
  "gists-list": 5,
};
const pagerPages = new Map();

export function paginateItems(items, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return { page: current, totalPages, items: items.slice(start, start + pageSize) };
}

export function resetPage(containerId) {
  pagerPages.delete(containerId);
}

// Renders one page of items and injects a pager sibling after the container.
function renderPaginated(containerId, items, renderSlice, emptyMessage) {
  const container = byId(containerId);
  let pager = byId(`${containerId}-pager`);
  if (!pager) {
    pager = document.createElement("nav");
    pager.id = `${containerId}-pager`;
    pager.className = "pager hidden";
    pager.setAttribute("aria-label", "Pagination");
    container.insertAdjacentElement("afterend", pager);
  }
  if (!items.length) {
    container.innerHTML = `<p class="empty">${escapeHtml(emptyMessage)}</p>`;
    pager.classList.add("hidden");
    pager.replaceChildren();
    return;
  }

  const pageSize = PAGE_SIZES[containerId] || 6;
  const { page, totalPages, items: slice } = paginateItems(
    items,
    pagerPages.get(containerId) || 1,
    pageSize
  );
  pagerPages.set(containerId, page);
  container.innerHTML = renderSlice(slice);

  if (totalPages <= 1) {
    pager.classList.add("hidden");
    pager.replaceChildren();
    return;
  }
  pager.classList.remove("hidden");
  pager.innerHTML = `
    <button type="button" class="pager-btn" data-dir="-1" aria-label="Previous page"${
      page === 1 ? " disabled" : ""
    }>‹</button>
    <span class="pager-info">${page} / ${totalPages}</span>
    <button type="button" class="pager-btn" data-dir="1" aria-label="Next page"${
      page === totalPages ? " disabled" : ""
    }>›</button>`;
  pager.querySelectorAll(".pager-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      pagerPages.set(containerId, page + Number(btn.dataset.dir));
      renderPaginated(containerId, items, renderSlice, emptyMessage);
    });
  });
}

function tilesHtml(items) {
  return items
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

  renderPaginated("pages-list", filteredPages, tilesHtml, "No matching GitHub Pages found.");
  renderPaginated("sites-list", filteredSites, tilesHtml, "No matching live URLs found.");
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
  renderPaginated(
    "awards-list",
    items,
    (slice) =>
      slice
        .map(
          (a) => `
      <a class="award-card" href="${escapeHtml(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer">
        <span class="award-badge">${escapeHtml(a.icon || "🏆")} ${escapeHtml(a.badge)}</span>
        <strong class="award-repo">${escapeHtml(a.repo)}</strong>
        <span class="award-detail">${escapeHtml(a.detail)}</span>
      </a>`
        )
        .join(""),
    "Run Actions sync to calculate Repo Awards."
  );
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
      resetPage("pages-list");
      resetPage("sites-list");
      renderTopics(items);
      applyDirectoryFilters();
    });
  });
}

function renderReleases(items) {
  renderPaginated(
    "releases-list",
    items,
    (slice) =>
      slice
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
        .join(""),
    "No published releases found yet."
  );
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
  renderPaginated(
    "recent-list",
    items,
    (slice) =>
      slice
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
        .join(""),
    "No recent repository activity yet."
  );
}

function renderGists(items) {
  renderPaginated(
    "gists-list",
    items,
    (slice) =>
      slice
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
        .join(""),
    "No public gists yet."
  );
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
      resetPage("bookmarks-list");
      renderBookmarkFilters(categories);
      renderBookmarks();
    });
  });
}

function renderBookmarks() {
  const filtered =
    activeBookmarkCat === "All"
      ? allBookmarks
      : allBookmarks.filter((b) => b.category === activeBookmarkCat);

  renderPaginated(
    "bookmarks-list",
    filtered,
    (slice) =>
      slice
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
        .join(""),
    "No bookmarks in this category yet."
  );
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

export function getSearchData() {
  return {
    pages: allPages,
    sites: allSites,
    bookmarks: allBookmarks,
    releases: allReleases,
    recent: allRecent,
    gists: allGists,
  };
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
  byId("pages-search").addEventListener("input", () => {
    resetPage("pages-list");
    applyDirectoryFilters();
  });
  byId("sites-search").addEventListener("input", () => {
    resetPage("sites-list");
    applyDirectoryFilters();
  });
  byId("pages-sort").addEventListener("change", () => {
    resetPage("pages-list");
    applyDirectoryFilters();
  });
  byId("hide-archived").addEventListener("change", () => {
    resetPage("pages-list");
    resetPage("sites-list");
    applyDirectoryFilters();
  });
  byId("surprise-btn").addEventListener("click", openSurprise);
  byId("shuffle-quote-btn").addEventListener("click", randomQuote);
  byId("random-bookmark-btn").addEventListener("click", openRandomBookmark);

  byId("clear-topic-btn").addEventListener("click", () => {
    activeTopic = "";
    byId("clear-topic-btn").classList.add("hidden");
    resetPage("pages-list");
    resetPage("sites-list");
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

    allReleases = Array.isArray(data.releases) ? data.releases : [];
    allRecent = Array.isArray(data.recent) ? data.recent : [];
    allGists = Array.isArray(data.gists) ? data.gists : [];

    byId("stat-pages").textContent = allPages.length;
    renderAwards(Array.isArray(data.awards) && data.awards.length ? data.awards : buildFallbackAwards(data));
    renderTopics(topics);
    applyDirectoryFilters();
    renderReleases(allReleases);
    renderLanguages(Array.isArray(data.languages) ? data.languages : []);
    renderRecent(allRecent);
    renderGists(allGists);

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

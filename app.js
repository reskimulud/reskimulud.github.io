const byId = (id) => document.getElementById(id);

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

let allPages = [];
let allSites = [];
let activeTopic = "";

function matchesFilter(item, query) {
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
      return `
      <a class="page-tile" href="${href}" target="_blank" rel="noopener noreferrer">
        <div>
          <div class="page-tile-top">
            <strong>${escapeHtml(item.name)}</strong>
            <span class="pill">${badge}</span>
          </div>
          <p>${escapeHtml(item.description)}</p>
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

  renderTiles(
    "pages-list",
    allPages.filter((p) => matchesFilter(p, pagesQuery)),
    "No matching GitHub Pages found."
  );
  renderTiles(
    "sites-list",
    allSites.filter((s) => matchesFilter(s, sitesQuery)),
    "No matching live URLs found."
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
      renderTopics(items);
      applyDirectoryFilters();
    });
  });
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

async function init() {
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

    allPages = Array.isArray(data.pages) ? data.pages : [];
    allSites = Array.isArray(data.sites) ? data.sites : [];
    topics = Array.isArray(data.topics) ? data.topics : [];

    byId("stat-pages").textContent = allPages.length;
    renderTopics(topics);
    applyDirectoryFilters();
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

  byId("clear-topic-btn").addEventListener("click", () => {
    activeTopic = "";
    byId("clear-topic-btn").classList.add("hidden");
    renderTopics(topics);
    applyDirectoryFilters();
  });

  byId("surprise-btn").addEventListener("click", () => {
    const pool = [...allPages, ...allSites].filter((item) => safeUrl(item.url) !== "#");
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    window.open(safeUrl(pick.url), "_blank", "noopener,noreferrer");
  });

  byId("copy-cmd-btn").addEventListener("click", async () => {
    const btn = byId("copy-cmd-btn");
    const text = byId("terminal-cmd").textContent.trim();
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Copied!";
      setTimeout(() => {
        btn.textContent = "Copy";
      }, 1600);
    } catch {
      btn.textContent = "Failed";
      setTimeout(() => {
        btn.textContent = "Copy";
      }, 1600);
    }
  });
}

init();
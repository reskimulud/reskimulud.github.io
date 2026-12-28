const byId = (id) => document.getElementById(id);

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

let allPages = [];

function renderPages(items) {
  const container = byId("pages-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">Tidak ada GitHub Pages yang cocok.</p>`;
    return;
  }

  container.innerHTML = items
    .map(
      (p) => `
      <a class="page-tile" href="${escapeHtml(p.url)}" target="_blank" rel="noreferrer">
        <div>
          <div class="page-tile-top">
            <strong>${escapeHtml(p.name)}</strong>
            <span class="pill">${escapeHtml(p.language)}</span>
          </div>
          <p>${escapeHtml(p.description)}</p>
        </div>
        <div class="page-tile-foot">
          <span>★ ${p.stars}</span>
          <span>${formatDate(p.pushedAt)} ↗</span>
        </div>
      </a>`
    )
    .join("");
}

function renderSites(items) {
  const container = byId("sites-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">Belum ada repo lain dengan URL.</p>`;
    return;
  }

  container.innerHTML = items
    .map(
      (s) => `
      <a class="page-tile" href="${escapeHtml(s.url)}" target="_blank" rel="noreferrer">
        <div>
          <div class="page-tile-top">
            <strong>${escapeHtml(s.name)}</strong>
            <span class="pill">${s.isPrivate ? "Private" : escapeHtml(s.language)}</span>
          </div>
          <p>${escapeHtml(s.description)}</p>
        </div>
        <div class="page-tile-foot">
          <span>${s.isPrivate ? "Live only" : `★ ${s.stars}`}</span>
          <span>${formatDate(s.pushedAt)} ↗</span>
        </div>
      </a>`
    )
    .join("");
}

function renderLanguages(items) {
  const container = byId("languages-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">Belum ada data bahasa.</p>`;
    return;
  }
  container.innerHTML = items
    .map(
      (l) => `
      <div class="lang-row">
        <div class="lang-meta">
          <strong>${escapeHtml(l.name)}</strong>
          <span>${l.percent}% (${l.count} repo)</span>
        </div>
        <div class="lang-bar">
          <div class="lang-fill" style="width:${l.percent}%"></div>
        </div>
      </div>`
    )
    .join("");
}

function renderRecent(items) {
  const container = byId("recent-list");
  if (!items.length) {
    container.innerHTML = `<p class="empty">Belum ada aktivitas repo terbaru.</p>`;
    return;
  }
  container.innerHTML = items
    .map(
      (r) => `
      <a class="mini-item" href="${escapeHtml(r.url)}" target="_blank" rel="noreferrer">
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
    container.innerHTML = `<p class="empty">Belum ada gist publik.</p>`;
    return;
  }
  container.innerHTML = items
    .map(
      (g) => `
      <a class="mini-item" href="${escapeHtml(g.url)}" target="_blank" rel="noreferrer">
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
  try {
    const res = await fetch("./data/github.json", { cache: "no-store" });
    if (!res.ok) throw new Error("data/github.json belum tersedia");
    const data = await res.json();

    if (data.profile) {
      if (data.profile.avatarUrl) byId("avatar").src = data.profile.avatarUrl;
      if (data.profile.bio) byId("profile-bio").textContent = data.profile.bio;
      byId("stat-repos").textContent = data.profile.publicRepos ?? "—";
      byId("stat-stars").textContent = data.profile.totalStars ?? "—";
      byId("stat-followers").textContent = data.profile.followers ?? "—";

      if (data.profile.blog) {
        const blogUrl = data.profile.blog.startsWith("http")
          ? data.profile.blog
          : `https://${data.profile.blog}`;
        const link = document.createElement("a");
        link.href = blogUrl;
        link.target = "_blank";
        link.rel = "noreferrer";
        link.textContent = `${data.profile.blog.replace(/^https?:\/\//, "")} ↗`;
        byId("social-links").prepend(link);
      }
    }

    allPages = data.pages || [];
    byId("stat-pages").textContent = allPages.length;
    renderPages(allPages);
    renderSites(data.sites || []);
    renderLanguages(data.languages || []);
    renderRecent(data.recent || []);
    renderGists(data.gists || []);

    if (data.updatedAt) {
      byId("last-updated").textContent = `Last sync: ${new Date(data.updatedAt).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })}`;
    }
  } catch {
    byId("sync-status").textContent = "Run Actions to sync data";
    byId("pages-list").innerHTML =
      `<p class="empty">File <code>data/github.json</code> belum ada. Jalankan workflow <strong>Sync GitHub Data</strong> di tab Actions dulu.</p>`;
  }

  byId("pages-search").addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    const filtered = allPages.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.language.toLowerCase().includes(q)
    );
    renderPages(filtered);
  });
}

init();
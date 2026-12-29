import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "reskimulud";
const TOKEN = process.env.GITHUB_TOKEN || "";
const PAT = process.env.GH_PAT || "";
const PRIVATE_TOPIC = "hub"; // Only private repos with this topic will be included
const SITE_URL = `https://${USERNAME}.github.io`;

const DAILY_QUOTES = [
  { text: "It works on my machine — certified by Docker.", author: "Anonymous Dev" },
  { text: "Weeks of coding can save you hours of planning.", author: "Classic Wisdom" },
  { text: "Replies arrive at roughly the speed of a Gradle sync.", author: "reskimulud" },
  { text: "Status: it works. Nobody touch anything.", author: "Production Motto" },
  { text: "First, solve the problem. Then, write the code.", author: "John Johnson" },
  { text: "Simplicity is prerequisite for reliability.", author: "Edsger W. Dijkstra" },
  { text: "Make it work, make it right, make it fast.", author: "Kent Beck" },
  { text: "A clean git history is a love letter to your future self.", author: "Dev Proverb" },
];

const baseHeaders = {
  Accept: "application/vnd.github+json",
  "User-Agent": "reskimulud-gado-gado-hub",
};

const makeAuthHeaders = (token) => ({
  ...baseHeaders,
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

async function fetchJson(url, token = TOKEN) {
  const res = await fetch(url, {
    headers: token ? makeAuthHeaders(token) : baseHeaders,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub API ${res.status} for ${url}: ${body}`);
  }
  return res.json();
}

async function fetchAllRepos() {
  const all = [];
  let page = 1;
  const usePat = Boolean(PAT);
  const endpoint = usePat
    ? `https://api.github.com/user/repos?affiliation=owner&visibility=all&per_page=100&sort=pushed`
    : `https://api.github.com/users/${USERNAME}/repos?type=owner&per_page=100&sort=pushed`;

  while (true) {
    const batch = await fetchJson(`${endpoint}&page=${page}`, usePat ? PAT : TOKEN);
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 100) break;
    page += 1;
  }

  // Privacy guard: private repos are excluded unless explicitly tagged with PRIVATE_TOPIC
  return all.filter((r) => {
    if (!r.private) return true;
    const topics = Array.isArray(r.topics) ? r.topics : [];
    return topics.includes(PRIVATE_TOPIC);
  });
}

function isValidHttpUrl(url) {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizeUrl(raw) {
  try {
    const u = new URL(raw.trim());
    const pathname = u.pathname.replace(/\/+$/, "");
    return `${u.hostname.toLowerCase()}${pathname}${u.search}`;
  } catch {
    return raw.trim().toLowerCase().replace(/\/+$/, "");
  }
}

function escapeXml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildRss({ recent, releases, updatedAt }) {
  const items = [
    ...releases.map((rel) => ({
      title: `[Release] ${rel.repo} ${rel.tag}`,
      link: rel.url,
      description: rel.name || `New release ${rel.tag} for ${rel.repo}`,
      pubDate: new Date(rel.publishedAt).toUTCString(),
      guid: rel.url,
    })),
    ...recent.map((r) => ({
      title: `[Repo] ${r.name}`,
      link: r.url,
      description: r.description,
      pubDate: new Date(r.pushedAt).toUTCString(),
      guid: `${r.url}#${r.pushedAt}`,
    })),
  ]
    .sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate))
    .slice(0, 15);

  const itemsXml = items
    .map(
      (i) => `    <item>
      <title>${escapeXml(i.title)}</title>
      <link>${escapeXml(i.link)}</link>
      <description>${escapeXml(i.description)}</description>
      <pubDate>${escapeXml(i.pubDate)}</pubDate>
      <guid isPermaLink="false">${escapeXml(i.guid)}</guid>
    </item>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0">
  <channel>
    <title>My &quot;Gado-gado&quot; Hub — @${escapeXml(USERNAME)}</title>
    <link>${escapeXml(SITE_URL)}</link>
    <description>Daily synced GitHub repos, releases, and experiments by @${escapeXml(USERNAME)}.</description>
    <lastBuildDate>${new Date(updatedAt).toUTCString()}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;
}

async function fetchLatestReleases(ownPublicRepos) {
  // Check top 12 recently pushed public repos to stay gentle on API quota
  const candidates = ownPublicRepos.slice(0, 12);
  const results = await Promise.all(
    candidates.map(async (r) => {
      try {
        const rel = await fetchJson(
          `https://api.github.com/repos/${USERNAME}/${r.name}/releases/latest`
        );
        if (!rel || !rel.tag_name) return null;
        return {
          repo: r.name,
          tag: rel.tag_name,
          name: rel.name || rel.tag_name,
          url: rel.html_url,
          publishedAt: rel.published_at || rel.created_at,
        };
      } catch {
        return null;
      }
    })
  );

  return results
    .filter(Boolean)
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
    .slice(0, 6);
}

async function main() {
  const [profile, repos, gists] = await Promise.all([
    fetchJson(`https://api.github.com/users/${USERNAME}`),
    fetchAllRepos(),
    fetchJson(`https://api.github.com/users/${USERNAME}/gists?per_page=6`, "").catch((err) => {
      console.warn("Skip gists:", err.message);
      return [];
    }),
  ]);

  const sortedRepos = [...repos].sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
  const publicRepos = sortedRepos.filter((r) => !r.private);
  const ownPublicRepos = publicRepos.filter((r) => !r.fork);

  const releases = await fetchLatestReleases(ownPublicRepos);

  const totalStars = ownPublicRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const totalForks = ownPublicRepos.reduce((sum, r) => sum + (r.forks_count || 0), 0);

  const rootPagesRepo = `${USERNAME.toLowerCase()}.github.io`;
  const seenUrls = new Set([normalizeUrl(`https://${USERNAME}.github.io/`)]);

  // 1. All public GitHub Pages
  const pages = publicRepos
    .filter((r) => r.has_pages && r.name.toLowerCase() !== rootPagesRepo)
    .map((r) => {
      const defaultPagesUrl = `https://${USERNAME}.github.io/${r.name}/`;
      const finalUrl = isValidHttpUrl(r.homepage) ? r.homepage.trim() : defaultPagesUrl;

      seenUrls.add(normalizeUrl(finalUrl));
      seenUrls.add(normalizeUrl(defaultPagesUrl));

      return {
        name: r.name,
        url: finalUrl,
        repoUrl: r.html_url,
        description: r.description || "No description provided.",
        language: r.language || "Web",
        topics: Array.isArray(r.topics) ? r.topics.slice(0, 6) : [],
        stars: r.stargazers_count || 0,
        archived: Boolean(r.archived),
        license: r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION" ? r.license.spdx_id : "",
        pushedAt: r.pushed_at,
        isPrivate: false,
      };
    });

  const pageNames = new Set(pages.map((p) => p.name.toLowerCase()));

  // 2. Other repos with a unique homepage URL (including opted-in private repos)
  const sites = sortedRepos
    .filter((r) => {
      if (!isValidHttpUrl(r.homepage)) return false;
      if (pageNames.has(r.name.toLowerCase())) return false;
      if (r.name.toLowerCase() === rootPagesRepo) return false;

      const key = normalizeUrl(r.homepage);
      if (seenUrls.has(key)) return false;
      seenUrls.add(key);
      return true;
    })
    .map((r) => ({
      name: r.name,
      url: r.homepage.trim(),
      repoUrl: r.private ? null : r.html_url,
      description: r.description || "No description provided.",
      language: r.private ? "Live" : r.language || "Web",
      topics: r.private ? [] : Array.isArray(r.topics) ? r.topics.slice(0, 6) : [],
      stars: r.private ? 0 : r.stargazers_count || 0,
      archived: r.private ? false : Boolean(r.archived),
      license:
        !r.private && r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION"
          ? r.license.spdx_id
          : "",
      pushedAt: r.pushed_at,
      isPrivate: Boolean(r.private),
    }));

  // Public-only language distribution
  const langCount = {};
  for (const r of ownPublicRepos) {
    if (!r.language) continue;
    langCount[r.language] = (langCount[r.language] || 0) + 1;
  }
  const totalWithLang = Object.values(langCount).reduce((a, b) => a + b, 0) || 1;
  const languages = Object.entries(langCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({
      name,
      count,
      percent: Math.round((count / totalWithLang) * 100),
    }));

  // Public-only topic cloud (top 16)
  const topicCount = {};
  for (const r of ownPublicRepos) {
    if (!Array.isArray(r.topics)) continue;
    for (const t of r.topics) {
      const clean = String(t).trim().toLowerCase();
      if (!clean) continue;
      topicCount[clean] = (topicCount[clean] || 0) + 1;
    }
  }
  const topics = Object.entries(topicCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16)
    .map(([name, count]) => ({ name, count }));


  // Repo awards computed from existing ownPublicRepos data (zero extra API calls)
  const awards = [];
  if (ownPublicRepos.length) {
    const mostStarred = [...ownPublicRepos].sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))[0];
    if (mostStarred) {
      awards.push({
        badge: "Most Starred",
        icon: "★",
        repo: mostStarred.name,
        url: mostStarred.html_url,
        detail: `${mostStarred.stargazers_count || 0} stars`,
      });
    }

    const withCreated = ownPublicRepos.filter((r) => r.created_at);
    if (withCreated.length) {
      const oldest = [...withCreated].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))[0];
      awards.push({
        badge: "Oldest Repo",
        icon: "🏛",
        repo: oldest.name,
        url: oldest.html_url,
        detail: `Created ${new Date(oldest.created_at).getUTCFullYear()}`,
      });
    }

    const biggest = [...ownPublicRepos].sort((a, b) => (b.size || 0) - (a.size || 0))[0];
    if (biggest) {
      const sizeMb = (biggest.size || 0) >= 1024 ? `${((biggest.size || 0) / 1024).toFixed(1)} MB` : `${biggest.size || 0} KB`;
      awards.push({
        badge: "Biggest Repo",
        icon: "🏋",
        repo: biggest.name,
        url: biggest.html_url,
        detail: sizeMb,
      });
    }

    const longestName = [...ownPublicRepos].sort((a, b) => b.name.length - a.name.length)[0];
    if (longestName) {
      awards.push({
        badge: "Longest Name",
        icon: "📏",
        repo: longestName.name,
        url: longestName.html_url,
        detail: `${longestName.name.length} characters`,
      });
    }

    const mostForked = [...ownPublicRepos].sort((a, b) => (b.forks_count || 0) - (a.forks_count || 0))[0];
    if (mostForked) {
      awards.push({
        badge: "Most Forked",
        icon: "🍴",
        repo: mostForked.name,
        url: mostForked.html_url,
        detail: `${mostForked.forks_count || 0} forks`,
      });
    }

    const withPushed = ownPublicRepos.filter((r) => r.pushed_at);
    if (withPushed.length) {
      const freshest = [...withPushed].sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))[0];
      awards.push({
        badge: "Freshest Push",
        icon: "⚡",
        repo: freshest.name,
        url: freshest.html_url,
        detail: `Last push ${new Date(freshest.pushed_at).toISOString().slice(0, 10)}`,
      });
    }
  }

  // 6 most recently pushed public repos
  const recent = ownPublicRepos.slice(0, 6).map((r) => ({
    name: r.name,
    url: r.html_url,
    description: r.description || "Recent update in this repository.",
    language: r.language || "Code",
    stars: r.stargazers_count || 0,
    pushedAt: r.pushed_at,
  }));

  // Latest public gists
  const recentGists = gists.slice(0, 5).map((g) => {
    const firstFile = Object.keys(g.files || {})[0] || "snippet";
    return {
      title: firstFile,
      description: g.description || firstFile,
      url: g.html_url,
      updatedAt: g.updated_at,
    };
  });

  // Pick a deterministic daily quote
  const dayIndex = Math.floor(Date.now() / 86_400_000) % DAILY_QUOTES.length;
  const dailyQuote = DAILY_QUOTES[dayIndex];

  const updatedAt = new Date().toISOString();

  const payload = {
    updatedAt,
    dailyQuote,
    profile: {
      login: profile.login,
      name: profile.name || profile.login,
      avatarUrl: profile.avatar_url,
      bio: profile.bio || "Digital playground & gado-gado hub.",
      location: profile.location || "Indonesia",
      htmlUrl: profile.html_url,
      blog: isValidHttpUrl(profile.blog) ? profile.blog.trim() : "",
      publicRepos: profile.public_repos,
      followers: profile.followers,
      following: profile.following,
      totalStars,
      totalForks,
    },
    pages,
    sites,
    releases,
    languages,
    topics,
    recent,
    gists: recentGists,
    awards,
  };

  const outPath = path.join(process.cwd(), "data", "github.json");
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

  const rssXml = buildRss({ recent, releases, updatedAt });
  await writeFile(path.join(process.cwd(), "feed.xml"), rssXml, "utf8");

  console.log(
    `Synced ${pages.length} GitHub Pages, ${sites.length} live URLs, ${releases.length} releases, ${topics.length} topics, and feed.xml.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
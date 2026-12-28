import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "reskimulud";
const TOKEN = process.env.GITHUB_TOKEN || "";
const PAT = process.env.GH_PAT || "";
const PRIVATE_TOPIC = "hub"; // Only private repos with this topic will be included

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
      // Never leak private repo topics
      topics: r.private ? [] : Array.isArray(r.topics) ? r.topics.slice(0, 6) : [],
      stars: r.private ? 0 : r.stargazers_count || 0,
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

  const payload = {
    updatedAt: new Date().toISOString(),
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
    languages,
    topics,
    recent,
    gists: recentGists,
  };

  const outPath = path.join(process.cwd(), "data", "github.json");
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.log(
    `Synced ${pages.length} GitHub Pages, ${sites.length} other live URLs, ${topics.length} topics, and ${ownPublicRepos.length} public repos.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
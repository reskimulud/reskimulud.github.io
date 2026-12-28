import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "reskimulud";
const TOKEN = process.env.GITHUB_TOKEN || "";

const baseHeaders = {
  Accept: "application/vnd.github+json",
  "User-Agent": "reskimulud-gado-gado-hub",
};

const authHeaders = {
  ...baseHeaders,
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function fetchJson(url, useAuth = true) {
  const res = await fetch(url, { headers: useAuth ? authHeaders : baseHeaders });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub API ${res.status} for ${url}: ${body}`);
  }
  return res.json();
}

async function fetchAllRepos() {
  const all = [];
  let page = 1;
  while (true) {
    const batch = await fetchJson(
      `https://api.github.com/users/${USERNAME}/repos?per_page=100&page=${page}&sort=pushed&type=owner`
    );
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 100) break;
    page += 1;
  }
  return all;
}

async function main() {
  const [profile, repos, gists] = await Promise.all([
    fetchJson(`https://api.github.com/users/${USERNAME}`),
    fetchAllRepos(),
    fetchJson(`https://api.github.com/users/${USERNAME}/gists?per_page=6`, false).catch((err) => {
      console.warn("Skip gists:", err.message);
      return [];
    }),
  ]);

  const ownRepos = repos.filter((r) => !r.fork);
  const totalStars = ownRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const totalForks = ownRepos.reduce((sum, r) => sum + (r.forks_count || 0), 0);

  // Auto-detect semua GitHub Pages (kecuali repo root github.io sendiri)
  const pages = repos
    .filter((r) => r.has_pages && r.name.toLowerCase() !== `${USERNAME.toLowerCase()}.github.io`)
    .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
    .map((r) => ({
      name: r.name,
      url:
        r.homepage && r.homepage.startsWith("http")
          ? r.homepage
          : `https://${USERNAME}.github.io/${r.name}/`,
      repoUrl: r.html_url,
      description: r.description || "Tanpa deskripsi.",
      language: r.language || "Web",
      stars: r.stargazers_count || 0,
      pushedAt: r.pushed_at,
    }));

  // Hitung distribusi bahasa dari repo non-fork
  const langCount = {};
  for (const r of ownRepos) {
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

  // 6 repo paling baru di-push
  const recent = ownRepos
    .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
    .slice(0, 6)
    .map((r) => ({
      name: r.name,
      url: r.html_url,
      description: r.description || "Update terbaru di repository.",
      language: r.language || "Code",
      stars: r.stargazers_count || 0,
      pushedAt: r.pushed_at,
    }));

  // Gist terbaru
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
      blog: profile.blog || "",
      publicRepos: profile.public_repos,
      followers: profile.followers,
      following: profile.following,
      totalStars,
      totalForks,
    },
    pages,
    languages,
    recent,
    gists: recentGists,
  };

  const outPath = path.join(process.cwd(), "data", "github.json");
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.log(`Synced ${pages.length} GitHub Pages & ${ownRepos.length} repos.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
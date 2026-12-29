import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

// Metrics renders are light-only and transparent; inject overrides so they sit on the dark site.
const THEME_CSS = `
svg { color: #d1d5db; }
h1, h2, h3 { color: #38bdf8; }
.field svg { fill: #9ca3af; }
.gauge .title, .achievement .text { color: #9ca3af; }
.achievement .title { color: #79c0ff; }
.achievement.x .title { color: #9ca3af; }
.achievement .value { background-color: rgba(121, 192, 255, 0.15); }
.achievement.x .value { background-color: rgba(156, 163, 175, 0.15); }
.achievement.a .title { color: #f0b429; }
.achievement.a .value { background-color: rgba(240, 180, 41, 0.15); }
.achievement.s .title { color: #ff7b9c; }
.achievement.s .value { background-color: rgba(255, 123, 156, 0.15); }
.achievement.secret .title { color: #ff9ee0; }
.achievement.secret .value { background-color: rgba(255, 158, 224, 0.15); }
.sponsors.goal { background-color: rgba(255, 255, 255, 0.06); }
.calendar .day { outline-color: rgba(255, 255, 255, 0.05); }
[fill="#ebedf0"] { fill: #1b2230; }
[fill="#9be9a8"] { fill: #0e4429; }
[fill="#40c463"] { fill: #006d32; }
[fill="#30a14e"] { fill: #26a641; }
[fill="#216e39"] { fill: #39d353; }
:root {
  --color-calendar-graph-day-bg: #1b2230;
  --color-calendar-graph-day-border: rgba(255, 255, 255, 0.06);
  --color-calendar-graph-day-L1-bg: #0e4429;
  --color-calendar-graph-day-L2-bg: #006d32;
  --color-calendar-graph-day-L3-bg: #26a641;
  --color-calendar-graph-day-L4-bg: #39d353;
}
`.trim();

const dir = path.join(process.cwd(), "data", "metrics");
const files = readdirSync(dir).filter((f) => f.endsWith(".svg"));
if (!files.length) throw new Error("no metrics SVGs found in data/metrics");

const block = `<style data-metrics-theme="dark">${THEME_CSS}</style>`;
for (const file of files) {
  const p = path.join(dir, file);
  let svg = readFileSync(p, "utf8");
  if (svg.includes("data-metrics-theme")) {
    svg = svg.replace(/<style data-metrics-theme="dark">[\s\S]*?<\/style>/, block);
  } else {
    const close = svg.lastIndexOf("</svg>");
    if (close < 0) throw new Error(`no closing </svg> in ${file}`);
    svg = svg.slice(0, close) + block + svg.slice(close);
  }
  writeFileSync(p, svg, "utf8");
}
console.log(`themed ${files.length} metrics SVGs`);

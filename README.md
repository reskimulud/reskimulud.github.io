<p align="center">
  <img src="./assets/cat-logo.svg" alt="Orange and white cat mascot sitting" width="150" />
</p>

<h1 align="center">My "Gado-gado" Hub</h1>

<p align="center">
  A random mix of a personal playground, auto-synced GitHub directory, tiny browser tools, and silly experiments — all static, all client-side.
</p>

---

## What does "gado-gado" mean?

**Gado-gado** is a traditional Indonesian dish: a mixed salad of vegetables, tofu, tempeh, and egg tossed together in peanut sauce. In everyday Indonesian, *gado-gado* (or *digado-gado*) also means "mixed up", "hodgepodge", or "a little bit of everything".

That is exactly what this site is: not a formal portfolio, just a grab-bag of whatever seems fun to build or useful to keep in one place.

## What's inside

- **Auto-synced GitHub directory** — GitHub Pages, other live URLs, releases, languages, recently pushed repos, gists, repo awards, topic cloud, contribution graphs, and a contribution snake.
- **Curated links** — a manual "Internet Rabbit Hole" list of tools, reads, AI sites, playgrounds, and weird corners of the web, with category filters, pagination, and a random pick button.
- **Pocket Desk (right panel)** — live clock with GMT offset, switchable world clocks (presets plus custom GMT offsets saved locally), auto status, moon phase and Jakarta sunrise/sunset, year progress, a quick terminal launcher, Pomodoro timer (running focus sessions lock every mini game from buttons, search, and terminal while the cat settles into its house with a bubble), mini typing test, and a developer-style cursor toggle.
- **Small tools & toys (modals)** — Dev Toolbox (Unix timestamp ↔ WIB, Base64/URL codec, UUID v4, JSON format/minify, JWT decoder, ISO time converter, SHA-256 hash, HEX/RGB/HSL color converter with contrast check), Mini Terminal (allowlisted commands: `gmt` opens the world clock modal, `gmt --list` lists saved clocks, `gmt <offset> [--switch]` looks up or switches the world clock, plus cat-themed shell easter eggs), retro-phone-style Snake mini game (keyboard, swipe, and D-pad controls with a localStorage high score), theme-colored pixel Cat Run endless runner (jump yarn and milk, duck under feather toys, localStorage high score), 9×9 Minesweeper (first-click safe, right-click or flag mode, localStorage best time), Pixel Sketchpad (16×16, PNG export, localStorage save), Lofi Radio (laut.fm stream with now-playing metadata, progress bar, and marquee), and a wandering orange-and-white cat you can pet, wake up, or make jump.
- **Quality-of-life bits** — global search across sections, tools (including World Clocks), actions, repos, releases, gists, and bookmarks; hint shows `⌘ K` on Mac and `Ctrl + Space` elsewhere, while both `Cmd`/`Ctrl` + `Space` and + `K` work; four themes (Midnight, Tokyo Night, Catppuccin, Retro Amber); random quotes; reading-friendly pagination; paw-print click trails; easter eggs; and a Giscus guestbook backed by GitHub Discussions.

## How it works

- **Pure static site on GitHub Pages** — vanilla HTML, CSS, and ES modules. No build step, no framework, no backend, no client-side tokens.
- **Daily data sync** — `.github/workflows/sync-github.yml` runs `scripts/sync.mjs` once a day to fetch public GitHub data into `data/github.json` (profile, pages, live URLs, releases, topics, languages, activity, gists, awards, daily quote), generate `feed.xml`, refresh the contribution snake at `data/snake.svg`, and render the GitHub Metrics cards (`profile`, `isocalendar`, `achievements`, `sponsors`, `followers`, `pagespeed`) under `data/metrics/` with the `gh-metrics/metrics` maintenance fork.
- **Manual data** — `data/bookmarks.json` is edited by hand and never overwritten by the sync script.
- **Browser-only utilities** — global search, typing test, dev toolbox, terminal, snake, cat run, sketchpad, cat, and theme/cursor preferences all run locally; the only network calls are the GitHub data files, external chart images, Giscus, Google Fonts, and the optional laut.fm radio stream/metadata.
- **Strict CSP** — the Content-Security-Policy meta tag in `index.html` restricts scripts, styles, images, media, frames, and connections to the specific hosts the site needs.

## Project structure

```
index.html
css/
  base.css        theme tokens, reset, typography, helpers, dev cursor
  layout.css      shell, sidebar, right panel, mobile topbar, container
  components.css  cards, charts, tiles, lists, pagination, footer
  widgets.css     modals, lofi radio, scroll-top, cat, responsive tweaks
js/
  main.js         entry point, wires all modules together
  utils.js        DOM/escape helpers, toast, theme, modal helper, chime
  data.js         data loading, rendering, filters, pagination, quotes
  navigation.js   drawers, scroll-to-top, paw trail, easter eggs
  worldclock.js   world clock helpers, clock card and world clocks modal
  search.js       global site search index, filtering, keyboard navigation
  snake.js        retro-phone-style snake game logic and modal
  catrun.js       pixel Cat Run endless runner logic and modal
  minesweeper.js  9×9 minesweeper board logic and modal
  typing.js       typing prompts, accuracy logic, typing test UI
  astro.js        year progress, moon phase, Jakarta sunrise/sunset
  tools.js        lofi radio player, Pomodoro, dev cursor
  devtools.js     timestamp/codec/UUID/JSON/JWT/hash/color helpers and toolbox modal
  terminal.js     mini terminal commands
  sketch.js       pixel sketchpad
  cat.js          wandering cat state machine
data/
  github.json     generated by scripts/sync.mjs
  bookmarks.json  hand-curated links
  snake.svg       generated contribution snake
  metrics/        generated GitHub metrics cards (one SVG per item)
assets/
  cat-logo.svg    README mascot (sitting pose)
scripts/
  sync.mjs        GitHub data + RSS sync
  metrics-theme.mjs  inject dark-theme CSS into generated metrics SVGs
  check.mjs       assertion checks for pure logic
feed.xml          generated RSS feed
```

## Run locally

ES modules need an HTTP server (opening `index.html` via `file://` will not work):

```bash
git clone https://github.com/reskimulud/reskimulud.github.io.git
cd reskimulud.github.io

# serve locally
python -m http.server 8765
# then open http://localhost:8765

# run logic checks
node scripts/check.mjs
```

## Notes

- **Third-party services**: GitHub (data sync and chart images), Giscus/GitHub Discussions (guestbook), Google Fonts, and laut.fm (lofi radio stream and now-playing metadata). Those requests are made directly by the browser, so the providers can see visitors' IP address and user agent — just like any other externally hosted asset. There is no analytics, no tracking, and no cookie of our own.
- The cat is a permanent resident: orange, white, male. Click to pet, double-click to make it jump; hide it from search or with the `cat` command in the mini terminal.
- Easter eggs: the Konami code (`↑↑↓↓←→←→BA`) or 5 avatar clicks toggles party mode; type `gado`, `meow`, or `snake` outside an input; triple-click the WIB clock in the Live Corner; the mini terminal answers classic shell commands (`sudo`, `rm -rf /`, `pwd`, `ls`, `vim`, `ping`, `neofetch`, and more) with cat-themed jokes.

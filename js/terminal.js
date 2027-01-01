import { byId, setupModal } from "./utils.js";
import { getMoonPhase, getSunTimes, formatWibClock, getYearProgress } from "./astro.js";
import { formatWib } from "./devtools.js";
import { formatClockLine, formatGmtOffset } from "./worldclock.js";

const THEMES = ["midnight", "tokyo", "catppuccin", "amber"];

export function isTerminalShortcut(e) {
  return Boolean(
    e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.shiftKey &&
      !e.repeat &&
      !e.isComposing &&
      (e.code === "Backquote" || e.key === "`")
  );
}

export function parseGmtOffset(raw) {
  const m = /^([+-]?\d{1,2})(?::([0-5]\d))?$/.exec(String(raw ?? "").trim());
  if (!m) return null;
  const sign = m[1].startsWith("-") ? -1 : 1;
  const minutes = sign * (Math.abs(Number(m[1])) * 60 + Number(m[2] || 0));
  return minutes >= -720 && minutes <= 840 ? minutes : null;
}

const SHELL_EGGS = {
  sudo: () => "🐈 Permission denied: only the cat has root here. Try petting it instead.",
  rm: (raw, args) =>
    /-(rf|fr)/.test(raw) && args.some((a) => a === "/" || a.startsWith("/*"))
      ? "🧶 rm -rf /? The cat rolled the yarn over the delete key — nothing happened."
      : "🐾 Denied: the cat is curled up in /, nothing gets removed while it sleeps.",
  pwd: () => "/home/gado-hub/on-the-cat-tree",
  ls: () =>
    "snacks/  box/  keyboard/  nap.log  yarn.tmp  cat.lock\n(the cat is sitting on 3 hidden files)",
  cd: () => "🐈 The cat is sitting on that directory. Use the sidebar to navigate.",
  echo: (raw, args) => `${args.join(" ") || "meow"} 🐾`,
  man: () => "CAT(1) — no manual page. Pet to debug, double-click to make it jump.",
  vim: () => "The cat deleted the :q key. Esc won't save you either.",
  vi: () => "The cat deleted the :q key. Esc won't save you either.",
  nvim: () => "The cat deleted the :q key. Esc won't save you either.",
  nano: () => "The cat deleted the :q key. Esc won't save you either.",
  emacs: () => "The cat deleted the :q key. Esc won't save you either.",
  top: () => "PID 1 cat: sleeping · CPU 99% purring · 1 bug being chased",
  htop: () => "PID 1 cat: sleeping · CPU 99% purring · 1 bug being chased",
  ps: () => "PID 1 cat: sleeping · CPU 99% purring · 1 bug being chased",
  kill: () => "Nice try. Nine lives, root access, zero kill signal.",
  pkill: () => "Nice try. Nine lives, root access, zero kill signal.",
  mkdir: () => "cat.lock: operation not permitted — the cat is inside it.",
  rmdir: () => "cat.lock: operation not permitted — the cat is inside it.",
  touch: () => "The cat touched it first and claimed it as a bed.",
  chmod: () => "Paws own everything here (mode 777).",
  chown: () => "Paws own everything here (mode 777).",
  ping: () => "PONG from 9 lives · 4 paws, 0% packet loss.",
  curl: () => "The cat refuses to fetch. Privacy first.",
  wget: () => "The cat refuses to fetch. Privacy first.",
  ssh: () => "Connection refused: the cat is asleep on the SSH port.",
  sleep: () => "😴 The cat already took that nap for you.",
  coffee: () => "☕ The cat knocked the cup off the table.",
  brew: () => "☕ The cat knocked the cup off the table (and brewed a new mess).",
  uname: () => "GadoOS 1.0.0-purr64 #1 SMP PREEMPT-CAT · Cat Kernel",
  id: () => "uid=1(cat) gid=1(paws) groups=1(nap,snacks)",
  df: () => "Filesystem: 99% full of cat hair · 1% free for code",
  du: () => "du: snacks/ 42MB · naps/ ∞ · yarn/ unknown",
  find: () => "find: the cat is hiding in /box, keep looking.",
  yes: () => "y y y y y… the cat got bored and sat on the keyboard.",
  which: () => "which: no such binary — the cat ate it.",
};

export function setupTerminal(actions) {
  const modal = byId("terminal-modal");
  const output = byId("terminal-output");
  const form = byId("terminal-form");
  const input = byId("terminal-input");
  const { open, close } = setupModal(modal, byId("terminal-close"));
  const history = [];
  let historyIdx = 0;

  const print = (text, cls = "") => {
    const line = document.createElement("div");
    line.className = "terminal-line" + (cls ? ` ${cls}` : "");
    line.textContent = text;
    output.appendChild(line);
    output.scrollTop = output.scrollHeight;
  };

  const printLines = (text) => String(text).split("\n").forEach((line) => print(line));

  const neofetchOutput = () => {
    const loc = actions.worldClock?.active();
    return [
      "guest@gado-hub",
      "----------------",
      "OS: GadoOS (static, zero backend)",
      `Theme: ${document.documentElement.dataset.theme || "midnight"}`,
      `Clock: ${loc ? formatClockLine(loc) : "unknown"}`,
      "Cat: orange & white, male, asleep on keyboard",
    ].join("\n");
  };

  const openGame = (open) => {
    if (actions.isFocusActive?.()) {
      print("Game locked: Pomodoro focus mode is active.", "error");
      return;
    }
    close();
    open();
  };

  const commands = {
    help() {
      print(
        "Commands: help, clear, theme [midnight|tokyo|catppuccin|amber], lofi, typing, pomo, toolbox, sketch, snake, catrun, mines, gmt [offset|--list] [--switch], cursor, cat, quote, surprise, bookmark, moon, sun, year, date, whoami, exit"
      );
    },
    clear() {
      output.replaceChildren();
    },
    theme(args) {
      const name = (args[0] || "").toLowerCase();
      if (!name) {
        print(`Current theme: ${document.documentElement.dataset.theme}`);
        return;
      }
      if (!THEMES.includes(name)) {
        print(`Unknown theme: ${name}`, "error");
        return;
      }
      actions.applyTheme(name);
      print(`Theme set to ${name}.`);
    },
    lofi() {
      actions.toggleLofi();
      print("Toggling lofi radio…");
    },
    typing() {
      openGame(actions.openTyping);
    },
    pomo() {
      close();
      actions.openPomodoro();
    },
    toolbox() {
      close();
      actions.openToolbox();
    },
    sketch() {
      openGame(actions.openSketch);
    },
    snake() {
      openGame(actions.openSnake);
    },
    catrun() {
      openGame(actions.openCatRun);
    },
    mines() {
      openGame(actions.openMines);
    },
    gmt(args) {
      const first = args[0];
      if (!first) {
        close();
        actions.worldClock?.open();
        return;
      }
      if (first === "--list" || first === "list") {
        const locs = actions.worldClock?.list() || [];
        const active = actions.worldClock?.active();
        const now = new Date();
        print(`Saved clocks (${locs.length}):`);
        for (const loc of locs) {
          print(`${loc.id === active?.id ? "* " : "  "}${formatClockLine(loc, now)}`);
        }
        return;
      }
      const offset = parseGmtOffset(first);
      if (offset === null) {
        print("Usage: gmt | gmt --list | gmt <offset> [--switch] · e.g. gmt 7, gmt -5, gmt 5:30 --switch", "error");
        return;
      }
      const flag = args[1];
      if (flag && flag !== "--switch") {
        print(`Unknown option: ${flag} (only --switch is supported)`, "error");
        return;
      }
      const matches = actions.worldClock?.findByOffset(offset) || [];
      if (!matches.length) {
        print(`No saved location at ${formatGmtOffset(offset)}. Add one from the world clock modal.`, "error");
        return;
      }
      const now = new Date();
      for (const loc of matches) print(formatClockLine(loc, now));
      if (flag === "--switch") {
        const loc = actions.worldClock.switchByOffset(offset);
        if (loc) print(`Clock card switched to ${formatGmtOffset(offset)} · ${loc.name}.`);
      }
    },
    cursor() {
      actions.toggleCursor();
      print("Dev cursor toggled.");
    },
    cat(args) {
      if (args.length) {
        print(`🐈 The cat is sitting on ${args.join(" ")} — can't read it right now.`);
        return;
      }
      const on = actions.toggleCat();
      print(on ? "Cat is back on the prowl." : "Cat tucked away (toggle it again from search).");
    },
    quote() {
      const q = actions.randomQuote();
      print(q ? `“${q.text}” — ${q.author}` : "No quotes available.");
    },
    surprise() {
      actions.openSurprise();
      print("Opening a random repo…");
    },
    bookmark() {
      const b = actions.randomBookmark();
      print(b ? `Opening ${b.title}…` : "No bookmarks to pick from yet.");
    },
    moon() {
      const m = getMoonPhase();
      print(`${m.emoji} ${m.name} (${Math.round(m.fraction * 100)}% through the cycle)`);
    },
    sun() {
      const s = getSunTimes();
      print(`Jakarta sunrise ${formatWibClock(s.sunriseMs)} · sunset ${formatWibClock(s.sunsetMs)} WIB`);
    },
    year() {
      const y = getYearProgress();
      print(`${y.year}: ${y.pct}% elapsed · ${y.daysLeft} days left (day ${y.dayOfYear}/${y.totalDays})`);
    },
    date() {
      print(formatWib(Date.now()));
    },
    whoami() {
      print("@reskimulud — human (probably)");
    },
    exit() {
      close();
    },
  };

  const run = (raw) => {
    const [name, ...args] = raw.split(/\s+/);
    const key = name.toLowerCase();
    const command = commands[key];
    if (!command) {
      const egg = key === "neofetch" ? () => neofetchOutput() : SHELL_EGGS[key];
      if (egg) {
        printLines(egg(raw, args));
        return;
      }
      print(`command not found: ${name} — type 'help'`, "error");
      return;
    }
    command(args);
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = input.value.trim();
    if (!raw) return;
    print(`$ ${raw}`, "cmd");
    history.push(raw);
    historyIdx = history.length;
    input.value = "";
    run(raw);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!history.length) return;
      historyIdx = Math.max(0, historyIdx - 1);
      input.value = history[historyIdx] || "";
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      historyIdx = Math.min(history.length, historyIdx + 1);
      input.value = history[historyIdx] || "";
    }
  });

  const openTerminal = () => {
    open();
    if (!output.childElementCount) {
      print("Gado Terminal v1.0 — type 'help' for commands.");
    }
    setTimeout(() => input.focus(), 30);
  };

  document.addEventListener("keydown", (e) => {
    if (!isTerminalShortcut(e)) return;
    if (modal.classList.contains("hidden")) {
      if (document.querySelector(".cmd-modal:not(.hidden)")) return;
      e.preventDefault();
      openTerminal();
    } else {
      e.preventDefault();
      close();
    }
  });

  return { open: openTerminal, close };
}

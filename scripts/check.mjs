import assert from "node:assert/strict";
import {
  TYPING_PROMPTS,
  CHALLENGE_WORD_COUNT,
  pickPrompt,
  pickChallengePrompt,
  diffKeystrokes,
  computeTypingStats,
} from "../js/typing.js";
import { parseLautTime, formatTrack, lofiArtwork, isFocusActive } from "../js/tools.js";
import { getMoonPhase, getSunTimes, formatWibClock, getYearProgress } from "../js/astro.js";
import {
  formatGmtOffset,
  zoneOffsetMinutes,
  formatLocationTime,
  formatClockLine,
  parseCustomLocations,
} from "../js/worldclock.js";
import { paginateItems } from "../js/data.js";
import {
  encodeBase64,
  decodeBase64,
  parseUnixInput,
  wibInputToMs,
  formatWib,
  generateUuid,
  formatJson,
  decodeJwt,
  parseIsoDate,
  sha256Hex,
  parseColor,
  rgbToHex,
  rgbToHsl,
  hslToRgb,
  contrastRatio,
} from "../js/devtools.js";
import { createMinesweeper, revealCell, toggleFlag } from "../js/minesweeper.js";
import { clampCatX, pickDirection, pickTargetX, pickRestState, CAT_WIDTH } from "../js/cat.js";
import { filterSearchItems, isSearchShortcut } from "../js/search.js";
import { usesCommandKey, searchShortcutHint } from "../js/utils.js";
import { isTerminalShortcut, parseGmtOffset } from "../js/terminal.js";
import { stepSnake, pickFood, snakeSpeedMs, SNAKE_DIRS, SNAKE_GRID } from "../js/snake.js";
import {
  BASE_SPEED,
  MAX_SPEED,
  MIN_GAP_SEC,
  GROUND_Y,
  STAND_H,
  DUCK_H,
  OBSTACLE_TYPES,
  speedForTime,
  createGame,
  startRun,
  jumpCat,
  setDuck,
  stepGame,
  isColliding,
} from "../js/catrun.js";

// --- Pomodoro focus mode ---
assert.equal(isFocusActive("focus", true), true);
assert.equal(isFocusActive("focus", false), false, "paused/ready focus does not lock games");
assert.equal(isFocusActive("short", true), false, "short break does not lock games");
assert.equal(isFocusActive("long", true), false, "long break does not lock games");

// --- Typing prompts ---
assert.ok(TYPING_PROMPTS.length >= 10, "expected at least 10 prompts");
for (const prompt of TYPING_PROMPTS) {
  assert.match(prompt, /^[a-z ]+$/, `prompt must be lowercase words only: ${prompt}`);
}
assert.notEqual(pickPrompt(TYPING_PROMPTS[0]), TYPING_PROMPTS[0], "pickPrompt should avoid repeating");

const challengeA = pickChallengePrompt(TYPING_PROMPTS, () => 0);
const challengeB = pickChallengePrompt(TYPING_PROMPTS, () => 0.999999);
const challengeWords = challengeA.split(" ");
assert.equal(challengeWords.length, CHALLENGE_WORD_COUNT);
assert.notEqual(challengeA, challengeB, "different random draws produce different word orders");
const wordPool = TYPING_PROMPTS.flatMap((prompt) => prompt.split(" "));
for (const word of challengeWords) {
  const at = wordPool.indexOf(word);
  assert.ok(at >= 0, `challenge word must come from prompts: ${word}`);
  wordPool.splice(at, 1);
}
const tinyChallenge = pickChallengePrompt(["alpha beta"], () => 0.5, 10);
assert.equal(tinyChallenge.split(" ").length, 2, "short pools are used whole");
assert.deepEqual(tinyChallenge.split(" ").sort(), ["alpha", "beta"]);

// --- Keystroke diff (accuracy source) ---
assert.deepEqual(diffKeystrokes("", "h", "hello"), { total: 1, correct: 1 });
assert.deepEqual(diffKeystrokes("h", "hx", "hello"), { total: 1, correct: 0 });
assert.deepEqual(diffKeystrokes("hx", "h", "hello"), { total: 0, correct: 0 }, "backspace is neutral");
assert.deepEqual(diffKeystrokes("h", "he", "hello"), { total: 1, correct: 1 });
assert.deepEqual(diffKeystrokes("", "hel", "hello"), { total: 3, correct: 3 });
assert.deepEqual(diffKeystrokes("abc", "axc", "abc"), { total: 1, correct: 0 }, "mid-string replace");

// --- Stats ---
assert.deepEqual(
  computeTypingStats({ typed: "hello", prompt: "hello", elapsedSec: 60, totalKeys: 5, correctKeys: 5 }),
  { wpm: 1, acc: 100 }
);
assert.deepEqual(
  computeTypingStats({ typed: "hello", prompt: "hello", elapsedSec: 12, totalKeys: 6, correctKeys: 5 }),
  { wpm: 5, acc: 83 },
  "an erased mistake still lowers accuracy"
);
assert.equal(computeTypingStats({ typed: "", prompt: "hello" }).acc, 100, "empty test is 100%");

// --- Lofi metadata helpers ---
assert.equal(
  parseLautTime("2026-12-28 17:43:18 +0100"),
  Date.UTC(2026, 11, 28, 16, 43, 18)
);
assert.equal(
  parseLautTime("2026-12-28 12:00:00 -0500"),
  Date.UTC(2026, 11, 28, 17, 0, 0)
);
assert.ok(Number.isNaN(parseLautTime("not a date")));
assert.equal(formatTrack({ title: "lofi 2", artist: { name: "Snoozybeats" } }), "Snoozybeats — lofi 2");
assert.equal(formatTrack({ title: "Only Title" }), "Only Title");
assert.equal(formatTrack(null), "");
assert.deepEqual(
  lofiArtwork(
    { image: "http://insecure.example/a.jpg", images: { cover: "https://assets.laut.fm/cover" } },
    "fallback.png"
  ),
  [{ src: "https://assets.laut.fm/cover" }]
);
assert.deepEqual(lofiArtwork({ title: "No Art" }, "fallback.png"), [
  { src: "fallback.png", sizes: "512x512", type: "image/png" },
]);

// --- Astro widgets ---
assert.equal(getMoonPhase(new Date("2025-01-13T22:27:00Z")).name, "Full Moon");
assert.equal(getMoonPhase(new Date("2025-01-29T12:36:00Z")).name, "New Moon");

const decSun = getSunTimes(new Date("2026-12-29T05:00:00Z"));
assert.equal(formatWibClock(decSun.sunriseMs), "05:41");
assert.equal(formatWibClock(decSun.sunsetMs), "18:09");
assert.ok(decSun.sunriseMs < decSun.sunsetMs);

const ypStart = getYearProgress(new Date("2026-01-01T00:00:00+07:00"));
assert.equal(ypStart.dayOfYear, 1);
assert.equal(ypStart.totalDays, 365);
assert.equal(ypStart.daysLeft, 364);
const ypEnd = getYearProgress(new Date("2026-12-31T23:59:00+07:00"));
assert.equal(ypEnd.year, 2026);
assert.equal(ypEnd.daysLeft, 0);
assert.ok(ypEnd.pct > 99.9);

// --- World clock helpers ---
assert.equal(formatGmtOffset(420), "GMT+7");
assert.equal(formatGmtOffset(330), "GMT+5:30");
assert.equal(formatGmtOffset(-300), "GMT-5");
assert.equal(formatGmtOffset(0), "GMT+0");
assert.equal(zoneOffsetMinutes(new Date("2026-01-15T12:00:00Z"), "Europe/London"), 0);
assert.equal(zoneOffsetMinutes(new Date("2026-07-15T12:00:00Z"), "Europe/London"), 60);

const fixedClock = formatLocationTime(new Date("2026-12-30T05:00:00Z"), { name: "Test", offsetMinutes: 330 });
assert.equal(fixedClock.time, "10:30:00");
assert.equal(fixedClock.offsetLabel, "GMT+5:30");
assert.equal(fixedClock.hour, 10);
const tokyoClock = formatLocationTime(new Date("2026-12-30T05:00:00Z"), { name: "Tokyo", zone: "Asia/Tokyo" });
assert.equal(tokyoClock.time, "14:00:00");
assert.equal(tokyoClock.offsetLabel, "GMT+9");
assert.equal(
  formatClockLine({ name: "Test", offsetMinutes: 330 }, new Date("2026-12-30T05:00:00Z")),
  "GMT+5:30 · Test — 10:30:00 · Wed, Dec 30, 2026"
);
assert.equal(
  formatClockLine({ name: "Tokyo", zone: "Asia/Tokyo" }, new Date("2026-12-30T05:00:00Z")),
  "GMT+9 · Tokyo — 14:00:00 · Wed, Dec 30, 2026"
);
assert.deepEqual(parseCustomLocations("not json"), []);
assert.equal(parseCustomLocations('[{"id":"x","name":"X","offsetMinutes":9999}]').length, 0);
assert.equal(parseCustomLocations('[{"id":"x","name":"X","offsetMinutes":120}]')[0].name, "X");

// --- Pagination ---
const list = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
assert.deepEqual(paginateItems(list, 1, 6), { page: 1, totalPages: 2, items: [1, 2, 3, 4, 5, 6] });
assert.deepEqual(paginateItems(list, 2, 6), { page: 2, totalPages: 2, items: [7, 8, 9, 10] });
assert.equal(paginateItems(list, 99, 6).page, 2, "page clamps to last page");
assert.deepEqual(paginateItems([], 1, 6), { page: 1, totalPages: 1, items: [] });

// --- Dev toolbox helpers ---
assert.equal(encodeBase64("hello"), "aGVsbG8=");
assert.equal(decodeBase64("aGVsbG8="), "hello");
const unicode = "café — 日本語";
assert.equal(decodeBase64(encodeBase64(unicode)), unicode);
assert.throws(() => decodeBase64("!!!"));

assert.equal(parseUnixInput("0").getTime(), 0);
assert.equal(parseUnixInput("1798500000").getTime(), 1798500000000);
assert.equal(parseUnixInput("1798500000000").getTime(), 1798500000000);
assert.equal(parseUnixInput("abc"), null);
assert.equal(parseUnixInput(""), null);

assert.equal(wibInputToMs("2026-12-29T12:00"), Date.UTC(2026, 11, 29, 5, 0, 0));
assert.equal(formatWib(Date.UTC(2026, 11, 29, 5, 0, 0)), "2026-12-29 12:00:00 WIB");

const uuid = generateUuid();
assert.match(uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
assert.notEqual(uuid, generateUuid());

assert.equal(formatJson('{"a":1,"b":[2,3]}'), '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}');
assert.equal(formatJson('{ "a": 1 }', true), '{"a":1}');
assert.throws(() => formatJson("{bad"), SyntaxError);

const b64url = (obj) => encodeBase64(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const jwt = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub: "123", exp: 1798500000 })}.sig`;
assert.deepEqual(decodeJwt(jwt), { header: { alg: "HS256", typ: "JWT" }, payload: { sub: "123", exp: 1798500000 } });
assert.throws(() => decodeJwt("not.a-jwt"));
assert.throws(() => decodeJwt("a.b"));

assert.equal(parseIsoDate("2026-12-30T05:00:00Z").getTime(), Date.UTC(2026, 11, 30, 5, 0, 0));
assert.equal(parseIsoDate("not a date"), null);
assert.equal(parseIsoDate(""), null);

assert.equal(await sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
assert.equal(await sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");

assert.deepEqual(parseColor("#fff"), { r: 255, g: 255, b: 255 });
assert.deepEqual(parseColor("#38bdf8"), { r: 56, g: 189, b: 248 });
assert.deepEqual(parseColor("rgb(56, 189, 248)"), { r: 56, g: 189, b: 248 });
assert.deepEqual(parseColor("hsl(0, 100%, 50%)"), { r: 255, g: 0, b: 0 });
assert.equal(parseColor("#12345"), null);
assert.equal(parseColor("rgb(300, 0, 0)"), null);
assert.equal(rgbToHex({ r: 56, g: 189, b: 248 }), "#38bdf8");
assert.deepEqual(rgbToHsl({ r: 56, g: 189, b: 248 }), { h: 198, s: 93, l: 60 });
assert.deepEqual(rgbToHsl({ r: 255, g: 255, b: 255 }), { h: 0, s: 0, l: 100 });
assert.deepEqual(hslToRgb({ h: 120, s: 100, l: 25 }), { r: 0, g: 128, b: 0 });
assert.equal(contrastRatio({ r: 255, g: 255, b: 255 }, { r: 0, g: 0, b: 0 }), 21);

// --- Cat helpers ---
assert.equal(clampCatX(-5, 400), 4);
assert.equal(clampCatX(999, 400), 400 - CAT_WIDTH - 4);
assert.equal(clampCatX(120, 400), 120);
assert.equal(pickDirection(4, 400), 1, "left edge walks right");
assert.equal(pickDirection(350, 400), -1, "right edge walks left");
assert.equal(pickDirection(100, 400, () => 0.2), -1);
assert.equal(pickDirection(100, 400, () => 0.8), 1);
const catTarget = pickTargetX(200, 400, () => 0.5);
assert.ok(catTarget >= 4 && catTarget <= 400 - CAT_WIDTH - 4);
assert.notEqual(catTarget, 200);
assert.ok(pickTargetX(4, 400, () => 0.3) > 4);
assert.equal(pickRestState(() => 0.1), "sleep");
assert.equal(pickRestState(() => 0.5), "sit");
assert.equal(pickRestState(() => 0.85), "jump");
assert.equal(pickRestState(() => 0.95), "walk");

// --- Global search filtering ---
const searchPool = [
  { title: "Open Retro Snake", subtitle: "Classic LCD snake mini game", type: "Tool", keywords: "game ular" },
  { title: "GitHub Pages", subtitle: "Directory of GitHub Pages projects", type: "Section", keywords: "pages" },
  { title: "Mankgram", subtitle: "Instagram clone", type: "Page", keywords: "kotlin android" },
];
assert.equal(filterSearchItems(searchPool, "snake")[0].title, "Open Retro Snake");
assert.equal(filterSearchItems(searchPool, "github pages")[0].title, "GitHub Pages");
assert.equal(filterSearchItems(searchPool, "ular")[0].title, "Open Retro Snake");
assert.equal(filterSearchItems(searchPool, "kotlin clone")[0].title, "Mankgram");
assert.equal(filterSearchItems(searchPool, "zzzz").length, 0);
assert.equal(filterSearchItems(searchPool, "").length, searchPool.length);

// --- Adaptive search shortcuts ---
const macNav = { platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" };
const winNav = { userAgentData: { platform: "Windows" }, platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" };
assert.equal(usesCommandKey(macNav), true);
assert.equal(usesCommandKey({ userAgentData: { platform: "macOS" } }), true);
assert.equal(usesCommandKey(winNav), false);
assert.equal(usesCommandKey({ platform: "Linux x86_64" }), false);
assert.equal(usesCommandKey({}), false);
assert.equal(searchShortcutHint(macNav), "⌘ K");
assert.equal(searchShortcutHint(winNav), "Ctrl + Space");
assert.equal(isSearchShortcut({ metaKey: true, code: "KeyK", key: "k" }, true), true);
assert.equal(isSearchShortcut({ metaKey: true, code: "Space", key: " " }, true), true);
assert.equal(isSearchShortcut({ ctrlKey: true, code: "KeyK", key: "k" }, false), true);
assert.equal(isSearchShortcut({ ctrlKey: true, code: "Space", key: " " }, false), true);
assert.equal(isSearchShortcut({ ctrlKey: true, code: "KeyK", key: "k" }, true), false, "Mac uses Cmd");
assert.equal(isSearchShortcut({ metaKey: true, code: "KeyK", key: "k" }, false), false, "non-Mac uses Ctrl");
assert.equal(isSearchShortcut({ metaKey: true, altKey: true, code: "KeyK", key: "k" }, true), false);
assert.equal(isSearchShortcut({ metaKey: true, shiftKey: true, code: "KeyK", key: "k" }, true), false);
assert.equal(isSearchShortcut({ metaKey: true, code: "KeyJ", key: "j" }, true), false);
assert.equal(isSearchShortcut({ metaKey: true }, true), false);

// --- Terminal shortcut (VS Code style, Ctrl + backquote on every OS) ---
assert.equal(isTerminalShortcut({ ctrlKey: true, code: "Backquote", key: "`" }), true);
assert.equal(isTerminalShortcut({ metaKey: true, code: "Backquote", key: "`" }), false, "Cmd+` is not the terminal shortcut");
assert.equal(isTerminalShortcut({ ctrlKey: true, metaKey: true, code: "Backquote", key: "`" }), false);
assert.equal(isTerminalShortcut({ ctrlKey: true, altKey: true, code: "Backquote", key: "`" }), false);
assert.equal(isTerminalShortcut({ ctrlKey: true, shiftKey: true, code: "Backquote", key: "`" }), false);
assert.equal(isTerminalShortcut({ ctrlKey: true, repeat: true, code: "Backquote", key: "`" }), false);
assert.equal(isTerminalShortcut({ ctrlKey: true, isComposing: true, code: "Backquote", key: "`" }), false);
assert.equal(isTerminalShortcut({ ctrlKey: true, code: "KeyT", key: "t" }), false);
assert.equal(isTerminalShortcut({ ctrlKey: true, key: "`" }), true, "falls back to key when code is absent");

assert.equal(parseGmtOffset("7"), 420);
assert.equal(parseGmtOffset("+2"), 120);
assert.equal(parseGmtOffset("-5"), -300);
assert.equal(parseGmtOffset("0"), 0);
assert.equal(parseGmtOffset("5:30"), 330);
assert.equal(parseGmtOffset("-0:30"), -30);
assert.equal(parseGmtOffset("14"), 840);
assert.equal(parseGmtOffset("15"), null);
assert.equal(parseGmtOffset("5:60"), null);
assert.equal(parseGmtOffset("abc"), null);
assert.equal(parseGmtOffset(""), null);

// --- Snake logic ---
const startSnake = [
  { x: 2, y: 2 },
  { x: 1, y: 2 },
  { x: 0, y: 2 },
];
const moved = stepSnake({ snake: startSnake, dir: SNAKE_DIRS.right, food: { x: 10, y: 10 } });
assert.deepEqual(moved, {
  snake: [{ x: 3, y: 2 }, { x: 2, y: 2 }, { x: 1, y: 2 }],
  eaten: false,
  dead: false,
});
const ate = stepSnake({ snake: startSnake, dir: SNAKE_DIRS.right, food: { x: 3, y: 2 } });
assert.equal(ate.eaten, true);
assert.equal(ate.snake.length, 4);
assert.equal(ate.dead, false);
const tailChase = [
  { x: 2, y: 2 },
  { x: 2, y: 3 },
  { x: 1, y: 3 },
  { x: 1, y: 2 },
];
assert.equal(stepSnake({ snake: tailChase, dir: SNAKE_DIRS.left, food: null }).dead, false, "tail cell frees up");
const wall = stepSnake({ snake: [{ x: 0, y: 0 }], dir: SNAKE_DIRS.left, food: null });
assert.equal(wall.dead, true);
const loop = [
  { x: 2, y: 2 },
  { x: 2, y: 3 },
  { x: 1, y: 3 },
  { x: 1, y: 2 },
  { x: 0, y: 2 },
];
assert.equal(stepSnake({ snake: loop, dir: SNAKE_DIRS.left, food: null }).dead, true, "hitting body is fatal");
assert.equal(stepSnake({ snake: loop, dir: SNAKE_DIRS.down, food: null }).dead, true, "hitting neck is fatal");
const freeFood = pickFood(startSnake, SNAKE_GRID, () => 0);
assert.ok(freeFood);
assert.ok(!startSnake.some((s) => s.x === freeFood.x && s.y === freeFood.y));
assert.equal(pickFood(Array.from({ length: SNAKE_GRID * SNAKE_GRID }, (_, i) => ({ x: i % SNAKE_GRID, y: Math.floor(i / SNAKE_GRID) }))), null);
assert.equal(snakeSpeedMs(3), 200, "starts slower");
assert.ok(snakeSpeedMs(10) < snakeSpeedMs(3), "speeds up as snake grows");
assert.ok(snakeSpeedMs(3) - snakeSpeedMs(4) <= 4, "speed increase is gradual");
assert.equal(snakeSpeedMs(100), 105, "speed capped");

// --- Minesweeper logic ---
const seededRng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const ms = createMinesweeper();
assert.equal(ms.cells.length, 81);
assert.equal(revealCell(ms, 40, seededRng(1)).status, "playing");
assert.equal(ms.cells.filter((c) => c.mine).length, 10);
for (const i of [30, 31, 32, 39, 40, 41, 48, 49, 50]) {
  assert.equal(ms.cells[i].mine, false, "first click and its neighbors are safe");
}
assert.equal(ms.cells[40].revealed, true);

const flagged = createMinesweeper();
toggleFlag(flagged, 5);
assert.equal(flagged.cells[5].flagged, true);
assert.equal(flagged.flags, 1);
revealCell(flagged, 5, () => 0);
assert.equal(flagged.status, "ready", "flagged cell cannot be revealed");
toggleFlag(flagged, 5);
assert.equal(flagged.flags, 0);

const lostGame = createMinesweeper(2, 2, 1);
revealCell(lostGame, 0, () => 0);
assert.equal(lostGame.status, "playing");
assert.equal(lostGame.cells[1].mine, true);
revealCell(lostGame, 1);
assert.equal(lostGame.status, "lost");
assert.equal(lostGame.cells[1].revealed, true);

const wonGame = createMinesweeper(3, 3, 1);
revealCell(wonGame, 8, () => 0);
assert.equal(wonGame.cells[0].mine, true);
assert.equal(wonGame.status, "won");
assert.equal(wonGame.cells.filter((c) => c.revealed).length, 8);
toggleFlag(wonGame, 0);
assert.equal(wonGame.cells[0].flagged, false, "no flags after game over");

// --- Cat Run logic ---
assert.equal(speedForTime(0), BASE_SPEED);
assert.ok(speedForTime(10) > BASE_SPEED, "cat run speeds up over time");
assert.equal(speedForTime(10000), MAX_SPEED, "cat run speed capped");

const cat = startRun(createGame({ rng: () => 0 }));
assert.equal(cat.phase, "running");
assert.equal(cat.player.y, GROUND_Y - STAND_H);
cat.spawnIn = 1e9;
assert.equal(jumpCat(cat), true);
assert.equal(jumpCat(cat), false, "no double jump");
stepGame(cat, 0.05);
assert.ok(cat.player.y < GROUND_Y - STAND_H, "jump rises");
for (let i = 0; i < 50 && !cat.player.onGround; i += 1) stepGame(cat, 0.02);
assert.equal(cat.player.onGround, true, "cat lands");
assert.equal(cat.player.y, GROUND_Y - STAND_H);
setDuck(cat, true);
assert.equal(cat.player.ducking, true);
assert.equal(cat.player.h, DUCK_H);
assert.equal(cat.player.y, GROUND_Y - DUCK_H);
setDuck(cat, false);
assert.equal(cat.player.h, STAND_H);
for (let i = 0; i < 10; i += 1) stepGame(cat, 0.05);
assert.equal(cat.score, Math.floor(cat.distance / 10), "score tracks distance");

const high = startRun(createGame({ rng: () => 0 }));
const feather = { id: 1, type: "feather", x: 50, y: GROUND_Y - 29 };
assert.equal(isColliding(high, feather), true, "standing cat hits hanging feather");
setDuck(high, true);
assert.equal(isColliding(high, feather), false, "ducking clears hanging feather");
high.obstacles = [{ id: 2, type: "milk", x: 50, y: GROUND_Y - OBSTACLE_TYPES.milk.h }];
assert.equal(isColliding(high, high.obstacles[0]), true, "ducking does not clear low milk");

const leap = startRun(createGame({ rng: () => 0 }));
leap.spawnIn = 1e9;
leap.obstacles = [{ id: 1, type: "milk", x: 100, y: GROUND_Y - OBSTACLE_TYPES.milk.h }];
jumpCat(leap);
for (let i = 0; i < 60 && leap.phase === "running"; i += 1) stepGame(leap, 0.02);
assert.equal(leap.phase, "running", "a well-timed jump clears milk");
assert.equal(leap.obstacles.length, 0, "passed obstacles are removed");

const crash = startRun(createGame({ rng: () => 0 }));
crash.spawnIn = 1e9;
crash.obstacles = [{ id: 1, type: "milk", x: 50, y: GROUND_Y - OBSTACLE_TYPES.milk.h }];
stepGame(crash, 0.016);
assert.equal(crash.phase, "over", "collision ends the run");

const spawner = startRun(createGame({ rng: () => 0 }));
spawner.time = 100;
spawner.spawnIn = 0.001;
stepGame(spawner, 0.01);
assert.equal(spawner.obstacles.length, 1);
assert.ok(spawner.spawnIn >= MAX_SPEED * MIN_GAP_SEC - 1e-9, "minimum gap holds at top speed");

console.log("all checks passed");

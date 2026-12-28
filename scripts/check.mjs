import assert from "node:assert/strict";
import { TYPING_PROMPTS, pickPrompt, diffKeystrokes, computeTypingStats } from "../js/typing.js";
import { parseLautTime, formatTrack } from "../js/tools.js";
import { getMoonPhase, getSunTimes, formatWibClock, getYearProgress } from "../js/astro.js";
import { paginateItems } from "../js/data.js";
import {
  encodeBase64,
  decodeBase64,
  parseUnixInput,
  wibInputToMs,
  formatWib,
  generateUuid,
} from "../js/devtools.js";
import { clampCatX, pickDirection, pickTargetX, pickRestState, CAT_WIDTH } from "../js/cat.js";

// --- Typing prompts ---
assert.ok(TYPING_PROMPTS.length >= 10, "expected at least 10 prompts");
for (const prompt of TYPING_PROMPTS) {
  assert.match(prompt, /^[a-z ]+$/, `prompt must be lowercase words only: ${prompt}`);
}
assert.notEqual(pickPrompt(TYPING_PROMPTS[0]), TYPING_PROMPTS[0], "pickPrompt should avoid repeating");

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

console.log("all checks passed");

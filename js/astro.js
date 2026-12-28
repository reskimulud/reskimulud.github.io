import { byId } from "./utils.js";

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const SYNODIC_MONTH = 29.530588853;
const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14);
const JAKARTA = { lat: -6.2088, lon: 106.8456 };
const RAD = Math.PI / 180;

export function getYearProgress(date = new Date()) {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  const year = wib.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const now = Date.UTC(
    year,
    wib.getUTCMonth(),
    wib.getUTCDate(),
    wib.getUTCHours(),
    wib.getUTCMinutes(),
    wib.getUTCSeconds()
  );
  const totalDays = Math.round((end - start) / 86400000);
  const dayOfYear = Math.floor((now - start) / 86400000) + 1;
  const pct = ((now - start) / (end - start)) * 100;
  return {
    year,
    pct: Number(pct.toFixed(2)),
    dayOfYear,
    totalDays,
    daysLeft: totalDays - dayOfYear,
  };
}

export function getMoonPhase(date = new Date()) {
  const days = (date.getTime() - NEW_MOON_REF) / 86400000;
  const age = ((days % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const fraction = age / SYNODIC_MONTH;
  const phases = [
    { max: 0.03, name: "New Moon", emoji: "🌑" },
    { max: 0.22, name: "Waxing Crescent", emoji: "🌒" },
    { max: 0.28, name: "First Quarter", emoji: "🌓" },
    { max: 0.47, name: "Waxing Gibbous", emoji: "🌔" },
    { max: 0.53, name: "Full Moon", emoji: "🌕" },
    { max: 0.72, name: "Waning Gibbous", emoji: "🌖" },
    { max: 0.78, name: "Last Quarter", emoji: "🌗" },
    { max: 0.97, name: "Waning Crescent", emoji: "🌘" },
  ];
  const phase = phases.find((p) => fraction < p.max) || phases[0];
  return { ...phase, fraction };
}

// NOAA-style sunrise/sunset approximation for Jakarta, returned as epoch ms.
export function getSunTimes(date = new Date()) {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  const y = wib.getUTCFullYear();
  const mo = wib.getUTCMonth();
  const d = wib.getUTCDate();
  const n = Math.round((Date.UTC(y, mo, d, 12) - Date.UTC(2000, 0, 1, 12)) / 86400000) + 0.0008;
  const Jstar = n - JAKARTA.lon / 360;
  const M = (357.5291 + 0.98560028 * Jstar) % 360;
  const C =
    1.9148 * Math.sin(M * RAD) +
    0.02 * Math.sin(2 * M * RAD) +
    0.0003 * Math.sin(3 * M * RAD);
  const lambda = (M + C + 180 + 102.9372) % 360;
  const Jtransit =
    2451545 + Jstar + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
  const sinDec = Math.sin(lambda * RAD) * Math.sin(23.44 * RAD);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosHourAngle =
    (Math.sin(-0.833 * RAD) - Math.sin(JAKARTA.lat * RAD) * sinDec) /
    (Math.cos(JAKARTA.lat * RAD) * cosDec);
  const hourAngle = Math.acos(Math.min(1, Math.max(-1, cosHourAngle))) / RAD;
  const jdToMs = (jd) => (jd - 2440587.5) * 86400000;
  return {
    sunriseMs: jdToMs(Jtransit - hourAngle / 360),
    sunsetMs: jdToMs(Jtransit + hourAngle / 360),
  };
}

export function formatWibClock(ms) {
  const w = new Date(ms + WIB_OFFSET_MS);
  const pad = (v) => String(v).padStart(2, "0");
  return `${pad(w.getUTCHours())}:${pad(w.getUTCMinutes())}`;
}

export function setupAstroWidgets() {
  const render = () => {
    const now = new Date();

    const yp = getYearProgress(now);
    byId("year-progress-pct").textContent = `${yp.pct}%`;
    byId("year-progress-fill").style.width = `${yp.pct}%`;
    byId("year-progress-year").textContent = `${yp.year} · day ${yp.dayOfYear}/${yp.totalDays}`;
    byId("year-progress-left").textContent =
      yp.daysLeft === 0 ? "Last day" : `${yp.daysLeft} day${yp.daysLeft === 1 ? "" : "s"} left`;

    const moon = getMoonPhase(now);
    byId("moon-phase").textContent = `${moon.emoji} ${moon.name}`;
    const sun = getSunTimes(now);
    byId("sun-times").textContent = `↑ ${formatWibClock(sun.sunriseMs)} ↓ ${formatWibClock(sun.sunsetMs)}`;
  };
  render();
  setInterval(render, 60000);
}

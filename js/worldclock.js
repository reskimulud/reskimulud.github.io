import { byId, escapeHtml, setupModal, showToast } from "./utils.js";

export const CLOCK_CUSTOM_KEY = "gado-clock-custom";
export const CLOCK_ACTIVE_KEY = "gado-clock-active";

export const CLOCK_PRESETS = [
  { id: "jakarta", name: "Jakarta", zone: "Asia/Jakarta" },
  { id: "tokyo", name: "Tokyo", zone: "Asia/Tokyo" },
  { id: "london", name: "London", zone: "Europe/London" },
  { id: "new-york", name: "New York", zone: "America/New_York" },
  { id: "sydney", name: "Sydney", zone: "Australia/Sydney" },
];

export const OFFSET_OPTIONS_MINUTES = [
  -720, -660, -600, -570, -540, -480, -420, -360, -300, -270, -240, -210, -180, -120, -60, 0,
  60, 120, 180, 210, 240, 270, 300, 330, 345, 360, 390, 420, 480, 525, 540, 570, 600, 630, 660,
  720, 765, 780, 840,
];

export function formatGmtOffset(minutes) {
  const total = Math.round(Number(minutes) || 0);
  const sign = total < 0 ? "-" : "+";
  const abs = Math.abs(total);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `GMT${sign}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

export function zoneOffsetMinutes(date, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "longOffset",
    }).formatToParts(date);
    const raw = parts.find((p) => p.type === "timeZoneName")?.value || "GMT";
    const m = /GMT([+-])(\d{2}):(\d{2})/.exec(raw);
    if (!m) return 0;
    return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
  } catch {
    return 0;
  }
}

export function getLocationOffset(location, date) {
  return location.zone ? zoneOffsetMinutes(date, location.zone) : Number(location.offsetMinutes) || 0;
}

const fmtCache = new Map();
function getFormatters(zone) {
  let cached = fmtCache.get(zone);
  if (!cached) {
    cached = {
      time: new Intl.DateTimeFormat("en-GB", {
        timeZone: zone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }),
      date: new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      hour: new Intl.DateTimeFormat("en-GB", {
        timeZone: zone,
        hour: "2-digit",
        hour12: false,
      }),
    };
    fmtCache.set(zone, cached);
  }
  return cached;
}

export function formatLocationTime(date, location) {
  const offsetMinutes = getLocationOffset(location, date);
  const shifted = location.zone ? date : new Date(date.getTime() + offsetMinutes * 60000);
  const zone = location.zone || "UTC";
  const fmts = getFormatters(zone);
  return {
    time: fmts.time.format(shifted),
    date: fmts.date.format(shifted),
    hour: Number(fmts.hour.format(shifted)) % 24,
    offsetMinutes,
    offsetLabel: formatGmtOffset(offsetMinutes),
  };
}

export function formatClockLine(location, date = new Date()) {
  const t = formatLocationTime(date, location);
  return `${t.offsetLabel} · ${location.name} — ${t.time} · ${t.date}`;
}

export function parseCustomLocations(raw) {
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (l) =>
          l &&
          typeof l.id === "string" &&
          l.id &&
          typeof l.name === "string" &&
          l.name.trim() &&
          Number.isFinite(l.offsetMinutes) &&
          l.offsetMinutes >= -720 &&
          l.offsetMinutes <= 840
      )
      .map((l) => ({
        id: l.id,
        name: l.name.trim().slice(0, 24),
        offsetMinutes: Math.round(l.offsetMinutes),
      }));
  } catch {
    return [];
  }
}

function loadStored(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveStored(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage restriction
  }
}

/* Auto status based on the active clock's local hour */
export function getClockStatus(hour) {
  if (hour >= 0 && hour < 5) return { emoji: "🌙", text: "Probably asleep or deep in a bug" };
  if (hour >= 5 && hour < 9) return { emoji: "🌅", text: "Morning coffee & Gradle sync" };
  if (hour >= 9 && hour < 12) return { emoji: "💻", text: "Shipping code & pretending to focus" };
  if (hour >= 12 && hour < 14) return { emoji: "🍜", text: "Lunch break / scrolling memes" };
  if (hour >= 14 && hour < 18) return { emoji: "⚡", text: "Afternoon sprint & PR reviews" };
  if (hour >= 18 && hour < 21) return { emoji: "☕", text: "Winding down or tinkering" };
  return { emoji: "🦉", text: "Late-night side-project hours" };
}

export function setupWorldClock() {
  let custom = parseCustomLocations(loadStored(CLOCK_CUSTOM_KEY, "[]"));
  let activeId = loadStored(CLOCK_ACTIVE_KEY, CLOCK_PRESETS[0].id);
  const allLocations = () => [...CLOCK_PRESETS, ...custom];
  const findActive = () => allLocations().find((l) => l.id === activeId) || CLOCK_PRESETS[0];

  const modal = byId("worldclock-modal");
  const { open, close } = setupModal(modal, byId("worldclock-close"));
  const offsetSelect = byId("worldclock-offset");
  offsetSelect.innerHTML = OFFSET_OPTIONS_MINUTES.map(
    (m) => `<option value="${m}"${m === 0 ? " selected" : ""}>${formatGmtOffset(m)}</option>`
  ).join("");

  if (!allLocations().some((l) => l.id === activeId)) {
    activeId = CLOCK_PRESETS[0].id;
    saveStored(CLOCK_ACTIVE_KEY, activeId);
  }

  const renderClock = () => {
    const now = new Date();
    const loc = findActive();
    const fmt = formatLocationTime(now, loc);
    byId("wib-time").textContent = fmt.time;
    byId("wib-date").textContent = fmt.date;
    const label = byId("clock-label");
    label.textContent = `${fmt.offsetLabel} · ${loc.name.toUpperCase()}`;
    label.dataset.clockName = loc.name;
    const status = getClockStatus(fmt.hour);
    byId("wib-status-emoji").textContent = status.emoji;
    byId("wib-status-text").textContent = status.text;

    if (!modal.classList.contains("hidden")) {
      modal.querySelectorAll("[data-clock-time]").forEach((el) => {
        const item = allLocations().find((l) => l.id === el.dataset.clockTime);
        if (item) el.textContent = formatLocationTime(now, item).time;
      });
    }
  };

  const renderList = () => {
    const now = new Date();
    byId("worldclock-list").innerHTML = allLocations()
      .map((loc) => {
        const fmt = formatLocationTime(now, loc);
        const isMain = loc.id === findActive().id;
        const name = escapeHtml(loc.name);
        return `<li class="worldclock-row${isMain ? " active" : ""}">
          <button type="button" class="worldclock-pick" data-pick="${escapeHtml(loc.id)}">
            <span class="worldclock-name">${name}${isMain ? " <em>MAIN</em>" : ""}</span>
            <span class="worldclock-meta">${fmt.offsetLabel} · ${escapeHtml(fmt.date)}</span>
          </button>
          <span class="worldclock-time" data-clock-time="${escapeHtml(loc.id)}">${fmt.time}</span>
          ${
            loc.zone
              ? ""
              : `<button type="button" class="worldclock-remove" data-remove="${escapeHtml(loc.id)}" aria-label="Remove ${name}">✕</button>`
          }
        </li>`;
      })
      .join("");
  };

  const setActive = (id) => {
    activeId = id;
    saveStored(CLOCK_ACTIVE_KEY, activeId);
    renderClock();
  };

  byId("clock-switch-btn").addEventListener("click", () => {
    const list = allLocations();
    const current = findActive();
    const next = list[(list.findIndex((l) => l.id === current.id) + 1) % list.length];
    setActive(next.id);
    showToast(
      `🕰️ ${next.name} · ${formatGmtOffset(getLocationOffset(next, new Date()))}`
    );
  });

  byId("world-clock-btn").addEventListener("click", () => {
    renderList();
    open();
  });

  byId("worldclock-list").addEventListener("click", (e) => {
    const pick = e.target.closest("[data-pick]");
    if (pick) {
      const loc = allLocations().find((l) => l.id === pick.dataset.pick);
      setActive(pick.dataset.pick);
      close();
      if (loc) showToast(`🕰️ Clock switched to ${loc.name}`);
      return;
    }
    const remove = e.target.closest("[data-remove]");
    if (remove) {
      custom = custom.filter((l) => l.id !== remove.dataset.remove);
      saveStored(CLOCK_CUSTOM_KEY, JSON.stringify(custom));
      if (activeId === remove.dataset.remove) {
        setActive(CLOCK_PRESETS[0].id);
      }
      renderList();
      renderClock();
    }
  });

  byId("worldclock-add-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const nameInput = byId("worldclock-name");
    const name = nameInput.value.trim();
    if (!name) return;
    const offsetMinutes = Number(offsetSelect.value);
    if (!Number.isFinite(offsetMinutes)) return;
    const loc = {
      id: `custom-${Date.now().toString(36)}`,
      name: name.slice(0, 24),
      offsetMinutes,
    };
    custom = [...custom, loc];
    saveStored(CLOCK_CUSTOM_KEY, JSON.stringify(custom));
    nameInput.value = "";
    renderList();
    renderClock();
    showToast(`Added ${loc.name} · ${formatGmtOffset(offsetMinutes)}`);
    nameInput.focus();
  });

  renderClock();
  setInterval(renderClock, 1000);

  return {
    open: () => {
      renderList();
      open();
    },
    list: () => allLocations(),
    active: () => findActive(),
    findByOffset: (offsetMinutes) =>
      allLocations().filter((loc) => getLocationOffset(loc, new Date()) === offsetMinutes),
    switchByOffset: (offsetMinutes) => {
      const loc = allLocations().find(
        (item) => getLocationOffset(item, new Date()) === offsetMinutes
      );
      if (!loc) return null;
      setActive(loc.id);
      return loc;
    },
  };
}

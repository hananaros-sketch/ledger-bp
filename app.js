"use strict";

/* ============================== data ============================== */

const ICON = {
  med: "M10.5 20.5a4.95 4.95 0 0 1-7-7l7-7a4.95 4.95 0 0 1 7 7zM8 8l8 8",
  caffeine: "M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 2v2M10 2v2M14 2v2",
  alcohol: "M8 22h8M12 15v7M7 3h10l-1 6a4 4 0 0 1-8 0z",
  salt: "M12 3l4 6H8zM7 9h10l-1.2 11H8.2z",
  exercise: "M22 12h-4l-3 9L9 3l-3 9H2",
  sleepH: "M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z",
  sleepQ: "M12 3l2.5 5.6 6 .5-4.6 4 1.4 5.9L12 15.9 6.7 19l1.4-5.9-4.6-4 6-.5z",
  stress: "M13 2L3 14h9l-1 8 10-12h-9z",
  pain: "M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z",
  unwell: "M14 14.8V3.5a2.5 2.5 0 0 0-5 0v11.3a4 4 0 1 0 5 0z",
  rested: "M12 22a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5l3 2M9 2h6",
  note: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  dot: "M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z"
};

const DEFAULT_TAGS = [
  { id: "med", label: "Medication as prescribed", kind: "bool", hasTime: true, pinned: true, icon: "med", fixed: true },
  { id: "rested", label: "Minutes rested first", kind: "num", min: 0, max: 20, step: 1, unit: " min", pinned: true, icon: "rested", fixed: true },
  { id: "stress", label: "Stress level", kind: "scale", pinned: true, icon: "stress", fixed: true },
  { id: "caffeine", label: "Caffeine in last 2h", kind: "bool", pinned: true, icon: "caffeine", fixed: true },
  { id: "exercise", label: "Exercise in last 2h", kind: "bool", icon: "exercise", fixed: true },
  { id: "alcohol", label: "Alcohol in last 12h", kind: "bool", icon: "alcohol", fixed: true },
  { id: "salt", label: "Salty meal in last 4h", kind: "bool", icon: "salt", fixed: true },
  { id: "sleepH", label: "Hours slept", kind: "num", min: 0, max: 14, step: 0.5, unit: " h", icon: "sleepH", fixed: true },
  { id: "sleepQ", label: "Sleep quality", kind: "scale", icon: "sleepQ", fixed: true },
  { id: "pain", label: "Pain level", kind: "scale", icon: "pain", fixed: true },
  { id: "unwell", label: "Feeling unwell", kind: "bool", icon: "unwell", fixed: true }
];

const CATS = [
  { name: "Optimal", range: "<120 / <80", cls: "cat0", sys: 0, dia: 0 },
  { name: "Normal", range: "120–129 / 80–84", cls: "cat1", sys: 120, dia: 80 },
  { name: "High normal", range: "130–139 / 85–89", cls: "cat2", sys: 130, dia: 85 },
  { name: "Grade 1", range: "140–159 / 90–99", cls: "cat3", sys: 140, dia: 90 },
  { name: "Grade 2", range: "160–179 / 100–109", cls: "cat4", sys: 160, dia: 100 },
  { name: "Grade 3", range: "≥180 / ≥110", cls: "cat5", sys: 180, dia: 110 }
];
const CAT_COLOR = { cat0: "#6f9e86", cat1: "#8ba364", cat2: "#c9a84c", cat3: "#d4863f", cat4: "#c85f42", cat5: "#bf3b34" };

const SLOTS = [
  { id: "morning", name: "Morning", short: "AM" },
  { id: "afternoon", name: "Afternoon", short: "PM" },
  { id: "evening", name: "Evening", short: "EVE" }
];

const KEY = "ledger.bp.v1";

/* ============================== helpers ============================== */

const pad = n => String(n).padStart(2, "0");
const dkey = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const catIdx = (s, d) => { let i = 0; for (let k = 0; k < CATS.length; k++) { if (s >= CATS[k].sys || d >= CATS[k].dia) i = k; } return i; };
const slotFor = h => h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
const avg = (a, f) => a.length ? Math.round(a.reduce((s, r) => s + f(r), 0) / a.length) : null;
const fmtT = ts => new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const fmtD = ts => new Date(ts).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const fmtDshort = ts => new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function icon(name, size) {
  size = size || 14;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="${ICON[name] || ICON.dot}"/></svg>`;
}

/* ============================== state ============================== */

let state = {
  view: "today",
  readings: [],
  tags: DEFAULT_TAGS.map(t => ({ ...t })),
  reminders: [
    { id: "m", name: "Morning", time: "07:30", on: true },
    { id: "a", name: "Afternoon", time: "14:00", on: true },
    { id: "e", name: "Evening", time: "21:00", on: false }
  ],
  draft: null, moreOpen: false, openRow: null, crisis: null, summary: false,
  range: 30, slotF: "all", tagF: "all", pulseOn: false, avgOn: true, bandsOn: true,
  newTag: "", newKind: "bool", lastArm: "left", lastPos: "sitting"
};

function load() {
  try {
    const r = localStorage.getItem(KEY);
    return r ? JSON.parse(r) : null;
  } catch (e) { return null; }
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ readings: state.readings, tags: state.tags, reminders: state.reminders }));
  } catch (e) { /* storage unavailable */ }
}
(function hydrate() {
  const stored = load();
  if (stored) {
    if (Array.isArray(stored.readings)) state.readings = stored.readings;
    if (Array.isArray(stored.tags)) state.tags = stored.tags;
    if (Array.isArray(stored.reminders)) state.reminders = stored.reminders;
  }
})();

function set(patch) {
  Object.assign(state, patch);
  render();
}
function patchDraft(p) { state.draft = { ...state.draft, ...p }; render(); }
function patchF(p) { state.draft = { ...state.draft, f: { ...state.draft.f, ...p } }; render(); }

function sorted() { return [...state.readings].sort((a, b) => b.ts - a.ts); }
function inRange(days) {
  if (days === "all") return sorted();
  const cut = Date.now() - days * 864e5;
  return sorted().filter(r => r.ts >= cut);
}

/* ============================== actions ============================== */

function openDraft(slot, existing) {
  const now = new Date();
  if (existing) {
    const d = new Date(existing.ts);
    state.draft = { ...existing, f: { ...existing.f }, date: dkey(d), time: pad(d.getHours()) + ":" + pad(d.getMinutes()), editing: true };
    state.moreOpen = false;
  } else {
    const s = slot || slotFor(now.getHours());
    state.draft = {
      id: null, date: dkey(now), time: pad(now.getHours()) + ":" + pad(now.getMinutes()), slot: s,
      sys: "", dia: "", pulse: "", arm: state.lastArm, pos: state.lastPos,
      f: { med: false, medTime: "", rested: 5, sleepH: 7 }
    };
    state.moreOpen = false;
  }
  render();
}
function closeSheet() { state.draft = null; render(); }
function saveReading() {
  const d = state.draft; if (!d) return;
  const sys = parseInt(d.sys, 10), dia = parseInt(d.dia, 10);
  if (!sys || !dia) return;
  const ts = new Date(d.date + "T" + (d.time || "09:00")).getTime();
  const rec = { id: d.id || "r" + Date.now(), ts, slot: d.slot, sys, dia, pulse: d.pulse ? parseInt(d.pulse, 10) : null, arm: d.arm, pos: d.pos, f: { ...d.f } };
  state.readings = state.readings.filter(r => r.id !== rec.id).concat([rec]).sort((a, b) => a.ts - b.ts);
  state.draft = null;
  state.lastArm = rec.arm; state.lastPos = rec.pos;
  state.crisis = catIdx(sys, dia) === 5 ? rec : null;
  persist(); render();
}
function deleteDraft() {
  if (!state.draft || !state.draft.id) { state.draft = null; render(); return; }
  const id = state.draft.id;
  state.readings = state.readings.filter(r => r.id !== id);
  state.draft = null;
  persist(); render();
}
function deleteReading(id) {
  state.readings = state.readings.filter(r => r.id !== id);
  state.openRow = null;
  persist(); render();
}

function csv() {
  const tags = state.tags;
  const cols = ["date", "time", "slot", "systolic", "diastolic", "pulse", "category", "arm", "position"]
    .concat(tags.map(t => t.id), ["med_time", "note"]);
  const rows = [cols.join(",")];
  sorted().slice().reverse().forEach(r => {
    const d = new Date(r.ts);
    const vals = [dkey(d), pad(d.getHours()) + ":" + pad(d.getMinutes()), r.slot, r.sys, r.dia, r.pulse ?? "",
      CATS[catIdx(r.sys, r.dia)].name, r.arm, r.pos]
      .concat(tags.map(t => { const v = r.f[t.id]; return v === true ? "yes" : v === false ? "no" : (v == null ? "" : v); }),
        [r.f.medTime || "", '"' + String(r.f.note || "").replace(/"/g, '""') + '"']);
    rows.push(vals.join(","));
  });
  const blob = new Blob([rows.join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "blood-pressure-" + dkey(new Date()) + ".csv";
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
}

/* ============================== chart (SVG) ============================== */

function buildChart(w, h, readings, opts) {
  const R = [...readings].sort((a, b) => a.ts - b.ts);
  const pl = 34, pr = 8, pt = 10, pb = 22, iw = w - pl - pr, ih = h - pt - pb;
  const lo = 50, hi = 195;
  const y = v => pt + ih - ((v - lo) / (hi - lo)) * ih;
  const t0 = R.length ? R[0].ts : Date.now() - 864e5, t1 = R.length ? R[R.length - 1].ts : Date.now();
  const span = Math.max(t1 - t0, 864e5);
  const x = t => pl + ((t - t0) / span) * iw;
  const parts = [];

  if (opts.bands) {
    const seg = [[0, 120, CAT_COLOR.cat0], [120, 130, CAT_COLOR.cat1], [130, 140, CAT_COLOR.cat2],
      [140, 160, CAT_COLOR.cat3], [160, 180, CAT_COLOR.cat4], [180, hi, CAT_COLOR.cat5]];
    seg.forEach(s => parts.push(`<rect x="${pl}" y="${y(s[1])}" width="${iw}" height="${Math.max(0, y(s[0]) - y(s[1]))}" fill="${s[2]}" opacity="0.09"/>`));
  }
  [60, 80, 100, 120, 140, 160, 180].forEach(v => {
    parts.push(`<line x1="${pl}" x2="${w - pr}" y1="${y(v)}" y2="${y(v)}" stroke="${opts.grid}" stroke-width="0.6"/>`);
    parts.push(`<text x="${pl - 7}" y="${(y(v) + 3.5).toFixed(1)}" fill="${opts.mut}" font-size="9" text-anchor="end" style="font-variant-numeric:tabular-nums">${v}</text>`);
  });
  const line = (get, stroke, dash, width, opacity) => {
    const pts = R.filter(r => get(r) != null).map(r => x(r.ts).toFixed(1) + "," + y(get(r)).toFixed(1)).join(" ");
    if (!pts) return;
    parts.push(`<polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="${width || 1.6}" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ""} opacity="${opacity != null ? opacity : 1}"/>`);
  };
  line(r => r.sys, opts.ink);
  line(r => r.dia, opts.mut2);
  if (opts.pulse) line(r => r.pulse, opts.acc, "3 3", 1.6, 0.9);
  if (opts.avg) {
    const roll = R.map(r => { const w7 = R.filter(o => o.ts <= r.ts && o.ts > r.ts - 7 * 864e5); return { ts: r.ts, v: avg(w7, o => o.sys) }; });
    const pts = roll.filter(p => p.v != null).map(p => x(p.ts).toFixed(1) + "," + y(p.v).toFixed(1)).join(" ");
    if (pts) parts.push(`<polyline points="${pts}" fill="none" stroke="${opts.acc}" stroke-width="2.4" opacity="0.85" stroke-linejoin="round"/>`);
  }
  R.forEach(r => {
    parts.push(`<circle cx="${x(r.ts).toFixed(1)}" cy="${y(r.sys).toFixed(1)}" r="2" fill="${CAT_COLOR[CATS[catIdx(r.sys, r.dia)].cls]}"/>`);
    parts.push(`<circle cx="${x(r.ts).toFixed(1)}" cy="${y(r.dia).toFixed(1)}" r="1.6" fill="${opts.mut2}"/>`);
  });
  if (R.length) {
    parts.push(`<text x="${pl}" y="${h - 6}" fill="${opts.mut}" font-size="9">${fmtDshort(R[0].ts)}</text>`);
    parts.push(`<text x="${w - pr}" y="${h - 6}" fill="${opts.mut}" font-size="9" text-anchor="end">${fmtDshort(R[R.length - 1].ts)}</text>`);
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="display:block;overflow:visible">${parts.join("")}</svg>`;
}

const DARK_CHART_COLS = { ink: "#f0ece2", mut: "rgba(240,236,226,.55)", mut2: "rgba(240,236,226,.4)", grid: "rgba(240,236,226,.12)", acc: "#cf9a48" };
const LIGHT_CHART_COLS = { ink: "#201f1d", mut: "rgba(32,31,29,.6)", mut2: "rgba(32,31,29,.45)", grid: "rgba(32,31,29,.14)", acc: "#8f6520" };

/* ============================== field (context factor) helpers ============================== */

function fieldValue(t) {
  const f = (state.draft && state.draft.f) || {};
  return f[t.id];
}
function renderFactor(t) {
  const f = (state.draft && state.draft.f) || {};
  const v = f[t.id];
  const rows = [];
  const ctl = t.kind === "bool"
    ? `<button class="tap tgl" data-act="field-toggle" data-tag="${esc(t.id)}" data-on="${v ? 1 : 0}"></button>`
    : t.kind === "num"
    ? (() => {
        const cur = typeof v === "number" ? v : (t.id === "sleepH" ? 7 : 0);
        return `<span class="factor__numctl">
          <button class="gho factor__numctl-btn" data-act="field-dec" data-tag="${esc(t.id)}">–</button>
          <span class="num factor__numctl-val">${esc(cur + (t.unit || ""))}</span>
          <button class="gho factor__numctl-btn" data-act="field-inc" data-tag="${esc(t.id)}">+</button>
        </span>`;
      })()
    : "";
  rows.push(`<div class="factor__row">
    <span class="factor__icon">${icon(t.icon)}</span>
    <span class="factor__label">${esc(t.label)}</span>
    ${ctl}
  </div>`);
  if (t.kind === "scale") {
    const steps = [1, 2, 3, 4, 5].map(n =>
      `<button class="scale num" data-act="field-scale" data-tag="${esc(t.id)}" data-n="${n}" data-on="${v === n ? 1 : 0}">${n}</button>`
    ).join("");
    rows.push(`<div class="factor__scale">${steps}</div>`);
  }
  if (t.hasTime && v) {
    const time = f[t.id + "Time"] || "";
    rows.push(`<div class="factor__time fade">
      <span class="factor__time-label">Taken at</span>
      <input class="din" type="time" data-act="field-time" data-tag="${esc(t.id)}" value="${esc(time)}">
    </div>`);
  }
  return `<div class="factor">${rows.join("")}</div>`;
}

/* ============================== views ============================== */

function renderTopbar() {
  const st = state;
  const title = { today: "Today", history: "History", trends: "Trends", insights: "Insights", settings: "Settings" }[st.view];
  const all = sorted();
  const now = new Date();
  const today = all.filter(r => dkey(new Date(r.ts)) === dkey(now));
  let sub;
  if (st.view === "today") sub = fmtD(now.getTime()) + " · " + today.length + " of 3 logged";
  else if (st.view === "history") sub = filteredHistory().length + " readings shown";
  else if (st.view === "trends") sub = "Systolic and diastolic";
  else if (st.view === "insights") sub = all.length + " readings on this device";
  else sub = "Stored on this device only";
  return `<div class="topbar">
    <div class="topbar__title">
      <span class="topbar__title-text">${esc(title)}</span>
      <span class="kick">${esc(sub)}</span>
    </div>
    <button class="tap topbar__gear" data-act="go-settings" aria-label="Settings">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.14.61.66 1.06 1.28 1.09H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
    </button>
  </div>`;
}

function renderTabbar() {
  const tabs = [
    ["today", "Today", "M3 12h4l2 6 4-12 2 6h6"],
    ["history", "History", "M12 8v4l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4"],
    ["trends", "Trends", "M3 17l6-6 4 3 7-8M21 6v5h-5"],
    ["insights", "Insights", "M9 21h6M10 21v-3M14 21v-3M12 3a6 6 0 0 1 4 10.5V18H8v-4.5A6 6 0 0 1 12 3z"]
  ];
  return `<div class="tabbar">${tabs.map(([v, l, d]) => `
    <button class="tab" data-act="nav" data-view="${v}" data-on="${state.view === v ? 1 : 0}">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="${d}"/></svg>
      <span>${l}</span>
    </button>`).join("")}</div>`;
}

function nextSlotInfo() {
  const now = new Date();
  const all = sorted();
  const today = all.filter(r => dkey(new Date(r.ts)) === dkey(now));
  const bySlot = id => today.find(r => r.slot === id);
  const nowSlot = slotFor(now.getHours());
  const nowIdx = SLOTS.findIndex(s => s.id === nowSlot);
  const nextSlot = SLOTS.find(s => !bySlot(s.id) && SLOTS.indexOf(s) <= nowIdx) || SLOTS.find(s => !bySlot(s.id));
  return { now, today, bySlot, nowSlot, nextSlot };
}

function renderToday() {
  const { now, today, bySlot, nowSlot, nextSlot } = nextSlotInfo();
  const filled = today.length;

  const kicker = nextSlot ? "Next reading" : "All three logged";
  const title = nextSlot ? "Log your " + nextSlot.name.toLowerCase() + " reading" : "Today is complete";
  const sub = nextSlot
    ? (filled ? filled + " of 3 logged today. " : "") + "Sit for five minutes, feet flat, arm at heart height."
    : "Three readings recorded. Tap any slot below to review or edit it.";
  const cta = nextSlot ? "Log " + nextSlot.name.toLowerCase() : "Add another reading";

  const slotRows = SLOTS.map(s => {
    const r = bySlot(s.id);
    const ci = r ? catIdx(r.sys, r.dia) : null;
    const cls = r ? CATS[ci].cls : "";
    const value = r ? r.sys + "/" + r.dia : "—";
    const meta = r
      ? fmtT(r.ts) + " · " + (r.pulse ? r.pulse + " bpm · " : "") + (r.arm === "left" ? "left arm" : "right arm")
      : "Tap to log";
    return `<button class="tap slot-row ${cls}" data-act="open-draft" data-slot="${s.id}" data-reading="${r ? esc(r.id) : ""}">
      <span class="slot-row__bar"></span>
      <span class="slot-row__mid">
        <span class="slot-row__name">${s.name}</span>
        <span class="slot-row__meta">${esc(meta)}</span>
      </span>
      <span class="num slot-row__val">${value}</span>
    </button>`;
  }).join("");

  return `<div class="view">
    <div class="next-card">
      <div class="kick">${kicker}</div>
      <div class="next-card__title">${esc(title)}</div>
      <div class="next-card__sub">${esc(sub)}</div>
      <button class="prim" data-act="log-next">${esc(cta)}</button>
    </div>
    <div class="slot-list">${slotRows}</div>
  </div>`;
}

function filteredHistory() {
  let hist = inRange(state.range);
  if (state.slotF !== "all") hist = hist.filter(r => r.slot === state.slotF);
  if (state.tagF !== "all") hist = hist.filter(r => { const v = r.f[state.tagF]; return v === true || (typeof v === "number" && v >= 4); });
  return hist;
}

function renderRangeChips() {
  return [[7, "7 days"], [30, "30 days"], [90, "90 days"], ["all", "All"]].map(([v, l]) =>
    `<button class="chip" data-act="set-range" data-range="${v}" data-on="${state.range === v ? 1 : 0}">${l}</button>`
  ).join("");
}

function renderHistory() {
  const hist = filteredHistory();
  const iconTags = state.tags.filter(t => t.kind !== "text");

  const slotFilterChips = [["all", "All slots"]].concat(SLOTS.map(s => [s.id, s.name])).map(([v, l]) =>
    `<button class="chip" data-act="set-slotf" data-slot="${v}" data-on="${state.slotF === v ? 1 : 0}">${l}</button>`
  ).join("");

  const tagFilterOpts = [{ value: "all", label: "Any factor" }].concat(
    iconTags.map(t => ({ value: t.id, label: t.kind === "scale" ? t.label + " ≥4" : t.label }))
  );
  const tagSelect = `<select class="din" data-bind="tagFilter" data-key="tagFilter" style="width:100%">
    ${tagFilterOpts.map(o => `<option value="${esc(o.value)}" ${state.tagF === o.value ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
  </select>`;

  const histAvg = hist.length ? "avg " + avg(hist, r => r.sys) + "/" + avg(hist, r => r.dia) : "";

  const rows = hist.map(r => {
    const ci = catIdx(r.sys, r.dia);
    const icons = iconTags.filter(t => { const v = r.f[t.id]; return v === true || (t.kind === "scale" && v >= 4) || (t.id === "rested" && typeof v === "number" && v < 3); })
      .slice(0, 4).map(t => icon(t.icon, 13)).join("");
    const parts = [(r.arm === "left" ? "Left" : "Right") + " arm", r.pos, CATS[ci].name];
    if (r.f.med) parts.push("medication" + (r.f.medTime ? " at " + r.f.medTime : ""));
    if (typeof r.f.rested === "number") parts.push("rested " + r.f.rested + " min");
    if (typeof r.f.sleepH === "number") parts.push(r.f.sleepH + " h sleep");
    if (r.f.stress) parts.push("stress " + r.f.stress + "/5");
    const open = state.openRow === r.id;
    return `<div class="hist-row ${CATS[ci].cls}">
      <button class="tap hist-row__head" data-act="toggle-row" data-id="${esc(r.id)}">
        <span class="hist-row__bar"></span>
        <span class="hist-row__mid">
          <span class="num hist-row__bp">${r.sys}/${r.dia}</span>
          <span class="hist-row__when">${esc(fmtD(r.ts) + " · " + fmtT(r.ts) + " · " + r.slot)}</span>
        </span>
        <span class="hist-row__side">
          <span class="num hist-row__pulse">${r.pulse ? r.pulse + " bpm" : ""}</span>
          <span class="hist-row__icons">${icons}</span>
        </span>
      </button>
      ${open ? `<div class="hist-detail fade">
        <div class="hist-detail__text">${esc(parts.join(" · "))}</div>
        ${r.f.note ? `<div class="hist-detail__note">${esc(r.f.note)}</div>` : ""}
        <div class="hist-detail__actions">
          <button class="gho" data-act="edit-reading" data-id="${esc(r.id)}">Edit</button>
          <button class="gho" data-act="delete-reading" data-id="${esc(r.id)}">Delete</button>
        </div>
      </div>` : ""}
    </div>`;
  }).join("");

  return `<div class="view">
    <div class="filter-row">${renderRangeChips()}</div>
    <div class="filter-row">${slotFilterChips}</div>
    ${tagSelect}
    <div class="hist-summary">
      <span class="kick">${hist.length + (hist.length === 1 ? " reading" : " readings")}</span>
      <span class="kick">${esc(histAvg)}</span>
    </div>
    <div class="hist-list">${rows}</div>
    ${hist.length === 0 ? `<div class="empty-note">No readings match these filters.</div>` : ""}
  </div>`;
}

function renderTrends() {
  const hist = inRange(state.range);
  const chart = buildChart(330, 232, hist, { ...DARK_CHART_COLS, pulse: state.pulseOn, avg: state.avgOn, bands: state.bandsOn });
  const legend = CATS.map(c => `<div class="legend-row ${c.cls}">
    <span class="legend-row__swatch"></span>
    <span class="legend-row__label">${c.name}</span>
    <span class="num legend-row__range">${c.range}</span>
  </div>`).join("");
  return `<div class="view">
    <div class="filter-row">${renderRangeChips()}</div>
    <div class="chart-card">${chart}</div>
    <div class="filter-row">
      <button class="chip" data-act="toggle-pulse" data-on="${state.pulseOn ? 1 : 0}">Pulse</button>
      <button class="chip" data-act="toggle-avg" data-on="${state.avgOn ? 1 : 0}">7-day average</button>
      <button class="chip" data-act="toggle-bands" data-on="${state.bandsOn ? 1 : 0}">Reference bands</button>
    </div>
    <div class="legend">
      <div class="kick">Reference bands (ESC/ESH, office readings)</div>
      ${legend}
    </div>
  </div>`;
}

function renderInsights() {
  const all = sorted();
  const aAll = avg(all, r => r.sys), dAll = avg(all, r => r.dia);
  const avgCls = aAll != null ? CATS[catIdx(aAll, dAll)].cls : "";
  const avgCat = aAll != null ? CATS[catIdx(aAll, dAll)].name : "";

  const slotAvgs = SLOTS.map(s => {
    const g = all.filter(r => r.slot === s.id);
    const a = avg(g, r => r.sys), b = avg(g, r => r.dia);
    return `<div class="slot-avg-card ${a != null ? CATS[catIdx(a, b)].cls : ""}">
      <span class="slot-avg-card__name">${s.short}</span>
      <span class="num slot-avg-card__val">${a != null ? a + "/" + b : "—"}</span>
      <span class="slot-avg-card__bar"></span>
      <span class="num slot-avg-card__n">${g.length} readings</span>
    </div>`;
  }).join("");

  const { nowSlot } = nextSlotInfo();
  const win30 = inRange(30);
  let expected = 0;
  for (let i = 0; i < 30; i++) expected += i === 0 ? SLOTS.findIndex(s => s.id === nowSlot) + 1 : 3;
  const pct = Math.round(win30.length / Math.max(1, expected) * 100);

  const preds = [];
  state.tags.forEach(t => {
    if (t.kind === "bool") preds.push({ label: t.label, f: r => r.f[t.id] === true });
    if (t.kind === "scale") preds.push({ label: t.label + " 4 or 5", f: r => r.f[t.id] >= 4 });
    if (t.id === "sleepH") preds.push({ label: "Slept under 6 h", f: r => typeof r.f.sleepH === "number" && r.f.sleepH < 6 });
    if (t.id === "rested") preds.push({ label: "Rested under 3 min", f: r => typeof r.f.rested === "number" && r.f.rested < 3 });
  });
  const assoc = preds.map(p => {
    const w = all.filter(p.f), o = all.filter(r => !p.f(r));
    if (w.length < 5 || o.length < 5) return null;
    const ws = avg(w, r => r.sys), wd = avg(w, r => r.dia), os = avg(o, r => r.sys), od = avg(o, r => r.dia);
    const d = ws - os;
    return { label: p.label, withAvg: ws + "/" + wd, woAvg: os + "/" + od, withN: w.length, woN: o.length, delta: d, _abs: Math.abs(d) };
  }).filter(Boolean).sort((a, b) => b._abs - a._abs);

  const assocCards = assoc.map(a => `<div class="assoc-card">
    <div class="assoc-card__head">
      <span class="assoc-card__label">${esc(a.label)}</span>
      <span class="num assoc-card__delta">${(a.delta > 0 ? "+" : "") + a.delta} systolic</span>
    </div>
    <div class="assoc-card__cols">
      <div class="assoc-card__col assoc-card__col--with">
        <span class="assoc-card__col-label">With</span>
        <span class="num assoc-card__col-val">${a.withAvg}</span>
        <span class="num assoc-card__col-n">${a.withN} readings</span>
      </div>
      <div class="assoc-card__col">
        <span class="assoc-card__col-label">Without</span>
        <span class="num assoc-card__col-val">${a.woAvg}</span>
        <span class="num assoc-card__col-n">${a.woN} readings</span>
      </div>
    </div>
  </div>`).join("");

  return `<div class="view">
    <div class="section">
      <div class="kick">Averages · all readings</div>
      <div class="avg-hero ${avgCls}">
        <span class="num avg-hero__num">${aAll != null ? aAll + "/" + dAll : "—"}</span>
        <span class="avg-hero__meta">
          <span class="avg-hero__cat">${esc(avgCat)}</span>
          <span class="num avg-hero__n">${all.length} readings · all time</span>
        </span>
      </div>
    </div>
    <div class="slot-avg-row">${slotAvgs}</div>
    <div class="section section--divided">
      <div class="kick">Logging consistency · last 30 days</div>
      <div class="consist-row">
        <span class="num consist-row__pct">${pct}%</span>
        <span class="consist-row__meta">${win30.length} of ${expected} expected slots filled</span>
      </div>
      <div class="consist-bar"><div class="consist-bar__fill" style="width:${Math.min(100, pct)}%"></div></div>
    </div>
    <div class="section section--divided">
      <div class="kick">Observed associations</div>
      <div class="assoc-intro">Readings with a factor compared to readings without it. These are observed associations in your own log — not causes, and not medical advice. Comparisons appear only when both groups hold at least five readings.</div>
      ${assocCards}
      ${assoc.length === 0 ? `<div class="hint">No comparison has five readings on both sides yet. Keep logging factors and they will appear here.</div>` : ""}
    </div>
  </div>`;
}

function renderSettings() {
  const reminders = state.reminders.map(r => `<div class="reminder-row">
    <span class="reminder-row__name">${esc(r.name)}</span>
    <input class="din reminder-row__time" type="time" data-act="reminder-time" data-id="${esc(r.id)}" value="${esc(r.time)}">
    <button class="tap tgl" data-act="toggle-reminder" data-id="${esc(r.id)}" data-on="${r.on ? 1 : 0}"></button>
  </div>`).join("");

  const tagRows = state.tags.map(t => `<div class="tag-row">
    <span class="tag-row__icon">${icon(t.icon)}</span>
    <span class="tag-row__mid">
      <span class="tag-row__label">${esc(t.label)}</span>
      <span class="tag-row__kind">${t.kind === "bool" ? "Yes / no" : t.kind === "scale" ? "Scale 1–5" : "Number" + (t.unit || "")}</span>
    </span>
    <button class="tap tag-row__btn ${t.pinned ? "pinon" : ""}" data-act="pin-tag" data-id="${esc(t.id)}" title="Pin to log screen">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="${t.pinned ? "var(--acc)" : "none"}" stroke="currentColor" stroke-width="1.5"><path d="M12 17.3l-6.2 3.7 1.7-7-5.4-4.7 7.1-.6L12 2l2.8 6.7 7.1.6-5.4 4.7 1.7 7z"/></svg>
    </button>
    ${!t.fixed ? `<button class="tap tag-row__btn" data-act="remove-tag" data-id="${esc(t.id)}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
    </button>` : ""}
  </div>`).join("");

  return `<div class="view">
    <div class="section">
      <div class="kick">Daily reminders</div>
      ${reminders}
      <div class="hint">Reminders are scheduled on the device only.</div>
    </div>
    <div class="section section--divided">
      <div class="kick">Context factors</div>
      ${tagRows}
      <div class="new-tag-row">
        <input class="din new-tag-row__input" data-key="newTag" data-bind="newTag" placeholder="Add a factor of your own" value="${esc(state.newTag)}">
        <select class="din new-tag-row__kind" data-bind="newKind">
          <option value="bool" ${state.newKind === "bool" ? "selected" : ""}>Yes/no</option>
          <option value="scale" ${state.newKind === "scale" ? "selected" : ""}>1–5</option>
          <option value="num" ${state.newKind === "num" ? "selected" : ""}>Number</option>
        </select>
      </div>
      <button class="gho" data-act="add-tag" style="align-self:flex-start">Add factor</button>
    </div>
    <div class="section section--divided">
      <div class="kick">Export</div>
      <button class="gho" data-act="export-csv" style="justify-content:flex-start;text-align:left;width:100%">Export all readings as CSV</button>
      <button class="gho" data-act="open-summary" style="justify-content:flex-start;text-align:left;width:100%">Doctor-visit summary · last 30 days</button>
      <div class="hint">The CSV includes one column per factor. Nothing leaves the device unless you share the file yourself.</div>
    </div>
    <div class="section section--divided">
      <div class="kick">About</div>
      <div class="about-text">Ledger records and displays your readings. It does not interpret them, and it never suggests or adjusts medication. Category labels follow published ESC/ESH office-reading ranges; your doctor interprets what they mean for you.</div>
    </div>
  </div>`;
}

/* ============================== sheet / crisis / summary ============================== */

function renderSheet() {
  const d = state.draft;
  if (!d) return "";
  const liveSys = parseInt(d.sys, 10), liveDia = parseInt(d.dia, 10);
  const liveOk = liveSys && liveDia;
  const li = liveOk ? catIdx(liveSys, liveDia) : null;
  const liveCls = liveOk ? CATS[li].cls : "";
  const liveCat = liveOk ? CATS[li].name + " · " + CATS[li].range : "Enter both numbers";

  const pinned = state.tags.filter(t => t.pinned), rest = state.tags.filter(t => !t.pinned);

  const slotBtns = SLOTS.map(s => `<button class="segb" data-act="draft-slot" data-slot="${s.id}" data-on="${d.slot === s.id ? 1 : 0}">${s.name}</button>`).join("");
  const armBtns = [["left", "Left arm"], ["right", "Right arm"]].map(([v, l]) =>
    `<button class="segb" data-act="draft-arm" data-arm="${v}" data-on="${d.arm === v ? 1 : 0}">${l}</button>`).join("");
  const posBtns = [["sitting", "Sitting"], ["lying", "Lying"], ["standing", "Standing"]].map(([v, l]) =>
    `<button class="segb" data-act="draft-pos" data-pos="${v}" data-on="${d.pos === v ? 1 : 0}">${l}</button>`).join("");

  const moreLabel = state.moreOpen ? "Fewer factors" : "More factors (" + rest.length + ")";

  return `<div class="overlay overlay--sheet sheet sheet-anim">
      <div class="sheet-header">
        <button class="gho gho--flush" data-act="close-sheet">Cancel</button>
        <span class="sheet-header__title">${d.editing ? "Edit reading" : "New reading"}</span>
        <button class="gho gho--flush" style="color:var(--acc)" data-act="save-reading">Save</button>
      </div>
      <div class="scr sheet-body">
        <div class="bp-row">
          <label class="bp-field">
            <span class="kick bp-field__label">Systolic</span>
            <input class="bigin num" inputmode="numeric" placeholder="—" data-key="sys" data-bind="sys" value="${esc(d.sys || "")}">
          </label>
          <span class="bp-sep">/</span>
          <label class="bp-field">
            <span class="kick bp-field__label">Diastolic</span>
            <input class="bigin num" inputmode="numeric" placeholder="—" data-key="dia" data-bind="dia" value="${esc(d.dia || "")}">
          </label>
        </div>
        <div class="live-row ${liveCls}">
          <span class="live-row__dot"></span>
          <span class="live-row__cat">${esc(liveCat)}</span>
        </div>
        ${li === 5 ? `<div class="crisis-inline fade">
          <span class="crisis-inline__title">Very high range</span>
          <span class="crisis-inline__text">Sit quietly for five minutes and measure again. If it stays this high, contact your doctor. Seek urgent care if you have chest pain, breathlessness, weakness or trouble speaking.</span>
        </div>` : ""}
        <div class="pulse-row">
          <label class="pulse-field">
            <span class="kick bp-field__label">Pulse</span>
            <input class="bigin num" inputmode="numeric" placeholder="—" data-key="pulse" data-bind="pulse" value="${esc(d.pulse || "")}">
          </label>
          <span class="pulse-row__unit">bpm · optional</span>
        </div>
        <div class="dt-row">
          <input class="din dt-row__date" type="date" data-bind="date" value="${esc(d.date || "")}">
          <input class="din dt-row__time" type="time" data-bind="time" value="${esc(d.time || "")}">
        </div>
        <div class="field-group">
          <span class="kick">Slot</span>
          <div class="btn-row">${slotBtns}</div>
        </div>
        <div class="field-group">
          <span class="kick">Arm</span>
          <div class="btn-row">${armBtns}</div>
        </div>
        <div class="field-group">
          <span class="kick">Position</span>
          <div class="btn-row">${posBtns}</div>
        </div>
        <div class="context-block">
          <div class="context-block__head">
            <span class="kick">Context</span>
            <span class="context-block__optional">Optional</span>
          </div>
          ${pinned.map(renderFactor).join("")}
          <button class="gho" data-act="toggle-more" style="align-self:flex-start">${esc(moreLabel)}</button>
          ${state.moreOpen ? `<div class="more-fields fade">
            ${rest.map(renderFactor).join("")}
            <label class="note-field">
              <span class="kick">Note</span>
              <textarea class="ta" rows="3" placeholder="Anything else worth remembering" data-key="note" data-bind="note">${esc((d.f && d.f.note) || "")}</textarea>
            </label>
          </div>` : ""}
        </div>
        <button class="prim" data-act="save-reading">${d.editing ? "Save changes" : "Save reading"}</button>
        ${d.editing ? `<button class="gho" data-act="delete-draft" style="align-self:center;border:0;color:var(--mut)">Delete this reading</button>` : ""}
      </div>
  </div>`;
}

function renderCrisis() {
  if (!state.crisis) return "";
  const c = state.crisis;
  return `<div class="overlay overlay--sheet crisis-overlay fade">
    <div class="crisis-card sheet-anim">
      <span class="num crisis-card__bp">${c.sys}/${c.dia}</span>
      <span class="crisis-card__title">That reading is in the very high range</span>
      <span class="crisis-card__text">Rest quietly for five minutes, then measure again. If the second reading is also this high, contact your doctor. If you have chest pain, breathlessness, weakness, or trouble seeing or speaking, seek urgent care now.</span>
      <div class="crisis-card__actions">
        <button class="prim" data-act="remeasure">Re-measure in 5 minutes</button>
        <button class="gho" data-act="close-crisis" style="align-self:center;border:0">Close</button>
      </div>
    </div>
  </div>`;
}

function renderSummary() {
  if (!state.summary) return "";
  const sumR = inRange(30).slice().sort((a, b) => b.ts - a.ts);
  const sumChart = buildChart(600, 230, sumR, { ...LIGHT_CHART_COLS, bands: true, avg: true, pulse: false });
  const sumSlots = SLOTS.map(s => {
    const g = sumR.filter(r => r.slot === s.id);
    return { name: s.name, avg: g.length ? avg(g, r => r.sys) + "/" + avg(g, r => r.dia) : "—", n: g.length };
  });
  const rows = sumR.map(r => {
    const ci = catIdx(r.sys, r.dia), dt = new Date(r.ts);
    const ctx = [r.f.med ? "med" : null, r.f.caffeine ? "caffeine" : null, r.f.alcohol ? "alcohol" : null,
      r.f.salt ? "salt" : null, r.f.exercise ? "exercise" : null, r.f.unwell ? "unwell" : null,
      r.f.stress >= 4 ? "stress " + r.f.stress : null].filter(Boolean).join(", ");
    return `<tr>
      <td>${dkey(dt)}</td><td>${pad(dt.getHours())}:${pad(dt.getMinutes())}</td><td>${r.slot}</td>
      <td class="num" style="font-weight:500">${r.sys}</td><td class="num">${r.dia}</td><td class="num">${r.pulse ?? "—"}</td>
      <td style="color:${CAT_COLOR[CATS[ci].cls]}">${CATS[ci].name}</td>
      <td style="color:rgba(32,31,29,.6)">${esc(ctx || "—")}</td>
    </tr>`;
  }).join("");

  return `<div class="summary-overlay fade">
    <div class="summary-card">
      <div class="summary-toolbar">
        <span class="summary-toolbar__label">Printable summary</span>
        <span class="summary-toolbar__btns">
          <button class="gho" data-act="print-summary">Print</button>
          <button class="gho" data-act="close-summary">Close</button>
        </span>
      </div>
      <div class="summary-head">
        <span class="summary-head__title">Blood pressure record</span>
        <span class="summary-head__range">Last 30 days · ${sumR.length} readings</span>
      </div>
      <div class="summary-stats">
        <div class="summary-stat">
          <span class="summary-stat__label">All readings</span>
          <span class="num summary-stat__val">${sumR.length ? avg(sumR, r => r.sys) + "/" + avg(sumR, r => r.dia) : "—"}</span>
          <span class="num summary-stat__n">${sumR.length} readings</span>
        </div>
        ${sumSlots.map(s => `<div class="summary-stat">
          <span class="summary-stat__label">${s.name}</span>
          <span class="num summary-stat__val">${s.avg}</span>
          <span class="num summary-stat__n">${s.n} readings</span>
        </div>`).join("")}
      </div>
      <div class="summary-chart">${sumChart}</div>
      <div class="summary-table-wrap">
        <table class="summary-table">
          <thead><tr><th>Date</th><th>Time</th><th>Slot</th><th class="num">Sys</th><th class="num">Dia</th><th class="num">Pulse</th><th>Category</th><th>Context</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="summary-foot">Self-measured readings recorded by the patient. Category labels follow published ESC/ESH office-reading ranges and are shown for reference only; this record contains no interpretation or treatment guidance.</div>
    </div>
  </div>`;
}

/* ============================== root render ============================== */

function renderView() {
  switch (state.view) {
    case "today": return renderToday();
    case "history": return renderHistory();
    case "trends": return renderTrends();
    case "insights": return renderInsights();
    case "settings": return renderSettings();
    default: return "";
  }
}

function render() {
  const root = document.getElementById("app");
  const active = document.activeElement;
  let key = null, selStart = null, selEnd = null;
  if (active && active.dataset && active.dataset.key && root.contains(active)) {
    key = active.dataset.key;
    if ("selectionStart" in active) { try { selStart = active.selectionStart; selEnd = active.selectionEnd; } catch (e) {} }
  }

  root.innerHTML = `<div class="shell">
    ${renderTopbar()}
    <div class="scr content">${renderView()}</div>
    ${renderTabbar()}
    ${renderSheet()}
    ${renderCrisis()}
  </div>${renderSummary()}`;

  if (key) {
    const el = root.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (el) {
      el.focus();
      if (selStart != null && "setSelectionRange" in el) {
        try { el.setSelectionRange(selStart, selEnd); } catch (e) {}
      }
    }
  }
}

/* ============================== events ============================== */

function digitsOnly(v) { return v.replace(/\D/g, "").slice(0, 3); }

document.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("app");

  root.addEventListener("click", e => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act;
    switch (act) {
      case "nav": set({ view: el.dataset.view, openRow: null }); break;
      case "go-settings": set({ view: state.view === "settings" ? "today" : "settings" }); break;
      case "open-draft": {
        const r = el.dataset.reading ? state.readings.find(x => x.id === el.dataset.reading) : null;
        openDraft(el.dataset.slot, r);
        break;
      }
      case "log-next": {
        const { nowSlot, nextSlot } = nextSlotInfo();
        openDraft(nextSlot ? nextSlot.id : nowSlot);
        break;
      }
      case "close-sheet": closeSheet(); break;
      case "save-reading": saveReading(); break;
      case "delete-draft": deleteDraft(); break;
      case "toggle-more": set({ moreOpen: !state.moreOpen }); break;
      case "draft-slot": patchDraft({ slot: el.dataset.slot }); break;
      case "draft-arm": patchDraft({ arm: el.dataset.arm }); break;
      case "draft-pos": patchDraft({ pos: el.dataset.pos }); break;
      case "field-toggle": { const id = el.dataset.tag; patchF({ [id]: !fieldValue({ id }) }); break; }
      case "field-scale": {
        const id = el.dataset.tag, n = parseInt(el.dataset.n, 10);
        const cur = fieldValue({ id });
        patchF({ [id]: cur === n ? null : n });
        break;
      }
      case "field-inc": case "field-dec": {
        const id = el.dataset.tag;
        const t = state.tags.find(x => x.id === id) || {};
        const v = fieldValue({ id });
        const cur = typeof v === "number" ? v : (id === "sleepH" ? 7 : 0);
        const step = t.step || 1;
        const next = act === "field-inc" ? Math.min(t.max ?? 24, cur + step) : Math.max(t.min ?? 0, cur - step);
        patchF({ [id]: next });
        break;
      }
      case "set-range": { const v = el.dataset.range; set({ range: v === "all" ? "all" : parseInt(v, 10) }); break; }
      case "set-slotf": set({ slotF: el.dataset.slot }); break;
      case "toggle-pulse": set({ pulseOn: !state.pulseOn }); break;
      case "toggle-avg": set({ avgOn: !state.avgOn }); break;
      case "toggle-bands": set({ bandsOn: !state.bandsOn }); break;
      case "toggle-row": set({ openRow: state.openRow === el.dataset.id ? null : el.dataset.id }); break;
      case "edit-reading": { const r = state.readings.find(x => x.id === el.dataset.id); if (r) openDraft(null, r); break; }
      case "delete-reading": deleteReading(el.dataset.id); break;
      case "pin-tag": {
        state.tags = state.tags.map(x => x.id === el.dataset.id ? { ...x, pinned: !x.pinned } : x);
        persist(); render();
        break;
      }
      case "remove-tag": {
        state.tags = state.tags.filter(x => x.id !== el.dataset.id);
        persist(); render();
        break;
      }
      case "add-tag": {
        const l = state.newTag.trim(); if (!l) break;
        state.tags = state.tags.concat([{ id: "u" + Date.now(), label: l, kind: state.newKind, icon: "dot", pinned: false }]);
        state.newTag = "";
        persist(); render();
        break;
      }
      case "toggle-reminder": {
        state.reminders = state.reminders.map(x => x.id === el.dataset.id ? { ...x, on: !x.on } : x);
        persist(); render();
        break;
      }
      case "export-csv": csv(); break;
      case "open-summary": set({ summary: true }); break;
      case "close-summary": set({ summary: false }); break;
      case "print-summary": window.print(); break;
      case "remeasure": { const slot = state.crisis && state.crisis.slot; state.crisis = null; openDraft(slot); break; }
      case "close-crisis": set({ crisis: null }); break;
      case "field-time": break; // handled on change
    }
  });

  root.addEventListener("input", e => {
    const t = e.target;
    const bind = t.dataset.bind;
    if (!bind) return;
    if (bind === "sys") patchDraft({ sys: digitsOnly(t.value) });
    else if (bind === "dia") patchDraft({ dia: digitsOnly(t.value) });
    else if (bind === "pulse") patchDraft({ pulse: digitsOnly(t.value) });
    else if (bind === "note") patchF({ note: t.value });
    else if (bind === "newTag") set({ newTag: t.value });
  });

  root.addEventListener("change", e => {
    const t = e.target;
    const bind = t.dataset.bind;
    const act = t.dataset.act;
    if (bind === "date") patchDraft({ date: t.value });
    else if (bind === "time") patchDraft({ time: t.value, slot: slotFor(parseInt(t.value.slice(0, 2), 10) || 9) });
    else if (bind === "tagFilter") set({ tagF: t.value });
    else if (bind === "newKind") set({ newKind: t.value });
    else if (act === "reminder-time") {
      state.reminders = state.reminders.map(x => x.id === t.dataset.id ? { ...x, time: t.value } : x);
      persist(); render();
    } else if (act === "field-time") {
      patchF({ [t.dataset.tag + "Time"]: t.value });
    }
  });

  render();
});

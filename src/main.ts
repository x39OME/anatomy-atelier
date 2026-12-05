import "./style.css";
import {
  createElement, Activity, ArrowRight, BookOpen, Bookmark, Box, BrainCircuit, Camera, Check, ChevronDown, CircleDashed, CircleHelp, Compass,
  Crosshair, Eye, FileText, Globe, Heart, Layers3, LibraryBig, Maximize2, Microscope, NotebookPen, Play, RefreshCcw, RotateCcw,
  ScanLine, Search, Share2, Sparkles, Stethoscope, Moon, Sun, X,
} from "lucide";
import { Viewer, type Hs } from "./viewer";
import { builders, organIds, type BuiltOrgan, type OrganId } from "./organs";
import { glbSpecs, loadGlbOrgan } from "./organs/glb";
import { buildOrgans, extraFor, format, getLocale, isLocale, loadDictionary, locales, defaultLocale, type Organ, type UiDictionary } from "./content";
import type { Dictionary } from "./orig/types";
import type { ScriptGroup } from "./orig/config";

// ---- helpers -----------------------------------------------------------------
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const I = {
  Activity, ArrowRight, BookOpen, Bookmark, Box, BrainCircuit, Camera, Check, ChevronDown, CircleDashed, CircleHelp, Compass, Crosshair, Eye, FileText,
  Globe, Heart, Layers3, LibraryBig, Maximize2, Microscope, NotebookPen, Play, RefreshCcw, RotateCcw, ScanLine, Search, Share2, Sparkles, Stethoscope, X, Moon, Sun };
type IconName = keyof typeof I;
const ic = (name: IconName, size = 16, attrs: Record<string, string | number> = {}) =>
  createElement(I[name], { width: size, height: size, ...attrs }).outerHTML;

/** Digits are direction-neutral, so a range like "250–350 g" has to be isolated as LTR inside RTL text. */
const measure = (s: string) => `<bdi dir="${/^[\d(]/.test(s.trim()) ? "ltr" : "auto"}">${s}</bdi>`;

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode) — the feature just stops persisting */
  }
};

// ---- state -------------------------------------------------------------------
type Modal = "lesson" | "animation" | "system" | "systems" | "notes" | "profile" | null;

let locale = defaultLocale;
let dict: Dictionary;
let organs = {} as Record<OrganId, Organ>;
let t: UiDictionary;
let current: OrganId = "heart";
let selected: string | null = null;
let query = "";
let savedOnly = false;
let compare = false;
let modal: Modal = null;
let mobileLibrary = false;
let autoRotate = true;
let showToken = 0;

let saved = new Set<string>(read<string[]>("atelier-saved", []));
const scores = read<Record<string, number>>("atelier-scores", {});

const proc: Partial<Record<OrganId, BuiltOrgan>> = {};
const glbs: Partial<Record<OrganId, BuiltOrgan>> = {};
const glbJobs = new Map<OrganId, Promise<BuiltOrgan | null>>();
const thumbs: Partial<Record<OrganId, string>> = {};
const prefetched = new Set<string>();
const authoring = new URLSearchParams(location.search).get("authoring") === "1";

/** The model shown for `id`: the realistic GLB, or the procedural one for organs that have no GLB (the stomach). */
const model = (id: OrganId): BuiltOrgan | null => glbs[id] || proc[id] || null;
const XT = () => extraFor(locale);
const org = () => organs[current];

function hsMap(id: OrganId): Hs {
  return Object.fromEntries(Object.entries(organs[id].hotspots).map(([k, h]) => [k, { label: h.label, color: h.color }]));
}

// ---- viewer ------------------------------------------------------------------
const viewer = new Viewer($("gl"), $("markers"), {
  onHotspot: (id) => (quiz ? answer(id) : pick(id)),
  onBackground: () => {
    if (!quiz && selected) pick(null);
  },
  onAuthorPoint: (p) => {
    author = p;
    renderAuthoring();
  },
});
viewer.setCallout($("callout"));
viewer.setAuthoring(authoring);

// ---- artwork -----------------------------------------------------------------
type Asset = "thumb" | "organ" | "microscopic" | "compare" | "location";

/**
 * The painted illustration, or — for the stomach, which ships without one — a render of its own
 * model, and failing that the accent glyph. Every image slot stays filled.
 */
function art(o: Organ, asset: Asset, size?: number, lazy = true) {
  if (o.illustrated) {
    return `<img src="/anatomy/${o.id}/${asset}.webp" alt="" ${size ? `width="${size}" height="${size}"` : ""} loading="${asset === "thumb" || !lazy ? "eager" : "lazy"}" decoding="async" />`;
  }
  if (thumbs[o.id]) return `<img class="render" src="${thumbs[o.id]}" alt="" ${size ? `width="${size}" height="${size}"` : ""} />`;
  return `<span class="art-fallback" style="--art-accent:${o.accent}" aria-hidden="true">${o.icon}</span>`;
}

function ensureThumb(id: OrganId) {
  if (thumbs[id] || organs[id].illustrated || !builders[id]) return;
  proc[id] ??= builders[id]!();
  thumbs[id] = viewer.thumbnail(proc[id]!);
}

// ---- rendering: chrome -------------------------------------------------------
const isLight = () => document.documentElement.dataset.theme === "light";

function renderThemeToggle() {
  const b = $("themeToggle");
  const label = isLight() ? extraFor(locale).darkMode : extraFor(locale).lightMode;
  b.setAttribute("aria-label", label);
  b.title = label;
  b.innerHTML = ic(isLight() ? "Moon" : "Sun", 17);
}

function setTheme(light: boolean) {
  if (light) document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = light ? "#f7f0e7" : "#0b0d14";
  try {
    localStorage.setItem("atelier-theme", light ? "light" : "dark");
  } catch {
    /* ignore */
  }
  viewer.setTheme(light);
  renderThemeToggle();
}

function renderTopbar() {
  renderThemeToggle();
  $("tagline").textContent = t.brand.tagline;
  $("brand").setAttribute("aria-label", t.brand.home);
  $("nav").innerHTML = (
    [
      ["explore", "Compass"],
      ["systems", "BrainCircuit"],
      ["lessons", "BookOpen"],
      ["library", "LibraryBig"],
      ["notes", "NotebookPen"],
    ] as const
  )
    .map(([k, icon]) => `<button type="button" data-nav="${k}" class="${k === "explore" && !modal ? "active" : ""}">${ic(icon, 17)} <span>${t.nav[k]}</span></button>`)
    .join("");
  $("searchIcon").innerHTML = ic("Search", 17);
  ($("search") as HTMLInputElement).placeholder = t.search.placeholder;
  $("langGlobe").innerHTML = ic("Globe", 16);
  $("langChevron").innerHTML = ic("ChevronDown", 14);
  $("langCurrent").textContent = getLocale(locale).nativeName;
  $("langSwitch").title = t.language.label;
  const sel = $("langSelect") as HTMLSelectElement;
  sel.setAttribute("aria-label", t.language.choose);
  sel.innerHTML = locales.map((l) => `<option value="${l.code}" lang="${l.code}">${l.nativeName}</option>`).join("");
  sel.value = locale;
  $("profile").setAttribute("aria-label", t.profile.open);
  $("profileChevron").innerHTML = ic("ChevronDown", 15);
  $("libTrigger").setAttribute("aria-label", t.library.open);
  $("libTrigger").innerHTML = ic("LibraryBig", 20);
}

function renderLibrary() {
  $("libTitle").textContent = t.library.title;
  $("libClose").setAttribute("aria-label", t.library.close);
  $("libClose").innerHTML = ic("X", 17);
  const sv = $("libSaved");
  sv.setAttribute("aria-label", t.library.saved);
  sv.setAttribute("aria-pressed", String(savedOnly));
  sv.classList.toggle("on", savedOnly);
  sv.title = t.library.saved;
  sv.innerHTML = ic("Bookmark", 17, savedOnly ? { fill: "currentColor" } : {});
  $("viewAll").innerHTML = `${t.library.viewAll} ${ic("ArrowRight", 14)}`;
  $("quote").innerHTML = `${ic("Sparkles", 18)}<p>${t.library.quoteLine1}<br />${t.library.quoteLine2}</p><em>${t.library.quoteSign}</em>`;
  $("library").classList.toggle("open", mobileLibrary);
  $("backdrop").hidden = !mobileLibrary;
  $("backdrop").setAttribute("aria-label", t.library.close);

  const q = query.trim().toLocaleLowerCase(locale);
  const list = organIds.map((id) => organs[id]).filter((o) => {
    if (savedOnly && !saved.has(o.id)) return false;
    return !q || `${o.name} ${o.system} ${o.scientificName}`.toLocaleLowerCase(locale).includes(q);
  });
  $("organList").innerHTML = list.length
    ? list
        .map((o) => {
          const on = saved.has(o.id);
          const heart = o.id === current || on ? `<button type="button" class="favorite" data-save="${o.id}" aria-pressed="${on}" aria-label="${on ? XT().unsave : XT().save}">${ic("Heart", 14, on ? { fill: "currentColor" } : {})}</button>` : "";
          return `<div class="organ-row" style="--item-accent:${o.accent}"><button type="button" class="organ-item ${o.id === current ? "active" : ""}" data-id="${o.id}">
            <span class="organ-glyph">${art(o, "thumb", 47)}</span>
            <span><b>${o.name}</b><small>${o.system}</small></span><span></span></button>${heart}</div>`;
        })
        .join("")
    : `<p class="empty">${XT().noResults}</p>`;
}

function renderViewerChrome() {
  const o = org();
  $("viewer").setAttribute("aria-label", format(t.viewer.title, { organ: o.name }));
  viewer.setCanvasLabel(t.viewer.canvas);
  $("tip").hidden = !!quiz;
  $("tip").setAttribute("aria-label", t.viewer.tip);
  $("tip").innerHTML = `<span>${ic("Sparkles", 15)} ${t.viewer.tip}</span><p>${t.viewer.tipDrag}<br />${t.viewer.tipScroll}<br />${t.viewer.tipClick}</p>`;
  $("hsIndex").setAttribute("aria-label", t.viewer.structures);
  $("hsIndex").innerHTML = Object.values(o.hotspots).map((h) => `<li>${h.label}: ${h.detail}</li>`).join("");
  $("capLabel").textContent = t.viewer.caption;
  $("capName").textContent = o.scientificName;
  const ar = $("autoRotate");
  ar.hidden = !!quiz;
  ar.setAttribute("aria-pressed", String(autoRotate));
  ar.innerHTML = `${ic("RotateCcw", 14)} ${t.viewer.autoRotate}<span class="switch ${autoRotate ? "on" : ""}"><i></i></span>`;
  $("toolbar").setAttribute("aria-label", t.tools.label);
  $("glow").style.setProperty("--accent", o.accent);
}

const TOOLS: { id: string; icon: IconName; label: () => string; sep?: boolean }[] = [
  { id: "rotate", icon: "RotateCcw", label: () => t.tools.rotate },
  { id: "zoom", icon: "Search", label: () => t.tools.zoom },
  { id: "isolate", icon: "CircleDashed", label: () => t.tools.isolate },
  { id: "section", icon: "ScanLine", label: () => t.tools.section },
  { id: "layers", icon: "Layers3", label: () => t.tools.layers },
  { id: "compare", icon: "Box", label: () => t.tools.compare },
  { id: "xray", icon: "Eye", label: () => XT().xray },
  { id: "motion", icon: "Activity", label: () => XT().motion },
  { id: "snap", icon: "Camera", label: () => XT().snap },
  { id: "reset", icon: "RefreshCcw", label: () => t.tools.reset, sep: true },
];

function renderTools() {
  const s = viewer.state;
  const m = model(current);
  const on: Record<string, boolean> = {
    rotate: autoRotate, isolate: s.iso, section: s.section, layers: s.wire, compare, xray: s.xray, motion: s.anim,
  };
  const hidden: Record<string, boolean> = {
    motion: !m?.hasAnim,
  };
  $("toolbar").innerHTML = TOOLS.filter((x) => !hidden[x.id])
    .map((x) => `<button type="button" class="tool-button ${on[x.id] ? "active" : ""} ${x.sep ? "sep" : ""}" data-tool="${x.id}" title="${x.label()}" aria-label="${x.label()}" ${x.id in on ? `aria-pressed="${on[x.id]}"` : ""}>${ic(x.icon, 19, { "stroke-width": 1.65 })}<span>${x.label()}</span></button>`)
    .join("");
  const sp = $("sectionPanel");
  sp.hidden = !s.section || !!quiz;
  $("axisSeg").innerHTML = (["x", "y", "z"] as const).map((a) => `<button type="button" data-axis="${a}" class="${s.axis === a ? "on" : ""}">${XT().axes[a]}</button>`).join("");
  $("depthLabel").textContent = XT().cutDepth;
}

const SILHOUETTE =
  "M50 3a12 12 0 1 0 .01 0zM41 30c-9 2-17 5-18 14l-6 48c-.5 4 5 4.5 6 .5l6-30 2 30-1 28 2 56h9l3-52 3 52h9l2-56-1-28 2-30 6 30c1 4 6.5 3.5 6-.5l-6-48c-1-9-9-12-18-14z";

function renderInfo() {
  const o = org();
  const m = model(current);
  const x = XT();
  const anchors = m?.anchors ?? [];
  const dots = o.dots.map(([cx, cy]) => `<circle class="halo" cx="${cx}" cy="${cy}" r="3.5"/><circle class="dot" cx="${cx}" cy="${cy}" r="2.6"/>`).join("");
  const facts: [string, string, string][] = [
    ["◇", t.info.size, o.size], ["♙", t.info.weight, o.weight], ["⌁", t.info.daily, o.dailyFact],
    ["⌖", t.info.location, o.location], ["❋", t.info.bloodSupply, o.bloodSupply], ["◈", t.info.function, o.function],
  ];
  let i = 0;
  const r = () => `data-reveal style="--i:${i++}"`;
  const ext = o.ext && (locale === "ar" || locale === "en") ? `<div class="ext-note" ${r()}><b>${x.extended}</b>${o.ext.desc}</div>` : "";
  $("info").innerHTML = `
    <div class="info-kicker" ${r()}>${ic("Heart", 13, { fill: "currentColor" })} ${format(t.info.kicker, { organ: o.name })}</div>
    <div class="info-title-row" ${r()}>
      <div><h1>${o.name}</h1><em>${o.poetic}</em></div>
      <span class="specimen-stamp">${art(o, "organ", 92)}</span>
    </div>
    <p class="description" ${r()}>${o.description}</p>
    <div class="rule"></div>
    <h2 ${r()}>${t.info.keyFacts}</h2>
    <dl class="key-facts">${facts.map(([g, k, v]) => `<div ${r()}><dt><span>${g}</span> ${k}</dt><dd>${measure(v)}</dd></div>`).join("")}</dl>
    <div class="medical-note" ${r()}>${ic("Stethoscope", 16)}<p><b>${t.info.medical}</b>${o.medical}</p></div>
    <div class="fun-note" ${r()}>${ic("Sparkles", 15)}<p><b>${t.info.didYouKnow}</b>${o.funFact}</p></div>
    <button type="button" class="lesson-button" data-modal="lesson" ${r()}>${t.info.viewLesson} ${ic("ArrowRight", 16)}</button>
    <div class="action-grid" ${r()}>
      <button type="button" data-modal="animation">${ic("Play", 15)} ${t.info.animate}</button>
      <button type="button" data-act="quiz" class="${quiz ? "active" : ""}">${ic("CircleHelp", 15)} ${t.info.quiz}</button>
      <button type="button" data-act="compare" class="${compare ? "active" : ""}">${ic("Share2", 15)} ${t.info.compare}</button>
    </div>
    <div class="body-row" ${r()}>
      <svg viewBox="0 0 100 210" aria-hidden="true"><path class="sil" d="${SILHOUETTE}"/>${dots}</svg>
      <div><h5>${x.locate}</h5><p>${o.location}</p></div>
    </div>
    <h3 ${r()}>${x.structures}<small>${x.structuresHint}</small></h3>
    <ol class="structs">
      ${anchors
        .map((a, n) => {
          const h = o.hotspots[a.id];
          return `<li><button type="button" data-hs="${a.id}" style="--hc:${h.color}" class="${selected === a.id ? "on" : ""}">
            <span class="num">${n + 1}</span>
            <span><b>${h.label}${a.inner ? `<span class="tag">${x.inner}</span>` : ""}</b><small>${h.detail}</small></span></button></li>`;
        })
        .join("")}
    </ol>
    ${ext}
    <p class="keys-hint">${x.keys}</p>`;
  $("info").scrollTop = 0;
}

function renderCards() {
  const o = org();
  const c = t.cards;
  $("cards").setAttribute("aria-label", format(c.resources, { organ: o.name }));
  $("cards").innerHTML = `
    <article class="curiosity-card"><span>✿</span><p>${t.library.quoteLine1}<br />${t.library.quoteLine2}</p><em>${t.library.quoteSign}</em></article>
    <article>
      <header><div><em>${c.microscopic}</em><h3>${o.tissue}</h3></div>${ic("Microscope", 17)}</header>
      <div class="microscope-visual organ-card-image">${art(o, "microscopic")}</div>
      <button type="button" data-modal="lesson">${c.exploreTissue} ${ic("ArrowRight", 14)}</button>
    </article>
    <article>
      <header><div><em>${c.compareOrgans}</em><h3>${o.comparison}</h3></div>${ic("Share2", 17)}</header>
      <div class="comparison-visual organ-card-image">${art(o, "compare")}</div>
      <button type="button" data-act="compare-on">${c.openComparison} ${ic("ArrowRight", 14)}</button>
    </article>
    <article>
      <header><div><em>${c.functionAnimation}</em><h3>${o.function}</h3></div>${ic("Play", 17)}</header>
      <button type="button" class="function-visual organ-card-image" data-modal="animation" aria-label="${format(c.playAria, { organ: o.name })}">
        ${art(o, "organ")}<i class="function-pulse"></i><span class="play-badge">${ic("Play", 18, { fill: "currentColor" })}</span>
      </button>
      <button type="button" data-modal="animation">${c.playAnimation} ${ic("ArrowRight", 14)}</button>
    </article>
    <article>
      <header><div><em>${c.clinicalNotes}</em><h3>${c.commonConditions}</h3></div>${ic("FileText", 17)}</header>
      <ul>${o.conditions.map((x) => `<li>${x}</li>`).join("")}</ul>
      <button type="button" data-modal="lesson">${c.seeAll} ${ic("ArrowRight", 14)}</button>
    </article>
    <article class="system-card">
      <header><div><em>${c.whereItWorks}</em><h3>${o.system}</h3></div>${ic("BrainCircuit", 17)}</header>
      <button type="button" class="system-visual organ-card-image" data-modal="system" aria-label="${format(c.systemAria, { organ: o.name })}">${art(o, "location")}</button>
      <button type="button" data-modal="system">${c.seeSystem} ${ic("ArrowRight", 14)}</button>
    </article>`;
}

function renderCompare() {
  const strip = $("compare");
  strip.hidden = !compare;
  if (!compare) return;
  const o = org();
  const ref = organs[current === "heart" ? "brain" : "heart"];
  const cp = t.compare;
  strip.setAttribute("aria-label", cp.title);
  strip.innerHTML = `
    <div class="compare-organ">${art(o, "thumb")}<span>${cp.comparing}</span><strong>${o.name}</strong><small>${o.system}</small></div>
    <b>${cp.vs}</b>
    <div class="compare-organ">${art(ref, "thumb")}<span>${cp.reference}</span><strong>${ref.name}</strong><small>${ref.system}</small></div>
    <dl><div><dt>${cp.primaryRole}</dt><dd>${measure(o.function)}</dd></div><div><dt>${cp.scale}</dt><dd>${measure(o.size)}</dd></div></dl>
    <button type="button" data-act="compare-off" aria-label="${cp.close}">${ic("X", 16)}</button>`;
}

function renderCallout() {
  const el = $("callout");
  if (!selected || quiz) {
    el.hidden = true;
    viewer.setCallout(null);
    return;
  }
  const h = org().hotspots[selected];
  el.hidden = false;
  el.dataset.side = "right";
  el.innerHTML = `<div class="callout-body" style="--hotspot-color:${h.color}">
    <button type="button" class="callout-close" data-act="deselect" aria-label="${t.modal.close}">${ic("X", 13)}</button>
    <b>${h.label}</b><span class="ta">${h.ta}</span><small>${h.detail}</small></div>`;
  viewer.setCallout(el);
}

// ---- rendering: modals --------------------------------------------------------
const MODAL_ICON: Record<Exclude<Modal, null>, string> = { animation: "▶", system: "⌖", lesson: "✦", systems: "⌘", notes: "✎", profile: "★" };

function renderModal() {
  const root = $("modalRoot");
  if (!modal) {
    root.innerHTML = "";
    return;
  }
  const o = org();
  const x = XT();
  const vars = { organ: o.name, location: o.location };
  const m = t.modal;
  const title =
    modal === "animation" ? format(m.motionTitle, vars)
    : modal === "system" ? format(m.bodyTitle, vars)
    : modal === "systems" ? x.systemsTitle
    : modal === "notes" ? format(x.notesTitle, vars)
    : modal === "profile" ? x.profileTitle
    : format(m.insideTitle, vars);
  const cont = `<button type="button" class="lesson-button" data-act="close-modal">${m.continueExploring} ${ic("ArrowRight", 16)}</button>`;
  let body = "";
  if (modal === "system") {
    body = `<p>${format(m.systemIntro, vars)}</p>
      <figure class="modal-figure">${art(o, "location")}</figure>
      <dl class="modal-facts">
        <div><dt>${m.system}</dt><dd>${o.system}</dd></div>
        <div><dt>${m.primaryRole}</dt><dd>${measure(o.function)}</dd></div>
        <div><dt>${m.bloodSupply}</dt><dd>${measure(o.bloodSupply)}</dd></div>
      </dl>${cont}`;
  } else if (modal === "systems") {
    const groups = new Map<string, Organ[]>();
    for (const id of organIds) groups.set(organs[id].system, [...(groups.get(organs[id].system) ?? []), organs[id]]);
    body = [...groups]
      .map(([sys, list]) => `<div class="sys-group"><h4>${sys}</h4>${list.map((p) => `<button type="button" data-id="${p.id}">${p.name}</button>`).join("")}</div>`)
      .join("");
  } else if (modal === "notes") {
    body = `<textarea class="notes-area" id="notesArea" placeholder="${x.notesPlaceholder}" aria-label="${title}">${read<Record<string, string>>("atelier-notes", {})[current] ?? ""}</textarea>
      <p class="notes-state" id="notesState">${x.notesSaved}</p>`;
  } else if (modal === "profile") {
    const savedList = organIds.filter((id) => saved.has(id));
    const scored = Object.entries(scores);
    body = `<div class="modal-section"><h4>${x.profileSaved}</h4><ul class="profile-list">${savedList.map((id) => `<li><button type="button" data-id="${id}" style="all:unset;cursor:pointer">${organs[id].name}</button></li>`).join("") || `<li><span>${x.profileEmpty}</span></li>`}</ul></div>
      <div class="modal-section"><h4>${x.profileScores}</h4><ul class="profile-list">${scored.map(([id, v]) => `<li>${organs[id as OrganId]?.name ?? id}<span>${Math.round(v * 100)}%</span></li>`).join("") || `<li><span>${x.profileEmpty}</span></li>`}</ul></div>`;
  } else {
    body = `<p>${m.lessonBody}</p>
      <div class="modal-demo ${modal === "animation" ? "moving" : ""}">${art(o, "organ")}</div>
      ${modal === "lesson" && o.ext && (locale === "ar" || locale === "en") ? `<div class="ext"><b>${x.extended}</b>${o.ext.desc}</div>` : ""}${cont}`;
  }
  root.innerHTML = `<div class="modal-backdrop" role="presentation" data-act="close-modal-bg">
    <section class="learning-modal ${modal === "system" || modal === "systems" ? "wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <button type="button" class="modal-close" data-act="close-modal" aria-label="${m.close}">${ic("X", 18)}</button>
      <span class="modal-icon">${MODAL_ICON[modal]}</span>
      <em>${m.guided}</em>
      <h2 id="modal-title">${title}</h2>${body}</section></div>`;
  (root.querySelector(".lesson-button, .notes-area, .modal-close") as HTMLElement | null)?.focus({ preventScroll: true });
}

function openModal(next: Modal) {
  modal = next;
  renderModal();
  renderTopbar();
}

// ---- rendering: authoring probe ------------------------------------------------
let author: { x: number; y: number; z: number } | null = null;
function renderAuthoring() {
  const el = $("authoring");
  el.hidden = !authoring;
  if (!authoring) return;
  const line = author ? `{ id: "", ta: "", position: [${author.x}, ${author.y}, ${author.z}], color: "#ee7c6a" },` : "";
  el.innerHTML = `<span>${ic("Crosshair", 13)} authoring</span>${author ? `<code>${line}</code><button type="button" data-act="copy-author">copy</button>` : "<code>click the model to sample a point</code>"}`;
}

// ---- labelling quiz ------------------------------------------------------------
interface QuizState {
  order: string[];
  step: number;
  score: number;
  results: boolean[];
  answer: { correct: boolean; picked: string; target: string; atTop: boolean } | null;
}
let quiz: QuizState | null = null;

function shuffle<T>(a: T[]) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

function startQuiz() {
  if (!model(current)) return;
  selected = null;
  viewer.focus(null);
  viewer.resetView();
  viewer.setQuiz(true);
  quiz = { order: shuffle(viewer.askable()), step: 0, score: 0, results: [], answer: null };
  afterQuizChange();
}

function stopQuiz() {
  if (!quiz) return;
  quiz = null;
  viewer.setQuiz(false);
  afterQuizChange();
}

function afterQuizChange() {
  renderQuiz();
  renderCallout();
  renderViewerChrome();
  renderTools();
  renderInfo();
}

function renderQuiz() {
  const host = $("quizLayer");
  if (!quiz) {
    host.innerHTML = "";
    return;
  }
  const q = t.quiz;
  const { order, step, results, answer: a } = quiz;
  const label = (id: string) => org().hotspots[id]?.label ?? id;
  const finished = step >= order.length;
  let html = "";
  if (!finished) {
    html += `<div class="quiz-bar" role="status" aria-live="polite">
      <div class="quiz-prompt"><em>${q.find}</em><strong>${label(order[step])}</strong></div>
      <div class="quiz-meta">
        <span class="quiz-progress">${format(q.progress, { current: String(step + 1), total: String(order.length) })}</span>
        <ol class="quiz-pips" aria-hidden="true">${order.map((_, n) => `<li class="${n < results.length ? (results[n] ? "ok" : "no") : n === step ? "now" : ""}"></li>`).join("")}</ol>
        <small>${q.hint}</small>
      </div>
      <button type="button" data-act="quiz-exit" aria-label="${q.exit}">${ic("X", 16)}</button></div>`;
  }
  if (a) {
    html += `<div class="quiz-answer ${a.correct ? "ok" : "no"} ${a.atTop ? "at-top" : ""}" role="status" aria-live="assertive">
      <span class="quiz-answer-icon">${ic(a.correct ? "Check" : "X", 22)}</span>
      <div><strong>${a.correct ? q.correct : q.wrong}</strong>${
        a.correct ? `<span>${a.target}</span>` : `<span>${format(q.reveal, { label: a.picked })}</span><span class="quiz-answer-hint">${format(q.answer, { label: a.target })}</span>`
      }</div></div>`;
  }
  if (finished) {
    html += `<div class="quiz-summary" role="dialog" aria-modal="true"><span class="modal-icon">${quiz.score === order.length ? "★" : "✓"}</span>
      <h2>${q.done}</h2><p>${format(q.score, { score: String(quiz.score), total: String(order.length) })}</p>
      <div class="quiz-summary-actions"><button type="button" class="lesson-button" data-act="quiz-retry">${q.retry}</button><button type="button" data-act="quiz-exit">${q.exit}</button></div></div>`;
  }
  host.innerHTML = html;
}

function answer(id: string) {
  if (!quiz || quiz.answer || quiz.step >= quiz.order.length || !quiz.order.includes(id)) return;
  const target = quiz.order[quiz.step];
  const correct = id === target;
  viewer.flash(id, correct ? "ok" : "bad");
  if (!correct) viewer.flash(target, "ok");
  // sit the card on the opposite half from the structure being revealed, so it never hides it
  const y = viewer.hotspotScreenY(correct ? id : target);
  quiz.answer = { correct, picked: org().hotspots[id].label, target: org().hotspots[target].label, atTop: (y ?? 0) > 0.55 };
  quiz.results.push(correct);
  if (correct) quiz.score++;
  const mine = quiz;
  renderQuiz();
  window.setTimeout(() => {
    if (quiz !== mine) return; // left the quiz or switched organ meanwhile
    viewer.flash(id, null);
    viewer.flash(target, null);
    mine.answer = null;
    mine.step++;
    if (mine.step >= mine.order.length) {
      const ratio = mine.score / mine.order.length;
      if (ratio > (scores[current] ?? 0)) {
        scores[current] = ratio;
        write("atelier-scores", scores);
      }
    }
    renderQuiz();
  }, correct ? 1200 : 2400);
}

// ---- organ lifecycle -------------------------------------------------------------
function applyAccent(o: Organ) {
  document.documentElement.style.setProperty("--accent", o.accent);
  viewer.setAccent(o.accent);
}

function placeModel(id: OrganId) {
  const m = model(id);
  if (!m) return;
  viewer.setOrgan(m, hsMap(id));
  viewer.state.axis = org().section.axis;
  viewer.state.depth = org().section.depth;
  ($("depth") as HTMLInputElement).value = String(org().section.depth);
  viewer.set("rotate", autoRotate);
}

function renderAll() {
  renderTopbar();
  renderLibrary();
  renderViewerChrome();
  renderTools();
  renderInfo();
  renderCards();
  renderCompare();
  renderCallout();
  renderQuiz();
  renderModal();
  renderAuthoring();
}

function prefetchImages(o: Organ) {
  if (!o.illustrated || prefetched.has(`img:${o.id}`)) return;
  prefetched.add(`img:${o.id}`);
  (["organ", "microscopic", "compare", "location"] as const).forEach((a) => {
    const img = new Image();
    img.src = `/anatomy/${o.id}/${a}.webp`;
  });
}

/** Warms the scan in the HTTP cache while the pointer is still travelling, so switching rarely shows a loading pass. */
function prefetchModel(id: OrganId) {
  const spec = glbSpecs[id];
  if (!spec || id === current || prefetched.has(spec.url)) return;
  prefetched.add(spec.url);
  void fetch(spec.url, { priority: "low" } as RequestInit).catch(() => {});
}

function loadGlb(id: OrganId, onProgress?: (f: number) => void) {
  if (glbs[id]) return Promise.resolve(glbs[id]!);
  let job = glbJobs.get(id);
  if (!job) {
    job = loadGlbOrgan(id, onProgress)
      .then((m) => (glbs[id] = m))
      .catch((err) => {
        console.warn(`Model for ${id} unavailable`, err);
        return null;
      })
      .finally(() => glbJobs.delete(id));
    glbJobs.set(id, job);
  }
  return job;
}

async function show(id: OrganId) {
  const token = ++showToken;
  if (quiz) {
    quiz = null;
    viewer.setQuiz(false);
  }
  current = id;
  selected = null;
  compare = false;
  mobileLibrary = false;
  const o = organs[id];
  applyAccent(o);
  prefetchImages(o);
  ensureThumb(id);
  $("modelLoader").hidden = true;

  // organs with a scan wait for it; the stomach has none, so its procedural model shows at once
  if (!glbSpecs[id] && builders[id]) proc[id] ??= builders[id]!();
  if (model(id)) {
    placeModel(id);
    renderAll();
    return;
  }

  // nothing to show until the scan arrives
  viewer.clearOrgan();
  renderAll();
  const loader = $("modelLoader");
  let pct = 0;
  const paint = () => {
    loader.innerHTML = `<div class="loader-orbit">${ic("Maximize2", 20)}</div><strong>${format(t.viewer.loading, { organ: o.name })}</strong><span>${Math.max(8, Math.round(pct * 100))}%</span>`;
  };
  // a typical organ is ready inside a second — only a genuinely slow load deserves a panel
  const timer = window.setTimeout(() => {
    if (token === showToken && !glbs[id]) {
      paint();
      loader.hidden = false;
    }
  }, 900);
  const m = await loadGlb(id, (f) => {
    pct = f;
    if (!loader.hidden && token === showToken) paint();
  });
  window.clearTimeout(timer);
  if (token !== showToken) return;
  loader.hidden = true;
  if (m) {
    placeModel(id);
    renderAll();
  }
}

function pick(id: string | null) {
  selected = id === selected ? null : id;
  viewer.focus(selected);
  renderTools();
  renderCallout();
  $("info").querySelectorAll<HTMLElement>("[data-hs]").forEach((b) => b.classList.toggle("on", b.dataset.hs === selected));
}

function toggleSaved(id: string) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  saved = new Set(saved);
  write("atelier-saved", [...saved]);
  renderLibrary();
}

// ---- locale ---------------------------------------------------------------------------
const SYSTEM_FONT: Partial<Record<ScriptGroup, string>> = { sc: "font-stack-sc", jp: "font-stack-jp", kr: "font-stack-kr" };

/**
 * The reference build renders every non-CJK script in the platform's sans-serif (its web fonts do not
 * load when run locally), so no web fonts are requested; CJK keeps its own system stacks.
 */
function applyFonts(script: ScriptGroup) {
  const body = document.body;
  body.classList.remove("font-stack-sc", "font-stack-jp", "font-stack-kr");
  const sys = SYSTEM_FONT[script];
  if (sys) body.classList.add(sys);
}

function setMeta(selector: string, attr: string, value: string, make?: () => HTMLElement) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el && make) {
    el = make();
    document.head.appendChild(el);
  }
  el?.setAttribute(attr, value);
}

const metaTag = (kind: "name" | "property", key: string) => () => {
  const m = document.createElement("meta");
  m.setAttribute(kind, key);
  return m;
};

/** Title, description, canonical, hreflang, Open Graph and Twitter tags follow the language. */
function applyMeta(ui: UiDictionary) {
  const cfg = getLocale(locale);
  document.documentElement.lang = cfg.code;
  document.documentElement.dir = cfg.dir;
  document.title = ui.meta.title;
  setMeta('meta[name="description"]', "content", ui.meta.description);
  setMeta('meta[property="og:title"]', "content", ui.meta.ogTitle);
  setMeta('meta[property="og:description"]', "content", ui.meta.ogDescription);
  setMeta('meta[property="og:image:alt"]', "content", ui.meta.imageAlt, metaTag("property", "og:image:alt"));
  setMeta('meta[property="og:locale"]', "content", cfg.intl, metaTag("property", "og:locale"));
  setMeta('meta[name="twitter:title"]', "content", ui.meta.ogTitle);
  setMeta('meta[name="twitter:description"]', "content", ui.meta.ogDescription);
  setMeta('meta[name="twitter:image:alt"]', "content", ui.meta.imageAlt, metaTag("name", "twitter:image:alt"));
  setMeta('link[rel="canonical"]', "href", `${location.origin}/${cfg.code}`);
  document.head.querySelectorAll('meta[property="og:locale:alternate"], link[rel="alternate"][hreflang]').forEach((n) => n.remove());
  for (const l of locales) {
    if (l.code !== cfg.code) {
      const m = document.createElement("meta");
      m.setAttribute("property", "og:locale:alternate");
      m.setAttribute("content", l.intl);
      document.head.appendChild(m);
    }
    const a = document.createElement("link");
    a.rel = "alternate";
    a.hreflang = l.code;
    a.href = `${location.origin}/${l.code}`;
    document.head.appendChild(a);
  }
  const d = document.createElement("link");
  d.rel = "alternate";
  d.hreflang = "x-default";
  d.href = `${location.origin}/en`;
  document.head.appendChild(d);
}

async function setLocale(code: string, push: boolean) {
  const next = isLocale(code) ? code : defaultLocale;
  dict = await loadDictionary(next);
  locale = next;
  t = dict.ui;
  organs = buildOrgans(locale, dict);
  try {
    localStorage.setItem("atelier-locale", locale);
  } catch {
    /* ignore */
  }
  if (push && location.pathname !== `/${locale}`) history.pushState(null, "", `/${locale}${location.search}`);
  applyFonts(getLocale(locale).script);
  applyMeta(t);
  if (model(current)) viewer.setLabels(hsMap(current));
  renderAll();
}

function initialLocale() {
  const seg = location.pathname.split("/").filter(Boolean)[0];
  if (seg && isLocale(seg)) return seg;
  let stored: string | null = null;
  try {
    stored = localStorage.getItem("atelier-locale");
  } catch {
    /* ignore */
  }
  if (stored && isLocale(stored)) return stored;
  const nav = navigator.language.slice(0, 2).toLowerCase();
  return isLocale(nav) ? nav : defaultLocale;
}

// ---- events ------------------------------------------------------------------------------
const closest = (e: Event, sel: string) => (e.target as HTMLElement).closest<HTMLElement>(sel);

$("organList").addEventListener("pointerover", (e) => {
  const b = closest(e, "[data-id]");
  if (b) prefetchModel(b.dataset.id as OrganId);
});
$("organList").addEventListener("focusin", (e) => {
  const b = closest(e, "[data-id]");
  if (b) prefetchModel(b.dataset.id as OrganId);
});
$("organList").addEventListener("click", (e) => {
  const s = closest(e, "[data-save]");
  if (s) return toggleSaved(s.dataset.save!);
  const b = closest(e, "[data-id]");
  if (b) void show(b.dataset.id as OrganId);
});
$("modalRoot").addEventListener("click", (e) => {
  const b = closest(e, "[data-id]");
  if (b) {
    modal = null;
    renderModal();
    renderTopbar();
    void show(b.dataset.id as OrganId);
  }
});
$("info").addEventListener("click", (e) => {
  const hs = closest(e, "[data-hs]");
  if (hs && !quiz) return pick(hs.dataset.hs!);
});
$("brand").addEventListener("click", () => void show("heart"));
$("viewAll").addEventListener("click", () => {
  query = "";
  savedOnly = false;
  ($("search") as HTMLInputElement).value = "";
  renderLibrary();
});
$("libSaved").addEventListener("click", () => {
  savedOnly = !savedOnly;
  renderLibrary();
});
$("libTrigger").addEventListener("click", () => {
  mobileLibrary = true;
  renderLibrary();
});
$("libClose").addEventListener("click", () => {
  mobileLibrary = false;
  renderLibrary();
});
$("backdrop").addEventListener("click", () => {
  mobileLibrary = false;
  renderLibrary();
});
$("search").addEventListener("input", (e) => {
  query = (e.target as HTMLInputElement).value;
  renderLibrary();
});
$("langSelect").addEventListener("change", (e) => void setLocale((e.target as HTMLSelectElement).value, true));
$("profile").addEventListener("click", () => openModal("profile"));
$("nav").addEventListener("click", (e) => {
  const b = closest(e, "[data-nav]");
  if (!b) return;
  switch (b.dataset.nav) {
    case "explore":
      modal = null;
      renderModal();
      renderTopbar();
      window.scrollTo({ top: 0, behavior: "smooth" });
      break;
    case "systems": openModal("systems"); break;
    case "lessons": openModal("lesson"); break;
    case "notes": openModal("notes"); break;
    case "library":
      if (window.matchMedia("(max-width: 760px)").matches) {
        mobileLibrary = true;
        renderLibrary();
      } else {
        $("library").scrollIntoView({ behavior: "smooth", block: "nearest" });
        ($("search") as HTMLInputElement).focus();
      }
      break;
  }
});

/** Buttons that live in re-rendered regions share one delegate. */
document.addEventListener("click", (e) => {
  const m = closest(e, "[data-modal]");
  if (m) return openModal(m.dataset.modal as Modal);
  const a = closest(e, "[data-act]");
  if (!a) return;
  switch (a.dataset.act) {
    case "close-modal": openModal(null); break;
    case "close-modal-bg": if (e.target === a) openModal(null); break;
    case "quiz": quiz ? stopQuiz() : startQuiz(); break;
    case "quiz-exit": stopQuiz(); break;
    case "quiz-retry": startQuiz(); break;
    case "compare": compare = !compare; renderCompare(); renderTools(); renderInfo(); break;
    case "compare-on": compare = true; renderCompare(); renderTools(); renderInfo(); break;
    case "compare-off": compare = false; renderCompare(); renderTools(); renderInfo(); break;
    case "deselect": pick(null); break;
    case "copy-author":
      if (author) {
        void navigator.clipboard.writeText(`{ id: "", ta: "", position: [${author.x}, ${author.y}, ${author.z}], color: "#ee7c6a" },`).then(() => {
          a.textContent = "copied";
          window.setTimeout(() => (a.textContent = "copy"), 1200);
        });
      }
      break;
  }
});
document.addEventListener("input", (e) => {
  const area = (e.target as HTMLElement).closest<HTMLTextAreaElement>("#notesArea");
  if (!area) return;
  const all = read<Record<string, string>>("atelier-notes", {});
  all[current] = area.value;
  write("atelier-notes", all);
});

$("themeToggle").addEventListener("click", () => setTheme(!isLight()));

$("autoRotate").addEventListener("click", () => {
  autoRotate = !autoRotate;
  viewer.set("rotate", autoRotate);
  renderViewerChrome();
  renderTools();
});

$("toolbar").addEventListener("click", (e) => {
  const b = closest(e, "[data-tool]");
  if (!b) return;
  const s = viewer.state;
  switch (b.dataset.tool) {
    case "rotate": autoRotate = !autoRotate; viewer.set("rotate", autoRotate); renderViewerChrome(); break;
    case "zoom": viewer.zoom(1); break;
    case "isolate": viewer.set("iso", !s.iso); break;
    case "section": viewer.set("section", !s.section); break;
    case "layers": viewer.set("wire", !s.wire); break;
    case "compare": compare = !compare; renderCompare(); renderInfo(); break;
    case "xray": viewer.set("xray", !s.xray); break;
    case "motion": viewer.set("anim", !s.anim); break;
    case "snap": {
      const a = document.createElement("a");
      a.href = viewer.snapshot();
      a.download = `anatomy-atelier-${current}.png`;
      a.click();
      break;
    }
    case "reset":
      viewer.set("xray", false);
      viewer.set("section", false);
      viewer.set("wire", false);
      viewer.set("iso", false);
      selected = null;
      viewer.focus(null);
      viewer.resetView();
      renderCallout();
      renderInfo();
      break;
  }
  renderTools();
});
$("axisSeg").addEventListener("click", (e) => {
  const b = closest(e, "[data-axis]");
  if (!b) return;
  viewer.set("axis", b.dataset.axis as "x" | "y" | "z");
  renderTools();
});
$("depth").addEventListener("input", (e) => viewer.set("depth", Number((e.target as HTMLInputElement).value)));

window.addEventListener("popstate", () => void setLocale(initialLocale(), false));
window.addEventListener("keydown", (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (e.key === "Escape") {
    if (modal) openModal(null);
    else if (mobileLibrary) {
      mobileLibrary = false;
      renderLibrary();
    } else if (quiz) stopQuiz();
    else if (selected) pick(null);
    return;
  }
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || modal) return;
  const step = e.key === "PageDown" || e.key === "]" ? 1 : e.key === "PageUp" || e.key === "[" ? -1 : 0;
  if (step) void show(organIds[(organIds.indexOf(current) + step + organIds.length) % organIds.length]);
});

// ---- boot --------------------------------------------------------------------------------------
async function boot() {
  viewer.setTheme(isLight());
  $("loaderBar").style.width = "40%";
  await setLocale(initialLocale(), false);
  if (location.pathname === "/" || !isLocale(location.pathname.split("/").filter(Boolean)[0] ?? "")) {
    history.replaceState(null, "", `/${locale}${location.search}`);
  }
  $("loaderBar").style.width = "80%";
  await show(current);
  $("loaderBar").style.width = "100%";
  $("loader").classList.add("done");
  (window as unknown as { atelier: unknown }).atelier = { viewer, show, setLocale, organs: () => organs };
  // the stomach has no painted artwork, so its library glyph is a render of its own model
  for (const id of organIds) {
    if (organs[id].illustrated || thumbs[id]) continue;
    await new Promise<void>((r) => ("requestIdleCallback" in window ? window.requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 60)));
    ensureThumb(id);
    renderLibrary();
    renderCards();
  }
}
void boot();

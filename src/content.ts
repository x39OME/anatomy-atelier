import { organStructures, type OrganId as OrigId } from "./orig/anatomy-data";
import type { Dictionary, OrganContent, UiDictionary } from "./orig/types";
import { defaultLocale, isLocale } from "./orig/config";
import type { OrganId } from "./organs";
import { organIds } from "./organs";
import { content as extContent, organMeta, type OrganText } from "./data";
import { extra, extraTa, stomachContent, type Extra } from "./extras";

export { format } from "./orig/types";
export { locales, getLocale, isLocale, defaultLocale } from "./orig/config";
export type { UiDictionary } from "./orig/types";

const uiModules = import.meta.glob<{ ui: UiDictionary }>("./orig/ui/*.ts");
const organModules = import.meta.glob<{ organs: Record<OrigId, OrganContent> }>("./orig/organs/*.ts");

const cache = new Map<string, Promise<Dictionary>>();

/** Each locale is its own chunk, fetched the first time it is chosen. */
export function loadDictionary(code: string): Promise<Dictionary> {
  const locale = isLocale(code) ? code : defaultLocale;
  let hit = cache.get(locale);
  if (!hit) {
    hit = Promise.all([uiModules[`./orig/ui/${locale}.ts`](), organModules[`./orig/organs/${locale}.ts`]()]).then(([u, o]) => ({ ui: u.ui, organs: o.organs }));
    cache.set(locale, hit);
  }
  return hit;
}

export interface Hotspot {
  id: string;
  ta: string;
  color: string;
  label: string;
  detail: string;
  /** From the original structure set (as opposed to a structure added here). */
  original: boolean;
}

export interface Organ extends Omit<OrganContent, "hotspots"> {
  id: OrganId;
  accent: string;
  icon: string;
  illustrated: boolean;
  scientificName: string;
  hotspots: Record<string, Hotspot>;
  /** This build's own longer notes — authored in Arabic and English only. */
  ext: OrganText | null;
  dots: [number, number][];
  section: { axis: "x" | "y" | "z"; depth: number };
}

const meta = Object.fromEntries(organMeta.map((m) => [m.id, m]));

/** The authored extra set follows the interface language; every other locale shows English. */
export const extraFor = (locale: string): Extra => extra[locale === "ar" ? "ar" : "en"];

export function buildOrgans(locale: string, dict: Dictionary): Record<OrganId, Organ> {
  const lang = locale === "ar" ? "ar" : "en";
  const out = {} as Record<OrganId, Organ>;

  const addExtras = (id: OrganId, hotspots: Record<string, Hotspot>, accent: string) => {
    const mine = extContent[lang][id]?.hotspots ?? {};
    const english = extContent.en[id]?.hotspots ?? {};
    for (const key of Object.keys(extContent.en[id]?.hotspots ?? {})) {
      if (hotspots[key]) continue; // the original wins wherever it has a structure
      const ta = extraTa[key] ?? key;
      hotspots[key] = {
        id: key,
        ta,
        color: accent,
        // outside Arabic/English the Latin term is the label, as in the original's fallback
        label: lang === locale ? (mine[key]?.label ?? ta) : ta,
        detail: mine[key]?.detail ?? english[key]?.detail ?? "",
        original: false,
      };
    }
  };

  for (const s of organStructures) {
    const prose = dict.organs[s.id];
    const hotspots: Record<string, Hotspot> = {};
    for (const h of s.hotspots) {
      hotspots[h.id] = { id: h.id, ta: h.ta, color: h.color, label: prose.hotspots[h.id]?.label ?? h.ta, detail: prose.hotspots[h.id]?.detail ?? "", original: true };
    }
    const m = meta[s.id];
    out[s.id] = {
      ...prose,
      id: s.id,
      accent: s.accent,
      icon: s.icon,
      illustrated: s.illustrated,
      scientificName: s.scientificName,
      hotspots,
      ext: extContent[lang][s.id] ?? null,
      dots: m?.dots ?? [],
      section: m?.section ?? { axis: "z", depth: 0 },
    };
  }

  const stomachHotspots: Record<string, Hotspot> = {};
  addExtras("stomach", stomachHotspots, "#e5a380");
  out.stomach = {
    ...stomachContent(locale, dict.organs.intestine.system),
    id: "stomach",
    accent: "#e5a380",
    icon: "◔",
    illustrated: false,
    scientificName: "Gaster",
    hotspots: stomachHotspots,
    ext: extContent[lang].stomach ?? null,
    dots: meta.stomach.dots,
    section: meta.stomach.section,
  };
  return out;
}

export const orderedOrgans = (all: Record<OrganId, Organ>) => organIds.map((id) => all[id]);

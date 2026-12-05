import type { OrganContent } from "./orig/types";

/** Terminologia Anatomica terms for the stomach structures, which the original set lacks. */
export const extraTa: Record<string, string> = {
  esophagus: "Oesophagus",
  fundus: "Fundus gastricus",
  body: "Corpus gastricum",
  antrum: "Antrum pyloricum",
  pylorus: "Pylorus",
  rugae: "Plicae gastricae",
};

/** The stomach is this build's addition, so it needs the full original-style record. */
const stomachBase: Omit<OrganContent, "hotspots"> = {
  name: "Stomach",
  system: "Digestive",
  description: "A J-shaped muscular sac that churns food with acid and enzymes, turning a swallowed meal into a creamy paste called chyme.",
  poetic: "The patient churner",
  size: "About 25 cm long; holds 1–1.5 L",
  weight: "About 150 g when empty",
  location: "Upper left abdomen, under the diaphragm and ribs",
  function: "Stores, mixes and begins digesting food",
  dailyFact: "Makes about 1.5–2 litres of gastric juice a day",
  medical: "A mucus layer shields the wall from its own acid. When that barrier fails, ulcers can form — most often through H. pylori infection or long-term anti-inflammatory drugs.",
  bloodSupply: "Branches of the celiac trunk: the gastric and gastro-omental arteries",
  funFact: "The stomach lining renews itself every few days, and its acid is strong enough to dissolve zinc.",
  tissue: "Gastric mucosa",
  comparison: "Intestine",
  conditions: ["Gastritis", "Peptic ulcer", "Acid reflux", "Gastroparesis", "Stomach cancer", "Hiatal hernia", "Dyspepsia", "Pyloric stenosis"],
};

const stomachAr: Omit<OrganContent, "hotspots"> = {
  name: "المعدة",
  system: "الهضمي",
  description: "كيس عضلي على شكل حرف J يخضّ الطعام بالحمض والإنزيمات، فيحوّل الوجبة المبلوعة إلى عجينة كريمية تُسمّى الكيموس.",
  poetic: "الطحّان الصبور",
  size: "نحو 25 سم طولاً، وتتسع لـ 1–1.5 لتر",
  weight: "نحو 150 غراماً وهي فارغة",
  location: "أعلى البطن من جهة اليسار، تحت الحجاب الحاجز والأضلاع",
  function: "تخزين الطعام وخلطه وبدء هضمه",
  dailyFact: "تفرز نحو 1.5–2 لتر من العصارة المعدية يومياً",
  medical: "تحمي طبقة المخاط جدار المعدة من حمضها نفسه. وحين يختل هذا الحاجز قد تتكوّن القرحة، وأشيع أسبابها جرثومة الملوية البوابية أو الاستعمال الطويل لمضادات الالتهاب.",
  bloodSupply: "فروع الجذع الزلاقي: الشريانان المعدي والمعدي الثربي",
  funFact: "تتجدد بطانة المعدة كل بضعة أيام، وحمضها قوي بما يكفي لإذابة الزنك.",
  tissue: "مخاطية المعدة",
  comparison: "الأمعاء",
  conditions: ["التهاب المعدة", "القرحة الهضمية", "الارتجاع الحمضي", "شلل المعدة", "سرطان المعدة", "فتق الحجاب الحاجز", "عسر الهضم", "تضيّق البواب"],
};

/** Stomach name / system for the other ten locales; the rest of its text falls back to English. */
const stomachNames: Record<string, string> = {
  es: "Estómago", hi: "आमाशय", zh: "胃", pt: "Estômago", fr: "Estomac", de: "Magen", ja: "胃", ru: "Желудок", id: "Lambung", ko: "위",
};

export function stomachContent(locale: string, intestineSystem: string): Omit<OrganContent, "hotspots"> {
  // the intestine sits in the same system in every locale, so its wording keeps the groups consistent
  const base = { ...(locale === "ar" ? stomachAr : stomachBase), system: intestineSystem };
  if (stomachNames[locale]) base.name = stomachNames[locale];
  return base;
}

/** Strings for features the original never had. Arabic and English are authored; other locales read the English set. */
export interface Extra {
  xray: string;
  motion: string;
  snap: string;
  noResults: string;
  savedOnly: string;
  save: string;
  unsave: string;
  structures: string;
  structuresHint: string;
  locate: string;
  inner: string;
  extended: string;
  glbLoading: string;
  cutPlane: string;
  cutDepth: string;
  axes: { x: string; y: string; z: string };
  systemsTitle: string;
  notesTitle: string;
  notesPlaceholder: string;
  notesSaved: string;
  profileTitle: string;
  profileSaved: string;
  profileScores: string;
  profileEmpty: string;
  keys: string;
  opened: string;
  lightMode: string;
  darkMode: string;
}

export const extra: Record<"ar" | "en", Extra> = {
  en: {
    xray: "X-ray",
    motion: "Live motion",
    snap: "Snapshot",
    noResults: "No matches",
    savedOnly: "Saved only",
    save: "Save organ",
    unsave: "Remove from saved",
    structures: "Anatomical structures",
    structuresHint: "Select a structure to zoom in",
    locate: "Where it sits",
    inner: "inner",
    extended: "Extended notes",
    glbLoading: "Loading realistic model…",
    cutPlane: "Cut plane",
    cutDepth: "Cut depth",
    axes: { x: "Sagittal", y: "Axial", z: "Coronal" },
    systemsTitle: "Body systems",
    notesTitle: "Notes on {organ}",
    notesPlaceholder: "Write what you want to remember… (saved on this device)",
    notesSaved: "Saved on this device",
    profileTitle: "Your study profile",
    profileSaved: "Saved organs",
    profileScores: "Best quiz scores",
    profileEmpty: "Nothing yet — save an organ or finish a quiz.",
    keys: "Arrows rotate · + / − zoom · Esc deselect · PageUp / PageDown switch organ",
    opened: "Opened",
    lightMode: "Light mode",
    darkMode: "Dark mode",
  },
  ar: {
    xray: "أشعة سينية",
    motion: "حركة العضو",
    snap: "التقاط صورة",
    noResults: "لا توجد نتائج",
    savedOnly: "المحفوظة فقط",
    save: "احفظ العضو",
    unsave: "أزل من المحفوظات",
    structures: "البُنى التشريحية",
    structuresHint: "اضغط على بنية لتقترب منها",
    locate: "موقعه في الجسم",
    inner: "داخلي",
    extended: "ملاحظات موسّعة",
    glbLoading: "جارٍ تحميل النموذج الواقعي…",
    cutPlane: "اتجاه القطع",
    cutDepth: "عمق القطع",
    axes: { x: "جانبي", y: "علوي", z: "أمامي" },
    systemsTitle: "أجهزة الجسم",
    notesTitle: "ملاحظاتك عن {organ}",
    notesPlaceholder: "اكتب ما تريد تذكّره… (يُحفظ على هذا الجهاز)",
    notesSaved: "محفوظ على هذا الجهاز",
    profileTitle: "ملفك الدراسي",
    profileSaved: "الأعضاء المحفوظة",
    profileScores: "أفضل نتائج الاختبار",
    profileEmpty: "لا شيء بعد — احفظ عضواً أو أنهِ اختباراً.",
    keys: "الأسهم للتدوير · + / − للتقريب · Esc للإلغاء · PageUp / PageDown لتبديل العضو",
    opened: "فُتح",
    lightMode: "الوضع الفاتح",
    darkMode: "الوضع الداكن",
  },
};

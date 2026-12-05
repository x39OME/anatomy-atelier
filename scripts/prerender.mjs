// Writes dist/<locale>/index.html for every language, so crawlers and link previews get the right
// <html lang/dir>, title, description, canonical, hreflang and Open Graph tags without running JS.
import { build } from "esbuild";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const site = (process.env.SITE_URL ?? "").replace(/\/$/, "");
const codes = readdirSync(resolve(root, "src/orig/ui")).map((f) => f.replace(/\.ts$/, ""));

const contents =
  `export { locales } from "./src/orig/config.ts";\n` +
  codes.map((c) => `import { ui as u_${c} } from "./src/orig/ui/${c}.ts";`).join("\n") +
  `\nexport const uis = { ${codes.map((c) => `${c}: u_${c}`).join(", ")} };`;

const out = await build({ stdin: { contents, resolveDir: root, loader: "ts" }, bundle: true, write: false, format: "esm", platform: "node" });
const { locales, uis } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);

const esc = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const template = readFileSync(resolve(root, "dist/index.html"), "utf8");

for (const l of locales) {
  const ui = uis[l.code];
  const set = (html, re, value) => {
    if (!re.test(html)) throw new Error(`prerender: pattern ${re} not found in dist/index.html`);
    return html.replace(re, value);
  };
  let h = template;
  h = set(h, /<html lang="[^"]*" dir="[^"]*">/, `<html lang="${l.code}" dir="${l.dir}">`);
  h = set(h, /<title>[^<]*<\/title>/, `<title>${esc(ui.meta.title)}</title>`);
  h = set(h, /(<meta name="description" content=")[^"]*"/, `$1${esc(ui.meta.description)}"`);
  h = set(h, /(<meta property="og:title" content=")[^"]*"/, `$1${esc(ui.meta.ogTitle)}"`);
  h = set(h, /(<meta property="og:description" content=")[^"]*"/, `$1${esc(ui.meta.ogDescription)}"`);
  h = set(h, /(<meta name="twitter:title" content=")[^"]*"/, `$1${esc(ui.meta.ogTitle)}"`);
  h = set(h, /(<meta name="twitter:description" content=")[^"]*"/, `$1${esc(ui.meta.ogDescription)}"`);
  const alt = ui.meta.imageAlt;
  const links = [
    `<link rel="canonical" href="${site}/${l.code}" />`,
    ...locales.map((o) => `<link rel="alternate" hreflang="${o.code}" href="${site}/${o.code}" />`),
    `<link rel="alternate" hreflang="x-default" href="${site}/en" />`,
  ].join("\n    ");
  h = set(h, /<link rel="canonical" href="[^"]*" \/>/, links);
  const extra = [
    `<meta property="og:image:alt" content="${esc(alt)}" />`,
    `<meta name="twitter:image:alt" content="${esc(alt)}" />`,
    `<meta property="og:locale" content="${l.intl}" />`,
    ...locales.filter((o) => o.code !== l.code).map((o) => `<meta property="og:locale:alternate" content="${o.intl}" />`),
  ].join("\n    ");
  h = h.replace("</head>", `    ${extra}\n  </head>`);
  mkdirSync(resolve(root, "dist", l.code), { recursive: true });
  writeFileSync(resolve(root, "dist", l.code, "index.html"), h);
}
console.log(`prerendered ${locales.length} locale pages`);

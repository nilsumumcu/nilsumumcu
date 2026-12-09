// Draws assets/img/*.svg (light + dark) for the profile README: bun --bun assets/build.mjs
// GitHub strips CSS from a README, so every card is a self-contained SVG.
// Look = the Retroma Obsidian theme (pink canvas, thick magenta outlines, pastel boxes that each
// get their own hue, like the folder colours in the file explorer). Text is outlined into paths with the same
// families Atlas's profile uses (Newsreader, Hanken Grotesk, JetBrains Mono; all SIL OFL 1.1, via
// @fontsource), because GitHub strips web fonts from a README. Run `bun --bun install` here first, then `bun --bun build.mjs`.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "img");
mkdirSync(out, { recursive: true });

// cats: [fill, stroke] pairs in the order Retroma colours its folders: red, orange, yellow, green, blue, indigo, purple.
const themes = {
  light: {
    frame: "#e3a7cf", edge: "#7d0f58", bar: "#c07a86", panel: "#ffe3fb", line: "#7d0f58", text: "#4a1d3f", mute: "#6a2f58",
    cats: [["#ffd6dc", "#a01f38"], ["#ffe1d6", "#a8450d"], ["#fff0c2", "#7f5a00"], ["#dff0df", "#256a2a"], ["#d6ecff", "#1a56ad"], ["#e3e3ff", "#3b3bb5"], ["#f6d9f6", "#872d87"]],
  },
  dark: {
    frame: "#3a1f36", edge: "#ff47c5", bar: "#5b2a4c", panel: "#241524", line: "#ff47c5", text: "#ffe3fb", mute: "#c79bbd",
    cats: [["#4a1f2a", "#ff6b86"], ["#4a2a1c", "#ff9a5c"], ["#463a14", "#f5c542"], ["#1f3a24", "#66d17a"], ["#1b3350", "#6db6ff"], ["#2b2b57", "#9a9aff"], ["#47244a", "#e58be5"]],
  },
};
const MONO = "JetBrains Mono", SANS = "Hanken Grotesk", SERIF = "Newsreader";
const require = createRequire(import.meta.url);
const opentype = require("opentype.js");
const fontCache = {};
const FILES = { [MONO]: ["jetbrains-mono", [400, 700]], [SANS]: ["hanken-grotesk", [400, 600, 700]], [SERIF]: ["newsreader", [400, 600, 700]] };
function font(family, weight, ext = "") { // ext "-ext": the latin-ext subset (Turkish ğ ş ı İ), loaded only when a glyph needs it
  const [pkg, have] = FILES[family];
  const w = have.reduce((a, b) => (Math.abs(b - weight) < Math.abs(a - weight) ? b : a)); // nearest shipped weight
  return (fontCache[pkg + w + ext] ??= opentype.loadSync(require.resolve(`@fontsource/${pkg}/files/${pkg}-latin${ext}-${w}-normal.woff`)));
}
// Replaces every <text> with a <path> so the card renders the same with no fonts installed.
function outline(svg) {
  return svg.replace(/<text ([^>]*)>([^<]*)<\/text>/g, (_, attrs, raw) => {
    const a = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
    const txt = raw.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    const size = +a["font-size"], ls = +(a["letter-spacing"] ?? 0), fam = a["font-family"], wt = +(a["font-weight"] ?? 400);
    const opts = { letterSpacing: ls / size }, main = font(fam, wt);
    // Split into runs: glyphs the latin subset lacks (Turkish ğ ş ı İ) come from the latin-ext subset.
    const runs = [];
    for (const ch of txt) { const f = ch === " " || main.charToGlyphIndex(ch) > 0 ? main : font(fam, wt, "-ext"); if (runs.at(-1)?.f === f) runs.at(-1).t += ch; else runs.push({ f, t: ch }); }
    const width = runs.reduce((n, { f, t }) => n + f.getAdvanceWidth(t, size, opts), 0);
    let x = +a.x - (a["text-anchor"] === "end" ? width : 0), d = "";
    for (const { f, t } of runs) { d += f.getPath(t, x, +a.y, size, opts).toPathData(1); x += f.getAdvanceWidth(t, size, opts); }
    return `<path${a.class ? ` class="${a.class}"` : ""}${a.style ? ` style="${a.style}"` : ""} d="${d}" fill="${a.fill}"/>`;
  });
}
const W = 830; globalThis.W0 = W;
// Four-point sparkle, radius r, centred on 0,0. Used wherever a dot or a "·" separator would go.
const star = (r) => { const k = r / 13; return `M0 ${-13 * k}C${2 * k} ${-4 * k} ${4 * k} ${-2 * k} ${13 * k} 0C${4 * k} ${2 * k} ${2 * k} ${4 * k} 0 ${13 * k}C${-2 * k} ${4 * k} ${-4 * k} ${2 * k} ${-13 * k} 0C${-4 * k} ${-2 * k} ${-2 * k} ${-4 * k} 0 ${-13 * k}Z`; };
// Mono caps line whose " · " separators are drawn as small round dots, evenly spaced.
// (Separators are the one place the owner wants a dot: a star there read like an AI-sparkle watermark.)
function dotLine(x, y, str, size, ls, fill) {
  const f = font(MONO, 700);
  return str.split(" · ").map((part) => {
    const t = `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" font-weight="700" letter-spacing="${ls}" fill="${fill}">${esc(part)}</text>`;
    x += f.getAdvanceWidth(part, size, { letterSpacing: ls / size });
    const dot = `<circle cx="${x + 14}" cy="${y - size * 0.35}" r="2" fill="${fill}"/>`;
    x += 28;
    return t + dot;
  }).join("").replace(/<circle[^>]*\/>$/, ""); // drop the dot after the last part
}
const sw = (en, tr) => `<switch><g systemLanguage="tr">${tr}</g><g>${en}</g></switch>`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// Motion: CSS keyframes inside the SVG (GitHub serves README SVGs as images, so no JS, but CSS runs).
// Everything plays ONCE on load (a refresh replays it) and nothing loops. Every element's resting
// state is its final state: keyframes only describe the hidden/squashed start, with fill-mode
// "backwards" holding it during the delay, so prefers-reduced-motion (animation: none) leaves a
// complete static card.
const css = () => `<style>.f{transform-box:fill-box;transform-origin:center}.w{transform-origin:0 100%}
@keyframes slide{0%{transform:translateY(74px) rotate(5deg)}100%{transform:none}}.w{animation:slide 1s cubic-bezier(.16,1,.3,1) backwards}
@keyframes chip{0%{opacity:0;transform:scale(.5,1.35)}50%{opacity:1;transform:scale(1.14,.86)}72%{transform:scale(.96,1.06)}100%{transform:none}}.chip{animation:chip .6s ease-out backwards}
@keyframes rise{0%{opacity:0;transform:translateY(12px)}100%{opacity:1;transform:none}}.rise{animation:rise .6s ease-out backwards}
@keyframes ul{0%{transform:scaleX(0)}70%{transform:scaleX(1.03)}100%{transform:none}}.ul{transform-origin:left center;animation:ul .7s ease-out backwards}
@keyframes bub{0%{opacity:0;transform:scale(.2) translateY(24px)}55%{opacity:1;transform:scale(1.18,.86)}75%{transform:scale(.95,1.06)}100%{transform:none}}.bub{animation:bub .8s ease-out backwards}
@keyframes spin{0%{opacity:0;transform:scale(0) rotate(-90deg)}60%{opacity:1;transform:scale(1.3) rotate(15deg)}100%{transform:none}}.spin{animation:spin .7s ease-out backwards}
@keyframes pop{0%{transform:scale(.85,.6);opacity:0}55%{transform:scale(1.04,1.08);opacity:1}100%{transform:none}}.pop{animation:pop .8s cubic-bezier(.34,1.56,.64,1) backwards}
@keyframes pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.8);opacity:.3}}.pulse{animation:pulse 1.2s ease-in-out 1.2s 3}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`;

// Window: pink frame, outlined inner panel, a title bar with a tab pill like Obsidian's tab strip.
// The title bar is inset by half the 3px frame stroke (3.5 = 2 + 1.5), so it never paints over the stroke's inner half and thins the frame.
const win = (c, h, tab, body, W = globalThis.W0) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img">
${css()}
<rect x="2" y="2" width="${W - 4}" height="${h - 4}" rx="20" fill="${c.frame}" stroke="${c.edge}" stroke-width="3"/>
<rect x="3.5" y="3.5" width="${W - 7}" height="48.5" rx="18.5" fill="${c.bar}"/><rect x="3.5" y="30" width="${W - 7}" height="22" fill="${c.bar}"/>
<rect x="20" y="12" width="${Math.max(...[].concat(tab).map((x) => x.length)) * 9 + 44}" height="32" rx="10" fill="${c.panel}" stroke="${c.line}" stroke-width="2"/>
<path transform="translate(38 28)" d="${star(7)}" fill="${c.line}"/>
${[].concat(tab).length > 1 ? sw(...[].concat(tab).map((x) => `<text x="52" y="33" font-family="${SANS}" font-size="14" font-weight="700" fill="${c.text}">${esc(x)}</text>`)) : `<text x="52" y="33" font-family="${SANS}" font-size="14" font-weight="700" fill="${c.text}">${esc(tab)}</text>`}
${[0, 1, 2].map((i) => { // minimize, maximize, close
  const x = W - 100 + i * 28, g = [`M${x + 6} ${16 + 15}H${x + 16}`, `M${x + 6.5} ${16 + 6.5}H${x + 15.5}V${16 + 15.5}H${x + 6.5}Z`, `M${x + 6.5} ${16 + 6.5}L${x + 15.5} ${16 + 15.5}M${x + 15.5} ${16 + 6.5}L${x + 6.5} ${16 + 15.5}`][i];
  return `<rect x="${x}" y="16" width="22" height="22" rx="6" fill="${c.panel}" stroke="${c.line}" stroke-width="2"/><path d="${g}" fill="none" stroke="${c.line}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`; }).join("")}
<rect x="18" y="64" width="${W - 36}" height="${h - 82}" rx="14" fill="${c.panel}" stroke="${c.line}" stroke-width="2.5"/>
${body}
</svg>`;

// A pastel box with thick outline, like a folder row in Retroma's file explorer.
const box = (x, y, w, h, [fill, stroke]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`;


// Editorial hero (layout borrowed from Atlas's profile): caps eyebrow, serif headline with an
// underlined phrase, muted paragraph, then pastel chips.
// Commit card (right side of the hero): the latest commit messages as speech balloons, each with its
// age. Data is assets/commits.json, refreshed by the GitHub Action (.github/workflows/commits-card.yml);
// public repos only. Fits inside the hero's inner panel: balloons end 14px before its edge, and the
// tails sit under their balloon, clear of the next one and of the paragraph below.
const commitData = existsSync(join(dirname(fileURLToPath(import.meta.url)), "commits.json")) ? JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "commits.json"), "utf8")) : null;
const ago = (iso, now) => { const m = Math.max(0, (now - Date.parse(iso)) / 60000); return m < 60 ? `${Math.max(1, Math.round(m))}m` : m < 1440 ? `${Math.round(m / 60)}h` : m < 10080 ? `${Math.round(m / 1440)}d` : `${Math.round(m / 10080)}w`; };
function commitWidget(c, data) {
  const now = Date.parse(data.updated), w = 214, h = 34, sans = font(SANS, 600);
  return data.recent.slice(0, 4).map(({ message, date }, i) => {
    const x = i % 2 ? 582 : 566, y = 74 + i * 48, [f, s] = c.cats[[0, 4, 3, 6][i]], t = ago(date, now);
    let m = message; // cut to fit between the left padding and the age
    if (sans.getAdvanceWidth(m, 12.5) > 150) { while (m.length > 1 && sans.getAdvanceWidth(m + "…", 12.5) > 150) m = m.slice(0, -1); m = m.trimEnd() + "…"; }
    return `<g class="f pop" style="animation-delay:${(0.3 + i * 0.14).toFixed(2)}s"><path d="M${x + 16} ${y}H${x + w - 16}A16 16 0 0 1 ${x + w} ${y + 16}V${y + h - 16}A16 16 0 0 1 ${x + w - 16} ${y + h}H${x + 38}L${x + 14} ${y + h + 10}L${x + 22} ${y + h}H${x + 16}A16 16 0 0 1 ${x} ${y + h - 16}V${y + 16}A16 16 0 0 1 ${x + 16} ${y}Z" fill="${f}" stroke="${s}" stroke-width="2.5" stroke-linejoin="round"/>
<text x="${x + 14}" y="${y + 22}" font-family="${SANS}" font-size="12.5" font-weight="600" fill="${c.text}">${esc(m)}</text><text x="${x + w - 14 - font(MONO, 700).getAdvanceWidth(t, 10.5)}" y="${y + 21}" font-family="${MONO}" font-size="10.5" font-weight="700" fill="${s}">${t}</text></g>`;
  }).join("");
}
function hero(c, widget = commitData && commitWidget(c, commitData)) {
  const chip = (i, x, t, [f, s]) => `<g class="f chip" style="animation-delay:${(2.0 + i * 0.12).toFixed(2)}s"><rect x="${x}" y="318" width="${t.length * 9.4 + 28}" height="30" rx="8" fill="${f}" stroke="${s}" stroke-width="2.5"/><text x="${x + 14}" y="338" font-family="${MONO}" font-size="14" font-weight="700" fill="${s}">${t}</text></g>`;
  let x = 48, chips = "";
  [["C#", 0], ["Blazor", 1], [".NET MAUI", 2], ["Rejje", 6]].forEach(([t, k], i) => { chips += chip(i, x, t, c.cats[k]); x += t.length * 9.4 + 40; });
  // Headline words land one by one like the chips (squash and stretch from the baseline).
  const sf = font(SERIF, 400), sp = sf.getAdvanceWidth(" ", 44);
  const words = (line, y, start) => { let wx = 48; return line.split(" ").map((w, i) => { const t = `<text class="f w" style="animation-delay:${(start + i * 0.08).toFixed(2)}s" x="${wx}" y="${y}" font-family="${SERIF}" font-size="44" font-weight="400" fill="${c.text}">${w}</text>`; wx += sf.getAdvanceWidth(w, 44) + sp; return t; }).join(""); };
  // Pastel bubbles pop in on the right, clear of the text, then rest.
  const bubbles = [[640, 140, 30, 0], [724, 112, 16, 4], [700, 206, 38, 6], [602, 232, 14, 1], [776, 250, 20, 2]]
    .map(([cx, cy, r, k], i) => `<circle class="f bub" style="animation-delay:${(0.4 + i * 0.12).toFixed(2)}s" cx="${cx}" cy="${cy}" r="${r}" fill="${c.cats[k][0]}" stroke="${c.cats[k][1]}" stroke-width="2.5"/>`).join("");
  const star = "M0 -13C2 -4 4 -2 13 0C4 2 2 4 0 13C-2 4 -4 2 -13 0C-4 -2 -2 -4 0 -13Z";
  const sparkles = [[598, 118, 3], [760, 178, 2], [772, 304, 5]]
    .map(([sx, sy, k], i) => `<g transform="translate(${sx} ${sy})"><path class="f spin" style="animation-delay:${(1.1 + i * 0.2).toFixed(2)}s" d="${star}" fill="${c.cats[k][0]}" stroke="${c.cats[k][1]}" stroke-width="2" stroke-linejoin="round"/></g>`).join("");
  return win(c, 390, "nilsumumcu", `${widget ?? bubbles + sparkles}
<g class="f rise" style="animation-delay:.1s">${dotLine(48, 108, "</>  NILSU MUMCU · FULL-STACK DEV", 13, 2, c.line)}</g>
<defs><clipPath id="l1"><rect x="40" y="124" width="560" height="56"/></clipPath><clipPath id="l2"><rect x="40" y="180" width="560" height="60"/></clipPath></defs>
<g clip-path="url(#l1)">${words("I build apps that", 168, 0.3)}</g><g clip-path="url(#l2)">${words("run everywhere.", 224, 0.3 + 4 * 0.08)}</g>
<rect class="f ul" style="animation-delay:1.55s" x="48" y="246" width="${Math.ceil(sf.getAdvanceWidth("run everywhere.", 44))}" height="4" rx="2.5" fill="${c.line}"/>
${sw(...["One C# codebase for web, Android and desktop: Blazor and .NET MAUI, from API to app.", "Web, Android ve masaüstü için tek C# kod tabanı: Blazor ve .NET MAUI, API'den uygulamaya."].map((p) => `<text class="f rise" style="animation-delay:1.75s" x="48" y="282" font-family="${SANS}" font-size="16" fill="${c.mute}">${esc(p)}</text>`))}
${chips}`);
}


function stack(c) {
  const rows = [["C#", 0], [".NET 10", 1], ["Blazor", 2], [".NET MAUI", 3], ["ASP.NET Core", 4], ["EF Core", 5], ["SQL Server", 6], ["xUnit", 0], ["PowerShell", 1]];
  let x = 40, y = 84, g = "";
  rows.forEach(([t, k], i) => {
    const w = t.length * 9.6 + 40;
    if (x + w > W - 40) { x = 40; y += 50; }
    // Chips pop in one after another (a wave), once.
    g += `<g class="f chip" style="animation-delay:${(0.1 + i * 0.08).toFixed(2)}s">${box(x, y, w, 38, c.cats[k])}<rect x="${x + 12}" y="${y + 13}" width="12" height="12" rx="3" fill="${c.cats[k][1]}"/>
<text x="${x + 32}" y="${y + 25}" font-family="${SANS}" font-size="15" font-weight="600" fill="${c.text}">${esc(t)}</text></g>`;
    x += w + 12;
  });
  return win(c, y + 78, "stack", g);
}

// Editorial project cards (layout borrowed from Atlas's profile): "01 / KIND", status, serif title,
// description, a rule, then caps tags. Each card takes its own Retroma hue.
function projects(c) {
  const items = [
    ["01 / PLATFORM", "IN PROGRESS", "RejjeNext", "The new hotel platform on .NET 10: API, Blazor hotel and master panels, and a native MAUI app.", "DOTNET 10 · BLAZOR · MAUI · SQL SERVER", 0, "Yeni otel platformu, .NET 10 üzerinde: API, Blazor panelleri ve yerel MAUI uygulaması."],
    ["02 / MOBILE", "DRAFT", "RejjeMobile", "Multi-brand .NET MAUI app for Android: one codebase, with the brand picked at build time.", "MAUI · ANDROID · MSBUILD", 4, "Android için çok markalı .NET MAUI uygulaması: tek kod tabanı, marka derleme sırasında seçilir."],
    ["03 / ADMIN", "DRAFT", "RejjeMaster", "Blazor master panel for managing the whole platform across hotels.", "BLAZOR · SHARED CONTRACTS", 6, "Tüm platformu oteller genelinde yöneten Blazor master paneli."],
  ];
  const g = items.map(([kind, status, name, descEn, tags, k, descTr], n) => {
    const y = 84 + n * 160, [f, s] = c.cats[k];
    // Status dot sits left of the right-aligned label: a pulsing filled dot while in progress, a hollow one for drafts.
    const stw = font(MONO, 700).getAdvanceWidth(status, 12, { letterSpacing: 1.5 / 12 });
    const dot = status === "IN PROGRESS"
      ? `<g transform="translate(${W - 62 - stw - 22} ${y + 26})"><path class="f pulse" d="${star(8)}" fill="${s}"/></g>`
      : `<path transform="translate(${W - 62 - stw - 22} ${y + 26})" d="${star(7)}" fill="none" stroke="${s}" stroke-width="1.8" stroke-linejoin="round"/>`;
    return `<g class="f pop" style="animation-delay:${(n * 0.18).toFixed(2)}s">${box(38, y, W - 76, 146, c.cats[k])}${dot}
<text x="62" y="${y + 30}" font-family="${MONO}" font-size="12" font-weight="700" letter-spacing="1.5" fill="${s}">${kind}</text>
<text x="${W - 62}" y="${y + 30}" text-anchor="end" font-family="${MONO}" font-size="12" font-weight="700" letter-spacing="1.5" fill="${s}">${status}</text>
<text x="62" y="${y + 68}" font-family="${SERIF}" font-size="22" font-weight="400" fill="${c.text}">${name}</text>
${sw(...[descEn, descTr].map((desc) => `<text x="62" y="${y + 98}" font-family="${SANS}" font-size="15" fill="${c.text}">${esc(desc)}</text>
<line x1="62" y1="${y + 116}" x2="${62 + Math.floor((Math.min(font(SANS, 400).getAdvanceWidth(desc, 15) + 24, W - 172) - 5) / 9) * 9 + 5}" y2="${y + 116}" stroke="${s}" stroke-width="1.5" stroke-dasharray="5 4"/>`))}
${dotLine(62, y + 136, tags, 11.5, 1.2, s)}
<path d="M${W - 76} ${y + 136} L${W - 62} ${y + 122} M${W - 74} ${y + 122} H${W - 62} V${y + 134}" fill="none" stroke="${s}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`; // drawn arrow: the latin font subset has no ↗ glyph
  }).join("\n");
  return win(c, 84 + 3 * 160 + 28, "projects", g);
}

// About: intro, then three pastel boxes (star bullet, serif title, sans text). Text per language.
const ABOUT = {
  en: { tab: "about", intro: ["I'm Nilsu, a full-stack developer who works mostly with Blazor and .NET MAUI.", "I like building one product that runs everywhere, from the same C# codebase."],
    items: [["Rejje", ["A hotel platform: API,", "web panels and a", "mobile app."], 0], ["Security first", ["Verify before trusting,", "keep personal data", "out of commits."], 4], ["Boring code", ["Small diffs, real tests,", "boring over clever."], 3]] },
  tr: { tab: "hakkımda", intro: ["Ben Nilsu, çoğunlukla Blazor ve .NET MAUI ile çalışan bir full-stack geliştiriciyim.", "Web, Android ve masaüstünde aynı C# kod tabanından çalışan tek bir ürün yapmayı seviyorum."],
    items: [["Rejje", ["Otel platformu: API,", "web panelleri ve", "mobil uygulama."], 0], ["Önce güvenlik", ["Güvenmeden önce doğrula,", "kişisel veriyi commit'lerin", "dışında tut."], 4], ["Sıkıcı kod", ["Küçük diff'ler, gerçek testler,", "zekice yerine sıkıcı kod."], 3]] },
};
function aboutBody(c, lang) {
  const t = ABOUT[lang], bw = (W - 76 - 28) / 3, h = 84 + 24 + 28 + 126 + 24;
  const intro = t.intro.map((l, i) => `<text class="f rise" style="animation-delay:${(0.1 + i * 0.1).toFixed(2)}s" x="48" y="${100 + i * 24}" font-family="${SANS}" font-size="16" fill="${c.text}">${esc(l)}</text>`).join("");
  const cards = t.items.map(([title, lines, k], i) => {
    const x = 38 + i * (bw + 14), y = 160, [f, s] = c.cats[k];
    return `<g class="f pop" style="animation-delay:${(0.3 + i * 0.15).toFixed(2)}s">${box(x, y, bw, 126, c.cats[k])}<path transform="translate(${x + 26} ${y + 30})" d="${star(8)}" fill="${s}"/>
<text x="${x + 44}" y="${y + 38}" font-family="${SERIF}" font-size="22" font-weight="400" fill="${c.text}">${esc(title)}</text>
${lines.map((l, j) => `<text x="${x + 20}" y="${y + 70 + j * 20}" font-family="${SANS}" font-size="14" fill="${c.text}">${esc(l)}</text>`).join("")}</g>`;
  }).join("");
  return intro + cards;
}
const about = (c) => win(c, 160 + 126 + 30, [ABOUT.en.tab, ABOUT.tr.tab], sw(aboutBody(c, "en"), aboutBody(c, "tr")));
// Contact: a bare pastel box per link, no window (a README image can carry one link only). The 8px margin around the box leaves room for the pop overshoot, which an <img> SVG would otherwise clip at its edge.
function contact(c, label, value, k) {
  const w = 340, h = 56, [f, s] = c.cats[k];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 16}" height="${h + 16}" viewBox="-8 -8 ${w + 16} ${h + 16}" role="img">${css()}<g class="f pop">${box(2, 2, w - 4, h - 4, c.cats[k])}
<text x="22" y="33" font-family="${MONO}" font-size="12" font-weight="700" letter-spacing="1.5" fill="${s}">${label}</text>
<text x="92" y="34" font-family="${SANS}" font-size="17" font-weight="600" fill="${c.text}">${esc(value)}</text>
<path d="M${w - 38} 38 L${w - 24} 24 M${w - 36} 24 H${w - 24} V36" fill="none" stroke="${s}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
}

for (const [mode, c] of Object.entries(themes)) {
  writeFileSync(join(out, `about-${mode}.svg`), outline(about(c)));
  writeFileSync(join(out, `contact-mail-${mode}.svg`), outline(contact(c, "EMAIL", "nilsumumcu3@gmail.com", 1)));
  writeFileSync(join(out, `contact-github-${mode}.svg`), outline(contact(c, "GITHUB", "@nilsumumcu", 4)));
  writeFileSync(join(out, `hero-${mode}.svg`), outline(hero(c)));
  writeFileSync(join(out, `stack-${mode}.svg`), outline(stack(c)));
  writeFileSync(join(out, `projects-${mode}.svg`), outline(projects(c)));
}
console.log("ok", out);

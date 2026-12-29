// Рисует assets/stats.svg: вклад за год, число репозиториев и языки. Запускается раз в неделю из .github/workflows/stats.yml
import { readFileSync, writeFileSync } from "node:fs";

const USER = "Rask1lll";
const headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
const get = async (url, h = {}) => {
  const r = await fetch(url, { headers: h });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};

const repos = (await (await get(`https://api.github.com/users/${USER}/repos?per_page=100`, headers)).json()).filter((r) => !r.fork);
const bytes = {};
for (const langs of await Promise.all(repos.map(async (r) => (await get(r.languages_url, headers)).json())))
  for (const [name, n] of Object.entries(langs)) bytes[name] = (bytes[name] ?? 0) + n;

const page = await (await get(`https://github.com/users/${USER}/contributions`)).text();
const contributions = page.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1].replace(/\D/g, "");
if (!contributions || !repos.length) throw new Error("GitHub не отдал данные, старая карточка остаётся");

const total = Object.values(bytes).reduce((a, b) => a + b, 0);
const sorted = Object.entries(bytes).sort((a, b) => b[1] - a[1]);
const top = sorted.slice(0, 5).map(([name, n]) => [name, n / total]);
if (sorted.length > 5) top.push(["Другие", 1 - top.reduce((a, [, p]) => a + p, 0)]);

// Картинка в README не может грузить шрифты с других адресов, поэтому они вшиты: те же, что на портфолио
const fonts = readFileSync(new URL("./fonts.css", import.meta.url), "utf8");
const COLORS = ["#b5dc3f", "#ffffff", "#f75a1a", "#cfc6f0", "#ffd166", "#8d7be6"];
const space = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
let x = 560;
const bar = top.map(([, p], i) => { const w = p * 656; const s = `<rect x="${x.toFixed(1)}" y="98" width="${w.toFixed(1)}" height="16" fill="${COLORS[i]}"/>`; x += w; return s; }).join("");
const legend = top.map(([name, p], i) => {
  const lx = 560 + (i % 3) * 224, ly = 158 + Math.floor(i / 3) * 42;
  return `<circle cx="${lx + 8}" cy="${ly - 7}" r="8" fill="${COLORS[i]}"/><text x="${lx + 26}" y="${ly}" font-size="21">${name} ${(p * 100).toFixed(1).replace(".", ",")}%</text>`;
}).join("");
const number = (nx, value, label) => `<text x="${nx}" y="130" font-size="56" class="n">${value}</text><text x="${nx}" y="170" font-size="21">${label}</text>`;

writeFileSync(new URL("../assets/stats.svg", import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="240" viewBox="0 0 1280 240" role="img" aria-label="Вклад за год: ${contributions}, репозиториев: ${repos.length}">
<style>${fonts}text{font-family:Onest,sans-serif;font-weight:500;fill:#fff}.n{font-family:Dela,Onest,sans-serif;font-weight:400;fill:#b5dc3f}</style>
<clipPath id="b"><rect x="560" y="98" width="656" height="16" rx="8"/></clipPath>
<rect width="1280" height="240" rx="16" fill="#4329c7"/>
${number(64, space(contributions), "вклад за год")}
${number(330, repos.length, "репозитории")}
<text x="560" y="74" font-size="21">Языки в репозиториях</text>
<g clip-path="url(#b)">${bar}</g>
${legend}
</svg>
`);
console.log({ contributions, repos: repos.length, top });

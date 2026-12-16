#!/usr/bin/env node
/* Build the updates page from updates.json.
 *
 * updates.json is the only place a release is recorded. This script turns it
 * into updates.html: the readable page and its structured data both come from
 * the same file, so they cannot say different things.
 *
 * Run it after any change to updates.json:  node scripts/build-updates.mjs
 * A change that is shipped without an entry is caught by scripts/check-updates.mjs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_PATH = join(root, 'updates.json');
export const PAGE_PATH = join(root, 'updates.html');

export function render(data) {
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const theme = data.theme || {};
const css = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:${theme.bg};color:${theme.txt};font-family:"Cairo","Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.8;font-size:16px}
.wrap{max-width:760px;margin:0 auto;padding:48px 20px 72px}
header.top{border-bottom:1px solid ${theme.line};padding-bottom:22px;margin-bottom:8px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:15px;color:${theme.gold};text-decoration:none}
h1{font-size:clamp(26px,5vw,36px);line-height:1.25;margin:18px 0 10px;font-weight:800}
.lead{margin:0;color:${theme.dim};font-size:16px}
ol.list{list-style:none;margin:28px 0 0;padding:0}
li.entry{padding:22px 0;border-bottom:1px solid ${theme.line}}
li.entry:last-child{border-bottom:0}
time{display:inline-block;font-weight:700;color:${theme.gold};font-size:14px;letter-spacing:.3px}
.ar{margin:8px 0 4px;font-size:17px;font-weight:600}
.en{margin:0;color:${theme.dim};font-size:15px}
footer{margin-top:36px;padding-top:18px;border-top:1px solid ${theme.line};font-size:14px;color:${theme.dim}}
footer a{color:${theme.dim}}
@media (max-width:520px){.wrap{padding:32px 16px 56px}}
`;

const entries = (data.entries || []).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

const list = entries.map((e) => `    <li class="entry">
      <time datetime="${esc(e.date)}">${esc(e.date)}</time>
      <p class="ar" lang="ar" dir="rtl">${esc(e.ar)}</p>
      <p class="en" lang="en" dir="ltr">${esc(e.en)}</p>
    </li>`).join('\n');

/* Structured data: one ItemList, newest first, each release a CreativeWork with
   its date and both languages. Same file, same facts as the page. */
const ld = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: `${data.site} - release history`,
  url: data.canonical,
  numberOfItems: entries.length,
  itemListOrder: 'https://schema.org/ItemListOrderDescending',
  itemListElement: entries.map((e, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    item: {
      '@type': 'CreativeWork',
      name: (e.en || '').slice(0, 110),
      description: e.en,
      inLanguage: ['ar', 'en'],
      datePublished: e.date,
      about: data.site,
    },
  })),
};

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(data.title)}</title>
<meta name="description" content="${esc(data.description)}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="${esc(data.canonical)}">
<meta name="theme-color" content="${theme.bg}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(data.title)}">
<meta property="og:description" content="${esc(data.description)}">
<meta property="og:url" content="${esc(data.canonical)}">
<link rel="icon" href="${data.prefix || ''}favicon.ico" sizes="any">
<link rel="icon" href="${data.prefix || ''}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${data.prefix || ''}icon-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="${data.prefix || ''}apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet">
<style>${css}</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<div class="wrap">
  <header class="top">
    <a class="brand" href="${esc(data.home)}">${esc(data.site)}</a>
    <h1>${esc(data.h1)}</h1>
    <p class="lead" lang="ar" dir="rtl">${esc(data.lead_ar)}</p>
    <p class="lead" lang="en" dir="ltr">${esc(data.lead_en)}</p>
  </header>
  <ol class="list">
${list}
  </ol>
  <footer>
    <p lang="ar" dir="rtl">الأحدث فوق. التواريخ بتوقيت القاهرة.</p>
    <p lang="en" dir="ltr">Newest first. Dates are Cairo time.</p>
  </footer>
</div>
</body>
</html>
`;

return { html, count: entries.length };
}

if (process.argv[1] && process.argv[1].endsWith('build-updates.mjs')) {
  const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
  const { html, count } = render(data);
  writeFileSync(PAGE_PATH, html);
  console.log(`updates.html written from updates.json (${count} entries)`);
}

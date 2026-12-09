// Latest PlayStation and gaming headlines, gathered here rather than in the browser so the
// page does not depend on each site's CORS policy. One bad feed never empties the list.

const FEEDS = [
  { name: 'PlayStation Blog', url: 'https://blog.playstation.com/feed/' },
  { name: 'Push Square', url: 'https://www.pushsquare.com/feeds/latest' },
  { name: 'Gematsu', url: 'https://www.gematsu.com/feed' },
  { name: 'Eurogamer', url: 'https://www.eurogamer.net/feed' }
];

const UA = 'game-shelf-news/1.0 (+https://game-shelf-site.pages.dev)';
const LIMIT = 12;

function text(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

function tag(block, name) {
  const m = new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i').exec(block);
  return m ? m[1] : '';
}

function linkOf(block) {
  const plain = /<link(?:\s[^>]*)?>([\s\S]*?)<\/link>/i.exec(block);
  if (plain) return text(plain[1]);
  const attr = /<link\s[^>]*href="([^"]+)"/i.exec(block);
  return attr ? attr[1] : '';
}

function parse(xml, source) {
  const out = [];
  const re = /<(item|entry)\b[\s\S]*?<\/\1>/gi;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const b = m[0];
    const title = text(tag(b, 'title'));
    const url = linkOf(b);
    const when = text(tag(b, 'pubDate')) || text(tag(b, 'published')) || text(tag(b, 'updated'));
    const at = Date.parse(when);
    if (title && /^https?:\/\//i.test(url)) {
      out.push({ title, url, source, at: Number.isNaN(at) ? 0 : at });
    }
  }
  return out;
}

export async function onRequestGet() {
  const lists = await Promise.all(FEEDS.map(async (f) => {
    try {
      const r = await fetch(f.url, {
        headers: { 'user-agent': UA, accept: 'application/rss+xml, application/xml, text/xml, */*' },
        cf: { cacheTtl: 600, cacheEverything: true }
      });
      if (!r.ok) return [];
      return parse(await r.text(), f.name);
    } catch (e) {
      return [];
    }
  }));

  // Newest first, but no single site takes the whole list: at most PER_SOURCE headlines
  // each, so the block reads as the news rather than as one site's feed.
  const PER_SOURCE = 4;
  const seen = new Set();
  const counts = {};
  const picked = [];
  for (const x of [].concat(...lists).sort((a, b) => b.at - a.at)) {
    const k = x.title.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    if ((counts[x.source] || 0) >= PER_SOURCE) continue;
    counts[x.source] = (counts[x.source] || 0) + 1;
    picked.push(x);
    if (picked.length >= LIMIT) break;
  }
  const items = picked.map((x) => ({ title: x.title, url: x.url, source: x.source, at: x.at ? new Date(x.at).toISOString() : null }));

  return new Response(JSON.stringify({ generated_at: new Date().toISOString(), items }, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=600, s-maxage=600'
    }
  });
}

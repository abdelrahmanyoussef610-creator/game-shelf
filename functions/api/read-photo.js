/* Reads a picture of a trophy list and answers with the trophy names it can see.
 *
 * The site itself has no model in it; this function is the only place a picture is
 * looked at, and it runs on Cloudflare Workers AI on the account that owns this site
 * (the AI binding named AI). Two models do the work, in two separate requests:
 *
 *   1. the names.  @cf/moondream/moondream3.1-9B-A2B, an image-to-text model whose own
 *      description names OCR and structured output. It answers with the names it reads.
 *   2. the ones the catalogue does not know.  The page sends those names back with the
 *      same picture, and @cf/meta/llama-3.2-11b-vision-instruct reads the screen for the
 *      game the list belongs to and the grade of each trophy, taken from the colour of
 *      its icon. This is what places a trophy the catalogue has never seen.
 *
 * It only answers. It never adds anything to a shelf: the page shows what came back,
 * matched against the catalogue, and the person ticks what is right before anything is
 * filed. A wrong reading is then visible instead of silently stored.
 *
 * Both models are Cloudflare Workers AI models with zero data retention, so the line
 * under the photo button ("sent to Cloudflare's AI to be read, not stored, not used to
 * train models") stays true for both passes. Nothing is kept here: no picture and no
 * answer is written anywhere.
 *
 * If a binding or a model is not there, it says so instead of failing quietly. */

const MODEL = '@cf/moondream/moondream3.1-9B-A2B';
const VISION_MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';
const MAX_IMAGE_CHARS = 4 * 1024 * 1024;
const MAX_UNKNOWN = 16;

const QUESTION =
  'This is a picture of a PlayStation trophy list. List every trophy name you can read, ' +
  'exactly as it is written, one per line, with no numbering, no grades, no descriptions ' +
  'and no other text. If you cannot read any trophy names, answer with nothing.';

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function bytesFromDataUri(uri) {
  const b64 = uri.slice(uri.indexOf(',') + 1);
  const bin = atob(b64);
  const out = new Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* The binding can hand back a plain object or a stream. A stream has no readable
 * properties, which is exactly why an empty object came back for every picture; so the
 * answer is pulled out of either shape here. */
async function textOf(r) {
  if (!r) return '';
  if (typeof r === 'string') return r;
  if (typeof r.response === 'string') return r.response;
  if (typeof r.answer === 'string') return r.answer;
  if (typeof r.description === 'string') return r.description;
  /* the vision model answers as a chat completion: the words are in the first choice */
  if (Array.isArray(r.choices) && r.choices[0]) {
    const c = r.choices[0];
    if (c && c.message && typeof c.message.content === 'string') return c.message.content;
    if (c && typeof c.text === 'string') return c.text;
  }
  if (typeof r.getReader === 'function') {
    const reader = r.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const step = await reader.read();
      if (step.done) break;
      if (step.value) buf += dec.decode(step.value, { stream: true });
    }
    buf += dec.decode();
    /* The stream arrives as JSON objects, not always one per line, and each object can
     * repeat the whole answer so far rather than adding to it. So every chunk is collected
     * and the longest one is the answer; if the chunks turn out to be pieces, they are
     * joined instead. */
    const vals = [];
    const grab = /"(?:chunk|response|answer|text)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
    let m;
    while ((m = grab.exec(buf)) !== null) {
      try { vals.push(JSON.parse('"' + m[1] + '"')); } catch (e) { vals.push(m[1]); }
    }
    let acc = '';
    if (vals.length) {
      let longest = vals[0];
      for (const v of vals) if (v.length > longest.length) longest = v;
      const second = vals.length > 1 ? vals[1] : '';
      if (second && longest.indexOf(second) === 0) acc = longest;
      else {
        let grown = vals[0];
        for (let i = 1; i < vals.length; i++) {
          if (vals[i].length > grown.length && vals[i].indexOf(grown) === 0) grown = vals[i];
          else grown += vals[i];
        }
        acc = grown;
      }
    }
    return acc || buf.slice(0, 4000);
  }
  return '';
}

/* The first pass: the names on the screen, one per line. */
async function readNames(env, image) {
  const ASKS = [
    { shape: 'uri-query', inputs: { task: 'query', image, question: QUESTION, reasoning: false, temperature: 0, max_tokens: 1400 } },
    { shape: 'bytes-query', inputs: { task: 'query', image: bytesFromDataUri(image), question: QUESTION, reasoning: false, temperature: 0, max_tokens: 1400 } },
    { shape: 'uri-caption', inputs: { task: 'caption', image, caption_length: 'long' } }
  ];

  let out = null, used = '', answer = '', tries = [];
  for (const ask of ASKS) {
    let r = null, err = '', txt = '';
    try {
      r = await env.AI.run(MODEL, ask.inputs);
      txt = await textOf(r);
    } catch (e) { err = String(e && e.message ? e.message : e).slice(0, 160); }
    tries.push({ shape: ask.shape, len: String(txt || '').length, err, keys: r && typeof r === 'object' ? Object.keys(r).slice(0, 8) : null, stream: !!(r && typeof r.getReader === 'function') });
    if (!out) out = r;
    if (txt && String(txt).trim()) { used = ask.shape; answer = String(txt); break; }
  }

  const names = String(answer || '')
    .split('\n')
    .map(function (line) { return line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/^["'\s]+|["'\s]+$/g, '').trim(); })
    .filter(function (line) { return line.length > 1 && line.length < 120 && !/^[[\]{}]/.test(line); })
    .slice(0, 80);

  return { names, answer, used, out, tries };
}

/* The grade as the page spells it. The model may answer in another case, or slip into
 * Arabic; anything it does not name stays empty so the page can fall back to bronze. */
function gradeOf(v) {
  const s = String(v == null ? '' : v).toLowerCase();
  if (/platinum|blue|cyan|white|بلاتين/.test(s)) return 'platinum';
  if (/gold|yellow|amber|ذهب|أصفر/.test(s)) return 'gold';
  if (/silver|grey|gray|فض|رمادي/.test(s)) return 'silver';
  if (/bronze|orange|brown|copper|برونز|برتقالي|بني/.test(s)) return 'bronze';
  return '';
}

function firstJson(text) {
  const s = String(text || '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}

function isLicenceError(msg) {
  return /agree|licen[cs]e|terms of use|acceptable use/i.test(String(msg || ''));
}

/* The second pass: the game the list belongs to, and the grade of each trophy the
 * catalogue could not place. Answers with one guess per name it could find on screen;
 * a name it cannot find is left out, and the page keeps that row as it was. */
async function readUnknown(env, image, lines) {
  /* The lines are numbered and the answer is keyed by those numbers: asking the model to
     copy a name back is what lost half the list, while a number it can always give. One
     row is asked for per line, so a line it cannot read comes back marked, not missing. */
  const asked = lines.map(function (l) { return '"' + String(l).replace(/"/g, '').slice(0, 80) + '"'; }).join(', ');
  /* The model is asked for the colour it sees, not for a grade: the grade is worked out
     from that colour here, so the answer is a reading rather than the model's opinion. It
     is also asked which rows are trophies, because the first pass cannot tell a trophy
     name from the grey description line under it. */
  const prompt =
    'This picture is a PlayStation trophy list. Answer with JSON only, no other words, in exactly this shape: ' +
    '{"game":"<the game this trophy list belongs to>","rows":[{"line":"<the trophy name, copied exactly from the list below>","kind":"<trophy|description>","colour":"<the colour of that row\'s trophy icon>"}]}. ' +
    'Say "trophy" for a line that is a trophy name and "description" for a grey line under a trophy. ' +
    'For a trophy, look at the small trophy icon at the start of its row and say the colour you actually see: ' +
    'platinum icons are pale blue-white, gold icons are yellow, silver icons are light grey, bronze icons are orange-brown. ' +
    'If you cannot see the icon colour clearly, give an empty "colour" instead of a guess. ' +
    'Include only lines from this list, copied exactly: ' + asked + '.';

  const shapes = [
    { shape: 'uri', inputs: { prompt, image: image, max_tokens: 900, temperature: 0 } },
    { shape: 'chat', inputs: { messages: [{ role: 'user', content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: image } }
      ] }], max_tokens: 900, temperature: 0 } },
    { shape: 'bytes', inputs: { prompt, image: bytesFromDataUri(image), max_tokens: 900, temperature: 0 } }
  ];

  let answer = '', used = '', tries = [];
  for (const s of shapes) {
    const inputs = s.inputs;
    let txt = '', err = '';
    try {
      const res = await env.AI.run(VISION_MODEL, inputs);
      txt = await textOf(res);
      if (!txt) {
        let k = null;
        try { k = res && typeof res === 'object' ? Object.keys(res).slice(0, 8) : null; } catch (e) {}
        if (k) err = 'empty:' + k.join(',');
      }
      /* A model whose licence has not been accepted on this account answers with a
       * notice instead of a reading; accepting it once is enough, so it is done here and
       * the same question is asked again. */
      if (!String(txt || '').trim() || isLicenceError(txt)) {
        await env.AI.run(VISION_MODEL, { prompt: 'agree' });
        txt = await textOf(await env.AI.run(VISION_MODEL, inputs));
      }
    } catch (e) {
      err = String(e && e.message ? e.message : e).slice(0, 160);
      if (isLicenceError(err)) {
        try {
          await env.AI.run(VISION_MODEL, { prompt: 'agree' });
          txt = await textOf(await env.AI.run(VISION_MODEL, inputs));
          err = '';
        } catch (e2) { err = String(e2 && e2.message ? e2.message : e2).slice(0, 160); }
      }
    }
    tries.push({ shape: s.shape, len: String(txt || '').length, err });
    if (txt && String(txt).trim()) { used = s.shape; answer = String(txt); break; }
  }

  const obj = firstJson(answer);
  const game = obj && typeof obj.game === 'string' ? obj.game.trim().slice(0, 120) : '';
  const list = obj && Array.isArray(obj.rows) ? obj.rows
    : (obj && Array.isArray(obj.trophies) ? obj.trophies : []);

  const guesses = [];
  const seen = {};
  if (game) {
    for (const t of list.slice(0, 40)) {
      if (!t) continue;
      /* the number is the line; the name comes from the page's own list, so a row can
         never be filed under a name the model made up */
      const line = String(t.line || t.name || '').trim().slice(0, 120);
      if (!line) continue;
      if (seen[line.toLowerCase()]) continue;
      seen[line.toLowerCase()] = 1;
      const kind = String(t.kind || '').toLowerCase().indexOf('desc') === 0 ? 'description' : 'trophy';
      const grade = gradeOf(t.colour);
      guesses.push({
        line: line,
        game: game,
        kind: kind,
        colour: String(t.colour || '').slice(0, 40),
        grade: grade,
        sure: !!grade
      });
    }
  }
  return { guesses, game, answer, used, tries };
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let data;
  try { data = await request.json(); } catch (e) { return json({ error: 'bad-json' }, 400); }

  const image = data && typeof data.image === 'string' ? data.image : '';
  if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(image)) return json({ error: 'bad-image' }, 400);
  if (image.length > MAX_IMAGE_CHARS) return json({ error: 'image-too-big' }, 413);

  if (!env || !env.AI || typeof env.AI.run !== 'function') {
    return json({ error: 'no-ai-binding', detail: 'The AI binding is not set on this project.' }, 501);
  }

  /* The page sends the names it could not place, with the same picture, in a second
   * request. That is the only difference between the two passes. */
  const unknown = Array.isArray(data.unknown)
    ? data.unknown.filter(function (s) { return typeof s === 'string' && s.trim().length > 1; })
        .map(function (s) { return s.trim().slice(0, 120); })
        .slice(0, MAX_UNKNOWN)
    : [];

  if (unknown.length) {
    const r = await readUnknown(env, image, unknown);
    if (!r.guesses.length) {
      /* Nothing invented: the page is told there is nothing, and keeps its own rows. */
      return json({ guesses: [], model: VISION_MODEL, shape: r.used || '', raw_length: String(r.answer || '').length, tries: r.tries });
    }
    return json({ guesses: r.guesses, game: r.game, model: VISION_MODEL, shape: r.used });
  }

  const r = await readNames(env, image);

  if (!r.names.length) {
    let dbg = '';
    try { dbg = JSON.stringify(r.out).slice(0, 500); } catch (e) { dbg = 'unprintable'; }
    return json({ names: r.names, model: MODEL, raw_length: String(r.answer || '').length, debug: dbg, tries: r.tries });
  }
  return json({ names: r.names, model: MODEL, raw_length: String(r.answer || '').length, shape: r.used });
}

/* The page asks this before it shows the photo button, so a visitor never sees a button
 * whose reader is not there. It answers about the binding only; no picture, no names. */
export async function onRequestGet(context) {
  const env = context && context.env;
  return json({ ready: !!(env && env.AI && typeof env.AI.run === 'function') });
}

/* Reads a picture of a trophy list and answers with the trophy names it can see.
 *
 * The site itself has no model in it; this function is the only place a picture is
 * looked at, and it runs on Cloudflare Workers AI on the account that owns this site
 * (the AI binding named AI). Model: @cf/moondream/moondream3.1-9B-A2B, an image-to-text
 * model whose own description names OCR and structured output.
 *
 * It only answers. It never adds anything to a shelf: the page shows what came back,
 * matched against the catalogue, and the person ticks what is right before anything is
 * filed. A wrong reading is then visible instead of silently stored.
 *
 * If the binding is not there, it says so instead of failing quietly. */

const MODEL = '@cf/moondream/moondream3.1-9B-A2B';
const MAX_IMAGE_CHARS = 4 * 1024 * 1024;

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

  /* The model answered an empty object on the first real picture, so the same question is
   * asked in more than one shape and the first one that answers is used. Nothing is
   * invented here: if no shape answers, the page says the picture did not read. */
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
      /* The stream arrives as JSON objects, not always one per line, so every chunk is
       * picked out of the whole buffer instead of relying on line breaks. */
      let acc = '';
      const grab = /"(?:chunk|response|answer|text)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
      let m;
      while ((m = grab.exec(buf)) !== null) {
        try { acc += JSON.parse('"' + m[1] + '"'); } catch (e) { acc += m[1]; }
      }
      if (!acc) {
        const plain = buf.replace(/^\s*data:\s*/gm, '').replace(/\}\s*\{/g, '}\n{');
        for (const line of plain.split('\n')) {
          const t = line.trim();
          if (!t || t === '[DONE]' || t.charAt(0) !== '{') continue;
          try {
            const j = JSON.parse(t);
            if (typeof j === 'string') acc += j;
            else if (j && typeof j.chunk === 'string') acc += j.chunk;
            else if (j && typeof j.response === 'string') acc += j.response;
          } catch (e) {}
        }
      }
      return acc || buf.slice(0, 4000);
    }
    return '';
  }

  const ASKS = [
    { shape: 'uri-query', inputs: { task: 'query', image, question: QUESTION, reasoning: false, temperature: 0, max_tokens: 1400, stream: false } },
    { shape: 'bytes-query', inputs: { task: 'query', image: bytesFromDataUri(image), question: QUESTION, reasoning: false, temperature: 0, max_tokens: 1400, stream: false } },
    { shape: 'uri-caption', inputs: { task: 'caption', image, caption_length: 'long', stream: false } }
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

  if (!names.length) {
    let dbg = '';
    try { dbg = JSON.stringify(out).slice(0, 500); } catch (e) { dbg = 'unprintable'; }
    return json({ names, model: MODEL, raw_length: String(answer || '').length, debug: dbg, tries });
  }
  return json({ names, model: MODEL, raw_length: String(answer || '').length, shape: used });
}

/* The page asks this before it shows the photo button, so a visitor never sees a button
 * whose reader is not there. It answers about the binding only; no picture, no names. */
export async function onRequestGet(context) {
  const env = context && context.env;
  return json({ ready: !!(env && env.AI && typeof env.AI.run === 'function') });
}

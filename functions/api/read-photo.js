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

  let out;
  try {
    out = await env.AI.run(MODEL, {
      task: 'query',
      image,
      question: QUESTION,
      reasoning: false,
      temperature: 0,
      max_tokens: 1400
    });
  } catch (e) {
    return json({ error: 'model-failed', detail: String(e && e.message ? e.message : e).slice(0, 200) }, 502);
  }

  const answer = out && (typeof out.response === 'string' ? out.response : (typeof out.answer === 'string' ? out.answer : ''));
  const names = String(answer || '')
    .split('\n')
    .map(function (line) { return line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/^["'\s]+|["'\s]+$/g, '').trim(); })
    .filter(function (line) { return line.length > 1 && line.length < 120 && !/^[[\]{}]/.test(line); })
    .slice(0, 80);

  if (!names.length) {
    let dbg = '';
    try { dbg = JSON.stringify(out).slice(0, 500); } catch (e) { dbg = 'unprintable'; }
    return json({ names, model: MODEL, raw_length: String(answer || '').length, debug: dbg });
  }
  return json({ names, model: MODEL, raw_length: String(answer || '').length });
}

/* The page asks this before it shows the photo button, so a visitor never sees a button
 * whose reader is not there. It answers about the binding only; no picture, no names. */
export async function onRequestGet(context) {
  const env = context && context.env;
  return json({ ready: !!(env && env.AI && typeof env.AI.run === 'function') });
}

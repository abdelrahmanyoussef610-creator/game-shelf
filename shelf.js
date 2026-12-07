/* Draws the shelf from window.SHELF.blocks (shelf-data.js).
   Nothing about the content lives here: add a game or a block in the data file and it appears. */
(function () {
  'use strict';

  var DATA = window.SHELF || {};
  var BLOCKS = DATA.blocks || [];
  var NAME = DATA.name || { ar: 'رف الألعاب', en: 'The game shelf' };
  var root = document.getElementById('shelf');
  var btn = document.getElementById('langbtn');

  /* ---- the language switch: one switch for the whole site ---- */
  function pickLang() {
    var l = null;
    try { l = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    if (l !== 'ar' && l !== 'en') { try { l = localStorage.getItem('shelf_lang'); } catch (e) {} }
    if (l !== 'ar' && l !== 'en') {
      l = ((navigator.language || 'ar').toLowerCase().indexOf('ar') === 0) ? 'ar' : 'en';
    }
    return l;
  }

  function applyLang(l) {
    var d = document.documentElement;
    d.setAttribute('data-lang', l);
    d.setAttribute('lang', l);
    d.setAttribute('dir', l === 'ar' ? 'rtl' : 'ltr');
    if (btn) btn.textContent = l === 'ar' ? 'EN' : 'ع';
    var name = NAME[l] || NAME.ar || NAME.en || '';
    var nodes = document.querySelectorAll('[data-name]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = name;
    var t = document.querySelector('title');
    if (t) t.textContent = name;
    var md = document.querySelector('meta[name="description"]');
    if (md && md.dataset[l]) md.setAttribute('content', md.dataset[l]);
  }

  applyLang(pickLang());
  if (btn) btn.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-lang') === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem('shelf_lang', next); } catch (e) {}
    applyLang(next);
  });
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = String(new Date().getFullYear());

  if (!root || !BLOCKS.length) return;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* one string in both languages, the way shelf.css expects it */
  function bi(obj, cls) {
    if (!obj) return '';
    var a = obj.ar == null ? obj.en : obj.ar;
    var e = obj.en == null ? obj.ar : obj.en;
    return '<span class="t-ar' + (cls ? ' ' + cls : '') + '">' + esc(a) + '</span>' +
           '<span class="t-en' + (cls ? ' ' + cls : '') + '">' + esc(e) + '</span>';
  }

  function num(n) { return esc(String(n)); }

  /* the percentage always comes out of two counts; it is never stored or guessed */
  function pct(earned, total) {
    if (typeof total !== 'number' || total <= 0) return null;
    if (typeof earned !== 'number' || earned < 0) return null;
    return Math.round((earned / total) * 100);
  }

  /* a game can have its total known and its earned count still missing */
  function hasTotal(t) {
    return !!t && typeof t.total === 'number' && t.total > 0;
  }

  function hasCounts(t) {
    return hasTotal(t) && typeof t.earned === 'number' && t.earned >= 0;
  }

  var STATE = {
    done:    { cls: 'done',    ar: 'خلصتها',      en: 'Finished' },
    playing: { cls: 'playing', ar: 'شغّال عليها',  en: 'Playing' },
    unset:   { cls: 'unset',   ar: 'من غير أرقام', en: 'No numbers yet' }
  };

  function gamesBlock(b) { return b && b.kind === 'games' ? b : null; }

  function allGames() {
    var out = [];
    BLOCKS.forEach(function (b) {
      if (gamesBlock(b) && b.items) out = out.concat(b.items);
    });
    return out;
  }

  function tally() {
    var games = allGames();
    var done = 0, hours = 0, hoursCount = 0, earned = 0, totalAll = 0,
        withTotal = 0, counted = 0;
    games.forEach(function (g) {
      if (stateOf(g) === 'done') done++;
      if (typeof g.hours === 'number' && g.hours >= 0) { hours += g.hours; hoursCount++; }
      if (hasTotal(g.trophies)) { totalAll += g.trophies.total; withTotal++; }
      if (hasCounts(g.trophies)) { earned += g.trophies.earned; counted++; }
    });
    return { games: games.length, done: done, hours: hours, hoursCount: hoursCount,
             earned: earned, totalAll: totalAll, withTotal: withTotal, counted: counted,
             /* the earned sum only means something once every game with a total has one */
             complete: withTotal > 0 && counted === withTotal };
  }

  /* highest mark first; anything unrated keeps its place at the end */
  function ordered(items) {
    var rated = [], unrated = [];
    items.forEach(function (g) {
      (typeof g.rating === 'number' ? rated : unrated).push(g);
    });
    rated.sort(function (a, b) { return b.rating - a.rating; });
    return rated.concat(unrated);
  }

  var TROPHY_SVG = '<svg class="sh-ic" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 5H4.5a3 3 0 0 0 3 3.4M17 5h2.5a3 3 0 0 1-3 3.4"/><path d="M12 13v4"/><path d="M9 20h6"/><path d="M10 17h4"/></svg>';

  function row(label, value, unset) {
    return '<div class="sh-row"><dt>' + bi(label) + '</dt>' +
      '<dd class="' + (unset ? 'unset' : '') + '">' + value + '</dd></div>';
  }

  /* a game with any recorded number is on the go; one with nothing stays "no numbers yet".
     An explicit state in the data always wins. */
  function stateOf(g) {
    if (g.state) return g.state;
    var anyNumber = hasCounts(g.trophies) || typeof g.hours === 'number' || typeof g.rating === 'number';
    return anyNumber ? 'playing' : 'unset';
  }

  function card(g) {
    var state = stateOf(g);
    var st = STATE[state] || STATE.unset;
    var known = hasCounts(g.trophies);
    var hasTotalOnly = !known && hasTotal(g.trophies);
    var p = known ? pct(g.trophies.earned, g.trophies.total) : null;
    var left = known ? (g.trophies.total - g.trophies.earned) : null;

    var count = known
      ? num(g.trophies.earned) + ' / ' + num(g.trophies.total)
      : (hasTotalOnly ? '— / ' + num(g.trophies.total) : '— / —');
    var sub = known
      ? '<span class="t-ar">فاضل ' + num(left) + '</span><span class="t-en">' + num(left) + ' left</span>'
      : (hasTotalOnly
          ? bi({ ar: 'اللي خدته مش مسجّل', en: 'earned not recorded' })
          : bi({ ar: 'مش مسجّلة', en: 'not recorded' }));
    var pctTxt = p == null ? '—' : p + '%';

    var stuckTxt, stuckUnset;
    if (g.stuck) { stuckTxt = bi(g.stuck); stuckUnset = false; }
    else if (state === 'done') { stuckTxt = bi({ ar: 'خلصتها كلها', en: 'finished it' }); stuckUnset = false; }
    else { stuckTxt = '—'; stuckUnset = true; }

    var ratingTxt = typeof g.rating === 'number'
      ? '<span dir="ltr">' + num(g.rating) + ' / 10</span>'
      : '<span dir="ltr">— / 10</span>';

    var hoursTxt = typeof g.hours === 'number'
      ? '<span class="t-ar"><bdi>' + num(g.hours) + '</bdi> ساعة</span><span class="t-en"><bdi>' + num(g.hours) + '</bdi> h</span>'
      : '—';

    return '' +
      '<article class="sh-card' + (state === 'done' ? ' is-done' : '') + '">' +
        '<div class="sh-head">' +
          '<h3 class="sh-name"><bdi>' + bi(g.name) + '</bdi></h3>' +
          (state === 'unset' ? '' : '<span class="sh-state ' + st.cls + '">' + bi({ ar: st.ar, en: st.en }) + '</span>') +
        '</div>' +
        (g.detail ? '<p class="sh-detail">' + bi(g.detail) + '</p>' : '') +
        '<div class="sh-troph">' +
          TROPHY_SVG +
          '<span class="sh-troph-txt">' +
            '<span class="sh-troph-n' + (known ? '' : ' unset') + '" dir="ltr">' + count + '</span>' +
            '<span class="sh-troph-sub">' + sub + '</span>' +
          '</span>' +
          (p == null ? '' : '<span class="sh-pct" dir="ltr">' + pctTxt + '</span>') +
        '</div>' +
        (known
          ? '<div class="sh-bar" role="img" aria-label="' + esc(p + '%') + '"><span style="inline-size:' + p + '%"></span></div>'
          : '') +
        '<dl class="sh-kv">' +
          row({ ar: 'وقفت فين', en: 'Stopped at' }, stuckTxt, stuckUnset) +
          row({ ar: 'تقييمي', en: 'My mark' }, ratingTxt, typeof g.rating !== 'number') +
          row({ ar: 'ساعات اللعب', en: 'Hours played' }, hoursTxt, typeof g.hours !== 'number') +
          (typeof g.gamePercent === 'number'
            ? row({ ar: 'إنجاز اللعبة', en: 'Game completion' }, '<span dir="ltr">' + num(g.gamePercent) + '%</span>', false)
            : '') +
        '</dl>' +
      '</article>';
  }

  function sectionTitle(b) {
    if (!b.title) return '';
    return '<div class="sh-sec-h"><h2>' + bi(b.title) + '</h2>' +
      (b.sub ? '<p>' + bi(b.sub) + '</p>' : '') + '</div>';
  }

  function versusRows(b) {
    var games = allGames();
    var any = games.some(function (g) { return hasCounts(g.trophies) || hasCounts(g.vsKareem); });
    var head = '<div class="sh-vs-row sh-vs-head">' +
      '<span class="sh-vs-name"></span>' +
      '<span>' + bi({ ar: 'أنا', en: 'Me' }) + '</span>' +
      '<span>' + bi({ ar: 'كريم', en: 'Kareem' }) + '</span>' +
      '<span>' + bi({ ar: 'أبعد', en: 'Further' }) + '</span>' +
      '</div>';
    var rows = games.map(function (g) {
      var mine = hasCounts(g.trophies) ? pct(g.trophies.earned, g.trophies.total) : null;
      var his = hasCounts(g.vsKareem) ? pct(g.vsKareem.earned, g.vsKareem.total) : null;
      var verdict = '—';
      if (mine != null && his != null) {
        verdict = mine === his ? bi({ ar: 'زي بعض', en: 'level' })
          : (mine > his ? bi({ ar: 'أنا', en: 'Me' }) : bi({ ar: 'كريم', en: 'Kareem' }));
      }
      return '<div class="sh-vs-row">' +
        '<span class="sh-vs-name"><bdi>' + bi(g.name) + '</bdi></span>' +
        '<span class="sh-vs-n' + (mine == null ? ' unset' : '') + '" dir="ltr">' + (mine == null ? '—' : mine + '%') + '</span>' +
        '<span class="sh-vs-n' + (his == null ? ' unset' : '') + '" dir="ltr">' + (his == null ? '—' : his + '%') + '</span>' +
        '<span class="sh-vs-n' + (mine == null || his == null ? ' unset' : '') + '">' + verdict + '</span>' +
        '</div>';
    }).join('');
    return (any ? '' : '<p class="sh-total-empty">' + bi(b.empty) + '</p>') +
      '<div class="sh-vs">' + head + rows + '</div>';
  }

  var RENDER = {
    /* the numbers at the top, counted from the games below */
    stats: function () {
      var t = tally();
      var inGames = t.withTotal ? num(t.totalAll) : '—';
      var mine = t.complete ? num(t.earned) : '—';
      return '<div class="badges sh-badges">' +
        '<span class="badge"><b>' + num(t.games) + '</b>' + bi({ ar: 'لعبة على الرف', en: 'games on the shelf' }) + '</span>' +
        '<span class="badge"><b>' + num(t.done) + '</b>' + bi({ ar: 'خلصتها', en: 'finished' }) + '</span>' +
        '<span class="badge"><b dir="ltr">' + inGames + '</b>' + bi({ ar: 'تروفي في الألعاب', en: 'trophies in the games' }) + '</span>' +
        '<span class="badge"><b dir="ltr">' + mine + '</b>' + bi({ ar: 'خدتها أنا', en: 'earned by me' }) + '</span>' +
        '</div>';
    },

    games: function (b) {
      var items = (b.items || []);
      var anyRated = items.some(function (g) { return typeof g.rating === 'number'; });
      var html = ordered(items).map(card).join('');
      return '<section class="sh-sec">' + sectionTitle(b) +
        '<div class="sh-grid">' + html + '</div>' +
        (anyRated && b.sortNote ? '<p class="sh-note">' + bi(b.sortNote) + '</p>' : '') +
        '</section>';
    },

    versus: function (b) {
      var games = allGames();
      var anyMine = games.some(function (g) { return hasCounts(g.trophies); });
      var anyHis = games.some(function (g) { return hasCounts(g.vsKareem); });
      var pill = anyHis ? '' : '<span class="sh-state wait">' + bi(b.waiting) + '</span>';
      return '<section class="sh-sec"><div class="card">' +
        '<div class="sh-vs-h">' + (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') + pill + '</div>' +
        (b.body ? '<p class="sh-note">' + bi(b.body) + '</p>' : '') +
        versusRows(b) +
        '</div></section>';
    },

    /* the sum of the games' own counts */
    trophyTotal: function (b) {
      var t = tally();
      var inner;
      if (t.withTotal) {
        var lead = t.complete ? num(t.earned) : '—';
        inner = '<div class="sh-total">' +
          '<span class="sh-total-n" dir="ltr">' + lead + ' / ' + num(t.totalAll) + '</span>' +
          (t.complete ? '<span class="sh-total-p" dir="ltr">' + num(pct(t.earned, t.totalAll)) + '%</span>' : '') +
          '</div>' +
          (t.complete
            ? '<div class="sh-bar" role="img" aria-label="' + esc(pct(t.earned, t.totalAll) + '%') + '"><span style="inline-size:' + pct(t.earned, t.totalAll) + '%"></span></div>'
            : '') +
          '<p class="sh-total-sub">' +
            (t.complete
              ? bi({ ar: 'فاضل ' + (t.totalAll - t.earned) + ' تروفي في الألعاب كلها.',
                     en: (t.totalAll - t.earned) + ' trophies left across all the games.' })
              : bi({ ar: t.totalAll + ' تروفي في الألعاب كلها، واللي خدته بيتحسب أول ما توصلني أرقامه.',
                     en: t.totalAll + ' trophies across all the games, and what I have earned counts once the counts arrive.' })) +
          '</p>';
      } else {
        inner = '<p class="sh-total-empty">' + bi(b.empty || { ar: 'مفيش أرقام مسجّلة بعد.', en: 'Nothing recorded yet.' }) + '</p>';
      }
      return '<section class="sh-sec"><div class="card">' +
        (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') +
        inner +
        (b.body ? '<p class="sh-note">' + bi(b.body) + '</p>' : '') +
        '</div></section>';
    },

    /* a reserved place for something not chosen yet */
    slot: function (b) {
      return '<section class="sh-sec"><div class="card sh-slot">' +
        (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') +
        '<p class="sh-slot-empty">' + bi(b.text || b.empty || { ar: '—', en: '—' }) + '</p>' +
        '</div></section>';
    },

    note: function (b) {
      return '<section class="sh-sec"><div class="card">' +
        (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') +
        (b.body ? '<p>' + bi(b.body) + '</p>' : '') +
        '</div></section>';
    }
  };

  var html = BLOCKS.map(function (b) {
    var fn = RENDER[b.kind];
    if (!fn) return '';
    try { return fn(b); } catch (e) { return ''; }
  }).join('');

  root.innerHTML = html || '<p class="sh-slot-empty">—</p>';
})();

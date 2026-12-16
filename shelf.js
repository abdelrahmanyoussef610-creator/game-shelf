/* Draws the shelf from window.SHELF.blocks (shelf-data.js) and runs the language switch.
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
    /* the switch names the language it goes to, in a word: a lone Arabic letter in a
       Latin button rendered as a stray glyph */
    if (btn) {
      var lab = btn.querySelector('.sh-lang-t');
      if (lab) lab.textContent = l === 'ar' ? 'EN' : 'AR';
      else btn.textContent = l === 'ar' ? 'EN' : 'AR';
    }
    var bell = document.getElementById('newsbtn');
    if (bell) {
      bell.setAttribute('aria-label', l === 'ar' ? 'الأخبار' : 'News');
      bell.setAttribute('title', l === 'ar' ? 'الأخبار' : 'News');
    }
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
    done:    { cls: 'sh-done',    ar: 'خلصتها',     en: 'Finished' },
    playing: { cls: 'sh-playing', ar: 'شغّال عليها', en: 'Playing' }
  };

  /* The blocks are read from the data at draw time, not once at load: app.js swaps in a
     different shelf (his, or the visitor's own) and asks for a redraw. */
  function blocks() { return (DATA.blocks && DATA.blocks.length) ? DATA.blocks : BLOCKS; }

  function allGames() {
    var out = [];
    blocks().forEach(function (b) {
      if (b.kind === 'games' && b.items) out = out.concat(b.items);
    });
    return out;
  }

  /* a game with any recorded number is on the go; one with nothing stays blank.
     An explicit state in the data always wins. */
  function stateOf(g) {
    if (g.state) return g.state;
    var anyNumber = hasCounts(g.trophies) || typeof g.hours === 'number' || typeof g.rating === 'number';
    return anyNumber ? 'playing' : '';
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

  function row(label, value, unset) {
    return '<div class="sh-row"><dt>' + bi(label) + '</dt>' +
      '<dd class="' + (unset ? 'unset' : '') + '">' + value + '</dd></div>';
  }

  function card(g) {
    var state = stateOf(g);
    var st = STATE[state];
    var known = hasCounts(g.trophies);
    var totalOnly = !known && hasTotal(g.trophies);
    /* his earned count can be known while the game's own list is not: show the count alone */
    var earnedOnly = !known && !totalOnly && !!g.trophies &&
      typeof g.trophies.earned === 'number' && g.trophies.earned >= 0;
    var p = known ? pct(g.trophies.earned, g.trophies.total) : null;
    var left = known ? (g.trophies.total - g.trophies.earned) : null;

    var count = known
      ? num(g.trophies.earned) + ' / ' + num(g.trophies.total)
      : (earnedOnly ? num(g.trophies.earned)
        : (totalOnly ? '— / ' + num(g.trophies.total) : '— / —'));
    var label = known
      ? bi({ ar: 'فاضل ' + left, en: left + ' left' })
      : (earnedOnly
        ? bi({ ar: 'تروفي خدتها', en: 'trophies earned' })
        : bi({ ar: 'تروفي', en: 'trophies' }));

    var stuckTxt, stuckUnset;
    if (g.stuck) { stuckTxt = bi(g.stuck); stuckUnset = false; }
    else if (state === 'done') { stuckTxt = bi({ ar: 'خلصتها كلها', en: 'finished it' }); stuckUnset = false; }
    else { stuckTxt = '—'; stuckUnset = true; }

    var ratingTxt = '<span dir="ltr">' + (typeof g.rating === 'number' ? num(g.rating) : '—') + ' / 10</span>';

    var hoursTxt = typeof g.hours === 'number'
      ? '<span class="t-ar"><bdi>' + num(g.hours) + '</bdi> ساعة</span><span class="t-en"><bdi>' + num(g.hours) + '</bdi> h</span>'
      : '—';

    return '' +
      '<article class="sh-card">' +
        '<div class="sh-head">' +
          '<h3 class="sh-name"><bdi>' + bi(g.name) + '</bdi></h3>' +
          (st ? '<span class="' + st.cls + '">' + bi({ ar: st.ar, en: st.en }) + '</span>' : '') +
        '</div>' +
        (g.detail ? '<p class="sh-detail">' + bi(g.detail) + '</p>' : '') +
        '<div class="sh-troph">' +
          '<span class="sh-tnum' + ((known || earnedOnly) ? '' : ' unset') + '" dir="ltr">' + count + '</span>' +
          '<span class="sh-tlab">' + label + '</span>' +
          (p == null ? '' : '<span class="sh-pct" dir="ltr">' + p + '%</span>') +
        '</div>' +
        (p == null ? '' : '<div class="sh-bar" role="img" aria-label="' + esc(p + '%') + '"><span style="inline-size:' + p + '%"></span></div>') +
        ((g.stuck || typeof g.rating === 'number' || typeof g.hours === 'number' || typeof g.gamePercent === 'number')
          ? '<dl class="sh-kv">' +
              row({ ar: 'وقفت فين', en: 'Stopped at' }, stuckTxt, stuckUnset) +
              row({ ar: 'تقييمي', en: 'My mark' }, ratingTxt, typeof g.rating !== 'number') +
              row({ ar: 'ساعات اللعب', en: 'Hours played' }, hoursTxt, typeof g.hours !== 'number') +
              (typeof g.gamePercent === 'number'
                ? row({ ar: 'إنجاز اللعبة', en: 'Game completion' }, '<span class="sh-pcom" dir="ltr">' + num(g.gamePercent) + '%</span>', false)
                : '') +
            '</dl>'
          : '') +
      '</article>';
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
    /* the numbers, in one line under the name */
    stats: function () {
      var t = tally();
      return '<p class="sh-stats">' +
        '<span class="sh-stat"><b>' + num(t.games) + '</b>' + bi({ ar: 'لعبة', en: 'games' }) + '</span>' +
        '<span class="sh-stat"><b>' + num(t.done) + '</b>' + bi({ ar: 'خلصتها', en: 'finished' }) + '</span>' +
        '</p>';
    },

    /* the account total as the console itself reports it, in one line with its four kinds */
    accountTotal: function (b) {
      var parts = (b.breakdown || []).map(function (x) {
        return '<span class="sh-stat"><b dir="ltr">' + num(x.n) + '</b>' + bi({ ar: x.ar, en: x.en }) + '</span>';
      }).join('');
      return '<section class="sh-sec"><div class="sh-block">' +
        (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') +
        '<div class="sh-total">' +
          '<span class="sh-total-n" dir="ltr">' + num(b.total) + '</span>' +
          (b.label ? '<span class="sh-total-sub">' + bi(b.label) + '</span>' : '') +
        '</div>' +
        (parts ? '<p class="sh-stats">' + parts + '</p>' : '') +
        (b.note ? '<p class="sh-total-sub">' + bi(b.note) + '</p>' : '') +
        '</div></section>';
    },

    games: function (b) {
      var items = b.items || [];
      var anyRated = items.some(function (g) { return typeof g.rating === 'number'; });
      if (!items.length) {
        return '<section class="sh-sec">' +
          '<p class="sh-label">' + bi(b.title) + '<span>0</span></p>' +
          '<div class="sh-block sh-empty"><p>' + bi(b.empty || { ar: 'لسه فاضي.', en: 'Nothing here yet.' }) + '</p></div>' +
          '</section>';
      }
      return '<section class="sh-sec">' +
        '<p class="sh-label">' + bi(b.title) + '<span>' + num(items.length) + '</span></p>' +
        '<div class="sh-grid">' + ordered(items).map(card).join('') + '</div>' +
        (anyRated && b.sortNote ? '<p class="sh-note">' + bi(b.sortNote) + '</p>' : '') +
        '</section>';
    },

    versus: function (b) {
      var games = allGames();
      var anyHis = games.some(function (g) { return hasCounts(g.vsKareem); });
      return '<section class="sh-sec"><div class="sh-block">' +
        '<div class="sh-vs-h">' + (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') +
          (anyHis ? '' : '<span class="sh-wait">' + bi(b.waiting) + '</span>') + '</div>' +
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
      return '<section class="sh-sec"><div class="sh-block">' +
        (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') +
        inner +
        '</div></section>';
    },

    /* the latest headlines: the section stays hidden until the fetch returns, so a
       dead feed leaves no empty box behind */
    news: function (b) {
      return '<section class="sh-sec" id="news" data-news-sec hidden><div class="sh-block">' +
        (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') +
        (b.note ? '<p class="sh-note">' + bi(b.note) + '</p>' : '') +
        '<ul class="sh-news"></ul>' +
        '</div></section>';
    },

    /* a reserved place for something not chosen yet */
    slot: function (b) {
      return '<section class="sh-sec"><div class="sh-block sh-slot">' +
        (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') +
        '<p>' + bi(b.text || b.empty || { ar: '—', en: '—' }) + '</p>' +
        '</div></section>';
    },

    note: function (b) {
      return '<section class="sh-sec"><div class="sh-block">' +
        (b.title ? '<h2>' + bi(b.title) + '</h2>' : '') +
        (b.body ? '<p>' + bi(b.body) + '</p>' : '') +
        '</div></section>';
    }
  };

  /* how long ago, in the reader's language */
  function ago(at) {
    var diff = Date.now() - at;
    if (!(diff > 0)) return { ar: 'الآن', en: 'now' };
    var mins = Math.floor(diff / 60000);
    if (mins < 60) return { ar: 'قبل ' + Math.max(1, mins) + ' دقيقة', en: Math.max(1, mins) + 'm ago' };
    var hrs = Math.floor(mins / 60);
    if (hrs < 24) return { ar: 'قبل ' + hrs + ' ساعة', en: hrs + 'h ago' };
    var days = Math.floor(hrs / 24);
    return days === 1 ? { ar: 'امبارح', en: 'yesterday' } : { ar: 'قبل ' + days + ' يوم', en: days + 'd ago' };
  }

  var newsItems = null;

  /* The list is painted into whatever section is on the page right now: the page is redrawn
     whenever a trophy is added, and a list that arrived for the old section would be lost. */
  function paintNews() {
    var sec = root.querySelector('[data-news-sec]');
    if (!sec || !newsItems || !newsItems.length) return;
    var box = sec.querySelector('.sh-news');
    if (!box) return;
    box.innerHTML = newsItems.map(function (it) {
      var when = it.at ? ago(Date.parse(it.at)) : null;
      return '<li><a href="' + esc(it.url) + '" rel="noopener noreferrer">' + esc(it.title) + '</a>' +
        '<span class="sh-news-meta">' + esc(it.source) + (when ? ' · ' + bi(when) : '') + '</span></li>';
    }).join('');
    sec.hidden = false;
    markNews();
  }

  /* ---- the bell: it carries a dot while there is a headline newer than the last time
     someone opened the news, and the dot is remembered in this browser ---- */
  var NEWS_SEEN = 'shelf_news_seen';

  function newestTime() {
    var newest = 0;
    (newsItems || []).forEach(function (it) {
      var t = it.at ? Date.parse(it.at) : 0;
      if (t > newest) newest = t;
    });
    return newest;
  }

  function markNews() {
    var bell = document.getElementById('newsbtn');
    if (!bell) return;
    var seen = 0;
    try { seen = Number(localStorage.getItem(NEWS_SEEN) || 0) || 0; } catch (e) {}
    bell.classList.toggle('has-new', newestTime() > seen);
  }

  function loadNews() {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    fetch('/api/news', ctl ? { signal: ctl.signal, cache: 'no-store' } : {})
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        clearTimeout(timer);
        newsItems = (d && d.items) || [];
        paintNews();
      })
      .catch(function () { clearTimeout(timer); });
  }

  /* The page is drawn from the data every time something changes, so a trophy added in
     app.js shows up on the card without a reload. The headline list is fetched once. */
  var newsAsked = false;

  function draw() {
    var html = blocks().map(function (b) {
      var fn = RENDER[b.kind];
      if (!fn) return '';
      try { return fn(b); } catch (e) { return ''; }
    }).join('');
    root.innerHTML = html || '<p class="sh-slot-empty">—</p>';
    if (!root.querySelector('[data-news-sec]')) return;
    if (newsItems) paintNews();
    else if (!newsAsked) { newsAsked = true; loadNews(); }
  }

  /* the bell opens the headlines and clears its dot */
  var bellBtn = document.getElementById('newsbtn');
  if (bellBtn) {
    bellBtn.addEventListener('click', function () {
      try { localStorage.setItem(NEWS_SEEN, String(Date.now())); } catch (e) {}
      bellBtn.classList.remove('has-new');
      var sec = document.getElementById('news');
      if (!sec) return;
      sec.hidden = false;
      if (sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  window.SHELF_DRAW = draw;
  draw();
})();

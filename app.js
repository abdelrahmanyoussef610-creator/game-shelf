/* The shelf's working parts: the trophy search, the visitor's own shelf, the shelf code
   and the comparison.
   Content comes from catalog.js (window.CATALOG) and shelf-data.js (window.SHELF).

   Two shelves live in this one page:
     guest  - what a visitor lands on. Empty, at zero, and it fills with whatever they add.
     mine   - Abdelrahman's own shelf, the data in shelf-data.js, one press away.
   The choice is remembered in this browser. Nothing about either shelf is sent anywhere. */
(function () {
  'use strict';

  var CAT = window.CATALOG || [];
  var SHELF = window.SHELF || {};
  var KEY = 'shelf.v1';
  var addRoot = document.getElementById('addbox');
  var cmpRoot = document.getElementById('comparebox');
  if (!addRoot && !cmpRoot) return;

  var TYPE = {
    platinum: { ar: 'بلاتينيوم', en: 'Platinum', cls: 'p' },
    gold:     { ar: 'ذهبي',      en: 'Gold',     cls: 'g' },
    silver:   { ar: 'فضي',       en: 'Silver',   cls: 's' },
    bronze:   { ar: 'برونزي',    en: 'Bronze',   cls: 'b' }
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function bi(o) {
    return '<span class="t-ar">' + esc(o.ar) + '</span><span class="t-en">' + esc(o.en) + '</span>';
  }
  function lang() { return document.documentElement.getAttribute('data-lang') === 'ar' ? 'ar' : 'en'; }
  function L(o) { return o[lang()] || o.en || o.ar; }
  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    try { s = s.normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
    return s.replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function pct(e, t) {
    if (typeof t !== 'number' || t <= 0) return null;
    if (typeof e !== 'number' || e < 0) return null;
    return Math.round((e / t) * 100);
  }

  /* ---------------- what is remembered ---------------- */
  var state = { mode: 'guest', name: '', adds: [], games: [], friend: null };
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) {
      var p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        if (p.mode === 'mine') state.mode = 'mine';
        if (typeof p.name === 'string') state.name = p.name.slice(0, 40);
        if (Array.isArray(p.adds)) state.adds = p.adds.filter(function (a) {
          return a && typeof a.cid === 'string' && typeof a.n === 'string';
        });
        if (Array.isArray(p.games)) state.games = p.games.filter(function (c) { return typeof c === 'string'; });
        if (p.friend && typeof p.friend === 'object' && p.friend.g) state.friend = p.friend;
      }
    }
  } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  var MODE = state.mode;

  /* ---------------- the catalogue ---------------- */
  var catById = {}, catByNorm = {};
  CAT.forEach(function (g) { catById[g.id] = g; catByNorm[norm(g.name)] = g; });

  /* the shelf's own names are his words; the catalogue knows the same games by
     PlayStation's title. This table is the only place the two meet. */
  var LINK = {
    'spider man remastered': 'marvel s spider man remastered',
    'spider man miles morales': 'marvel s spider man miles morales',
    'red dead redemption 2': 'red dead redemption 2',
    'grand theft auto v': 'grand theft auto v',
    'call of duty black ops 3': 'call of duty black ops iii',
    'call of duty black ops ii': 'call of duty black ops ii',
    'ea fc 26': 'ea sports fc 26',
    'fortnite': 'fortnite',
    'rocket league': 'rocket league',
    'asphalt legends': 'asphalt legends unite',
    'apex legends': 'apex legends',
    'astro s playroom': 'astro s playroom'
  };

  /* his shelf, kept untouched so it can be drawn again at any time */
  var SHIPPED = (SHELF.blocks || []).slice();

  var GAMES = [];
  SHIPPED.forEach(function (b) {
    if (b.kind === 'games' && b.items) GAMES = GAMES.concat(b.items);
  });

  var BASE = {}, TOTAL = {}, ON = {};
  GAMES.forEach(function (g) {
    var en = (g.name && (g.name.en || g.name.ar)) || '';
    var target = LINK[norm(en)];
    var c = target ? catByNorm[target] : null;
    if (!c) return;
    g.__cid = c.id;
    ON[c.id] = true;
    if (!(c.id in BASE)) {
      BASE[c.id] = g.trophies && typeof g.trophies.earned === 'number' ? g.trophies.earned : null;
      TOTAL[c.id] = g.trophies ? g.trophies.total : null;
    }
  });

  function addsFor(cid) {
    var n = 0;
    for (var i = 0; i < state.adds.length; i++) if (state.adds[i].cid === cid) n++;
    return n;
  }
  function earnedFor(cid) {
    var b = BASE[cid], n = addsFor(cid);
    if (typeof b === 'number') return b + n;
    return n > 0 ? n : null;
  }
  function applyShelf() {
    GAMES.forEach(function (g) {
      if (!g.__cid || !g.trophies) return;
      var e = earnedFor(g.__cid);
      if (typeof e === 'number') g.trophies.earned = e;
    });
  }

  /* ---------------- the visitor's own shelf ---------------- */
  function guestCids() {
    var seen = {}, out = [];
    state.adds.forEach(function (a) { if (!seen[a.cid]) { seen[a.cid] = 1; out.push(a.cid); } });
    state.games.forEach(function (c) { if (!seen[c]) { seen[c] = 1; out.push(c); } });
    return out;
  }
  /* a game the catalogue does not have keeps its name on the trophies added for it */
  function gameName(cid) {
    var g = catById[cid];
    if (g) return g.name;
    for (var i = 0; i < state.adds.length; i++) {
      if (state.adds[i].cid === cid && typeof state.adds[i].gname === 'string') return state.adds[i].gname;
    }
    return cid;
  }
  function guestList() {
    return guestCids().map(function (cid) {
      var g = catById[cid];
      var total = g && g.trophies ? g.trophies.length : null;
      return { cid: cid, name: gameName(cid), earned: addsFor(cid), total: total };
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  }
  function guestItems() {
    return guestList().map(function (r) {
      return { name: { ar: r.name, en: r.name }, trophies: { total: r.total, earned: r.earned } };
    });
  }
  function guestAccount() {
    var c = { platinum: 0, gold: 0, silver: 0, bronze: 0 };
    state.adds.forEach(function (a) { if (c[a.t] != null) c[a.t]++; });
    return {
      kind: 'accountTotal',
      id: 'account',
      title: { ar: 'إجمالي تروفياتك', en: 'Your trophy total' },
      label: { ar: 'تروفي ضفتهم بنفسك', en: 'trophies you added' },
      total: state.adds.length,
      breakdown: [
        { ar: 'بلاتينيوم', en: 'Platinum', n: c.platinum },
        { ar: 'ذهبي', en: 'Gold', n: c.gold },
        { ar: 'فضي', en: 'Silver', n: c.silver },
        { ar: 'برونزي', en: 'Bronze', n: c.bronze }
      ],
      note: {
        ar: 'اللي بتضيفه هنا بيتحفظ في المتصفح ده بس. مفيش حساب ومفيش حاجة بتتبعت لأي حد.',
        en: 'What you add here is kept in this browser only. No account, and nothing is sent anywhere.'
      }
    };
  }
  function guestGamesBlock() {
    return {
      kind: 'games', id: 'mine',
      title: { ar: 'رفك', en: 'Your shelf' },
      empty: {
        ar: 'الرف فاضي. اكتب اسم تروفي فوق، وهو هيظهر هنا مع اللعبة بتاعته.',
        en: 'The shelf is empty. Type a trophy name above and it appears here with its game.'
      },
      items: guestItems()
    };
  }
  function guestNote() {
    return {
      kind: 'note',
      id: 'where',
      title: { ar: 'من فين الأرقام', en: 'Where the numbers come from' },
      body: {
        ar: 'إجمالي كل لعبة هو عدد تروفياتها في كتالوج البلايستيشن اللي في الصفحة دي. النسبة بتتحسب من العدد اللي ضفته انت.',
        en: 'Each game\'s total is its own trophy list from the PlayStation catalogue on this page. The percentage comes from the number you added.'
      }
    };
  }
  function newsBlock() {
    for (var i = 0; i < SHIPPED.length; i++) if (SHIPPED[i].kind === 'news') return SHIPPED[i];
    return null;
  }

  function buildBlocks() {
    if (MODE === 'mine') { applyShelf(); return SHIPPED; }
    var out = [{ kind: 'stats', id: 'stats' }, guestAccount(), guestGamesBlock(), guestNote()];
    var n = newsBlock();
    if (n) out.push(n);
    return out;
  }

  /* ---------------- drawing ---------------- */
  function render() {
    window.SHELF.blocks = buildBlocks();
    if (typeof window.SHELF_DRAW === 'function') window.SHELF_DRAW();
    updateModeBtn();
    renderCmpTable();
  }

  function updateModeBtn() {
    var b = document.getElementById('modebtn');
    if (!b) return;
    b.setAttribute('aria-pressed', MODE === 'mine' ? 'true' : 'false');
    var ar = b.querySelector('.t-ar'), en = b.querySelector('.t-en');
    if (MODE === 'mine') {
      if (ar) ar.textContent = 'رفّك انت';
      if (en) en.textContent = 'Your own shelf';
    } else {
      if (ar) ar.textContent = 'رف عبدالرحمن';
      if (en) en.textContent = 'Abdelrahman\u2019s shelf';
    }
  }

  /* ---------------- the search ---------------- */
  var IDX = [];
  CAT.forEach(function (g) {
    (g.trophies || []).forEach(function (t) {
      IDX.push({ n: norm(t.n), raw: t.n, t: t.t, g: g });
    });
  });

  function search(q) {
    var out = [], i, e;
    for (i = 0; i < IDX.length; i++) {
      e = IDX[i];
      if (e.n.indexOf(q) >= 0) out.push(e);
      if (out.length > 500) break;
    }
    out.sort(function (a, b) {
      var as = a.n.indexOf(q) === 0 ? 0 : 1, bs = b.n.indexOf(q) === 0 ? 0 : 1;
      if (as !== bs) return as - bs;
      if (a.n.length !== b.n.length) return a.n.length - b.n.length;
      return a.n < b.n ? -1 : 1;
    });
    return out.slice(0, 12);
  }

  function chip(type) {
    var t = TYPE[type] || TYPE.bronze;
    return '<span class="sh-chip sh-chip-' + t.cls + '"><i></i>' + bi({ ar: t.ar, en: t.en }) + '</span>';
  }

  function rowHTML(e) {
    var g = e.g;
    var already = false;
    for (var i = 0; i < state.adds.length; i++) {
      if (state.adds[i].cid === g.id && norm(state.adds[i].n) === norm(e.raw)) { already = true; break; }
    }
    /* his shelf is a fixed list; a visitor's shelf takes a trophy from any game */
    var blocked = MODE === 'mine' && !ON[g.id];
    var right;
    if (already) {
      right = '<span class="sh-added">' + bi({ ar: 'مضاف', en: 'Added' }) + '</span>';
    } else if (blocked) {
      right = '<span class="sh-off">' + bi({ ar: 'اللعبة مش على الرف', en: 'game not on the shelf' }) + '</span>';
    } else {
      right = '<button class="sh-btn" type="button" data-add="' + esc(g.id) + '" data-n="' + esc(e.raw) +
        '" data-t="' + esc(e.t) + '">' + bi({ ar: 'ضيفه', en: 'Add' }) + '</button>';
    }
    return '<li class="sh-res' + (already ? ' is-on' : '') + '">' +
      chip(e.t) +
      '<span class="sh-res-t">' + esc(e.raw) + '</span>' +
      '<span class="sh-res-g">' + esc(g.name) + '</span>' +
      right +
      '</li>';
  }

  function gameRowHTML(g) {
    var have = guestCids().indexOf(g.id) >= 0;
    var right = have
      ? '<span class="sh-added">' + bi({ ar: 'مضافة', en: 'On your shelf' }) + '</span>'
      : '<button class="sh-btn ghost" type="button" data-addgame="' + esc(g.id) + '">' +
          bi({ ar: 'أضف اللعبة', en: 'Add the game' }) + '</button>';
    return '<li class="sh-res is-game">' +
      '<span class="sh-chip"><i></i>' + bi({ ar: 'لعبة', en: 'Game' }) + '</span>' +
      '<span class="sh-res-t">' + esc(g.name) + '</span>' +
      '<span class="sh-res-g" dir="ltr">' + (g.trophies ? g.trophies.length : 0) + '</span>' +
      right +
      '</li>';
  }

  function renderRes() {
    var box = document.getElementById('tres');
    var hint = document.getElementById('thint');
    var input = document.getElementById('tq');
    if (!box || !input) return;
    var q = norm(input.value);
    if (q.length < 2) { box.innerHTML = ''; if (hint) hint.textContent = ''; return; }
    var hits = search(q);
    var gs = MODE === 'guest'
      ? CAT.filter(function (g) { return norm(g.name).indexOf(q) >= 0; }).slice(0, 3)
      : [];
    if (!hits.length && !gs.length) {
      box.innerHTML = '';
      if (hint) hint.textContent = L({
        ar: 'مفيش تروفي بالاسم ده في الكتالوج. جرّب جزء من الاسم.',
        en: 'No trophy by that name in the catalogue. Try part of the name.'
      });
      return;
    }
    if (hint) hint.textContent = '';
    box.innerHTML = gs.map(gameRowHTML).join('') + hits.map(rowHTML).join('');
  }

  function addBoxHTML() {
    return '<section class="sh-sec"><div class="sh-block">' +
      '<h2>' + bi({ ar: 'ضيف تروفي', en: 'Add a trophy' }) + '</h2>' +
      '<p class="sh-note">' + bi({
        ar: 'اكتب اسم التروفي اللي خدته. الموقع بيعرف اللعبة ونوع التروفي لوحده من كتالوج تروفيات البلايستيشن، وبيحطه على كارت اللعبة.',
        en: 'Type the name of a trophy you earned. The site finds the game and the trophy type on its own from the PlayStation trophy catalogue, and files it on that game\'s card.'
      }) + '</p>' +
      '<div class="sh-find"><input id="tq" class="sh-input" type="search" autocomplete="off" spellcheck="false" ' +
        'data-ph-ar="اسم التروفي…" data-ph-en="Trophy name…" placeholder="' + esc(L({ ar: 'اسم التروفي…', en: 'Trophy name…' })) + '"></div>' +
      '<p class="sh-hint" id="thint"></p>' +
      '<ul class="sh-res-list" id="tres"></ul>' +
      '<div class="sh-photo" id="photobox" hidden>' +
        '<button class="sh-photobtn" type="button" id="photobtn">' +
          bi({ ar: 'صوّر قائمة التروفي', en: 'Photograph a trophy list' }) + '</button>' +
        '<input class="sh-photofile" id="photofile" type="file" accept="image/*" capture="environment">' +
        '<p class="sh-hint sh-priv">' + bi({
          ar: 'الصورة بتتبعت لذكاء Cloudflare الصناعي عشان تتقرا. مش بتتخزن، ومش بتستخدم في تدريب موديلات.',
          en: 'The picture is sent to Cloudflare\u2019s AI to be read. It is not stored and it is not used to train models.'
        }) + '</p>' +
        '<p class="sh-hint" id="photostatus"></p>' +
        '<ul class="sh-res-list" id="photopicks"></ul>' +
        '<div class="sh-photo-addwrap" id="photoaddwrap" hidden><button class="sh-btn sh-photo-add" type="button" id="photoadd">' +
          bi({ ar: 'زوّد اللي علمته', en: 'Add what I ticked' }) + '</button></div>' +
      '</div>' +
      '<p class="sh-hint sh-reset"><button class="sh-linkbtn" type="button" id="resetbtn">' +
        bi({ ar: 'امسح اللي ضفته', en: 'Clear what I added' }) + '</button></p>' +
      '</div></section>';
  }


  /* ---------------- reading a picture of a trophy list ----------------
     Nothing here files a trophy on its own. A picture comes back as names, each name is
     matched against the catalogue, and every match is shown with a tick box. The person
     unticks what is wrong, then presses add. A wrong reading is visible, never silent.

     A name the catalogue does not know is sent back with the same picture, and a vision
     model on the server reads the game it belongs to and its grade off the screen. That
     answer is a row in the same tick list, with the same tick box: nothing is filed
     until the person presses add. */
  var PHOTO = { ready: false, picks: [], busy: false };
  var TROPHY_IDX = null;

  function trophyIdx() {
    if (TROPHY_IDX) return TROPHY_IDX;
    TROPHY_IDX = [];
    for (var i = 0; i < CAT.length; i++) {
      var g = CAT[i];
      var list = g && g.trophies;
      if (!list) continue;
      for (var j = 0; j < list.length; j++) {
        var t = list[j];
        if (!t || !t.n) continue;
        TROPHY_IDX.push({ n: norm(t.n), raw: t.n, t: t.t || 'bronze', cid: g.id, gname: g.name });
      }
    }
    return TROPHY_IDX;
  }

  function lev(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length, i, j;
    if (!m) return n;
    if (!n) return m;
    var prev = [], cur = [];
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = cur.slice();
    }
    return prev[n];
  }

  /* exact name first, then one name inside the other, then a near miss of a few letters.
     A near miss is only accepted inside 18% of the name, so a different trophy does not
     get filed under the wrong name. */
  function matchName(line) {
    var q = norm(line);
    if (!q) return null;
    var idx = trophyIdx(), i, e, best = null, bestD = 1e9;
    for (i = 0; i < idx.length; i++) if (idx[i].n === q) return idx[i];
    for (i = 0; i < idx.length; i++) {
      e = idx[i];
      if (e.n.length > 3 && (e.n.indexOf(q) >= 0 || q.indexOf(e.n) >= 0)) {
        var dl = Math.abs(e.n.length - q.length);
        if (dl < bestD) { bestD = dl; best = e; }
      }
    }
    if (best) return best;
    var lim = Math.max(2, Math.floor(Math.max(q.length, 6) * 0.18));
    best = null; bestD = 1e9;
    for (i = 0; i < idx.length; i++) {
      e = idx[i];
      if (Math.abs(e.n.length - q.length) > lim) continue;
      var d = lev(q, e.n);
      if (d <= lim && d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  /* A trophy name can exist in more than one game, so a name is also looked for inside the
     game the rest of the list points at, and that answer wins when it is there. */
  function matchInGame(line, cid) {
    var q = norm(line);
    if (!q || !cid) return null;
    var idx = trophyIdx(), i, e, best = null, bestD = 1e9;
    for (i = 0; i < idx.length; i++) {
      e = idx[i];
      if (e.cid !== cid) continue;
      if (e.n === q) return e;
      if (e.n.length > 3 && (e.n.indexOf(q) >= 0 || q.indexOf(e.n) >= 0)) {
        var dl = Math.abs(e.n.length - q.length);
        if (dl < bestD) { bestD = dl; best = e; }
      }
    }
    if (best) return best;
    var lim = Math.max(2, Math.floor(Math.max(q.length, 6) * 0.18));
    for (i = 0; i < idx.length; i++) {
      e = idx[i];
      if (e.cid !== cid) continue;
      if (Math.abs(e.n.length - q.length) > lim) continue;
      var d = lev(q, e.n);
      if (d <= lim && d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  /* the game a name the model read belongs to, if the catalogue has it */
  function catForName(name) {
    var q = norm(name);
    if (!q) return null;
    if (catByNorm[q]) return catByNorm[q];
    var i, g, n, best = null, bestD = 1e9;
    for (i = 0; i < CAT.length; i++) {
      g = CAT[i];
      n = norm(g.name);
      if (!n) continue;
      /* one name inside the other only counts when almost nothing is added: "God of War
         Ragnarok" is a different game from "God of War", not a spelling of it */
      if (n.indexOf(q) >= 0 || q.indexOf(n) >= 0) {
        var dl = Math.abs(n.length - q.length);
        if (dl <= Math.max(3, Math.floor(Math.max(n.length, q.length) * 0.2)) && dl < bestD) { bestD = dl; best = g; }
      }
    }
    if (best) return best;
    var lim = Math.max(2, Math.floor(q.length * 0.25));
    for (i = 0; i < CAT.length; i++) {
      g = CAT[i];
      n = norm(g.name);
      if (Math.abs(n.length - q.length) > lim) continue;
      var d = lev(q, n);
      if (d <= lim && d < bestD) { bestD = d; best = g; }
    }
    return best;
  }

  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var max = 1400;
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var k = Math.min(1, max / Math.max(w, h));
          var cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(w * k));
          cv.height = Math.max(1, Math.round(h * k));
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url);
          resolve(cv.toDataURL('image/jpeg', 0.82));
        } catch (err) { URL.revokeObjectURL(url); reject(err); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image')); };
      img.src = url;
    });
  }

  function gradeOptions(current) {
    return ['platinum', 'gold', 'silver', 'bronze'].map(function (k) {
      var t = TYPE[k];
      return '<option value="' + k + '"' + (k === current ? ' selected' : '') + '>' + esc(L({ ar: t.ar, en: t.en })) + '</option>';
    }).join('');
  }

  function setPhotoStatus(msg) {
    var el = document.getElementById('photostatus');
    if (el) el.textContent = msg || '';
  }

  function renderPicks() {
    var box = document.getElementById('photopicks');
    var wrap = document.getElementById('photoaddwrap');
    if (!box) return;
    if (!PHOTO.picks.length) { box.innerHTML = ''; if (wrap) wrap.hidden = true; return; }
    box.innerHTML = PHOTO.picks.map(function (p, i) {
      if (!p.raw) {
        return '<li class="sh-res is-miss"><span class="sh-tick-n">' + esc(p.line) + '</span>' +
          '<span class="sh-tick-g">' + bi({ ar: 'مش في الكتالوج', en: 'not in the catalogue' }) + '</span></li>';
      }
      var t = TYPE[p.t] || TYPE.bronze;
      /* his own shelf is a fixed list, so a trophy for a game he does not list is shown
         and left alone, the same way the typed entry shows it */
      if (MODE === 'mine' && !ON[p.cid]) {
        return '<li class="sh-res">' +
          '<span class="sh-tick-n">' + esc(p.raw) + '</span>' +
          '<span class="sh-tick-g">' + esc(p.gname || '') + '</span>' +
          '<span class="sh-chip sh-chip-' + t.cls + '"><i></i>' + bi({ ar: t.ar, en: t.en }) + '</span>' +
          '<span class="sh-off">' + bi({ ar: 'اللعبة مش على الرف', en: 'game not on the shelf' }) + '</span></li>';
      }
      /* the colour was not readable: the row says so and the grade becomes a pick,
         so nothing is filed under a grade nobody read */
      if (p.ai && !p.sure) {
        return '<li class="sh-res"><label class="sh-tick">' +
          '<input type="checkbox" data-pick="' + i + '" checked>' +
          '<span class="sh-tick-n">' + esc(p.raw) + '</span>' +
          '<span class="sh-tick-g">' + esc(p.gname || '') + '</span>' +
          '<select class="sh-gpick" data-gpick="' + i + '" aria-label="' + esc(L({ ar: 'نوع التروفي', en: 'Trophy type' })) + '">' +
            gradeOptions(p.t) +
          '</select>' +
          '<span class="sh-chip sh-chip-u"><i></i>' + bi({ ar: 'مش متأكد', en: 'unsure' }) + '</span>' +
          '</label></li>';
      }
      return '<li class="sh-res"><label class="sh-tick">' +
        '<input type="checkbox" data-pick="' + i + '" checked>' +
        '<span class="sh-tick-n">' + esc(p.raw) + '</span>' +
        '<span class="sh-tick-g">' + esc(p.gname || '') + '</span>' +
        '<span class="sh-chip sh-chip-' + t.cls + '"><i></i>' + bi({ ar: t.ar, en: t.en }) + '</span>' +
        '</label></li>';
    }).join('');
    if (wrap) wrap.hidden = false;
  }

  function addPicks() {
    var box = document.getElementById('photopicks');
    if (!box) return;
    var boxes = box.querySelectorAll('input[data-pick]');
    var n = 0, i;
    for (i = 0; i < boxes.length; i++) {
      if (!boxes[i].checked) continue;
      var p = PHOTO.picks[Number(boxes[i].getAttribute('data-pick'))];
      if (!p || !p.raw || !p.cid) continue;
      if (MODE === 'mine' && !ON[p.cid]) continue;
      var dupe = false;
      for (var k = 0; k < state.adds.length; k++) {
        if (state.adds[k].cid === p.cid && norm(state.adds[k].n) === norm(p.raw)) { dupe = true; break; }
      }
      if (dupe) continue;
      var pick = boxes[i].parentNode ? boxes[i].parentNode.querySelector('[data-gpick]') : null;
      var rec = { cid: p.cid, n: p.raw, t: (pick && pick.value) || p.t || 'bronze', at: Date.now() };
      /* a game the catalogue does not have carries its own name, so its card can be drawn */
      if (!catById[p.cid] && p.gname) rec.gname = p.gname;
      state.adds.push(rec);
      n++;
    }
    if (n) {
      save();
      render();
      toast(bi({ ar: 'اتضاف ' + n + ' تروفي.', en: 'Added ' + n + ' trophies.' }));
      PHOTO.picks = [];
      renderPicks();
      setPhotoStatus('');
    } else {
      toast(bi({ ar: 'مفيش حاجة متعلمة.', en: 'Nothing was ticked.' }));
    }
  }

  /* the names a picture gave, each one placed by the catalogue when it can be */
  function picksFromNames(names) {
    /* count which game the names mostly belong to */
    var tally = {}, top = '', topN = 0;
    names.forEach(function (line) {
      var m0 = matchName(line);
      if (!m0) return;
      tally[m0.cid] = (tally[m0.cid] || 0) + 1;
      if (tally[m0.cid] > topN) { topN = tally[m0.cid]; top = m0.cid; }
    });
    return names.map(function (line) {
      var m = matchName(line);
      if (top && topN > 1) { var alt = matchInGame(line, top); if (alt) m = alt; }
      return m
        ? { line: line, raw: m.raw, t: m.t, cid: m.cid, gname: m.gname }
        : { line: line, raw: '', t: '', cid: '', gname: '' };
    });
  }

  /* What the vision model read for the names the catalogue could not place. Each answer
     is put on the line it belongs to, the catalogue is asked once more with the name the
     model read, and only then does a row get a game and a grade. A name the model could
     not find on the screen keeps its row as it was. */
  function applyGuesses(picks, guesses) {
    /* the model copies the line it answered for, so an exact match is the normal case;
       a copy that drifted by a letter or two falls back to the nearest line */
    var used = [];
    function guessFor(p) {
      var q = norm(p.line);
      var exact = null, best = null, bestD = 1e9;
      (guesses || []).forEach(function (g) {
        if (!g || typeof g.line !== 'string' || used.indexOf(g) >= 0) return;
        var gl = norm(g.line);
        if (gl === q) exact = g;
        var d = lev(gl, q);
        if (d < bestD) { bestD = d; best = g; }
      });
      if (exact) return exact;
      var lim = Math.max(2, Math.round(q.length * 0.3));
      return bestD <= lim ? best : null;
    }
    var n = 0;
    picks.forEach(function (p) {
      if (p.raw) return;
      var g = guessFor(p);
      if (!g) return;
      used.push(g);
      /* a grey line under a trophy is not a trophy: it leaves the list instead of
         sitting there as something nobody can add */
      if (g.kind === 'description') { p.drop = 1; return; }
      var name = String(g.line).trim();
      var game = typeof g.game === 'string' ? g.game.trim() : '';
      if (!name || !game || !norm(game)) return;
      var c = catForName(game);
      var grade = g.grade || 'bronze';
      if (c) {
        var inGame = matchInGame(name, c.id);
        if (inGame) { p.raw = inGame.raw; p.t = inGame.t; p.cid = inGame.cid; p.gname = inGame.gname; p.sure = 1; }
        else { p.raw = name; p.t = grade; p.cid = c.id; p.gname = c.name; p.sure = 0; }
      } else {
        /* a game the catalogue does not have gets its own card when the trophy is added */
        p.raw = name; p.t = grade; p.cid = 'g:' + norm(game).replace(/ /g, '-'); p.gname = game; p.newgame = game; p.sure = 0;
      }
      p.ai = 1;
      n++;
    });
    return n;
  }

  function statusLine(hits, ai, unsure) {
    if (!hits) return L({ ar: 'مفيش ولا اسم اتطابق. جرّب صورة أوضح.', en: 'No name matched. Try a clearer picture.' });
    if (ai) return L({
      ar: 'لقيت ' + hits + ' تروفي، منهم ' + ai + ' اتقروا من الصورة' +
        (unsure ? ' و' + unsure + ' محتاجين تتأكد من نوعهم' : '') + '. علّم اللي صح وزوّدهم.',
      en: 'Found ' + hits + ', ' + ai + ' of them read from the picture' +
        (unsure ? ', ' + unsure + ' with a type to confirm' : '') + '. Tick the right ones and add them.'
    });
    return L({ ar: 'لقيت ' + hits + ' تروفي في الكتالوج. علّم اللي صح وزوّدهم.', en: 'Found ' + hits + ' in the catalogue. Tick the right ones and add them.' });
  }

  function readPhoto(file) {
    if (PHOTO.busy) return;
    PHOTO.busy = true;
    PHOTO.picks = [];
    renderPicks();
    setPhotoStatus(L({ ar: 'بيقرا الصورة…', en: 'Reading the picture…' }));
    var picture = '';
    shrink(file).then(function (image) {
      picture = image;
      return fetch('/api/read-photo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ image: image })
      }).then(function (r) { return r.json(); });
    }).then(function (j) {
      if (!j || !Array.isArray(j.names)) {
        PHOTO.busy = false;
        setPhotoStatus(L({ ar: 'الصورة مقروتش. جرّب صورة أوضح.', en: 'That picture did not read. Try a clearer one.' }));
        return null;
      }
      var picks = picksFromNames(j.names);
      var unknown = picks.filter(function (p) { return !p.raw; }).map(function (p) { return p.line; });
      if (!unknown.length) return { picks: picks, ai: 0 };
      /* the names the catalogue does not know go back with the same picture, and the
         model on the server reads the game and the grade off the screen */
      setPhotoStatus(L({ ar: 'بيدوّر على اللي مش في الكتالوج…', en: 'Looking up what the catalogue does not have…' }));
      return fetch('/api/read-photo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ image: picture, unknown: unknown.slice(0, 16) })
      }).then(function (r) { return r.json(); }).then(function (r) {
        return { picks: picks, ai: applyGuesses(picks, r && r.guesses) };
      }).catch(function () {
        /* the second read is a bonus; the first one still stands */
        return { picks: picks, ai: 0 };
      });
    }).then(function (out) {
      if (!out) return;
      PHOTO.busy = false;
      var seen = {};
      PHOTO.picks = out.picks.filter(function (p) {
        if (p.drop) return false;
        var key = p.raw ? norm(p.raw) : 'x:' + norm(p.line);
        if (seen[key]) return false;
        seen[key] = 1;
        return true;
      });
      var hits = 0, unsure = 0, i;
      for (i = 0; i < PHOTO.picks.length; i++) {
        if (!PHOTO.picks[i].raw) continue;
        hits++;
        if (PHOTO.picks[i].ai && !PHOTO.picks[i].sure) unsure++;
      }
      setPhotoStatus(statusLine(hits, out.ai, unsure));
      renderPicks();
    }).catch(function () {
      PHOTO.busy = false;
      setPhotoStatus(L({ ar: 'حصلت مشكلة في قراية الصورة.', en: 'Something went wrong reading that picture.' }));
    });
  }

  function toast(msg) {
    var old = document.querySelector('.sh-toast');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div');
    d.className = 'sh-toast';
    d.innerHTML = msg;
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2600);
  }

  /* ---------------- sharing and comparing ---------------- */
  function enc(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function dec(str) {
    var b = String(str).replace(/-/g, '+').replace(/_/g, '/');
    var bin = atob(b);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function myList() {
    if (MODE === 'mine') {
      var out = [];
      GAMES.forEach(function (g) {
        if (!g.__cid) return;
        out.push({ cid: g.__cid, name: (g.name && (g.name.en || g.name.ar)) || '', earned: earnedFor(g.__cid), total: TOTAL[g.__cid] });
      });
      return out;
    }
    return guestList();
  }

  function makeCode() {
    var g = {};
    myList().forEach(function (r) {
      if (typeof r.earned === 'number' && typeof r.total === 'number' && r.total > 0) g[r.cid] = [r.earned, r.total];
    });
    return 'SH1.' + enc({ v: 1, n: state.name || '', g: g });
  }

  function readCode(str) {
    str = String(str || '').trim();
    var m = str.match(/vs=([A-Za-z0-9\-_.]+)/);
    if (m) str = m[1];
    if (str.indexOf('SH1.') === 0) str = str.slice(4);
    var o = dec(str);
    if (!o || o.v !== 1 || !o.g || typeof o.g !== 'object') throw new Error('bad code');
    var g = {};
    Object.keys(o.g).forEach(function (k) {
      var v = o.g[k];
      if (Array.isArray(v) && typeof v[0] === 'number' && typeof v[1] === 'number') g[k] = [v[0], v[1]];
    });
    return { n: typeof o.n === 'string' ? o.n.slice(0, 40) : '', g: g };
  }

  function cmpHTML() {
    return '<section class="sh-sec"><div class="sh-block">' +
      '<h2>' + bi({ ar: 'قارن مع صاحبك', en: 'Compare with a friend' }) + '</h2>' +
      '<p class="sh-note">' + bi({
        ar: 'الاسم بيتكتب مرة واحدة، ووقت المشاركة بس. من غيره الرف شغال عادي.',
        en: 'The name is typed once, and only when you share. Without it the shelf works as it is.'
      }) + '</p>' +
      '<div class="sh-code">' +
        '<input id="myname" class="sh-input" type="text" autocomplete="off" maxlength="40" value="' + esc(state.name) + '" ' +
          'data-ph-ar="اسمك" data-ph-en="Your name" placeholder="' + esc(L({ ar: 'اسمك', en: 'Your name' })) + '">' +
        '<button class="sh-btn ghost" type="button" id="sharebtn">' + bi({ ar: 'كود رفّي', en: 'My shelf code' }) + '</button>' +
      '</div>' +
      '<div id="shareout" class="sh-code" hidden>' +
        '<input id="sharecode" class="sh-input" type="text" readonly>' +
        '<button class="sh-btn ghost" type="button" id="copybtn">' + bi({ ar: 'انسخ', en: 'Copy' }) + '</button>' +
      '</div>' +
      '<div class="sh-code">' +
        '<input id="friendcode" class="sh-input" type="text" autocomplete="off" ' +
          'data-ph-ar="الصق كود صاحبك" data-ph-en="Paste a friend\u2019s code" placeholder="' + esc(L({ ar: 'الصق كود صاحبك', en: 'Paste a friend\u2019s code' })) + '">' +
        '<button class="sh-btn" type="button" id="cmpbtn">' + bi({ ar: 'قارن', en: 'Compare' }) + '</button>' +
      '</div>' +
      '<div id="cmpout"></div>' +
      '</div></section>';
  }

  function renderCmpTable() {
    var out = document.getElementById('cmpout');
    if (!out) return;
    var f = state.friend;
    if (!f) {
      out.innerHTML = '<p class="sh-hint">' + bi({
        ar: 'لسه مفيش حد متقارن بيه. ابعتله الكود بتاعك، وهو يبعتلك كوده.',
        en: 'Nobody to compare with yet. Send him your code and he sends his back.'
      }) + '</p>';
      return;
    }
    var mine = {};
    myList().forEach(function (r) { mine[r.cid] = r; });
    var seen = {};
    Object.keys(mine).forEach(function (cid) { seen[cid] = true; });
    Object.keys(f.g).forEach(function (cid) { seen[cid] = true; });
    var rows = [];
    Object.keys(seen).forEach(function (cid) {
      var c = catById[cid];
      var me = mine[cid] || {};
      var fe = f.g[cid] ? f.g[cid][0] : null;
      var ft = f.g[cid] ? f.g[cid][1] : null;
      var mp = pct(me.earned, me.total != null ? me.total : ft);
      var fp = pct(fe, ft != null ? ft : me.total);
      if (mp == null && fp == null) return;
      rows.push({ name: c ? c.name : cid, mp: mp, fp: fp, mine: me.earned, mt: me.total, fe: fe, ft: ft });
    });
    rows.sort(function (a, b) { return a.name.localeCompare(b.name); });

    var myE = 0, myT = 0, hiE = 0, hiT = 0;
    rows.forEach(function (r) {
      if (typeof r.mine === 'number' && typeof r.mt === 'number') { myE += r.mine; myT += r.mt; }
      if (typeof r.fe === 'number' && typeof r.ft === 'number') { hiE += r.fe; hiT += r.ft; }
    });
    var myP = pct(myE, myT), hiP = pct(hiE, hiT);
    var head = '<div class="sh-vs-row sh-vs-head">' +
      '<span class="sh-vs-name">' + bi({ ar: 'اللعبة', en: 'Game' }) + '</span>' +
      '<span>' + bi({ ar: 'أنا', en: 'Me' }) + '</span>' +
      '<span>' + esc((f.n || L({ ar: 'صاحبك', en: 'Friend' })).slice(0, 12)) + '</span>' +
      '<span>' + bi({ ar: 'أبعد', en: 'Further' }) + '</span>' +
      '</div>';
    var body = rows.map(function (r) {
      var verdict = '—';
      if (r.mp != null && r.fp != null) {
        verdict = r.mp === r.fp ? bi({ ar: 'زي بعض', en: 'level' })
          : (r.mp > r.fp ? bi({ ar: 'أنا', en: 'Me' }) : bi({ ar: 'هو', en: 'Them' }));
      }
      return '<div class="sh-vs-row">' +
        '<span class="sh-vs-name"><bdi>' + esc(r.name) + '</bdi></span>' +
        '<span class="sh-vs-n' + (r.mp == null ? ' unset' : '') + '" dir="ltr">' + (r.mp == null ? '—' : r.mp + '%') + '</span>' +
        '<span class="sh-vs-n' + (r.fp == null ? ' unset' : '') + '" dir="ltr">' + (r.fp == null ? '—' : r.fp + '%') + '</span>' +
        '<span class="sh-vs-n' + (r.mp == null || r.fp == null ? ' unset' : '') + '">' + verdict + '</span>' +
        '</div>';
    }).join('');

    var sum = (myP == null && hiP == null) ? '' :
      '<p class="sh-stats">' +
        '<span class="sh-stat"><b dir="ltr">' + (myP == null ? '—' : myP + '%') + '</b>' + bi({ ar: 'أنا', en: 'me' }) + '</span>' +
        '<span class="sh-stat"><b dir="ltr">' + (hiP == null ? '—' : hiP + '%') + '</b>' + bi({ ar: 'هو', en: 'them' }) + '</span>' +
      '</p>';

    out.innerHTML = sum + '<div class="sh-vs">' + head + body + '</div>';
  }

  function wire() {
    var input = document.getElementById('tq');
    if (input) {
      var t = null;
      input.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(renderRes, 120);
      });
    }

    var pf = document.getElementById('photofile');
    if (pf) pf.addEventListener('change', function () {
      if (pf.files && pf.files[0]) readPhoto(pf.files[0]);
      pf.value = '';
    });

    document.addEventListener('click', function (ev) {
      var el = ev.target;
      /* The words inside a button are two spans, one per language, so a real tap or
         click lands on the span rather than on the button. Walk up to the control the
         person actually pressed before matching it by id; a script .click() hid this,
         a finger never would. */
      if (el && el.nodeType === 3) el = el.parentNode;
      var ctl = el && el.closest ? el.closest('button, a[href]') : null;
      var ctlId = (ctl && ctl.id) || (el && el.id) || '';
      var addBtn = el.closest ? el.closest('[data-add]') : null;
      if (addBtn) {
        var cid = addBtn.getAttribute('data-add');
        var n = addBtn.getAttribute('data-n');
        var ty = addBtn.getAttribute('data-t');
        if (!cid || !n) return;
        var dupe = state.adds.some(function (a) { return a.cid === cid && norm(a.n) === norm(n); });
        if (!dupe) {
          state.adds.push({ cid: cid, n: n, t: ty || 'bronze', at: Date.now() });
          save();
          render();
          var g = catById[cid];
          toast('<span class="t-ar">تم: ' + esc(n) + ' على ' + esc(g ? g.name : '') + '</span>' +
                '<span class="t-en">Added: ' + esc(n) + ' to ' + esc(g ? g.name : '') + '</span>');
        }
        renderRes();
        return;
      }

      var gameBtn = el.closest ? el.closest('[data-addgame]') : null;
      if (gameBtn) {
        var gid = gameBtn.getAttribute('data-addgame');
        if (gid && state.games.indexOf(gid) < 0 && addsFor(gid) === 0) {
          state.games.push(gid);
          save();
          render();
          var gg = catById[gid];
          toast(bi({ ar: 'اللعبة اتضافت: ' + (gg ? gg.name : ''), en: 'Game added: ' + (gg ? gg.name : '') }));
        }
        renderRes();
        return;
      }

      var id = ctlId;
      if (id === 'photobtn') {
        var pf0 = document.getElementById('photofile');
        if (pf0) pf0.click();
        return;
      }
      if (id === 'photoadd') { addPicks(); return; }
      if (id === 'modebtn' || (el.closest && el.closest('#modebtn'))) {
        MODE = MODE === 'mine' ? 'guest' : 'mine';
        state.mode = MODE;
        save();
        render();
        renderRes();
        return;
      }
      if (id === 'resetbtn') {
        if (window.confirm(L({ ar: 'امسح كل التروفيات اللي ضفتها؟', en: 'Clear every trophy you added?' }))) {
          state.adds = [];
          state.games = [];
          save();
          render();
          renderRes();
          toast(bi({ ar: 'الرف بقى فاضي.', en: 'The shelf is empty again.' }));
        }
        return;
      }
      if (id === 'sharebtn') {
        var nm = document.getElementById('myname');
        if (nm) { state.name = String(nm.value || '').trim().slice(0, 40); save(); }
        var code = makeCode();
        var out = document.getElementById('shareout');
        var box = document.getElementById('sharecode');
        if (box) box.value = location.origin + location.pathname + '?vs=' + code;
        if (out) out.hidden = false;
        if (box) { box.focus(); box.select(); }
        return;
      }
      if (id === 'copybtn') {
        var box2 = document.getElementById('sharecode');
        if (box2) {
          box2.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) {}
          if (!ok && navigator.clipboard) navigator.clipboard.writeText(box2.value);
          toast(bi({ ar: 'اتنسخ. ابعته لصاحبك.', en: 'Copied. Send it to your friend.' }));
        }
        return;
      }
      if (id === 'cmpbtn') {
        var fc = document.getElementById('friendcode');
        var raw = fc ? fc.value : '';
        if (!String(raw).trim()) return;
        try {
          state.friend = readCode(raw);
          save();
          renderCmpTable();
          toast(bi({ ar: 'اتقارن.', en: 'Compared.' }));
        } catch (e) {
          toast(bi({ ar: 'الكود مش مقروء. اتأكد إنه اتنسخ كامل.', en: 'That code did not read. Check it was copied whole.' }));
        }
      }
    });
  }

  function syncLang() {
    var nodes = document.querySelectorAll('[data-ph-ar]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].setAttribute('placeholder', nodes[i].getAttribute(lang() === 'ar' ? 'data-ph-ar' : 'data-ph-en'));
    }
  }

  if (addRoot) addRoot.innerHTML = addBoxHTML();
  if (cmpRoot) cmpRoot.innerHTML = cmpHTML();

  /* The photo button only exists when the reader behind it answers. A visitor never sees
     a button that does nothing. */
  if (addRoot) {
    fetch('/api/read-photo', { headers: { accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ready) {
          PHOTO.ready = true;
          var pb = document.getElementById('photobox');
          if (pb) pb.hidden = false;
        }
      })
      .catch(function () {});
  }

  var lb = document.getElementById('langbtn');
  if (lb) lb.addEventListener('click', function () {
    setTimeout(function () { syncLang(); render(); renderRes(); }, 0);
  });

  wire();
  syncLang();

  var vs = null;
  try { vs = new URLSearchParams(location.search).get('vs'); } catch (e) {}
  if (vs) {
    try { state.friend = readCode(vs); save(); } catch (e) {}
  }
  render();
})();

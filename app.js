/* The trophy search, the sharing code and the comparison.
   Content comes from catalog.js (window.CATALOG) and shelf-data.js (window.SHELF).
   This file draws into #addbox and #comparebox, and asks shelf.js to redraw the cards
   (window.SHELF_DRAW) after a trophy is filed, so the counts, the total and the
   comparison all move the moment something is added.

   Nothing here is an account: the name is only asked for when a shelf is shared or
   compared, and it stays in this browser. */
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
  var state = { name: '', adds: [], friend: null };
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) {
      var p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        if (typeof p.name === 'string') state.name = p.name.slice(0, 40);
        if (Array.isArray(p.adds)) state.adds = p.adds.filter(function (a) {
          return a && typeof a.cid === 'string' && typeof a.n === 'string';
        });
        if (p.friend && typeof p.friend === 'object' && p.friend.g) state.friend = p.friend;
      }
    }
  } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  /* ---------------- the catalogue ---------------- */
  var catById = {}, catByNorm = {};
  CAT.forEach(function (g) { catById[g.id] = g; catByNorm[norm(g.name)] = g; });

  /* the shelf's own names are the user's words; the catalogue knows the same games by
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

  var GAMES = [];
  (SHELF.blocks || []).forEach(function (b) {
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
  function redraw() {
    applyShelf();
    if (typeof window.SHELF_DRAW === 'function') window.SHELF_DRAW();
    renderCmpTable();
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
    var onShelf = !!ON[g.id];
    var already = false;
    for (var i = 0; i < state.adds.length; i++) {
      if (state.adds[i].cid === g.id && norm(state.adds[i].n) === norm(e.raw)) { already = true; break; }
    }
    var right;
    if (already) {
      right = '<span class="sh-added">' + bi({ ar: 'مضاف', en: 'Added' }) + '</span>';
    } else if (!onShelf) {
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

  function renderRes() {
    var box = document.getElementById('tres');
    var hint = document.getElementById('thint');
    var input = document.getElementById('tq');
    if (!box || !input) return;
    var q = norm(input.value);
    if (q.length < 2) { box.innerHTML = ''; if (hint) hint.textContent = ''; return; }
    var hits = search(q);
    if (!hits.length) {
      box.innerHTML = '';
      if (hint) hint.textContent = L({
        ar: 'مفيش تروفي بالاسم ده في الكتالوج. جرّب جزء من الاسم.',
        en: 'No trophy by that name in the catalogue. Try part of the name.'
      });
      return;
    }
    if (hint) hint.textContent = '';
    box.innerHTML = hits.map(rowHTML).join('');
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
      '</div></section>';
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

  function makeCode() {
    var g = {};
    GAMES.forEach(function (item) {
      if (!item.__cid) return;
      var e = earnedFor(item.__cid);
      var t = item.trophies ? item.trophies.total : null;
      if (typeof e === 'number' && typeof t === 'number' && t > 0) g[item.__cid] = [e, t];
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
    var f = state.friend;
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
    var seen = {}, rows = [];
    Object.keys(ON).forEach(function (cid) { seen[cid] = true; });
    Object.keys(f.g).forEach(function (cid) { seen[cid] = true; });
    Object.keys(seen).forEach(function (cid) {
      var c = catById[cid];
      var myTotal = TOTAL[cid];
      var fe = f.g[cid] ? f.g[cid][0] : null;
      var ft = f.g[cid] ? f.g[cid][1] : null;
      var mine = earnedFor(cid);
      var mp = pct(mine, myTotal != null ? myTotal : ft);
      var fp = pct(fe, ft != null ? ft : myTotal);
      /* a game nobody has a number for is not worth a line */
      if (mp == null && fp == null) return;
      rows.push({ name: c ? c.name : cid, mp: mp, fp: fp, mine: mine, mt: myTotal, fe: fe, ft: ft });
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

    document.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('[data-add]') : null;
      if (btn) {
        var cid = btn.getAttribute('data-add');
        var n = btn.getAttribute('data-n');
        var ty = btn.getAttribute('data-t');
        if (!cid || !n) return;
        var dupe = state.adds.some(function (a) { return a.cid === cid && norm(a.n) === norm(n); });
        if (!dupe) {
          state.adds.push({ cid: cid, n: n, t: ty || 'bronze', at: Date.now() });
          save();
          redraw();
          var g = catById[cid];
          toast('<span class="t-ar">تم: ' + esc(n) + ' على ' + esc(g ? g.name : '') + '</span>' +
                '<span class="t-en">Added: ' + esc(n) + ' to ' + esc(g ? g.name : '') + '</span>');
        }
        renderRes();
        return;
      }

      var id = ev.target.id;
      if (id === 'sharebtn') {
        var nm = document.getElementById('myname');
        if (nm) { state.name = String(nm.value || '').trim().slice(0, 40); save(); }
        var code = makeCode();
        var out = document.getElementById('shareout');
        var box = document.getElementById('sharecode');
        if (box) { box.value = location.origin + location.pathname + '?vs=' + code; }
        if (out) out.hidden = false;
        if (box) { box.focus(); box.select(); }
      } else if (id === 'copybtn') {
        var box2 = document.getElementById('sharecode');
        if (box2) {
          box2.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) {}
          if (!ok && navigator.clipboard) { navigator.clipboard.writeText(box2.value); }
          toast(bi({ ar: 'اتنسخ. ابعته لصاحبك.', en: 'Copied. Send it to your friend.' }));
        }
      } else if (id === 'cmpbtn') {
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

  var lb = document.getElementById('langbtn');
  if (lb) lb.addEventListener('click', function () { setTimeout(function () { syncLang(); renderRes(); }, 0); });

  wire();
  syncLang();
  redraw();

  var vs = null;
  try { vs = new URLSearchParams(location.search).get('vs'); } catch (e) {}
  if (vs) {
    try { state.friend = readCode(vs); save(); } catch (e) {}
  }
  renderCmpTable();
})();

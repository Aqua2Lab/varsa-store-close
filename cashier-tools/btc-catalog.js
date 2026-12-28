/* Price-free cashier BTC catalog: fast search, brand browsing, scan-ready barcodes. */
(function (root) {
  'use strict';

  var PAGE_SIZE = 36;
  var DISC = 'Discontinued Items';
  var PHRASE = [
    [/\bb\s*(?:and|&)\s*m\b/g, ' black and mild '],
    [/\bblk\s*(?:and|&)?\s*mld\b/g, ' black and mild '],
    [/\bmalboro\b/g, ' marlboro '],
    [/\bmarlborro\b/g, ' marlboro '],
    [/\bmarlboro\b/g, ' marlboro marl ']
  ];
  var SYNONYMS = {
    shorts: ['shorts', 'short', '72'],
    short: ['shorts', 'short', '72'],
    '72s': ['72', 'shorts'],
    menthol: ['menthol', 'menth', 'men'],
    menth: ['menthol', 'menth', 'men'],
    marl: ['marl', 'marlboro'],
    marlboro: ['marl', 'marlboro'],
    mild: ['mild', 'mld'],
    black: ['black', 'blk'],
    blk: ['black', 'blk'],
    wood: ['wood'],
    tip: ['tip', 'tips'],
    newport: ['newport'],
    camel: ['camel'],
    king: ['king', 'ks'],
    ks: ['ks', 'king'],
    box: ['box', 'bx'],
    bx: ['bx', 'box']
  };

  var catalog = null;
  var index = [];
  var tokenVocab = [];
  var state = {
    query: '',
    dept: '',
    brand: '',
    showDisc: false,
    shown: PAGE_SIZE,
    hits: []
  };

  function fold(value) {
    var s = String(value || '').toLowerCase();
    var i;
    s = s.replace(/&/g, ' and ');
    for (i = 0; i < PHRASE.length; i++) s = s.replace(PHRASE[i][0], PHRASE[i][1]);
    return s.replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function tokensOf(value) {
    var folded = fold(value);
    return folded ? folded.split(' ') : [];
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    if (Math.abs(a.length - b.length) > 2) return 99;
    var prev = [], cur = [], i, j, cost;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (j = 1; j <= b.length; j++) {
        cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) {
          cur[j] = Math.min(cur[j], prev[j - 2] + 1);
        }
      }
      for (j = 0; j <= b.length; j++) prev[j] = cur[j];
    }
    return prev[b.length];
  }

  function maxEdits(token) {
    if (token.length >= 8) return 2;
    if (token.length >= 4) return 1;
    return 0;
  }

  function expandToken(token) {
    var extra = SYNONYMS[token] || [token];
    if (extra.indexOf(token) === -1) extra = [token].concat(extra);
    return extra;
  }

  function codeHit(item, value) {
    if (!value || value.length < 4) return false;
    return item.sku.indexOf(value) !== -1 || item.upc.indexOf(value) !== -1 || item.code.indexOf(value) !== -1;
  }

  function tokenInItem(item, value) {
    if (!value) return false;
    if (item.tokenSet[value]) return true;
    if (/^\d+$/.test(value)) return false;
    return value.length >= 3 && item.hay.indexOf(value) !== -1;
  }

  function tokenHits(queryTok, item) {
    var variants = expandToken(queryTok);
    var i, v, t, edits, limit;
    if (codeHit(item, queryTok)) return 4;
    for (i = 0; i < variants.length; i++) {
      v = variants[i];
      if (tokenInItem(item, v)) return v === queryTok ? 3 : 2;
    }
    limit = maxEdits(queryTok);
    if (!limit) return 0;
    for (i = 0; i < item.tokens.length; i++) {
      t = item.tokens[i];
      if (t.length >= 3 && (t.indexOf(queryTok) === 0 || (queryTok.indexOf(t) === 0 && t.length >= 4))) return 2;
      edits = levenshtein(queryTok, t);
      if (edits > 0 && edits <= limit) return 1;
    }
    return 0;
  }

  function scoreItem(queryTokens, item) {
    var i, hit, score = 0;
    if (!queryTokens.length) return 1;
    for (i = 0; i < queryTokens.length; i++) {
      hit = tokenHits(queryTokens[i], item);
      if (!hit) return 0;
      score += hit;
    }
    if (item.sku === queryTokens.join('') || item.upc === queryTokens.join('')) score += 20;
    return score;
  }

  function buildIndex(items) {
    var vocab = {};
    index = (items || []).map(function (it) {
      var hay = fold([it.n, it.b, it.s, it.u, it.bc, it.c, it.d, it.pk].join(' '));
      var tokens = hay ? hay.split(' ') : [];
      tokens.forEach(function (tok) { vocab[tok] = 1; });
      var tokenSet = {};
      tokens.forEach(function (tok) { tokenSet[tok] = 1; });
      return {
        item: it,
        hay: hay,
        tokens: tokens,
        tokenSet: tokenSet,
        sku: String(it.s || ''),
        upc: String(it.u || ''),
        code: String(it.bc || '')
      };
    });
    tokenVocab = Object.keys(vocab);
    return index;
  }

  function setCatalog(data) {
    catalog = data || { items: [], departments: [], brands: {} };
    buildIndex(catalog.items || []);
    return catalog;
  }

  function search(query, opts) {
    opts = opts || {};
    var qTokens = tokensOf(query);
    var dept = opts.dept || '';
    var brand = opts.brand || '';
    var showDisc = !!opts.showDisc;
    var searching = qTokens.length > 0;
    var scored = [];
    var i, row, score, it;
    for (i = 0; i < index.length; i++) {
      row = index[i];
      it = row.item;
      if (dept && it.d !== dept) continue;
      if (brand && it.b !== brand) continue;
      if (!showDisc && it.disc && !searching) continue;
      score = scoreItem(qTokens, row);
      if (!score) continue;
      if (!showDisc && it.disc && searching) score -= 0.25;
      scored.push({ item: it, score: score, disc: !!it.disc });
    }
    scored.sort(function (a, b) {
      if (searching) {
        if (a.disc !== b.disc && !showDisc) return a.disc ? 1 : -1;
        if (b.score !== a.score) return b.score - a.score;
      }
      if (a.item.d !== b.item.d) {
        var da = (catalog.departments || []).indexOf(a.item.d);
        var db = (catalog.departments || []).indexOf(b.item.d);
        return da - db;
      }
      if (a.item.b !== b.item.b) return a.item.b < b.item.b ? -1 : 1;
      if (a.item.n !== b.item.n) return a.item.n < b.item.n ? -1 : 1;
      return a.item.s < b.item.s ? -1 : 1;
    });
    return scored.map(function (row) { return row.item; });
  }

  function brandsFor(dept, showDisc) {
    var map = (catalog && catalog.brands) || {};
    var list = [];
    var seen = {};
    function addAll(names) {
      (names || []).forEach(function (name) {
        if (!seen[name]) { seen[name] = 1; list.push(name); }
      });
    }
    if (dept) addAll(map[dept]);
    else {
      (catalog.departments || []).forEach(function (name) {
        if (!showDisc && name === DISC) return;
        addAll(map[name]);
      });
    }
    return list;
  }

  function priceLeak(text) {
    return /\b(cost|srp|wholesale|deal savings)\b/i.test(String(text || ''));
  }

  var api = {
    PAGE_SIZE: PAGE_SIZE,
    fold: fold,
    tokensOf: tokensOf,
    levenshtein: levenshtein,
    setCatalog: setCatalog,
    search: search,
    brandsFor: brandsFor,
    priceLeak: priceLeak,
    buildIndex: buildIndex
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root.document) return;

  function $(id) { return document.getElementById(id); }
  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function barcodeApi() {
    return root.BTC_BARCODE;
  }
  function barcodeSvg(it, large) {
    var hint = { kind: it.bk, code: it.bc, fallback: it.sf };
    return barcodeApi().svgFor(it.u, it.s, hint, large ? {
      height: 148, module: 3, quiet: 14, fontSize: 22, cls: 'bc bc-lg'
    } : {
      height: 62, module: 2, quiet: 12, fontSize: 12, cls: 'bc'
    });
  }
  function photoHtml(it, large, eager) {
    if (it.img) {
      return '<img class="photo' + (large ? ' photo-lg' : '') + '" src="' + h(it.img) +
        '" alt="' + h(it.n) + '" loading="' + (eager || large ? 'eager' : 'lazy') +
        '" decoding="async">';
    }
    return '<div class="photo placeholder' + (large ? ' photo-lg' : '') + '">No photo</div>';
  }
  function packText(it) {
    return it.pk || [it.p, it.un].filter(Boolean).join('/');
  }

  function renderPills() {
    var html = '<button type="button" class="pill' + (!state.dept ? ' on' : '') + '" data-dept="">All</button>';
    (catalog.departments || []).forEach(function (dept) {
      if (dept === DISC && !state.showDisc && !state.query) return;
      html += '<button type="button" class="pill' + (state.dept === dept ? ' on' : '') +
        '" data-dept="' + h(dept) + '">' + h(dept) + '</button>';
    });
    $('depts').innerHTML = html;
  }

  function renderBrands() {
    var names = brandsFor(state.dept, state.showDisc || !!state.query);
    var html = '<option value="">All brands</option>';
    names.forEach(function (name) {
      html += '<option value="' + h(name) + '"' + (state.brand === name ? ' selected' : '') + '>' + h(name) + '</option>';
    });
    $('brand').innerHTML = html;
    if (!state.dept) {
      $('brandJump').innerHTML = '';
      $('brandJump').hidden = true;
      return;
    }
    $('brandJump').hidden = false;
    var jump = names.map(function (name) {
      return '<button type="button" class="jump' + (state.brand === name ? ' on' : '') +
        '" data-brand="' + h(name) + '">' + h(name) + '</button>';
    }).join('');
    $('brandJump').innerHTML = jump;
  }

  function cardHtml(it, eager) {
    return '<article class="card' + (it.disc ? ' disc' : '') + '" data-sku="' + h(it.s) + '">' +
      '<button type="button" class="photo-btn" data-open="' + h(it.s) + '" aria-label="Inspect ' + h(it.n) + '">' +
      photoHtml(it, false, eager) + '</button>' +
      '<div class="meta">' +
      '<p class="brand">' + h(it.b) + (it.disc ? ' · Discontinued' : '') + (it.promo ? ' · Promo' : '') + '</p>' +
      '<h2>' + h(it.n) + '</h2>' +
      '<p class="ids">SKU ' + h(it.s) + (packText(it) ? ' · ' + h(packText(it)) : '') + '</p>' +
      '</div>' +
      '<div class="bc-wrap">' + barcodeSvg(it, false) + '</div>' +
      '<button type="button" class="scan" data-open="' + h(it.s) + '">Scan Barcode</button>' +
      '</article>';
  }

  function renderList() {
    var hits = state.hits;
    var slice = hits.slice(0, state.shown);
    var html = '';
    var lastBrand = '';
    var lastDept = '';
    slice.forEach(function (it, idx) {
      if (!state.query && (it.d !== lastDept || it.b !== lastBrand)) {
        if (it.d !== lastDept) {
          html += '<h3 class="dept-head">' + h(it.d) + '</h3>';
          lastDept = it.d;
        }
        html += '<h4 class="brand-head" id="brand-' + h(it.b.replace(/[^A-Za-z0-9]+/g, '-')) + '">' +
          h(it.b) + '</h4>';
        lastBrand = it.b;
      }
      html += cardHtml(it, idx < 8);
    });
    if (!slice.length) html = '<p class="empty">No items match that search.</p>';
    $('grid').innerHTML = html;
    $('count').textContent = hits.length + ' item' + (hits.length === 1 ? '' : 's');
    $('moreWrap').hidden = state.shown >= hits.length;
    Array.prototype.forEach.call(document.querySelectorAll('img.photo'), function (img) {
      img.addEventListener('error', function () {
        var box = document.createElement('div');
        box.className = img.className.replace('photo', 'photo placeholder');
        box.textContent = 'No photo';
        img.parentNode.replaceChild(box, img);
      });
    });
  }

  function apply(reset) {
    if (reset) state.shown = PAGE_SIZE;
    state.hits = search(state.query, {
      dept: state.dept,
      brand: state.brand,
      showDisc: state.showDisc
    });
    renderPills();
    renderBrands();
    renderList();
  }

  function itemBySku(sku) {
    var items = (catalog && catalog.items) || [];
    for (var i = 0; i < items.length; i++) if (items[i].s === sku) return items[i];
    return null;
  }

  function openModal(sku) {
    var it = itemBySku(sku);
    if (!it) return;
    $('modalBody').innerHTML =
      '<div class="modal-photo">' + photoHtml(it, true) + '</div>' +
      '<p class="brand">' + h(it.b) + (it.disc ? ' · Discontinued' : '') + '</p>' +
      '<h2 id="modalTitle">' + h(it.n) + '</h2>' +
      '<p class="ids">SKU ' + h(it.s) + (packText(it) ? ' · ' + h(packText(it)) : '') +
      '<br>UPC ' + h(it.bc || it.u || it.s) + '</p>' +
      '<div class="scan-card">' + barcodeSvg(it, true) + '</div>' +
      '<p class="scan-hint">Hold the phone camera on the barcode. Black bars on white scan best.</p>';
    $('modal').hidden = false;
    document.body.classList.add('modal-open');
    var img = $('modalBody').querySelector('img.photo');
    if (img) {
      img.addEventListener('error', function () {
        var box = document.createElement('div');
        box.className = 'photo placeholder photo-lg';
        box.textContent = 'No photo';
        img.parentNode.replaceChild(box, img);
      });
    }
  }

  function closeModal() {
    $('modal').hidden = true;
    document.body.classList.remove('modal-open');
  }

  function bind() {
    var searchTimer = 0;
    $('search').addEventListener('input', function () {
      var value = $('search').value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.query = value;
        apply(true);
      }, 40);
    });
    $('depts').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-dept]');
      if (!btn) return;
      state.dept = btn.getAttribute('data-dept') || '';
      state.brand = '';
      apply(true);
    });
    $('brand').addEventListener('change', function () {
      state.brand = $('brand').value;
      apply(true);
    });
    $('brandJump').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-brand]');
      if (!btn) return;
      state.brand = btn.getAttribute('data-brand') || '';
      apply(true);
    });
    $('showDisc').addEventListener('change', function () {
      state.showDisc = $('showDisc').checked;
      if (!state.showDisc && state.dept === DISC) state.dept = '';
      apply(true);
    });
    $('moreBtn').addEventListener('click', function () {
      state.shown += PAGE_SIZE;
      renderList();
    });
    $('grid').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-open]');
      if (!btn) return;
      openModal(btn.getAttribute('data-open'));
    });
    $('modalClose').addEventListener('click', closeModal);
    $('modal').addEventListener('click', function (ev) {
      if (ev.target === $('modal')) closeModal();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeModal();
    });
  }

  function boot() {
    bind();
    fetch('btc-catalog.json', { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('Catalog file missing');
      return res.json();
    }).then(function (data) {
      setCatalog(data);
      $('status').textContent = data.active_count + ' active items · ' + data.photo_count + ' photos · no prices';
      apply(true);
      document.body.classList.add('ready');
    }).catch(function () {
      $('status').textContent = 'Catalog could not be loaded.';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : global);

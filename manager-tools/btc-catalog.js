/* Interactive BTC Catalog e-book for Varsa Manager Tools. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var LOCAL_CATALOG_KEY = 'varsa.btc.catalog.override.v1';
  var state = {
    catalog: null,
    pages: [],
    page: 1,
    view: 'book',
    query: '',
    dept: '',
    tocOpen: (window.innerWidth || 1200) > 1100,
    printDept: false
  };

  function $(id) { return document.getElementById(id); }
  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function portalSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || !data.user || !data.token) return null;
      if (data.exp && Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }
  function isLeaderSession() {
    var s = portalSession();
    var role = s && s.user && s.user.role;
    return role === 'manager' || role === 'admin';
  }
  function setStatus(text, kind) {
    var box = $('statusBox');
    if (!text) { box.className = 'status hidden'; box.textContent = ''; return; }
    box.className = 'status' + (kind ? ' ' + kind : '');
    box.textContent = text;
  }
  function colsForWidth() {
    var w = window.innerWidth || 1200;
    if (w <= 760) return 2;
    if (w <= 1100) return 3;
    return 5;
  }
  function rowsForWidth() {
    return (window.innerWidth || 1200) <= 760 ? 4 : 6;
  }
  function isSpread() {
    return state.view === 'book' && (window.innerWidth || 0) >= 1280 && colsForWidth() === 5;
  }

  function items() {
    return (state.catalog && state.catalog.items) || [];
  }
  function filteredItems() {
    var q = state.query.trim().toLowerCase();
    var dept = state.dept;
    return items().filter(function (it) {
      if (dept && it.d !== dept) return false;
      if (!q) return true;
      return (it.n + ' ' + it.b + ' ' + it.s + ' ' + it.u + ' ' + it.c).toLowerCase().indexOf(q) !== -1;
    });
  }

  function paginate(list) {
    var cols = colsForWidth();
    var maxRows = rowsForWidth();
    var pages = [{ type: 'cover' }];
    var page = newPage();
    var lastDept = '';
    var lastCat = '';

    function flush() {
      if (page.col !== 0) {
        page.rowsUsed += 1;
        page.col = 0;
      }
      if (page.blocks.length) pages.push(page);
      page = newPage();
      lastDept = '';
      lastCat = '';
    }
    function bannersFor(it) {
      var n = 0;
      if (it.d !== lastDept) n += 1;
      if (it.d !== lastDept || it.c !== lastCat) n += 1;
      return n;
    }
    function openBanners(it) {
      if (it.d !== lastDept) {
        page.blocks.push({ type: 'dept', text: it.d, count: countDept(list, it.d) });
        page.rowsUsed += 1;
        lastDept = it.d;
        lastCat = '';
      }
      if (it.c !== lastCat) {
        page.blocks.push({ type: 'cat', text: it.c, count: countCat(list, it.d, it.c) });
        page.rowsUsed += 1;
        lastCat = it.c;
      }
    }

    list.forEach(function (it) {
      var banners = bannersFor(it);
      if (page.cards.length && page.col !== 0 && banners) {
        page.rowsUsed += 1;
        page.col = 0;
      }
      if (page.rowsUsed + banners >= maxRows) flush();
      openBanners(it);
      if (page.rowsUsed >= maxRows) {
        flush();
        openBanners(it);
      }
      page.blocks.push({ type: 'item', item: it });
      page.cards.push(it);
      page.col += 1;
      if (page.col >= cols) {
        page.col = 0;
        page.rowsUsed += 1;
      }
      if (page.rowsUsed >= maxRows) flush();
    });
    if (page.blocks.length) pages.push(page);
    pages.forEach(function (p, i) { p.number = i + 1; });
    return pages;
  }
  function newPage() {
    return { type: 'catalog', blocks: [], cards: [], rowsUsed: 0, col: 0 };
  }
  function countDept(list, dept) {
    return list.filter(function (it) { return it.d === dept; }).length;
  }
  function countCat(list, dept, cat) {
    return list.filter(function (it) { return it.d === dept && it.c === cat; }).length;
  }

  function photoHtml(it) {
    if (it.img) {
      return '<img loading="lazy" decoding="async" alt="" src="' + h(it.img) + '" onerror="this.replaceWith(Object.assign(document.createElement(\'div\'),{className:\'nophoto\',textContent:\'No photo\'}))">';
    }
    return '<div class="nophoto">No photo</div>';
  }
  function cardHtml(it) {
    var pack = [it.p, it.un].filter(Boolean).join(' ');
    var barcode = BTC_BARCODE.svgFor(it.u, it.s, { kind: it.bk, code: it.bc, fallback: it.sf });
    return '<article class="card" data-sku="' + h(it.s) + '">' +
      (it.promo ? '<span class="promo">PROMO</span>' : '') +
      photoHtml(it) +
      '<div class="name">' + h(it.n) + '</div>' +
      '<div class="pack">' + h(pack) + ' · #' + h(it.s) + '</div>' +
      '<div class="price"><b>' + h(it.cost) + h(it.uom) + '</b>' +
      (it.srp ? '<span class="srp">SRP ' + h(it.srp) + '</span>' : '<span></span>') +
      '</div>' + barcode + '</article>';
  }
  function renderPage(page, extraClass) {
    if (!page) return '';
    if (page.type === 'cover') {
      var cat = state.catalog || {};
      return '<section class="page cover ' + (extraClass || '') + '"><h2>BTC Wholesale Catalog</h2>' +
        '<p>Thomasville Chevron &amp; Thomasville Outrun</p>' +
        '<p>' + h(cat.item_count || items().length) + ' items · sorted by Department, Category, Brand, Description</p>' +
        '<p>Scan a barcode on this screen or a printout when ordering from BTC.</p>' +
        '<p>Promotional cigarette SKUs are marked PROMO. Store rule: do not order promo cig SKUs on BTC.</p>' +
        '<div class="page-foot">Page ' + page.number + '</div></section>';
    }
    var html = '<section class="page ' + (extraClass || '') + '" data-page="' + page.number + '">';
    var gridOpen = false;
    page.blocks.forEach(function (block) {
      if (block.type === 'item') {
        if (!gridOpen) { html += '<div class="grid">'; gridOpen = true; }
        html += cardHtml(block.item);
      } else {
        if (gridOpen) { html += '</div>'; gridOpen = false; }
        if (block.type === 'dept') html += '<div class="dept">' + h(block.text) + '</div>';
        else html += '<div class="cat"><span>' + h(block.text) + '</span><span>' + block.count + '</span></div>';
      }
    });
    if (gridOpen) html += '</div>';
    html += '<div class="page-foot">Page ' + page.number + ' of ' + state.pages.length + '</div></section>';
    return html;
  }

  function tocModel() {
    var list = filteredItems();
    var start = {};
    state.pages.forEach(function (page) {
      (page.cards || []).forEach(function (it) {
        var dk = it.d;
        var ck = it.d + ' | ' + it.c;
        if (start[dk] == null) start[dk] = page.number;
        if (start[ck] == null) start[ck] = page.number;
      });
    });
    var departments = (state.catalog && state.catalog.departments) || [];
    return departments.map(function (dept) {
      var cats = [];
      var seen = {};
      list.forEach(function (it) {
        if (it.d !== dept || seen[it.c]) return;
        seen[it.c] = true;
        cats.push({ name: it.c, count: countCat(list, dept, it.c), page: start[dept + ' | ' + it.c] || 1 });
      });
      return { name: dept, count: countDept(list, dept), page: start[dept] || 1, categories: cats };
    }).filter(function (d) { return d.count; });
  }

  function renderToc() {
    var toc = $('toc');
    toc.classList.toggle('collapsed', !state.tocOpen);
    var html = '<h2>Contents</h2>';
    tocModel().forEach(function (dept) {
      html += '<details' + (dept.name === state.dept || (!state.dept && dept.page <= state.page + 1) ? ' open' : '') + '><summary>' + h(dept.name) + ' <span class="count">(' + dept.count + ') · p' + dept.page + '</span></summary>';
      dept.categories.forEach(function (cat) {
        html += '<button type="button" class="linkish" data-jump="' + cat.page + '">' + h(cat.name) +
          ' <span class="count">(' + cat.count + ') · p' + cat.page + '</span></button>';
      });
      html += '</details>';
    });
    toc.innerHTML = html;
  }

  function renderMeta() {
    var cat = state.catalog || {};
    var when = cat.generated_at ? new Date(cat.generated_at).toLocaleString() : 'unknown';
    $('syncMeta').textContent = (cat.item_count || items().length) + ' items · Last synced ' + when;
  }

  function renderBook(direction) {
    var book = $('book');
    var left = state.pages[state.page - 1];
    var html = renderPage(left, direction === 'next' ? 'flip-next' : direction === 'prev' ? 'flip-prev' : '');
    if (isSpread() && state.pages[state.page]) {
      html += renderPage(state.pages[state.page], 'right');
    }
    book.innerHTML = html;
    book.classList.toggle('spread', isSpread());
    $('pageJump').value = String(state.page);
    $('pageLabel').textContent = 'of ' + state.pages.length;
  }

  function renderScroll() {
    var wrap = $('scrollView');
    var html = '';
    state.pages.forEach(function (page) { html += renderPage(page); });
    wrap.innerHTML = html;
  }

  function renderSearch() {
    var wrap = $('searchView');
    var list = filteredItems();
    if (!state.query.trim()) {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML = '<p>' + list.length + ' match' + (list.length === 1 ? '' : 'es') + '</p>' + list.slice(0, 80).map(function (it) {
      return '<div class="hit" data-sku="' + h(it.s) + '">' + photoHtml(it) +
        '<div><b>' + h(it.n) + '</b><div class="pack">' + h(it.d) + ' · ' + h(it.c) + ' · #' + h(it.s) + ' · ' + h(it.u) + '</div>' +
        '<div><b>' + h(it.cost) + h(it.uom) + '</b> ' + (it.srp ? 'SRP ' + h(it.srp) : '') +
        (it.promo ? ' <span class="promo">PROMO</span>' : '') + '</div></div>' +
        BTC_BARCODE.svgFor(it.u, it.s, { kind: it.bk, code: it.bc }) + '</div>';
    }).join('');
  }

  function showViews() {
    var searching = !!state.query.trim();
    $('searchView').classList.toggle('hidden', !searching);
    $('scrollView').classList.toggle('hidden', searching || state.view !== 'scroll');
    $('book').classList.toggle('hidden', searching || state.view !== 'book');
    $('navrow').classList.toggle('hidden', searching || state.view !== 'book');
    $('viewToggle').textContent = state.view === 'book' ? 'Continuous scroll' : 'Book view';
  }

  function rebuild(keepPage) {
    state.pages = paginate(filteredItems());
    if (!keepPage) state.page = 1;
    if (state.page > state.pages.length) state.page = state.pages.length || 1;
    renderMeta();
    renderToc();
    renderBook();
    renderScroll();
    renderSearch();
    showViews();
    fillDeptFilter();
  }

  function fillDeptFilter() {
    var sel = $('deptFilter');
    var current = state.dept;
    var html = '<option value="">All departments</option>';
    ((state.catalog && state.catalog.departments) || []).forEach(function (d) {
      html += '<option value="' + h(d) + '"' + (d === current ? ' selected' : '') + '>' + h(d) + '</option>';
    });
    sel.innerHTML = html;
  }

  function go(page, direction) {
    var next = Math.max(1, Math.min(state.pages.length, page));
    var dir = direction || (next > state.page ? 'next' : next < state.page ? 'prev' : '');
    state.page = next;
    renderBook(dir);
    renderToc();
  }

  function jumpToSku(sku) {
    state.query = '';
    $('search').value = '';
    rebuild(true);
    var found = 1;
    state.pages.forEach(function (page) {
      (page.cards || []).forEach(function (it) {
        if (it.s === sku) found = page.number;
      });
    });
    state.view = 'book';
    go(found);
    showViews();
  }

  function apiUrl() {
    return String((typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.WEB_APP_URL) || '').trim();
  }
  function postPortal(action, payload) {
    var url = apiUrl();
    if (!url) return Promise.resolve({ ok: false, error: 'The portal API URL is not set yet.' });
    return fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload || {} })
    }).then(function (res) { return res.json(); }).catch(function () {
      return { ok: false, error: 'The portal could not reach the server. Try again.' };
    });
  }

  function loadCatalog() {
    var override = null;
    try { override = JSON.parse(localStorage.getItem(LOCAL_CATALOG_KEY) || 'null'); } catch (e) { override = null; }
    if (override && override.items && override.items.length) {
      state.catalog = override;
      rebuild();
      return Promise.resolve();
    }
    return fetch('btc-catalog.json', { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('Catalog file missing');
      return res.json();
    }).then(function (data) {
      state.catalog = data;
      rebuild();
    });
  }

  function maybeReloadLiveJson(url) {
    if (!url) return Promise.resolve();
    return fetch(url, { cache: 'no-store' }).then(function (res) { return res.json(); }).then(function (data) {
      var normalized = normalizeImport(data);
      if (normalized && normalized.items && normalized.items.length) {
        state.catalog = normalized;
        try { localStorage.setItem(LOCAL_CATALOG_KEY, JSON.stringify(normalized)); } catch (e) {}
        rebuild();
        setStatus('Loaded the latest catalog JSON (' + normalized.items.length + ' items).', 'ok');
      }
    }).catch(function () {
      setStatus('Sync finished, but the live catalog JSON could not be reloaded. Use Import ZiiZii JSON if you have a fresh export.', 'bad');
    });
  }

  function brandFor(description, prefixCounts) {
    var words = String(description || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    if (words.length >= 2 && prefixCounts[words.slice(0, 2).join(' ')] >= 2) return words.slice(0, 2).join(' ');
    return words[0];
  }

  function normalizeImport(data) {
    if (data && data.items && data.items[0] && data.items[0].d) return data;
    var rows = Array.isArray(data) ? data : (data && data.items) || [];
    if (!rows.length) return null;
    var map = (state.catalog && state.catalog.category_departments) || {};
    var fixes = (state.catalog && state.catalog.category_fixes) || {};
    var prefix = {};
    rows.forEach(function (row) {
      var cat = fixes[row.category] || row.category || row.c;
      var desc = row.description || row.n || '';
      var words = desc.trim().split(/\s+/).filter(Boolean);
      prefix[cat] = prefix[cat] || {};
      if (words.length >= 2) prefix[cat][words.slice(0, 2).join(' ')] = (prefix[cat][words.slice(0, 2).join(' ')] || 0) + 1;
      if (words.length >= 3) prefix[cat][words.slice(0, 3).join(' ')] = (prefix[cat][words.slice(0, 3).join(' ')] || 0) + 1;
    });
    var itemsOut = rows.map(function (row) {
      if (row.d && row.n) return row;
      var category = row.department ? String(row.category || '') : (fixes[row.category] || row.category || '');
      var department = row.department || map[category] || 'General Merchandise & Novelty';
      var info = row.barcode_kind && row.barcode_value
        ? { kind: row.barcode_kind, code: String(row.barcode_value), fallback: false }
        : BTC_BARCODE.classify(row.upc, row.sku);
      var desc = String(row.description || '').trim();
      var promo = row.is_promo != null ? !!row.is_promo : (department === 'Cigarettes' && (/PROMO/i.test(category) || /OFF/i.test(desc)));
      return {
        d: department, c: category, b: row.brand || brandFor(desc, prefix[category] || {}),
        s: String(row.sku || ''), u: String(row.upc || ''), n: desc,
        p: String(row.pack || ''), un: String(row.unit || ''), cost: String(row.cost || ''),
        uom: String(row.uom || ''), srp: String(row.srp || ''), img: String(row.image_url || ''),
        deal: String(row.deal_savings || ''), promo: promo, bk: info.kind, bc: info.code, sf: info.fallback
      };
    });
    var departments = (state.catalog && state.catalog.departments) || [];
    var keepOrder = rows.every(function (row) { return row.sort_order != null || row.department; });
    if (!keepOrder) {
      itemsOut.sort(function (a, b) {
        var da = departments.indexOf(a.d), db = departments.indexOf(b.d);
        if (da !== db) return da - db;
        return (a.c + '\t' + a.b + '\t' + a.n + '\t' + a.s).localeCompare(b.c + '\t' + b.b + '\t' + b.n + '\t' + b.s);
      });
    }
    return {
      v: 1,
      generated_at: new Date().toISOString(),
      source: 'Imported ZiiZii JSON',
      item_count: itemsOut.length,
      photo_count: itemsOut.filter(function (it) { return it.img; }).length,
      promo_count: itemsOut.filter(function (it) { return it.promo; }).length,
      departments: departments,
      category_departments: map,
      category_fixes: fixes,
      items: itemsOut
    };
  }

  function downloadOffline() {
    setStatus('Building offline e-book…');
    Promise.all([
      fetch('btc-catalog.css').then(function (r) { return r.text(); }),
      fetch('btc-barcode.js').then(function (r) { return r.text(); }),
      fetch('btc-catalog.js').then(function (r) { return r.text(); })
    ]).then(function (parts) {
      var catalogJson = JSON.stringify(state.catalog);
      var html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>BTC Catalog Offline · Varsa Group</title><style>' + parts[0] +
        '\n.toolbar .back,#syncBtn,#importBtn,#pdfBtn{display:none!important}</style></head><body>' +
        document.getElementById('app').outerHTML.replace('class="app"', 'class="app ready"') +
        '<script>window.BTC_OFFLINE_CATALOG=' + catalogJson + ';<\/script>' +
        '<script>' + parts[1] + '<\/script><script>' + parts[2] + '<\/script></body></html>';
      var blob = new Blob([html], { type: 'text/html' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'BTC_Catalog_Offline.html';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      setStatus('Offline e-book downloaded. Product photos still need internet; names, prices, and barcodes work without it.', 'ok');
    }).catch(function () {
      setStatus('Could not build the offline e-book from this page. Open the catalog from Manager Tools and try again.', 'bad');
    });
  }

  function syncFromZiizii() {
    var session = portalSession();
    if (qs('demo') === '1') {
      setStatus('Demo mode: Sync from ZiiZii is simulated. Last synced stays on the bundled catalog.', 'ok');
      return;
    }
    if (!session || !session.token) {
      setStatus('Sign in on the Varsa portal as a manager, then open BTC Catalog again to sync. The catalog can still be browsed with the Manager Tools PIN.', 'bad');
      return;
    }
    setStatus('Sync requested — pulling latest catalog from ZiiZii...');
    postPortal('syncBtcCatalog', { token: session.token }).then(function (res) {
      if (!res || res.configured === false) {
        setStatus((res && res.error) || 'ZiiZii sync is not connected yet. In the portal Apps Script project, add Script Property BTC_SYNC_WEBHOOK_URL (and BTC_SYNC_WEBHOOK_SECRET). Optional: BTC_CATALOG_JSON_URL for automatic reload.', 'bad');
        return;
      }
      if (!res.ok) {
        setStatus(res.error || 'Sync could not start.', 'bad');
        return;
      }
      setStatus(res.message || 'Sync requested — pulling latest catalog from ZiiZii...', 'ok');
      pollStatus(session.token, 0, res.jsonUrl);
    });
  }

  function pollStatus(token, attempt, jsonUrl) {
    if (attempt > 12) {
      setStatus('Sync is still running. Reload this page in a few minutes, or import a fresh ZiiZii JSON export.', '');
      return;
    }
    setTimeout(function () {
      postPortal('btcCatalogStatus', { token: token }).then(function (res) {
        if (res && res.jsonUrl) jsonUrl = res.jsonUrl;
        if (res && res.status === 'done') {
          setStatus('Catalog sync finished. Reloading the latest items…', 'ok');
          maybeReloadLiveJson(jsonUrl).then(function () {
            if (!jsonUrl) loadCatalog();
          });
          return;
        }
        if (res && res.status === 'error') {
          setStatus(res.error || 'ZiiZii sync failed.', 'bad');
          return;
        }
        setStatus((res && res.message) || 'Sync requested — pulling latest catalog from ZiiZii...');
        pollStatus(token, attempt + 1, jsonUrl);
      });
    }, attempt === 0 ? 1500 : 4000);
  }

  function bind() {
    $('tocToggle').onclick = function () { state.tocOpen = !state.tocOpen; renderToc(); };
    $('prevBtn').onclick = function () { go(state.page - (isSpread() ? 2 : 1), 'prev'); };
    $('nextBtn').onclick = function () { go(state.page + (isSpread() ? 2 : 1), 'next'); };
    $('jumpBtn').onclick = function () { go(parseInt($('pageJump').value, 10) || 1); };
    $('pageJump').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') go(parseInt($('pageJump').value, 10) || 1); });
    $('viewToggle').onclick = function () { state.view = state.view === 'book' ? 'scroll' : 'book'; showViews(); };
    $('search').addEventListener('input', function () { state.query = $('search').value; rebuild(); });
    $('deptFilter').onchange = function () { state.dept = $('deptFilter').value; rebuild(); };
    $('offlineBtn').onclick = downloadOffline;
    $('syncBtn').onclick = syncFromZiizii;
    $('importBtn').onclick = function () { $('importFile').click(); };
    $('importFile').onchange = function () {
      var file = $('importFile').files && $('importFile').files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var normalized = normalizeImport(JSON.parse(String(reader.result || '')));
          if (!normalized) throw new Error('empty');
          state.catalog = normalized;
          try { localStorage.setItem(LOCAL_CATALOG_KEY, JSON.stringify(normalized)); } catch (e) {}
          rebuild();
          setStatus('Imported ' + normalized.item_count + ' items from ' + file.name + '.', 'ok');
        } catch (err) {
          setStatus('That file is not a ZiiZii catalog JSON export.', 'bad');
        }
      };
      reader.readAsText(file);
    };
    $('printPageBtn').onclick = function () { state.printDept = false; window.print(); };
    $('printDeptBtn').onclick = function () {
      if (!state.dept) {
        var current = state.pages[state.page - 1];
        var dept = current && current.cards && current.cards[0] && current.cards[0].d;
        if (dept) { state.dept = dept; $('deptFilter').value = dept; rebuild(true); }
      }
      state.view = 'scroll';
      showViews();
      window.print();
    };
    $('toc').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-jump]');
      if (!btn) return;
      state.query = '';
      $('search').value = '';
      state.view = 'book';
      showViews();
      go(parseInt(btn.getAttribute('data-jump'), 10) || 1);
    });
    $('searchView').addEventListener('click', function (ev) {
      var hit = ev.target.closest('[data-sku]');
      if (hit) jumpToSku(hit.getAttribute('data-sku'));
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.target && /input|select|textarea/i.test(ev.target.tagName)) return;
      if (ev.key === 'ArrowRight') go(state.page + (isSpread() ? 2 : 1), 'next');
      if (ev.key === 'ArrowLeft') go(state.page - (isSpread() ? 2 : 1), 'prev');
    });
    var touchX = null;
    $('book').addEventListener('touchstart', function (ev) { touchX = ev.changedTouches[0].clientX; }, { passive: true });
    $('book').addEventListener('touchend', function (ev) {
      if (touchX == null) return;
      var dx = ev.changedTouches[0].clientX - touchX;
      if (dx < -40) go(state.page + (isSpread() ? 2 : 1), 'next');
      if (dx > 40) go(state.page - (isSpread() ? 2 : 1), 'prev');
      touchX = null;
    }, { passive: true });
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { rebuild(true); }, 150);
    });
  }

  function openApp() {
    if ($('gate')._varsaOff) $('gate')._varsaOff();
    $('gate').hidden = true;
    $('app').classList.add('ready');
    bind();
    loadCatalog().catch(function () {
      setStatus('The catalog file could not be loaded.', 'bad');
    });
    var session = portalSession();
    if (session && session.token && qs('demo') !== '1') {
      postPortal('btcCatalogStatus', { token: session.token }).then(function (res) {
        if (res && res.ok && res.lastSynced) {
          state.catalog = state.catalog || {};
          if (res.itemCount) $('syncMeta').textContent = res.itemCount + ' items · Last synced ' + new Date(res.lastSynced).toLocaleString();
        }
      });
    }
  }

  function boot() {
    if (window.BTC_OFFLINE_CATALOG) {
      $('gate').hidden = true;
      $('app').classList.add('ready');
      bind();
      state.catalog = window.BTC_OFFLINE_CATALOG;
      rebuild();
      setStatus('Offline copy. Product photos need internet; barcodes and prices do not.', '');
      return;
    }
    if (qs('demo') === '1') { openApp(); return; }
    if (isLeaderSession()) { openApp(); return; }
    var pin = window.VarsaAuth && VarsaAuth.session();
    if (pin && pin.role === 'manager') { openApp(); return; }
    VarsaAuth.mount($('gate'), { allowed: ['manager'], onSuccess: openApp });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      paginate: paginate,
      normalizeImport: normalizeImport,
      setCatalog: function (catalog) { state.catalog = catalog; }
    };
  }
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

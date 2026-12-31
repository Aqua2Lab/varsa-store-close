/* Today's Updates and Home schedule snippet helpers.
   Live data comes from PortalApi.gs. Demo rows stay on this device. */
(function (root) {
  'use strict';

  var KEY = 'varsa.updates.demo.v1';
  var TZ = 'America/Chicago';
  var STORES = ['Both', 'Thomasville Chevron', 'Thomasville Outrun'];
  var SETUP_MSG = 'Updates unavailable';

  function emailKey(v) { return String(v || '').trim().toLowerCase(); }
  function nameKey(v) { return String(v || '').trim().toLowerCase(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function parseISO(s) {
    var p = String(s || '').split('-');
    return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1);
  }
  function toISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(iso, n) { var d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); }
  function todayCt(now) {
    if (now && /^\d{4}-\d{2}-\d{2}/.test(String(now))) return String(now).slice(0, 10);
    try {
      return new Date().toLocaleDateString('en-CA', { timeZone: TZ });
    } catch (e) {
      var d = new Date();
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }
  }
  function nowCt() {
    try {
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(new Date());
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      var hour = map.hour === '24' ? '00' : map.hour;
      return map.year + '-' + map.month + '-' + map.day + 'T' + hour + ':' + map.minute;
    } catch (e) {
      var d = new Date();
      return todayCt() + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
  }
  function storeName(store) {
    var s = String(store || '').trim();
    if (!s || /^both$/i.test(s) || /both stores/i.test(s)) return 'Both';
    if (/outrun/i.test(s)) return 'Thomasville Outrun';
    if (/chevron/i.test(s)) return 'Thomasville Chevron';
    return '';
  }
  function storeLabel(store) {
    var name = storeName(store);
    if (name === 'Thomasville Chevron') return 'Chevron';
    if (name === 'Thomasville Outrun') return 'Outrun';
    return name || 'Both';
  }
  function employeeStore(user) {
    var raw = String((user && (user.store || user.homeStore || user.home_store)) || '').trim();
    if (!raw) return '';
    var name = storeName(raw);
    return name === 'Both' ? '' : name;
  }
  function defaultExpiry(today) {
    return addDays(today || todayCt(), 7);
  }
  function isExpired(row, today) {
    var expires = String((row && row.expires) || '').slice(0, 10);
    return !!(expires && expires < (today || todayCt()));
  }
  function visibleTo(row, user, today) {
    if (!row || row.archived || isExpired(row, today)) return false;
    var store = storeName(row.store) || 'Both';
    if (store === 'Both') return true;
    var emp = employeeStore(user);
    return !!emp && store === emp;
  }
  function canManage(user) {
    return !!(user && (user.role === 'manager' || user.role === 'admin'));
  }
  function isSetupError(res) {
    var err = String((res && res.error) || '');
    return !res || (res.ok === false && (/unknown action/i.test(err) || /not set up/i.test(err) || /could not reach/i.test(err) || /API URL is not set/i.test(err)));
  }
  function toMin(t) {
    var m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(t || '').trim());
    if (!m) return null;
    var hh = +m[1], mm = +m[2];
    if (mm > 59 || hh > 24) return null;
    if (hh === 24 && mm === 0) return 0;
    if (hh > 23) return null;
    return hh * 60 + mm;
  }
  function fmtTime(t) {
    var m = toMin(t);
    if (m == null) return String(t || '');
    var hh = Math.floor(m / 60), min = m % 60, ap = hh < 12 ? 'AM' : 'PM';
    var h12 = hh % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ':' + pad(min) + ' ' + ap;
  }
  function formatWhen(iso) {
    var s = String(iso || '').trim().replace(' ', 'T');
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) {
      var d = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!d) return s;
      return monDay(d[1] + '-' + d[2] + '-' + d[3]) + ' CT';
    }
    return monDay(m[1] + '-' + m[2] + '-' + m[3]) + ', ' + fmtTime(m[4] + ':' + m[5]) + ' CT';
  }
  function monDay(iso) {
    var d = parseISO(iso);
    var mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return mon[d.getMonth()] + ' ' + d.getDate();
  }
  function readFor(reads, updateId, email) {
    var key = emailKey(email), i;
    for (i = 0; i < (reads || []).length; i++) {
      if (reads[i].updateId === updateId && emailKey(reads[i].email) === key) return reads[i];
    }
    return null;
  }
  function demoPeople() {
    return [
      { empId: 'EMP-1001', name: 'Jonathan Cowan', email: 'danellj22@gmail.com', title: 'Store Manager', role: 'manager', store: 'Thomasville Chevron' },
      { empId: 'EMP-1002', name: 'Miracle McRae', email: 'miraclemcrae001@gmail.com', title: 'Cashier', role: 'cashier', store: 'Thomasville Chevron' },
      { empId: 'EMP-1020', name: 'Varun Shah', email: 'varun.shah@gmail.com', title: 'Service Delivery Leader', role: 'admin', store: '' },
      { empId: 'EMP-1021', name: 'Sanchari Shah', email: 'sancharighosh1980@gmail.com', title: 'Sr Manager', role: 'admin', store: '' },
      { empId: 'EMP-1019', name: 'Letavia Evans', email: 'myaevans23@icloud.com', title: 'Cashier', role: 'cashier', store: 'Thomasville Outrun' },
      { empId: 'EMP-1022', name: 'Calvin Rich', email: 'rich.x0423@gmail.com', title: 'Store Support & Stocking', role: 'support', store: 'Thomasville Chevron' }
    ];
  }
  function demoSeed(today) {
    today = today || todayCt();
    var yesterday = addDays(today, -1);
    return {
      updates: [
        {
          id: 'upd-demo-unread',
          created: today + 'T08:15',
          author: 'Jonathan Cowan',
          title: 'Cooler restock before lunch',
          message: 'Face the beer cave and energy drinks before the lunch rush. Put back-stock on the top shelf.',
          store: 'Thomasville Chevron',
          expires: addDays(today, 7),
          archived: false
        },
        {
          id: 'upd-demo-read',
          created: yesterday + 'T16:40',
          author: 'Varun Shah',
          title: 'Holiday weekend hours',
          message: 'Both stores keep regular hours this weekend. Count the $300 cash box at every handover.',
          store: 'Both',
          expires: addDays(today, 6),
          archived: false
        },
        {
          id: 'upd-demo-outrun',
          created: today + 'T07:05',
          author: 'Jonathan Cowan',
          title: 'Outrun pump island walk',
          message: 'Check the Outrun pump island for trash and receipt paper before 10:00 AM.',
          store: 'Thomasville Outrun',
          expires: addDays(today, 7),
          archived: false
        }
      ],
      reads: [
        {
          updateId: 'upd-demo-read',
          email: 'miraclemcrae001@gmail.com',
          empId: 'EMP-1002',
          name: 'Miracle McRae',
          readAt: yesterday + 'T17:02'
        },
        {
          updateId: 'upd-demo-read',
          email: 'rich.x0423@gmail.com',
          empId: 'EMP-1022',
          name: 'Calvin Rich',
          readAt: yesterday + 'T18:11'
        }
      ]
    };
  }
  function blank() { return { updates: [], reads: [] }; }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return blank();
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
    return data;
  }
  function session() {
    try { return JSON.parse(localStorage.getItem('varsa.portal.session.v1') || 'null'); } catch (e) { return null; }
  }
  function demoMode() {
    var s = session();
    if (s && s.demo) return true;
    try { return /(?:\?|&)demo=1(?:&|$)/.test(String((root.location && root.location.search) || '')); } catch (e) { return false; }
  }
  function token() {
    var s = session();
    if (!s || s.demo || !s.token) return '';
    return s.token;
  }
  function apiUrl() {
    try { return (typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.WEB_APP_URL) || ''; } catch (e) { return ''; }
  }
  function post(action, payload) {
    var url = apiUrl();
    if (!url || typeof fetch !== 'function') return Promise.resolve({ ok: false, error: 'The portal API URL is not set yet.' });
    return fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload || {} })
    }).then(function (res) { return res.json(); }).catch(function () {
      return { ok: false, error: 'The portal could not reach the server. Try again.' };
    });
  }
  function seedDemo(data) {
    data = data || load();
    var seed = demoSeed();
    if (!(data.updates || []).length) data.updates = seed.updates;
    if (!(data.reads || []).length) data.reads = seed.reads;
    return save(data);
  }
  function withStatus(row, user, reads) {
    var mine = readFor(reads, row.id, user && user.email);
    return {
      id: row.id,
      created: row.created,
      author: row.author,
      title: row.title,
      message: row.message,
      store: storeName(row.store) || row.store,
      storeLabel: storeLabel(row.store),
      expires: row.expires,
      archived: !!row.archived,
      expired: isExpired(row),
      read: !!mine,
      readAt: mine ? mine.readAt : ''
    };
  }
  function audienceFor(store, people) {
    var target = storeName(store) || 'Both';
    return (people || demoPeople()).filter(function (p) {
      if (target === 'Both') return true;
      return storeName(p.store) === target;
    });
  }
  function localList(user) {
    var data = demoMode() ? seedDemo(load()) : load();
    var manager = canManage(user);
    var rows = (data.updates || []).filter(function (r) {
      if (r.archived) return false;
      if (manager) return true;
      return visibleTo(r, user);
    }).sort(function (a, b) {
      return String(b.created || '') < String(a.created || '') ? -1 : 1;
    }).map(function (row) {
      var item = withStatus(row, user, data.reads || []);
      if (manager) {
        var audience = audienceFor(row.store);
        var readCount = 0;
        audience.forEach(function (p) { if (readFor(data.reads, row.id, p.email)) readCount++; });
        item.readCount = readCount;
        item.audienceCount = audience.length;
      }
      return item;
    });
    return {
      ok: true,
      updates: rows,
      unread: rows.filter(function (u) { return !u.read && !u.expired; }).length
    };
  }
  function localMarkRead(user, id) {
    var data = seedDemo(load());
    var row = (data.updates || []).filter(function (r) { return r.id === id; })[0];
    if (!row) return { ok: false, error: 'That update is no longer available.' };
    var existing = readFor(data.reads, id, user.email);
    if (!existing) {
      data.reads = (data.reads || []).concat([{
        updateId: id,
        email: user.email,
        empId: user.empId || '',
        name: user.name || '',
        readAt: nowCt()
      }]);
      save(data);
    }
    return { ok: true, update: withStatus(row, user, data.reads), readAt: (existing && existing.readAt) || nowCt() };
  }
  function localPost(user, payload) {
    if (!canManage(user)) return { ok: false, error: 'Only a manager or owner can post an update.' };
    payload = payload || {};
    var title = String(payload.title || '').trim();
    var message = String(payload.message || '').trim();
    var store = storeName(payload.store);
    var expires = String(payload.expires || '').slice(0, 10) || defaultExpiry();
    if (!title) return { ok: false, error: 'Enter a title.' };
    if (!message) return { ok: false, error: 'Enter a message.' };
    if (!store) return { ok: false, error: 'Choose Both, Chevron, or Outrun.' };
    var data = seedDemo(load());
    var row = {
      id: 'upd-' + Date.now(),
      created: nowCt(),
      author: user.name || user.email,
      title: title,
      message: message,
      store: store,
      expires: expires,
      archived: false
    };
    data.updates = (data.updates || []).concat([row]);
    save(data);
    return { ok: true, update: withStatus(row, user, data.reads) };
  }
  function localArchive(user, id, remove) {
    if (!canManage(user)) return { ok: false, error: 'Only a manager or owner can archive an update.' };
    var data = seedDemo(load());
    var found = false;
    if (remove) {
      data.updates = (data.updates || []).filter(function (r) {
        if (r.id === id) { found = true; return false; }
        return true;
      });
      data.reads = (data.reads || []).filter(function (r) { return r.updateId !== id; });
    } else {
      data.updates = (data.updates || []).map(function (r) {
        if (r.id !== id) return r;
        found = true;
        r.archived = true;
        return r;
      });
    }
    if (!found) return { ok: false, error: 'That update was not found.' };
    save(data);
    return { ok: true, id: id, deleted: !!remove, archived: !remove };
  }
  function localReads(user, id) {
    if (!canManage(user)) return { ok: false, error: 'Only a manager or owner can see who read an update.' };
    var data = seedDemo(load());
    var row = (data.updates || []).filter(function (r) { return r.id === id; })[0];
    if (!row) return { ok: false, error: 'That update was not found.' };
    var people = audienceFor(row.store).map(function (p) {
      var mine = readFor(data.reads, id, p.email);
      return {
        empId: p.empId, email: p.email, name: p.name, store: p.store, role: p.role, title: p.title,
        read: !!mine, readAt: mine ? mine.readAt : ''
      };
    });
    var readCount = people.filter(function (p) { return p.read; }).length;
    return {
      ok: true,
      update: withStatus(row, user, data.reads),
      people: people,
      readCount: readCount,
      audienceCount: people.length,
      summary: readCount + ' of ' + people.length + ' read'
    };
  }
  function list(user) {
    if (demoMode()) return Promise.resolve(localList(user));
    return post('updatesList', { token: token() });
  }
  function markRead(user, id) {
    if (demoMode()) return Promise.resolve(localMarkRead(user, id));
    return post('updateMarkRead', { token: token(), id: id });
  }
  function postUpdate(user, payload) {
    if (demoMode()) return Promise.resolve(localPost(user, payload));
    payload = payload || {};
    return post('updatePost', {
      token: token(),
      title: payload.title,
      message: payload.message,
      store: payload.store,
      expires: payload.expires
    });
  }
  function archive(user, id, remove) {
    if (demoMode()) return Promise.resolve(localArchive(user, id, remove));
    return post('updateArchive', { token: token(), id: id, delete: !!remove });
  }
  function reads(user, id) {
    if (demoMode()) return Promise.resolve(localReads(user, id));
    return post('updateReads', { token: token(), id: id });
  }
  function shiftMatches(shift, user) {
    if (!shift || !user) return false;
    var email = emailKey(user.email);
    var shiftEmail = emailKey(shift.email);
    if (email && shiftEmail) return shiftEmail === email;
    var name = nameKey(user.name);
    var shiftName = nameKey(shift.name || shift.employee);
    return !!(name && shiftName && name === shiftName);
  }
  function storeFull(store) {
    var name = storeName(store);
    if (name === 'Both') return String(store || '');
    return name || String(store || '');
  }
  function formatShiftBit(shift) {
    return fmtTime(shift.start) + ' – ' + fmtTime(shift.end) + ' · ' + storeFull(shift.store);
  }
  function dayLine(label, shifts) {
    if (!shifts || !shifts.length) return label + ': Not scheduled';
    return label + ': ' + shifts.map(formatShiftBit).join(', ');
  }
  function snippetFromShifts(shifts, today, tomorrow) {
    today = today || todayCt();
    tomorrow = tomorrow || addDays(today, 1);
    var mine = (shifts || []).slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return String(a.start || '') < String(b.start || '') ? -1 : 1;
    });
    return {
      today: today,
      tomorrow: tomorrow,
      todayLine: dayLine('Today', mine.filter(function (s) { return String(s.date || '').slice(0, 10) === today; })),
      tomorrowLine: dayLine('Tomorrow', mine.filter(function (s) { return String(s.date || '').slice(0, 10) === tomorrow; }))
    };
  }
  function demoShifts(user, today) {
    today = today || todayCt();
    var tomorrow = addDays(today, 1);
    var email = emailKey(user && user.email);
    if (email === 'miraclemcrae001@gmail.com') {
      return [
        { id: 'demo-today', date: today, store: 'Thomasville Chevron', start: '06:00', end: '14:00', name: user.name, email: user.email },
        { id: 'demo-tomorrow', date: tomorrow, store: 'Thomasville Outrun', start: '14:00', end: '22:00', name: user.name, email: user.email }
      ];
    }
    if (email === 'rich.x0423@gmail.com') {
      return [
        { id: 'demo-support-1', date: today, store: 'Thomasville Outrun', start: '20:30', end: '22:30', name: user.name, email: user.email },
        { id: 'demo-support-2', date: today, store: 'Thomasville Chevron', start: '22:30', end: '00:30', name: user.name, email: user.email }
      ];
    }
    return [];
  }
  function myShifts(user) {
    if (demoMode()) {
      var today = todayCt();
      return Promise.resolve({
        ok: true,
        today: today,
        tomorrow: addDays(today, 1),
        timezone: TZ,
        shifts: demoShifts(user, today)
      });
    }
    return post('myShiftsToday', { token: token() });
  }

  var API = {
    KEY: KEY,
    TZ: TZ,
    STORES: STORES,
    SETUP_MSG: SETUP_MSG,
    todayCt: todayCt,
    nowCt: nowCt,
    addDays: addDays,
    storeName: storeName,
    storeLabel: storeLabel,
    employeeStore: employeeStore,
    defaultExpiry: defaultExpiry,
    isExpired: isExpired,
    visibleTo: visibleTo,
    canManage: canManage,
    isSetupError: isSetupError,
    fmtTime: fmtTime,
    formatWhen: formatWhen,
    demoPeople: demoPeople,
    demoSeed: demoSeed,
    localList: localList,
    list: list,
    markRead: markRead,
    postUpdate: postUpdate,
    archive: archive,
    reads: reads,
    shiftMatches: shiftMatches,
    formatShiftBit: formatShiftBit,
    snippetFromShifts: snippetFromShifts,
    demoShifts: demoShifts,
    myShifts: myShifts
  };
  root.VARSA_UPDATES = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

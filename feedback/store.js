/* Manager feedback for cashiers and Store Support.
   Live rows go to PortalApi.gs Feedback tab. Demo rows stay on this device. */
(function (root) {
  'use strict';

  var KEY = 'varsa.feedback.demo.v1';
  var SETUP_MSG = 'Feedback will save after the portal API is redeployed.';
  var RATINGS = ['Good', 'Needs improvement', 'Not observed'];
  var CATEGORIES = [
    { id: 'cash', name: 'Cash handling and till accuracy' },
    { id: 'drops', name: 'Safe drops and payouts posted with photo' },
    { id: 'checklist', name: 'Daily Shift Checklist completion' },
    { id: 'clean', name: 'Store cleanliness (counter, coffee, fountain, restrooms, lot)' },
    { id: 'stock', name: 'Stocking and back stock rotated (new behind old)' },
    { id: 'service', name: 'Customer service' },
    { id: 'punctual', name: 'Punctuality and schedule' },
    { id: 'rules', name: 'Following store rules (no fuel refunds, call owner if drawer short over $10)' },
    { id: 'vendor', name: 'Vendor deliveries and check uploads' }
  ];

  function emailKey(v) { return String(v || '').trim().toLowerCase(); }
  function nameKey(v) { return String(v || '').trim().toLowerCase(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function nowCt() {
    try {
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(new Date());
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      var hour = map.hour === '24' ? '00' : map.hour;
      return map.year + '-' + map.month + '-' + map.day + 'T' + hour + ':' + map.minute;
    } catch (e) {
      var d = new Date();
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
  }
  function formatWhen(iso) {
    var s = String(iso || '').trim().replace(' ', 'T');
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return s;
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var hh = +m[4], ap = hh < 12 ? 'AM' : 'PM', h12 = hh % 12;
    if (h12 === 0) h12 = 12;
    return months[+m[2] - 1] + ' ' + (+m[3]) + ', ' + h12 + ':' + m[5] + ' ' + ap + ' CT';
  }
  function canManage(user) {
    return !!(user && (user.role === 'manager' || user.role === 'admin'));
  }
  function isStaff(user) {
    return !!(user && (user.role === 'cashier' || user.role === 'support'));
  }
  function isSetupError(res) {
    var err = String((res && res.error) || '');
    return !res || (res.ok === false && (/unknown action/i.test(err) || /not set up/i.test(err) || /could not reach/i.test(err) || /API URL is not set/i.test(err)));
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
  function demoPeople() {
    return [
      { empId: 'EMP-1001', name: 'Jonathan Cowan', email: 'danellj22@gmail.com', title: 'Store Manager', role: 'manager', store: 'Thomasville Chevron', status: 'Active' },
      { empId: 'EMP-1002', name: 'Miracle McRae', email: 'miraclemcrae001@gmail.com', title: 'Cashier', role: 'cashier', store: 'Thomasville Chevron', status: 'Active' },
      { empId: 'EMP-1020', name: 'Varun Shah', email: 'varun.shah@gmail.com', title: 'Service Delivery Leader', role: 'admin', store: '', status: 'Active' },
      { empId: 'EMP-1021', name: 'Sanchari Shah', email: 'sancharighosh1980@gmail.com', title: 'Sr Manager', role: 'admin', store: '', status: 'Active' },
      { empId: 'EMP-1019', name: 'Letavia Evans', email: 'myaevans23@icloud.com', title: 'Cashier', role: 'cashier', store: 'Thomasville Outrun', status: 'Active' },
      { empId: 'EMP-1022', name: 'Calvin Rich', email: 'rich.x0423@gmail.com', title: 'Store Support & Stocking', role: 'support', store: 'Thomasville Chevron', status: 'Active' }
    ];
  }
  function staffPeople(people) {
    return (people || demoPeople()).filter(function (p) {
      var role = String(p.role || '').toLowerCase();
      var status = String(p.status || 'Active');
      return (role === 'cashier' || role === 'support') && !/inactive|term/i.test(status);
    });
  }
  function personByEmail(email, people) {
    var key = emailKey(email);
    var list = people || demoPeople();
    var i;
    for (i = 0; i < list.length; i++) if (emailKey(list[i].email) === key) return list[i];
    return null;
  }
  function personByName(name, people) {
    var key = nameKey(name);
    if (!key) return null;
    var list = people || demoPeople();
    var i;
    for (i = 0; i < list.length; i++) if (nameKey(list[i].name) === key) return list[i];
    return null;
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var data = JSON.parse(raw);
        if (!Array.isArray(data.items)) data.items = [];
        return data;
      }
    } catch (e) {}
    return { items: [] };
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
    return data;
  }
  function normalizeRatings(raw) {
    var src = raw;
    if (typeof src === 'string') {
      try { src = JSON.parse(src); } catch (e) { src = {}; }
    }
    src = src || {};
    var out = {};
    CATEGORIES.forEach(function (cat) {
      var row = src[cat.id] || {};
      var rating = String(row.rating || '').trim();
      if (RATINGS.indexOf(rating) < 0) rating = '';
      out[cat.id] = { rating: rating, comment: String(row.comment || '').trim() };
    });
    return out;
  }
  function hasContent(ratings, comment) {
    if (String(comment || '').trim()) return true;
    var i;
    for (i = 0; i < CATEGORIES.length; i++) {
      var row = ratings[CATEGORIES[i].id] || {};
      if (row.rating || String(row.comment || '').trim()) return true;
    }
    return false;
  }
  function publicItem(row) {
    return {
      id: row.id,
      created: row.created,
      managerEmail: row.managerEmail,
      managerName: row.managerName,
      employeeEmail: row.employeeEmail,
      employeeName: row.employeeName,
      store: row.store || '',
      ratings: normalizeRatings(row.ratings),
      comment: row.comment || '',
      relatedType: row.relatedType || '',
      relatedId: row.relatedId || '',
      relatedLabel: row.relatedLabel || '',
      ackAt: row.ackAt || '',
      unread: !row.ackAt
    };
  }
  function sortNewest(rows) {
    return rows.slice().sort(function (a, b) {
      return String(b.created || '') < String(a.created || '') ? -1 : 1;
    });
  }
  function localGive(user, payload) {
    if (!canManage(user)) return { ok: false, error: 'Only a manager or owner can give feedback.' };
    payload = payload || {};
    var person = personByEmail(payload.employeeEmail) || personByName(payload.employeeName);
    if (!person || (person.role !== 'cashier' && person.role !== 'support')) {
      return { ok: false, error: 'Choose an active cashier or Store Support employee.' };
    }
    var ratings = normalizeRatings(payload.ratings);
    var comment = String(payload.comment || '').trim();
    if (!hasContent(ratings, comment)) return { ok: false, error: 'Add at least one rating or comment.' };
    var row = {
      id: 'fb-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      created: nowCt(),
      managerEmail: user.email,
      managerName: user.name || user.email,
      employeeEmail: person.email,
      employeeName: person.name,
      store: person.store || '',
      ratings: ratings,
      comment: comment,
      relatedType: String(payload.relatedType || '').trim(),
      relatedId: String(payload.relatedId || '').trim(),
      relatedLabel: String(payload.relatedLabel || '').trim(),
      ackAt: ''
    };
    var data = load();
    data.items.push(row);
    save(data);
    return { ok: true, feedback: publicItem(row) };
  }
  function localMine(user) {
    if (!user || !user.email) return { ok: false, error: 'Sign in again.' };
    var items = sortNewest(load().items.filter(function (row) {
      return emailKey(row.employeeEmail) === emailKey(user.email);
    })).map(publicItem);
    return { ok: true, feedback: items, unread: items.filter(function (row) { return row.unread; }).length };
  }
  function localAck(user, payload) {
    if (!user || !user.email) return { ok: false, error: 'Sign in again.' };
    var id = String((payload && payload.id) || '').trim();
    if (!id) return { ok: false, error: 'Choose a feedback item to acknowledge.' };
    var data = load();
    var found = null;
    data.items.forEach(function (row) { if (row.id === id) found = row; });
    if (!found) return { ok: false, error: 'That feedback is no longer available.' };
    if (emailKey(found.employeeEmail) !== emailKey(user.email)) {
      return { ok: false, error: 'You can acknowledge only your own feedback.' };
    }
    if (!found.ackAt) found.ackAt = nowCt();
    save(data);
    return { ok: true, feedback: publicItem(found), ackAt: found.ackAt };
  }
  function localList(user, payload) {
    if (!canManage(user)) return { ok: false, error: 'Only a manager or owner can review feedback history.' };
    var email = emailKey(payload && payload.employeeEmail);
    var items = sortNewest(load().items.filter(function (row) {
      return !email || emailKey(row.employeeEmail) === email;
    })).map(publicItem);
    return { ok: true, feedback: items };
  }
  function give(user, payload) {
    if (demoMode()) return Promise.resolve(localGive(user, payload));
    if (!canManage(user)) return Promise.resolve({ ok: false, error: 'Only a manager or owner can give feedback.' });
    return post('feedbackGive', Object.assign({ token: token() }, payload || {})).then(function (res) {
      if (isSetupError(res)) return { ok: false, error: SETUP_MSG, unavailable: true };
      return res;
    });
  }
  function mine(user) {
    if (demoMode()) return Promise.resolve(localMine(user));
    return post('feedbackMine', { token: token() }).then(function (res) {
      if (isSetupError(res)) return { ok: false, error: SETUP_MSG, unavailable: true, feedback: [], unread: 0 };
      return res;
    });
  }
  function ack(user, payload) {
    if (demoMode()) return Promise.resolve(localAck(user, payload));
    return post('feedbackAck', Object.assign({ token: token() }, payload || {})).then(function (res) {
      if (isSetupError(res)) return { ok: false, error: SETUP_MSG, unavailable: true };
      return res;
    });
  }
  function list(user, payload) {
    if (demoMode()) return Promise.resolve(localList(user, payload));
    if (!canManage(user)) return Promise.resolve({ ok: false, error: 'Only a manager or owner can review feedback history.' });
    return post('feedbackList', Object.assign({ token: token() }, payload || {})).then(function (res) {
      if (isSetupError(res)) return { ok: false, error: SETUP_MSG, unavailable: true, feedback: [] };
      return res;
    });
  }
  function employees() {
    if (demoMode()) return Promise.resolve({ ok: true, employees: staffPeople() });
    return post('opsEmployees', { token: token() }).then(function (res) {
      if (!res || !res.ok) return { ok: true, employees: staffPeople() };
      return { ok: true, employees: staffPeople(res.employees || []) };
    });
  }
  function giveHref(opts) {
    opts = opts || {};
    var params = [];
    if (opts.email) params.push('email=' + encodeURIComponent(opts.email));
    if (opts.name) params.push('name=' + encodeURIComponent(opts.name));
    if (opts.relatedType) params.push('relatedType=' + encodeURIComponent(opts.relatedType));
    if (opts.relatedId) params.push('relatedId=' + encodeURIComponent(opts.relatedId));
    if (opts.relatedLabel) params.push('relatedLabel=' + encodeURIComponent(opts.relatedLabel));
    try {
      if (/(?:\?|&)demo=1(?:&|$)/.test(String((root.location && root.location.search) || ''))) params.push('demo=1');
      if (/(?:\?|&)from=manager-view(?:&|$)/.test(String((root.location && root.location.search) || ''))) params.push('from=manager-view');
    } catch (e) {}
    var prefix = '../feedback/give.html';
    try {
      var path = String((root.location && root.location.pathname) || '');
      if (/\/feedback\//.test(path)) prefix = 'give.html';
    } catch (e2) {}
    return prefix + (params.length ? '?' + params.join('&') : '');
  }

  var api = {
    KEY: KEY,
    SETUP_MSG: SETUP_MSG,
    RATINGS: RATINGS,
    CATEGORIES: CATEGORIES,
    emailKey: emailKey,
    canManage: canManage,
    isStaff: isStaff,
    isSetupError: isSetupError,
    formatWhen: formatWhen,
    demoPeople: demoPeople,
    staffPeople: staffPeople,
    personByEmail: personByEmail,
    personByName: personByName,
    normalizeRatings: normalizeRatings,
    hasContent: hasContent,
    publicItem: publicItem,
    localGive: localGive,
    localMine: localMine,
    localAck: localAck,
    localList: localList,
    give: give,
    mine: mine,
    ack: ack,
    list: list,
    employees: employees,
    giveHref: giveHref,
    load: load,
    save: save
  };
  root.VARSA_FEEDBACK = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : global);

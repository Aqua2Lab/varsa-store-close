/* Read-only cashier schedule. Uses the shared Employee Portal session and PortalApi load. */
(function (root) {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function emailKey(v) { return String(v || '').trim().toLowerCase(); }
  function nameKey(v) { return String(v || '').trim().toLowerCase(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function parseISO(s) {
    var p = String(s || '').split('-');
    return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1);
  }
  function toMin(t) {
    var m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(t || '').trim());
    if (!m) return null;
    var hh = +m[1], mm = +m[2];
    if (mm > 59 || hh > 24) return null;
    if (hh === 24 && mm === 0) return 0;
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
  function shiftHours(start, end) {
    var s = toMin(start), e = toMin(end);
    if (s == null || e == null || s === e) return 0;
    var d = e - s;
    if (d < 0) d += 1440;
    return d / 60;
  }
  function fmtHours(n) {
    var v = Math.round(Number(n) * 10) / 10;
    return (v % 1 === 0 ? String(v) : v.toFixed(1)) + 'h';
  }
  function prettyDay(iso) {
    var d = parseISO(iso);
    return DOW[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate();
  }
  function storeLabel(store) {
    var s = String(store || '');
    if (/outrun/i.test(s)) return 'Thomasville Outrun';
    if (/chevron/i.test(s)) return 'Thomasville Chevron';
    return s;
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function slotKey(shift) {
    return [shift.date, storeLabel(shift.store), shift.start, shift.end].join('|');
  }
  function assignedShifts(bundle, user, today) {
    var email = emailKey(user && user.email);
    var name = nameKey(user && user.name);
    var slots = {};
    ((bundle && bundle.weeks) || []).forEach(function (week) {
      (week.slots || []).forEach(function (slot) { slots[slot.id] = slot; });
    });
    var out = [];
    var seen = {};
    function add(shift) {
      if (!shift || !shift.date) return;
      if (today && shift.date < today) return;
      var key = slotKey(shift);
      if (seen[key]) return;
      seen[key] = 1;
      out.push({
        date: shift.date,
        store: storeLabel(shift.store),
        name: shift.name || 'Shift',
        start: shift.start,
        end: shift.end,
        hours: shiftHours(shift.start, shift.end)
      });
    }
    ((bundle && bundle.requests) || []).forEach(function (r) {
      if (!r || emailKey(r.email) !== email) return;
      if (r.kind && r.kind !== 'primary') return;
      if (r.status !== 'approved') return;
      add(slots[r.slotId]);
    });
    var published = (bundle && bundle.published) || {};
    Object.keys(published).forEach(function (weekStart) {
      (published[weekStart] || []).forEach(function (row) {
        if (nameKey(row.employee) !== name) return;
        add({
          date: row.date,
          store: row.store,
          name: row.shift_name || row.name,
          start: row.start,
          end: row.end
        });
      });
    });
    out.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return a.start < b.start ? -1 : a.start > b.start ? 1 : 0;
    });
    return out;
  }
  function demoBundle(user) {
    var chev = 'Thomasville Chevron';
    var email = user && user.email;
    var name = user && user.name;
    var weeks = [{
      weekStart: '2026-12-07',
      slots: [
        { id: 'demo-1', date: '2026-12-07', store: chev, name: '6 AM-2 PM', start: '06:00', end: '14:00' },
        { id: 'demo-2', date: '2026-12-08', store: chev, name: '6 AM-2 PM', start: '06:00', end: '14:00' },
        { id: 'demo-3', date: '2026-12-09', store: chev, name: '2 PM-10 PM', start: '14:00', end: '22:00' }
      ]
    }];
    var requests = [];
    var published = { '2026-12-07': [] };
    if (emailKey(email) === 'miraclemcrae001@gmail.com') {
      requests = [
        { email: email, kind: 'primary', status: 'approved', slotId: 'demo-1' },
        { email: email, kind: 'primary', status: 'approved', slotId: 'demo-2' },
        { email: email, kind: 'primary', status: 'submitted', slotId: 'demo-3' }
      ];
      published['2026-12-07'] = [
        { date: '2026-12-07', store: chev, shift_name: '6 AM-2 PM', start: '06:00', end: '14:00', employee: name },
        { date: '2026-12-08', store: chev, shift_name: '6 AM-2 PM', start: '06:00', end: '14:00', employee: name }
      ];
    }
    if (emailKey(email) === 'rich.x0423@gmail.com') {
      published['2026-12-07'] = [
        { date: '2026-12-07', store: 'Thomasville Outrun', shift_name: 'Store Support split · Outrun', start: '20:30', end: '22:30', employee: name },
        { date: '2026-12-07', store: chev, shift_name: 'Store Support split · Chevron', start: '22:30', end: '00:30', employee: name },
        { date: '2026-12-10', store: 'Thomasville Outrun', shift_name: 'Store Support split · Outrun', start: '20:30', end: '23:30', employee: name },
        { date: '2026-12-10', store: chev, shift_name: 'Store Support split · Chevron', start: '23:30', end: '02:30', employee: name }
      ];
    }
    return { weeks: weeks, requests: requests, published: published, now: '2026-12-02T15:00' };
  }

  var API = { assignedShifts: assignedShifts, shiftHours: shiftHours, storeLabel: storeLabel, SESSION_KEY: SESSION_KEY };
  root.VARSA_MY_SCHEDULE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (!root.document) return;

  var state = { demo: false, user: null, token: '', shifts: [], error: '', loading: true };

  function homeHref() { return state.demo ? '../?demo=1' : '../'; }
  function parentHref() {
    var nav = root.VARSA_CASHIER_NAV;
    if (nav && nav.isLeader && nav.isLeader()) return homeHref();
    return '../cashier-ops/?menu=time' + (state.demo ? '&demo=1' : '');
  }
  function navLinks() {
    return '<div class="top-actions"><a class="back" id="back" href="' + h(parentHref()) + '">Back</a><a class="back home" id="home" href="' + h(homeHref()) + '">Home</a></div>';
  }
  function appConfig() {
    if (typeof PORTAL_CONFIG !== 'undefined') return PORTAL_CONFIG;
    return {};
  }
  function loadSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || data.demo !== state.demo || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }
  function postJson(action, payload) {
    var url = String((appConfig().WEB_APP_URL) || '').trim();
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
  function render() {
    var back = navLinks();
    if (state.loading) {
      document.getElementById('app').innerHTML =
        '<header class="topbar"><div class="identity"><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">My Schedule</p></div>' + back + '</header>' +
        '<p class="loading">Loading your schedule…</p>';
      return;
    }
    if (state.error) {
      document.getElementById('app').innerHTML =
        '<header class="topbar"><div class="identity"><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">My Schedule</p></div>' + back + '</header>' +
        '<div class="wrap cashier-home"><p class="flash" role="alert">' + h(state.error) + '</p></div>';
      return;
    }
    var cards = state.shifts.map(function (shift) {
      var overnight = toMin(shift.end) != null && toMin(shift.start) != null && toMin(shift.end) < toMin(shift.start);
      return '<article class="shift-card" data-shift-date="' + h(shift.date) + '">' +
        '<p class="shift-day">' + h(prettyDay(shift.date)) + '</p>' +
        '<p class="shift-store">' + h(shift.store) + '</p>' +
        '<p class="shift-time">' + h(fmtTime(shift.start)) + ' – ' + h(fmtTime(shift.end)) + (overnight ? ' next day' : '') + '</p>' +
        '<p class="shift-hours">' + h(fmtHours(shift.hours)) + '</p>' +
        '</article>';
    }).join('');
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div class="identity"><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line"><span class="user-name">' + h(state.user.name) + '</span></p></div>' + back + '</header>' +
      '<div class="wrap cashier-home"><h1 class="sched-title">My Schedule</h1>' +
      (cards || '<p class="empty">No upcoming shifts on your schedule.</p>') +
      '</div>';
  }
  function applyBundle(bundle) {
    var today = state.demo ? '2026-12-02' : String((bundle && bundle.now) || todayISO()).slice(0, 10);
    state.shifts = assignedShifts(bundle, state.user, today);
    try {
      var ops = JSON.parse(localStorage.getItem('varsa.ops.v1') || 'null');
      var live = ops && ops.shiftsLive ? ops.shiftsLive.filter(function (shift) {
        return shift.name === state.user.name || shift.email === state.user.email;
      }) : [];
      if (live.length) {
        state.shifts = live.map(function (shift) {
          return { date: shift.date, store: shift.store, start: shift.start, end: shift.end, hours: '' };
        });
      }
    } catch (e) {}
    state.loading = false;
    state.error = '';
    render();
  }

  state.demo = qs('demo') === '1';
  var existing = loadSession();
  if (!existing || !existing.token || !existing.user) {
    location.replace(homeHref());
    return;
  }
  state.user = existing.user;
  state.token = existing.token;
  render();
  if (state.demo) {
    applyBundle(demoBundle(state.user));
  } else {
    postJson('load', { token: state.token }).then(function (res) {
      if (!res || !res.ok) {
        state.loading = false;
        state.error = (res && res.error) || 'Sign in again to see your schedule.';
        render();
        return;
      }
      if (res.user) state.user = res.user;
      applyBundle(res);
    });
  }
})(typeof window !== 'undefined' ? window : global);

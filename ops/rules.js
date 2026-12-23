/* Pure portal operations rules. No red status colors. Overlaps, task locks, sales, scorecards. */
(function (root) {
  'use strict';

  var STORES = ['Thomasville Chevron', 'Thomasville Outrun'];
  var OVERLAP_REASONS = ['Training', 'Stocking', 'Cooler Room', 'Busy Rush', 'Shift Handoff', 'Other'];
  var ORDER_STATUSES = ['Open', 'Ordered', 'Received'];
  var TICKET_STATUSES = ['Open', 'In Progress', 'Resolved'];
  var TICKET_CATEGORIES = ['Scheduling', 'HR', 'Salary', 'Equipment', 'General'];
  var HIGH_VALUE_MIN = 30;

  function toMin(t) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
    if (!m) return null;
    return (+m[1]) * 60 + (+m[2]);
  }
  function overlaps(a, b) {
    if (!a || !b || a.store !== b.store || a.date !== b.date) return false;
    var as = toMin(a.start), ae = toMin(a.end), bs = toMin(b.start), be = toMin(b.end);
    if (as == null || ae == null || bs == null || be == null) return false;
    if (ae <= as) ae += 1440;
    if (be <= bs) be += 1440;
    return as < be && bs < ae;
  }
  function overlapPairs(shifts) {
    var list = shifts || [], out = [], i, j;
    for (i = 0; i < list.length; i++) {
      for (j = i + 1; j < list.length; j++) {
        if (overlaps(list[i], list[j])) out.push([list[i], list[j]]);
      }
    }
    return out;
  }
  function dayOverlapCount(shifts, date, store) {
    return overlapPairs((shifts || []).filter(function (s) {
      return s.date === date && (!store || s.store === store);
    })).length;
  }
  function canEditSpecialTask(shift) {
    return !(shift && shift.assigned);
  }
  function lockTasksOnAssign(shift) {
    var next = JSON.parse(JSON.stringify(shift || {}));
    next.assigned = true;
    (next.tasks || []).forEach(function (task) { task.locked = true; });
    return next;
  }
  function saleQualifies(amount) {
    return Number(amount) > HIGH_VALUE_MIN;
  }
  function validateSale(sale) {
    if (!saleQualifies(sale && sale.amount)) return { ok: false, error: 'Only sales above $30 earn points.' };
    if (!String(sale.receipt || '').trim()) return { ok: false, error: 'Enter the receipt number.' };
    if (!String(sale.registerTime || '').trim()) return { ok: false, error: 'Enter the register time.' };
    return { ok: true };
  }
  function scorecardRow(name, sales, audits, orders) {
    var verified = (sales || []).filter(function (s) { return s.cashier === name && s.status === 'Verified'; });
    var points = verified.reduce(function (sum, s) { return sum + Math.round(Number(s.amount) || 0); }, 0);
    var mine = (audits || []).filter(function (a) { return a.cashier === name; });
    var onTime = mine.filter(function (a) { return a.status === 'On-Time'; }).length;
    var pct = mine.length ? Math.round((onTime / mine.length) * 100) : 0;
    var logged = (orders || []).filter(function (o) { return o.cashier === name; }).length;
    return { name: name, points: points, sales: verified.length, onTimePct: pct, orders: logged };
  }
  function nextOrderStatus(status) {
    var i = ORDER_STATUSES.indexOf(status);
    return i < 0 || i === ORDER_STATUSES.length - 1 ? status : ORDER_STATUSES[i + 1];
  }
  function canOpenManager(role) {
    return role === 'manager' || role === 'admin';
  }

  var API = {
    STORES: STORES,
    OVERLAP_REASONS: OVERLAP_REASONS,
    ORDER_STATUSES: ORDER_STATUSES,
    TICKET_STATUSES: TICKET_STATUSES,
    TICKET_CATEGORIES: TICKET_CATEGORIES,
    HIGH_VALUE_MIN: HIGH_VALUE_MIN,
    overlaps: overlaps,
    overlapPairs: overlapPairs,
    dayOverlapCount: dayOverlapCount,
    canEditSpecialTask: canEditSpecialTask,
    lockTasksOnAssign: lockTasksOnAssign,
    saleQualifies: saleQualifies,
    validateSale: validateSale,
    scorecardRow: scorecardRow,
    nextOrderStatus: nextOrderStatus,
    canOpenManager: canOpenManager
  };
  root.VARSA_OPS_RULES = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

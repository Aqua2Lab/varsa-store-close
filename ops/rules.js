/* Pure portal operations rules. No red status colors. Overlaps, task locks, sales, scorecards. */
(function (root) {
  'use strict';

  var STORES = ['Thomasville Chevron', 'Thomasville Outrun'];
  var OVERLAP_REASONS = ['Training', 'Stocking', 'Cooler Room', 'Busy Rush', 'Shift Handoff', 'Other'];
  var ORDER_STATUSES = ['Open', 'Ordered', 'Received'];
  var TICKET_STATUSES = ['Open', 'In Progress', 'Resolved'];
  var TICKET_CATEGORIES = ['Scheduling', 'HR', 'Salary', 'Equipment', 'General'];
  var HIGH_VALUE_MIN = 30;
  var WEEKLY_CAP = 40;
  var STORE_HOURS = {
    'Thomasville Chevron': { start: '06:00', end: '06:00', hours: 24, label: '6 AM – 6 AM' },
    'Thomasville Outrun': { start: '05:00', end: '00:00', hours: 19, label: '5 AM – midnight' }
  };
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function parseISO(s) {
    var p = String(s || '').split('-');
    return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1);
  }
  function toISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(iso, n) { var d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); }
  function mondayOf(iso) {
    var d = parseISO(String(iso || '').slice(0, 10));
    var day = d.getDay();
    d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
    return toISO(d);
  }
  function weekDates(weekStart) {
    var start = mondayOf(weekStart), out = [], i;
    for (i = 0; i < 7; i++) out.push(addDays(start, i));
    return out;
  }
  function prettyDay(iso) {
    var d = parseISO(iso);
    return DOW[d.getDay()] + ' ' + MON[d.getMonth()] + ' ' + d.getDate();
  }
  function weekLabel(weekStart) {
    var days = weekDates(weekStart);
    var a = parseISO(days[0]), b = parseISO(days[6]);
    return DOW[a.getDay()] + ' ' + MON[a.getMonth()] + ' ' + a.getDate() + ' – ' + DOW[b.getDay()] + ' ' + MON[b.getMonth()] + ' ' + b.getDate();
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
  function fromMin(mins) {
    var m = ((mins % 1440) + 1440) % 1440;
    return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  }
  function fmtTime(t) {
    var m = typeof t === 'number' ? t : toMin(t);
    if (m == null) return String(t || '');
    m = ((m % 1440) + 1440) % 1440;
    var hh = Math.floor(m / 60), min = m % 60, ap = hh < 12 ? 'AM' : 'PM';
    var h12 = hh % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ':' + pad(min) + ' ' + ap;
  }
  function fmtHours(n) {
    return (Math.round(Number(n) * 10) / 10).toFixed(1);
  }
  function shiftHours(start, end) {
    var s = toMin(start), e = toMin(end);
    if (s == null || e == null || s === e) return 0;
    var d = e - s;
    if (d < 0) d += 1440;
    return d / 60;
  }
  function storeWindow(store) {
    var hours = STORE_HOURS[store] || STORE_HOURS['Thomasville Chevron'];
    var start = toMin(hours.start);
    var end = toMin(hours.end);
    if (end === 0) end = 1440;
    if (end <= start) end += 1440;
    return { start: start, end: end, hours: (end - start) / 60, label: hours.label, open: hours.start, close: hours.end };
  }
  function windowInterval(start, end, win) {
    var a = typeof start === 'number' ? start : toMin(start);
    var b = typeof end === 'number' ? end : toMin(end);
    if (a == null || b == null || !win) return null;
    if (b <= a) b += 1440;
    if (win.end > 1440 && b <= win.start) {
      a += 1440;
      b += 1440;
    }
    return { start: a, end: b };
  }
  function clipInterval(start, end, win) {
    var iv = windowInterval(start, end, win);
    if (!iv) return null;
    var s = Math.max(iv.start, win.start);
    var e = Math.min(iv.end, win.end);
    return e > s ? [s, e] : null;
  }
  function mergeIntervals(list) {
    var rows = (list || []).slice().sort(function (a, b) { return a[0] - b[0]; });
    var out = [], i, cur;
    for (i = 0; i < rows.length; i++) {
      if (!cur) { cur = rows[i].slice(); continue; }
      if (rows[i][0] <= cur[1]) cur[1] = Math.max(cur[1], rows[i][1]);
      else { out.push(cur); cur = rows[i].slice(); }
    }
    if (cur) out.push(cur);
    return out;
  }
  function coverageGaps(shifts, store, date) {
    var win = storeWindow(store);
    var covered = [];
    (shifts || []).forEach(function (s) {
      if (!s || s.store !== store || s.date !== date) return;
      var clipped = clipInterval(s.start, s.end, win);
      if (clipped) covered.push(clipped);
    });
    covered = mergeIntervals(covered);
    var gaps = [], cursor = win.start, i;
    for (i = 0; i < covered.length; i++) {
      if (covered[i][0] > cursor) gaps.push({ start: fromMin(cursor), end: fromMin(covered[i][0]), startMin: cursor, endMin: covered[i][0], hours: (covered[i][0] - cursor) / 60 });
      cursor = Math.max(cursor, covered[i][1]);
    }
    if (cursor < win.end) gaps.push({ start: fromMin(cursor), end: fromMin(win.end), startMin: cursor, endMin: win.end, hours: (win.end - cursor) / 60 });
    var filled = covered.reduce(function (sum, row) { return sum + (row[1] - row[0]); }, 0) / 60;
    return { window: win, covered: covered, gaps: gaps, filled: filled, unfilled: Math.max(0, win.hours - filled) };
  }
  function remainingGap(gap, start, end, win) {
    if (!gap) return null;
    var window = win || {
      start: gap.endMin > 1440 ? gap.endMin - 1440 : 0,
      end: gap.endMin > 1440 ? gap.endMin : Math.max(gap.endMin, 1440)
    };
    var iv = windowInterval(start, end, window);
    if (!iv) return gap;
    var a = iv.start, b = iv.end;
    var leftover = [];
    if (a > gap.startMin) leftover.push({ start: gap.start, end: fromMin(Math.min(a, gap.endMin)), hours: (Math.min(a, gap.endMin) - gap.startMin) / 60 });
    if (b < gap.endMin) leftover.push({ start: fromMin(Math.max(b, gap.startMin)), end: gap.end, hours: (gap.endMin - Math.max(b, gap.startMin)) / 60 });
    leftover = leftover.filter(function (row) { return row.hours > 0; });
    return leftover;
  }
  function personKey(shift) {
    return String((shift && (shift.email || shift.name)) || '').trim().toLowerCase();
  }
  function matchesPerson(shift, person) {
    if (!shift || !person) return false;
    if (person.email && shift.email && String(shift.email).toLowerCase() === String(person.email).toLowerCase()) return true;
    return String(shift.name || '').trim().toLowerCase() === String(person.name || '').trim().toLowerCase();
  }
  function employeeWeekHours(shifts, person, weekStart, exceptId) {
    var days = weekDates(weekStart);
    return (shifts || []).reduce(function (sum, s) {
      if (exceptId && s.id === exceptId) return sum;
      if (days.indexOf(s.date) < 0) return sum;
      if (!matchesPerson(s, person)) return sum;
      return sum + shiftHours(s.start, s.end);
    }, 0);
  }
  var SUPPORT_DEFAULT_DAYS = [1, 4, 6];
  function weekdayOf(iso) {
    return parseISO(iso).getDay();
  }
  function isSupportDefaultDay(iso) {
    return SUPPORT_DEFAULT_DAYS.indexOf(weekdayOf(iso)) >= 0;
  }
  function supportDayCap(iso) {
    return weekdayOf(iso) === 4 ? 6 : 4;
  }
  function isSupportRole(person) {
    var role = String((person && (person.role || person.title)) || '').toLowerCase();
    return role === 'support' || role.indexOf('support') >= 0 || role.indexOf('stocking') >= 0 || role.indexOf('maintenance') >= 0 || role.indexOf('utility') >= 0;
  }
  function supportSplitPlan(iso) {
    var thursday = weekdayOf(iso) === 4;
    var hoursEach = thursday ? 3 : 2;
    return {
      date: iso,
      hoursEach: hoursEach,
      totalHours: hoursEach * 2,
      outrun: { store: 'Thomasville Outrun', start: '20:30', end: thursday ? '23:30' : '22:30' },
      chevron: { store: 'Thomasville Chevron', start: thursday ? '23:30' : '22:30', end: thursday ? '02:30' : '00:30' }
    };
  }
  function supportDayHours(shifts, person, date, exceptSplitId) {
    return (shifts || []).reduce(function (sum, s) {
      if (!s || s.date !== date) return sum;
      if (exceptSplitId && s.splitId === exceptSplitId) return sum;
      if (!matchesPerson(s, person)) return sum;
      return sum + shiftHours(s.start, s.end);
    }, 0);
  }
  function supportDayCheck(shifts, person, date, extraHours, exceptSplitId) {
    var cap = supportDayCap(date);
    var current = supportDayHours(shifts, person, date, exceptSplitId);
    var next = current + (Number(extraHours) || 0);
    var warnings = [];
    if (!isSupportDefaultDay(date)) {
      warnings.push('Store Support default days are Monday, Thursday, and Saturday. Extra days are allowed up to ' + cap + ' hours.');
    }
    if (next > cap + 1e-9) {
      return {
        ok: false,
        cap: cap,
        current: current,
        next: next,
        error: person.name + ' is capped at ' + cap + ' Store Support hours on ' + prettyDay(date) + '. Thursday is the only day allowed up to 6 hours.',
        warnings: warnings
      };
    }
    return { ok: true, cap: cap, current: current, next: next, warnings: warnings };
  }
  function supportLinkedLabel(shift) {
    if (!shift || !shift.splitId) return '';
    return 'Linked split shift · Outrun then Chevron · one shift total';
  }
  function storeWeekHours(shifts, store, weekStart) {
    var days = weekDates(weekStart);
    return (shifts || []).reduce(function (sum, s) {
      if (s.store !== store || days.indexOf(s.date) < 0) return sum;
      return sum + shiftHours(s.start, s.end);
    }, 0);
  }
  function storeWeekCap(store) {
    return storeWindow(store).hours * 7;
  }
  function datesBetween(from, to) {
    var out = [], d = from, g = 0;
    if (!from || !to || from > to) return from ? [from] : [];
    while (d <= to && g < 31) { out.push(d); d = addDays(d, 1); g++; }
    return out;
  }
  function laneShifts(shifts) {
    var rows = (shifts || []).slice().sort(function (a, b) {
      var as = toMin(a.start) || 0, bs = toMin(b.start) || 0;
      return as - bs;
    });
    var lanes = [];
    rows.forEach(function (shift) {
      var placed = false, i;
      for (i = 0; i < lanes.length; i++) {
        if (!lanes[i].some(function (other) { return overlaps(shift, other); })) {
          lanes[i].push(shift);
          placed = true;
          break;
        }
      }
      if (!placed) lanes.push([shift]);
    });
    return lanes;
  }
  function overlaps(a, b) {
    if (!a || !b || a.store !== b.store || a.date !== b.date) return false;
    var win = storeWindow(a.store);
    var ai = windowInterval(a.start, a.end, win);
    var bi = windowInterval(b.start, b.end, win);
    if (!ai || !bi) return false;
    return ai.start < bi.end && bi.start < ai.end;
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
  function overlappingShifts(shifts, candidate, exceptId) {
    return (shifts || []).filter(function (s) {
      if (!s || !candidate) return false;
      if (exceptId && s.id === exceptId) return false;
      if (candidate.id && s.id === candidate.id) return false;
      return overlaps(s, candidate);
    });
  }
  function overlapStaffCount(shifts, shift) {
    if (!shift) return 0;
    return 1 + overlappingShifts(shifts, shift, shift.id).length;
  }
  function ordinalLabel(n) {
    var num = Number(n) || 0;
    var v = num % 100;
    if (v >= 11 && v <= 13) return num + 'th';
    if (num % 10 === 1) return num + 'st';
    if (num % 10 === 2) return num + 'nd';
    if (num % 10 === 3) return num + 'rd';
    return num + 'th';
  }
  function overlapHeading(existingCount) {
    var next = (Number(existingCount) || 0) + 1;
    if (next <= 1) return 'Adding Another Employee to the Same Shift';
    return ordinalLabel(next) + ' Employee on Same Shift';
  }
  function overlapCallout(newName, clashes) {
    var list = clashes || [];
    var who = String(newName || '').trim() || 'another employee';
    var named = list.map(function (s) {
      return String(s.name || 'a coworker') + ' (' + fmtTime(s.start) + '–' + fmtTime(s.end) + ')';
    });
    var together = list.length <= 1 ? 'Both employees will be scheduled together.' : 'All ' + (list.length + 1) + ' employees will be scheduled together.';
    var already = named.length ? named.join(' and ') : 'someone already scheduled';
    return 'You are adding ' + who + ' to the same shift as ' + already + '. ' + together;
  }
  function overlapSubmitLabel(existingCount, editing) {
    if (editing) return 'Save Shift';
    var next = (Number(existingCount) || 0) + 1;
    if (next <= 1) return 'Assign Shift';
    return 'Confirm: Add ' + ordinalLabel(next) + ' Employee';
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

  var DEPOSIT_BILLS = [
    { id: '100', label: '$100', value: 100 },
    { id: '50', label: '$50', value: 50 },
    { id: '20', label: '$20', value: 20 },
    { id: '10', label: '$10', value: 10 },
    { id: '5', label: '$5', value: 5 },
    { id: '1', label: '$1', value: 1 }
  ];
  var DEPOSIT_STORE_META = {
    'Thomasville Chevron': {
      pos: 'Passport',
      note: 'Add each shift that was actually worked. The Chevron business day starts with the overnight shift from the night before.'
    },
    'Thomasville Outrun': {
      pos: 'Ruby',
      note: 'Add each shift that was actually worked. A shift that finishes at midnight still uses this business date.'
    }
  };
  var DOW_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function money(n) {
    var v = Math.round((Number(n) || 0) * 100) / 100;
    return v.toFixed(2);
  }
  function intCount(v) {
    var n = parseInt(v, 10);
    return isFinite(n) && n > 0 ? n : 0;
  }
  function weekdayName(iso) {
    return DOW_FULL[parseISO(iso).getDay()] || '';
  }
  function depositStoreMeta(store) {
    return DEPOSIT_STORE_META[store] || DEPOSIT_STORE_META['Thomasville Chevron'];
  }
  function shiftTimeLabel(shift) {
    var start = shift && shift.start ? fmtTime(shift.start) : '';
    var end = shift && shift.end ? fmtTime(shift.end) : '';
    if (start && end) return start + ' – ' + end;
    return start || end || 'Shift';
  }
  function blankDepositShift(shift) {
    shift = shift || {};
    return {
      id: shift.id || '',
      start: shift.start || '',
      end: shift.end || '',
      cashier: '',
      email: '',
      customName: '',
      counts: { '100': 0, '50': 0, '20': 0, '10': 0, '5': 0, '1': 0 },
      coins: 0,
      checkCount: 0,
      checkAmount: 0,
      bag: '',
      note: ''
    };
  }
  function blankDeposit(store, date) {
    return {
      id: store + '|' + date,
      store: store,
      date: date,
      shifts: [blankDepositShift({ id: 'shift-1' })],
      modisoft: '',
      carryover: '',
      alreadyDeposited: '',
      managerName: '',
      managerDate: '',
      verifierName: '',
      verifierDate: '',
      notes: '',
      savedAt: ''
    };
  }
  function shiftCashierName(shift) {
    return String((shift && (shift.customName || shift.cashier)) || '').trim();
  }
  function shiftFilled(shift) {
    if (!shift) return false;
    if (shiftCashierName(shift) || String(shift.bag || '').trim() || String(shift.note || '').trim()) return true;
    if (String(shift.start || '').trim() || String(shift.end || '').trim()) return true;
    if (Number(shift.coins) || Number(shift.checkCount) || Number(shift.checkAmount)) return true;
    return DEPOSIT_BILLS.some(function (bill) { return intCount(shift.counts && shift.counts[bill.id]); });
  }
  function billAmount(count, value) {
    return intCount(count) * Number(value || 0);
  }
  function shiftDepositTotals(shift) {
    var count = 0, amount = 0, bills = {};
    DEPOSIT_BILLS.forEach(function (bill) {
      var c = intCount(shift && shift.counts && shift.counts[bill.id]);
      var a = c * bill.value;
      bills[bill.id] = { count: c, amount: a };
      count += c;
      amount += a;
    });
    var coins = Math.round((Number(shift && shift.coins) || 0) * 100) / 100;
    var checkCount = intCount(shift && shift.checkCount);
    var checkAmount = Math.round((Number(shift && shift.checkAmount) || 0) * 100) / 100;
    count += checkCount;
    amount += coins + checkAmount;
    return { count: count, amount: Math.round(amount * 100) / 100, bills: bills, coins: coins, checkCount: checkCount, checkAmount: checkAmount };
  }
  function dayDepositTotals(record) {
    var shifts = (record && record.shifts) || [];
    var count = 0, amount = 0, coins = 0, checkCount = 0, checkAmount = 0;
    var bills = {};
    DEPOSIT_BILLS.forEach(function (bill) { bills[bill.id] = { count: 0, amount: 0 }; });
    shifts.forEach(function (shift) {
      if (!shiftFilled(shift)) return;
      var tot = shiftDepositTotals(shift);
      count += tot.count;
      amount += tot.amount;
      coins += tot.coins;
      checkCount += tot.checkCount;
      checkAmount += tot.checkAmount;
      DEPOSIT_BILLS.forEach(function (bill) {
        bills[bill.id].count += tot.bills[bill.id].count;
        bills[bill.id].amount += tot.bills[bill.id].amount;
      });
    });
    amount = Math.round(amount * 100) / 100;
    var modisoft = record && record.modisoft !== '' && record.modisoft != null ? Number(record.modisoft) : null;
    var carryover = Number(record && record.carryover) || 0;
    var already = Number(record && record.alreadyDeposited) || 0;
    var variance = modisoft == null || !isFinite(modisoft) ? null : Math.round((amount - modisoft) * 100) / 100;
    var bank = Math.round((amount - already + carryover) * 100) / 100;
    var signed = !!(record && String(record.managerName || '').trim() && String(record.managerDate || '').trim());
    return {
      count: count,
      amount: amount,
      bills: bills,
      coins: Math.round(coins * 100) / 100,
      checkCount: checkCount,
      checkAmount: Math.round(checkAmount * 100) / 100,
      variance: variance,
      bank: bank,
      signed: signed
    };
  }
  function findDeposit(list, store, date) {
    return (list || []).filter(function (row) { return row && row.store === store && row.date === date; })[0] || null;
  }
  function depositHistory(list, store) {
    return (list || []).filter(function (row) { return row && (!store || row.store === store); }).slice().sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
  }

  var API = {
    STORES: STORES,
    OVERLAP_REASONS: OVERLAP_REASONS,
    ORDER_STATUSES: ORDER_STATUSES,
    TICKET_STATUSES: TICKET_STATUSES,
    TICKET_CATEGORIES: TICKET_CATEGORIES,
    HIGH_VALUE_MIN: HIGH_VALUE_MIN,
    WEEKLY_CAP: WEEKLY_CAP,
    STORE_HOURS: STORE_HOURS,
    toMin: toMin,
    fromMin: fromMin,
    fmtTime: fmtTime,
    fmtHours: fmtHours,
    shiftHours: shiftHours,
    mondayOf: mondayOf,
    addDays: addDays,
    weekDates: weekDates,
    weekLabel: weekLabel,
    prettyDay: prettyDay,
    storeWindow: storeWindow,
    windowInterval: windowInterval,
    clipInterval: clipInterval,
    coverageGaps: coverageGaps,
    remainingGap: remainingGap,
    employeeWeekHours: employeeWeekHours,
    SUPPORT_DEFAULT_DAYS: SUPPORT_DEFAULT_DAYS,
    weekdayOf: weekdayOf,
    isSupportDefaultDay: isSupportDefaultDay,
    supportDayCap: supportDayCap,
    isSupportRole: isSupportRole,
    supportSplitPlan: supportSplitPlan,
    supportDayHours: supportDayHours,
    supportDayCheck: supportDayCheck,
    supportLinkedLabel: supportLinkedLabel,
    storeWeekHours: storeWeekHours,
    storeWeekCap: storeWeekCap,
    datesBetween: datesBetween,
    laneShifts: laneShifts,
    matchesPerson: matchesPerson,
    personKey: personKey,
    overlaps: overlaps,
    overlapPairs: overlapPairs,
    dayOverlapCount: dayOverlapCount,
    overlappingShifts: overlappingShifts,
    overlapStaffCount: overlapStaffCount,
    ordinalLabel: ordinalLabel,
    overlapHeading: overlapHeading,
    overlapCallout: overlapCallout,
    overlapSubmitLabel: overlapSubmitLabel,
    canEditSpecialTask: canEditSpecialTask,
    lockTasksOnAssign: lockTasksOnAssign,
    saleQualifies: saleQualifies,
    validateSale: validateSale,
    scorecardRow: scorecardRow,
    nextOrderStatus: nextOrderStatus,
    canOpenManager: canOpenManager,
    DEPOSIT_BILLS: DEPOSIT_BILLS,
    DEPOSIT_STORE_META: DEPOSIT_STORE_META,
    money: money,
    weekdayName: weekdayName,
    depositStoreMeta: depositStoreMeta,
    shiftTimeLabel: shiftTimeLabel,
    blankDeposit: blankDeposit,
    blankDepositShift: blankDepositShift,
    shiftCashierName: shiftCashierName,
    shiftFilled: shiftFilled,
    billAmount: billAmount,
    shiftDepositTotals: shiftDepositTotals,
    dayDepositTotals: dayDepositTotals,
    findDeposit: findDeposit,
    depositHistory: depositHistory
  };
  root.VARSA_OPS_RULES = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

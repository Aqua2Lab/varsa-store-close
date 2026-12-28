/* Shared text, time, and merge rules for the store audit. No network and no DOM. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AuditFormat = api;
})(typeof self !== 'undefined' ? self : this, function () {
  var WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  function ctParts(date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    var parts = {};
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short'
    }).formatToParts(d).forEach(function (p) {
      if (p.type !== 'literal') parts[p.type] = p.value;
    });
    var hour = parts.hour === '24' ? '00' : parts.hour;
    var weekdayName = parts.weekday;
    return {
      year: parts.year,
      month: parts.month,
      day: parts.day,
      hour: hour,
      minute: parts.minute,
      weekdayName: weekdayName,
      weekday: WEEKDAYS[weekdayName],
      date: parts.year + '-' + parts.month + '-' + parts.day,
      minutes: parseInt(hour, 10) * 60 + parseInt(parts.minute, 10)
    };
  }

  function formatTime(iso) {
    if (!iso) return '';
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      hour: 'numeric',
      minute: '2-digit'
    }).format(new Date(iso));
  }

  function auditTimes(audit) {
    var start = formatTime(audit && audit.startedAt);
    var end = formatTime(audit && audit.finishedAt);
    if (start && end) return 'Started ' + start + ' · Finished ' + end;
    if (end) return 'Finished ' + end;
    if (start) return 'Started ' + start;
    return '';
  }

  function formatDay(input) {
    var d = input instanceof Date ? input : new Date(input);
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
      d = new Date(input + 'T16:00:00Z');
    }
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      weekday: 'long',
      month: 'short',
      day: 'numeric'
    }).format(d);
  }

  function formatShort(input) {
    var d = typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)
      ? new Date(input + 'T16:00:00Z')
      : new Date(input);
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    }).format(d);
  }

  function greeting(date) {
    var hour = ctParts(date || new Date()).minutes / 60;
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  function storeByName(checklist, name) {
    return (checklist.stores || []).filter(function (s) { return s.name === name; })[0] || null;
  }

  function visibleItems(checklist, storeName, weekday) {
    var out = [];
    (checklist.sections || []).forEach(function (section) {
      var items = section.items.filter(function (item) {
        if (item.stores && item.stores.indexOf(storeName) === -1) return false;
        if (item.days && item.days.indexOf(weekday) === -1) return false;
        return true;
      });
      items.forEach(function (item, i) {
        out.push({
          id: item.id,
          prompt: item.prompt,
          detail: item.detail || '',
          kind: item.kind || 'check',
          photo: item.photo || '',
          locator: item.locator || '',
          locatorOptional: !!item.locatorOptional,
          cashier: item.cashier || '',
          sectionId: section.id,
          sectionTitle: section.title,
          sectionNumber: section.number || 0,
          sectionDetail: section.detail || '',
          sectionIndex: i + 1,
          sectionCount: items.length
        });
      });
    });
    return out;
  }

  function sectionHeading(item) {
    if (!item) return '';
    return item.sectionNumber ? (item.sectionNumber + '. ' + item.sectionTitle) : item.sectionTitle;
  }

  function locatorCount(store, kind) {
    if (!store) return kind === 'door' ? 12 : 8;
    if (kind === 'door') return store.coolerDoors || 12;
    return store.pumps || 8;
  }

  function numbers(n) {
    var out = [];
    for (var i = 1; i <= n; i++) out.push(i);
    return out;
  }

  function onTimeState(finishedIso, auditDate, deadline) {
    if (!finishedIso) {
      var now = ctParts(new Date());
      if (now.date > auditDate) return 'late';
      if (now.date < auditDate) return 'due';
      return now.minutes <= hhmmToMinutes(deadline) ? 'due' : 'late';
    }
    var fin = ctParts(finishedIso);
    if (fin.date !== auditDate) return fin.date > auditDate ? 'late' : 'on_time';
    return fin.minutes <= hhmmToMinutes(deadline) ? 'on_time' : 'late';
  }

  function hhmmToMinutes(hhmm) {
    var bits = String(hhmm || '00:00').split(':');
    return parseInt(bits[0], 10) * 60 + parseInt(bits[1] || '0', 10);
  }

  function onTimeText(state, deadlineLabel) {
    if (state === 'on_time') return 'On time (by ' + deadlineLabel + ')';
    if (state === 'late') return 'Late (due ' + deadlineLabel + ')';
    return 'Due ' + deadlineLabel;
  }

  function itemWaitText(numbers) {
    var nums = [];
    (numbers || []).forEach(function (n) {
      n = Number(n);
      if (!n || nums.indexOf(n) !== -1) return;
      nums.push(n);
    });
    nums.sort(function (a, b) { return a - b; });
    if (!nums.length) return '';
    var groups = [];
    var start = nums[0];
    var prev = nums[0];
    var i;
    for (i = 1; i <= nums.length; i++) {
      if (nums[i] === prev + 1) { prev = nums[i]; continue; }
      groups.push({ text: start === prev ? String(start) : (start + '\u2013' + prev), count: prev - start + 1 });
      start = nums[i];
      prev = nums[i];
    }
    var shown = [];
    var covered = 0;
    for (i = 0; i < groups.length && shown.length < 3; i++) {
      shown.push(groups[i].text);
      covered += groups[i].count;
    }
    var extra = nums.length - covered;
    var body = shown.join(', ');
    if (extra > 0) body += '\u2026 +' + extra + ' more';
    return (nums.length === 1 ? 'Item ' : 'Items ') + body + ' waiting';
  }

  function chipText(st, where) {
    if (!st || !st.configured) return { text: 'Not connected yet', tone: 'wait' };
    var named = itemWaitText(st.itemNumbers);
    if (named && st.pending) return { text: named, tone: 'wait' };
    if (!st.online) {
      return { text: st.pending ? 'Saved on phone' : 'Offline', tone: 'wait' };
    }
    if (st.pending) return { text: 'Saved on phone, ' + st.pending + ' waiting', tone: 'wait' };
    if (where === 'summary') return { text: 'All saved', tone: 'ok' };
    return { text: 'Saved', tone: 'ok' };
  }

  function saveGate(st) {
    st = st || {};
    var n = st.pending || 0;
    var busy = n > 0 || !!st.syncing;
    var phrase = itemWaitText(st.itemNumbers);
    var details = n ? '<button type="button" class="back-link" data-act="see-queue">See details</button>' : '';
    if (!st.configured || !st.online || st.failed) {
      return {
        ready: false,
        html: '<div class="save-gate" data-gate="retry"><p>Not saved yet. Check your connection and tap Retry</p>' +
          details + '<button type="button" class="btn navy" data-act="retry-save">Retry</button></div>'
      };
    }
    if (busy) {
      return {
        ready: false,
        html: '<div class="save-gate" data-gate="wait"><div class="spin" role="status" aria-label="Saving"></div><div><p>' +
          esc(phrase || ('Please wait, saving\u2026 (' + (n || 1) + ' left)')) + '</p>' + details + '</div></div>'
      };
    }
    return { ready: true, html: '' };
  }

  function queueLines(queue, numberFor) {
    return (queue || []).map(function (entry) {
      var n = numberFor ? numberFor(entry) : 0;
      var title = entry.prompt || '';
      var stateLabel = entry.failed ? 'failed' : (entry.active && entry.kind === 'photo' ? 'uploading photo' : (entry.active ? 'saving' : 'waiting'));
      var head = n ? ('Item ' + n + (title ? ' \u00b7 ' + title : '')) : (title || 'This save');
      return { id: entry.id || '', text: head + ' \u2014 ' + stateLabel, failed: !!entry.failed };
    });
  }

  function queueSheet(lines) {
    var rows = (lines || []).map(function (line) {
      return '<div class="queue-row' + (line.failed ? ' failed' : '') + '"><span>' + esc(line.text) + (line.failed ? ', ' : '') + '</span>' +
        (line.failed ? '<button type="button" data-act="retry-queue" data-id="' + esc(line.id) + '">Retry</button>' : '') + '</div>';
    }).join('');
    if (!rows) rows = '<p class="muted">All saved</p>';
    return '<div class="who-back" data-act="close-queue"></div><div class="who-sheet queue-sheet" role="dialog" aria-label="Saving"><h2>Saving</h2>' +
      rows + '<button type="button" class="btn outline" data-act="close-queue">Close</button></div>';
  }

  function offlineBanner(st) {
    if (!st || !st.configured || st.online) return '';
    var n = st.pending || 0;
    if (!n) return 'Offline · answers stay on this phone and upload when the signal is back';
    return 'Offline · ' + n + (n === 1 ? ' answer' : ' answers') + ' waiting to upload, will sync automatically';
  }

  function resultLabel(result) {
    if (result === 'ok') return 'OK';
    if (result === 'not_ok') return 'Not OK';
    if (result === 'fixed') return 'Fixed';
    if (result === 'photo') return 'Photo';
    return '';
  }

  function isIssue(answer) {
    if (!answer) return false;
    return answer.result === 'not_ok' || answer.result === 'fixed' || answer.tempFlag === true;
  }

  function countsOf(items, answersById) {
    var ok = 0, issues = 0, fixed = 0, answered = 0;
    items.forEach(function (item) {
      var a = answersById[item.id];
      if (!a || !a.result) return;
      if (item.kind === 'temp') {
        if (a.tempF === '' || a.tempF == null) return;
        answered++;
        if (a.tempFlag) issues++;
        else ok++;
        return;
      }
      if (item.kind === 'photo') {
        answered++;
        ok++;
        return;
      }
      answered++;
      if (a.result === 'fixed') fixed++;
      else if (a.result === 'not_ok') issues++;
      else ok++;
    });
    return { ok: ok, issues: issues, fixed: fixed, answered: answered, total: items.length };
  }

  function issueLines(items, answersById) {
    var out = [];
    items.forEach(function (item) {
      var a = answersById[item.id];
      if (!a) return;
      var flagged = item.kind === 'temp' && a.tempFlag;
      if (a.result !== 'not_ok' && a.result !== 'fixed' && !flagged) return;
      out.push({
        itemId: item.id,
        section: sectionHeading(item),
        prompt: item.prompt,
        result: flagged && a.result !== 'fixed' ? 'not_ok' : a.result,
        note: a.note || '',
        pumps: a.pumps || [],
        doors: a.doors || [],
        tempF: a.tempF,
        photo1: a.photo1 || '',
        photo2: a.photo2 || '',
        responsible: a.responsible || ''
      });
    });
    out.sort(function (a, b) {
      if (a.result === b.result) return 0;
      return a.result === 'not_ok' ? -1 : 1;
    });
    return out;
  }

  function detailBits(issue) {
    var bits = [];
    if (issue.pumps && issue.pumps.length) bits.push('Pump ' + issue.pumps.join(', '));
    if (issue.doors && issue.doors.length) bits.push('Door ' + issue.doors.join(', '));
    if (issue.tempF != null && issue.tempF !== '') bits.push(issue.tempF + '°F');
    if (issue.note) bits.push(issue.note);
    if (issue.responsible) bits.push(responsibleLabel(issue.responsible));
    return bits.join(' · ');
  }

  var SCORE_GREEN = '#48a36e';
  var SCORE_AMBER = '#e0a33a';
  var SCORE_NAVY = '#1f3a5f';
  var SCORE_GRAY = '#718096';

  function itemWeight(checklist, itemId) {
    var list = (checklist && checklist.critical) || [];
    return list.indexOf(itemId) === -1 ? 1 : 3;
  }

  function pointsLostLabel(cost, critical) {
    var label = cost === 0.5 ? '−½' : cost === 1.5 ? '−1½' : '−' + cost;
    if (critical) label += ' (critical)';
    return label;
  }

  function scoreBand(score) {
    if (score == null || isNaN(score)) return null;
    if (score >= 90) return { name: 'Great', color: SCORE_GREEN };
    if (score >= 75) return { name: 'Needs attention', color: SCORE_AMBER };
    return { name: 'Poor', color: SCORE_NAVY };
  }

  function scoreAudit(checklist, items, answersById, audit) {
    var earned = 0;
    var possible = 0;
    var lost = [];
    (items || []).forEach(function (item) {
      var answer = answersById[item.id];
      if (!answer || !answer.result) return;
      var weight = itemWeight(checklist, item.id);
      var got = weight;
      if (answer.result === 'not_ok') got = 0;
      else if (answer.result === 'fixed') got = weight / 2;
      earned += got;
      possible += weight;
      if (got < weight) {
        lost.push({
          id: item.id,
          prompt: item.prompt || item.id,
          section: sectionHeading(item),
          result: answer.result,
          cost: weight - got,
          critical: weight === 3
        });
      }
    });
    var score = possible ? Math.round((earned / possible) * 100) : null;
    var finished = audit && (audit.finishedAt || audit.status === 'complete');
    return {
      score: score,
      earned: earned,
      possible: possible,
      lost: lost,
      late: false,
      soFar: !finished,
      band: scoreBand(score)
    };
  }

  function approvalBand(score) {
    if (score == null || isNaN(score)) return null;
    if (score >= 90) return { name: 'Great', color: '#48a36e' };
    if (score >= 75) return { name: 'Needs attention', color: '#e0a33a' };
    return { name: 'Poor', color: '#718096' };
  }

  function approvalScore(checklist, items, decisionsById) {
    var approvedWeight = 0;
    var possible = 0;
    var approved = 0;
    var notApproved = [];
    (items || []).forEach(function (item) {
      var weight = itemWeight(checklist, item.id);
      possible += weight;
      var decision = decisionsById[item.id];
      if (!decision || !decision.decision) return;
      if (decision.decision === 'approved') {
        approvedWeight += weight;
        approved += 1;
      } else if (decision.decision === 'not_approved') {
        notApproved.push({
          id: item.id,
          prompt: item.prompt || item.id,
          section: sectionHeading(item),
          reasons: decision.reasons || [],
          details: decision.details || '',
          photo: decision.photo || '',
          jonathanPhoto: item.photo1 || decision.jonathanPhoto || '',
          weight: weight
        });
      }
    });
    var score = possible ? Math.round((approvedWeight / possible) * 100) : null;
    return {
      score: score,
      approved: approved,
      notApprovedCount: notApproved.length,
      approvedWeight: approvedWeight,
      possible: possible,
      notApproved: notApproved,
      band: approvalBand(score)
    };
  }

  function sameResult(jonathan, manager) {
    var left = jonathan === 'photo' ? 'ok' : jonathan;
    var right = manager === 'photo' ? 'ok' : manager;
    if (!left || !right) return 'skip';
    if (left === right) return 'match';
    if (left === 'fixed' && right === 'ok') return 'match';
    if (left === 'not_ok' && right === 'fixed') return 'match';
    if ((left === 'ok' || left === 'fixed') && right === 'not_ok') return 'missed';
    if (left === 'not_ok' && right === 'ok') return 'false';
    if (left === 'ok' && right === 'fixed') return 'missed';
    return 'match';
  }

  function accuracyScore(checklist, pairs) {
    var penalty = 0;
    var max = 0;
    var mismatches = [];
    (pairs || []).forEach(function (pair) {
      var kind = sameResult(pair.jonathan, pair.manager);
      if (kind === 'skip') return;
      var weight = itemWeight(checklist, pair.itemId);
      max += weight * 2;
      var cost = kind === 'missed' ? weight * 2 : kind === 'false' ? weight / 2 : 0;
      penalty += cost;
      if (kind !== 'match') {
        mismatches.push({
          itemId: pair.itemId,
          prompt: pair.prompt || pair.itemId,
          section: pair.section || '',
          jonathan: pair.jonathan,
          manager: pair.manager,
          kind: kind,
          cost: cost,
          critical: weight === 3,
          jonathanPhoto: pair.jonathanPhoto || '',
          managerPhoto: pair.managerPhoto || '',
          jonathanNote: pair.jonathanNote || '',
          managerNote: pair.managerNote || ''
        });
      }
    });
    var score = max ? Math.max(0, Math.round(100 * (1 - penalty / max))) : null;
    return { score: score, penalty: penalty, max: max, mismatches: mismatches, band: scoreBand(score) };
  }

  // Calendar day in America/Chicago. A bare yyyy-mm-dd is already that day.
  // A timestamp is the Chicago calendar day of that instant, so Sunday 9:06 PM
  // (Monday 03:06 UTC) stays Sunday and does not land on Saturday or Monday.
  function chicagoDay(input) {
    if (input instanceof Date) return ctParts(input).date;
    var text = String(input == null ? '' : input).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return ctParts(text).date;
    var dated = text.match(/^(\d{4}-\d{2}-\d{2})/);
    return dated ? dated[1] : '';
  }

  function shiftDate(isoDate, days) {
    var day = chicagoDay(isoDate);
    if (!day) return '';
    var d = new Date(day + 'T18:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function recentDates(end, count) {
    var out = [];
    var n = count || 7;
    var start = chicagoDay(end);
    if (!start) return out;
    for (var i = n - 1; i >= 0; i--) out.push(shiftDate(start, -i));
    return out;
  }

  function weekdayShort(isoDate) {
    var day = chicagoDay(isoDate);
    if (!day) return '';
    return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short' }).format(new Date(day + 'T18:00:00Z')).slice(0, 2);
  }

  function cashierLabel(name) {
    var text = String(name || '').replace(/\s+/g, ' ').trim();
    return text || 'Not recorded';
  }

  function cashiersFor(checklist, storeName, recent) {
    var store = storeByName(checklist, storeName);
    var names = (store && store.cashiers) || [];
    var out = [];
    var seen = {};
    function add(name) {
      var text = String(name || '').replace(/\s+/g, ' ').trim();
      var key = text.toLowerCase();
      if (!text || seen[key]) return;
      seen[key] = true;
      out.push(text);
    }
    names.forEach(add);
    (recent || []).forEach(add);
    return out;
  }

  function auditFinished(audit) {
    if (!audit) return false;
    var status = String(audit.status || '');
    return status === 'complete' || status === 'finished' || !!audit.finishedAt;
  }

  function approvalFinished(approval) {
    if (!approval) return false;
    var status = String(approval.status || '');
    return status === 'complete' || status === 'finished' || !!approval.finishedAt;
  }

  function scoresVisible(audit, approval) {
    return auditFinished(audit) && approvalFinished(approval);
  }

  function averageScore(values) {
    var nums = [];
    (values || []).forEach(function (value) {
      if (value == null || value === '' || isNaN(Number(value))) return;
      nums.push(Number(value));
    });
    if (!nums.length) return null;
    return Math.round(nums.reduce(function (sum, n) { return sum + n; }, 0) / nums.length);
  }

  function onTimePercent(rows) {
    var list = rows || [];
    if (!list.length) return null;
    var on = 0;
    list.forEach(function (row) {
      if (row && (row.onTime === 'On time' || row.onTime === true)) on += 1;
    });
    return Math.round(on / list.length * 100);
  }

  function mostMissed(rows, limit) {
    var map = {};
    (rows || []).forEach(function (row) {
      var id = row.itemId || row.id;
      if (!id) return;
      if (!map[id]) map[id] = { itemId: id, prompt: row.prompt || id, points: 0, notApproved: 0 };
      if (row.prompt) map[id].prompt = row.prompt;
      map[id].points += Number(row.points) || 0;
      map[id].notApproved += Number(row.notApproved) || 0;
    });
    var list = Object.keys(map).map(function (id) { return map[id]; });
    list.sort(function (a, b) {
      if (b.notApproved !== a.notApproved) return b.notApproved - a.notApproved;
      if (b.points !== a.points) return b.points - a.points;
      return a.prompt < b.prompt ? -1 : 1;
    });
    return list.filter(function (row) { return row.points > 0 || row.notApproved > 0; }).slice(0, limit || 5);
  }

  function monthDates(ym) {
    var parts = String(ym || '').split('-');
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    if (!year || !month) return [];
    var count = new Date(Date.UTC(year, month, 0)).getUTCDate();
    var out = [];
    for (var day = 1; day <= count; day++) out.push(ym + '-' + ('0' + day).slice(-2));
    return out;
  }

  function recentMonths(ym, count) {
    var parts = String(ym || '').split('-');
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var n = count || 6;
    var out = [];
    for (var i = n - 1; i >= 0; i--) {
      var dt = new Date(Date.UTC(year, month - 1 - i, 1));
      out.push(dt.toISOString().slice(0, 7));
    }
    return out;
  }

  function monthShort(ym) {
    var parts = String(ym || '').split('-');
    if (parts.length < 2) return '';
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short' }).format(new Date(parts[0] + '-' + parts[1] + '-02T12:00:00Z'));
  }

  function resolvedStoreScore(checklist, audit, answers) {
    var items = (answers || []).map(function (row) {
      return { id: row.itemId || row.id, prompt: row.prompt || row.itemId || row.id };
    });
    var map = {};
    (answers || []).forEach(function (row) {
      map[row.itemId || row.id] = row;
    });
    var scored = items.length ? scoreAudit(checklist, items, map, audit || {}) : null;
    if (audit && audit.score !== '' && audit.score != null && !isNaN(Number(audit.score))) {
      var stored = Number(audit.score);
      return { score: stored, band: approvalBand(stored), lost: scored ? scored.lost : [], late: scored ? scored.late : false, fromSheet: true };
    }
    if (!scored) return { score: null, band: null, lost: [], late: false, fromSheet: false };
    return { score: scored.score, band: approvalBand(scored.score), lost: scored.lost, late: scored.late, fromSheet: false };
  }

  function resolvedApprovalScore(checklist, approval, items, decisionsById) {
    if (approval && approval.score !== '' && approval.score != null && !isNaN(Number(approval.score))) {
      var stored = Number(approval.score);
      return { score: stored, band: approvalBand(stored), fromSheet: true };
    }
    var scored = approvalScore(checklist, items, decisionsById || {});
    return { score: scored.score, band: scored.band, notApproved: scored.notApproved, fromSheet: false };
  }

  function taggedItems(checklist, role) {
    var out = [];
    (checklist.sections || []).forEach(function (section) {
      (section.items || []).forEach(function (item) {
        if (item.cashier === role || item.cashier === 'both') out.push(item);
      });
    });
    return out;
  }

  function cashierPeople(audit) {
    var map = {};
    function add(name, role) {
      var text = String(name || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      if (!map[text]) map[text] = { name: text, roles: [] };
      if (map[text].roles.indexOf(role) === -1) map[text].roles.push(role);
    }
    add(audit && audit.cashier, 'prev');
    add(audit && audit.openingCashier, 'opening');
    return Object.keys(map).map(function (key) { return map[key]; });
  }

  function scoreCashierItems(checklist, items, answersById, decisionsById) {
    var earned = 0;
    var possible = 0;
    var lost = [];
    var ok = 0;
    var fixed = 0;
    var notOk = 0;
    (items || []).forEach(function (item) {
      var answer = answersById[item.id];
      if (!answer || !answer.result) return;
      var weight = itemWeight(checklist, item.id);
      var decision = decisionsById && decisionsById[item.id];
      var notApproved = !!(decision && decision.decision === 'not_approved');
      var got = weight;
      var effective = answer.result === 'not_ok' ? 'not_ok' : answer.result === 'fixed' ? 'fixed' : 'ok';
      if (notApproved || answer.result === 'not_ok') {
        got = 0;
        effective = 'not_ok';
      } else if (answer.result === 'fixed') {
        got = weight / 2;
      }
      earned += got;
      possible += weight;
      if (effective === 'not_ok') notOk += 1;
      else if (effective === 'fixed') fixed += 1;
      else ok += 1;
      if (got < weight) {
        lost.push({
          id: item.id,
          prompt: answer.prompt || item.prompt || item.id,
          result: effective,
          jonathan: answer.result,
          cost: weight - got,
          critical: weight === 3,
          note: answer.note || '',
          photo1: answer.photo1 || '',
          notApproved: notApproved,
          reasons: notApproved ? (decision.reasons || '') : '',
          details: notApproved ? (decision.details || '') : '',
          managerPhoto: notApproved ? (decision.managerPhoto || decision.photo || '') : '',
          responsible: answer.responsible || ''
        });
      }
    });
    var score = possible ? Math.round((earned / possible) * 100) : null;
    return {
      score: score,
      band: approvalBand(score),
      earned: earned,
      possible: possible,
      lost: lost,
      ok: ok,
      fixed: fixed,
      notOk: notOk
    };
  }

  function itemById(checklist, id) {
    var found = null;
    (checklist.sections || []).forEach(function (section) {
      (section.items || []).forEach(function (item) {
        if (item.id === id) found = item;
      });
    });
    return found;
  }

  function normalizeResponsible(value) {
    var text = String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!text) return '';
    if (text === 'prev' || text === 'previous') return 'prev';
    if (text === 'current' || text === 'opening') return 'current';
    if (text === 'both') return 'both';
    if (text === 'support' || text === 'support staff') return 'support';
    if (text === 'none') return 'none';
    return '';
  }

  function isResponsible(value) {
    return !!normalizeResponsible(value);
  }

  function defaultResponsible(item) {
    if (item && (item.cashier === 'opening' || item.cashier === 'current')) return 'current';
    if (item && item.cashier === 'both') return 'both';
    return 'prev';
  }

  function responsibleValue(checklist, answer) {
    var saved = normalizeResponsible(answer && answer.responsible);
    if (saved) return saved;
    var item = itemById(checklist, answer && (answer.itemId || answer.id));
    if (!item && answer && answer.cashier) item = { cashier: answer.cashier };
    return defaultResponsible(item);
  }

  function responsibleLabel(value) {
    var key = normalizeResponsible(value);
    if (key === 'current') return 'Current';
    if (key === 'both') return 'Both';
    if (key === 'support') return 'Support Staff';
    if (key === 'none') return 'None';
    return 'Previous';
  }

  function scoreAuditCashiers(checklist, audit, answers, decisions) {
    var decided = {};
    (decisions || []).forEach(function (row) { decided[row.itemId] = row; });
    var buckets = {};
    function bucket(name) {
      var text = String(name || '').replace(/\s+/g, ' ').trim();
      if (!text) return null;
      if (!buckets[text]) buckets[text] = { name: text, items: [], answers: {}, seen: {} };
      return buckets[text];
    }
    (answers || []).forEach(function (answer) {
      if (!answer || !answer.result) return;
      var id = answer.itemId || answer.id;
      var item = itemById(checklist, id) || { id: id, prompt: answer.prompt || id };
      var role = responsibleValue(checklist, answer);
      answer.responsible = role;
      var names = [];
      if (role === 'prev' || role === 'both') names.push(audit && audit.cashier);
      if (role === 'current' || role === 'both') names.push(audit && audit.openingCashier);
      var used = {};
      names.forEach(function (raw) {
        var key = String(raw || '').replace(/\s+/g, ' ').trim();
        if (!key || used[key]) return;
        used[key] = true;
        var person = bucket(key);
        if (!person || person.seen[id]) return;
        person.seen[id] = true;
        person.items.push(item);
        person.answers[id] = answer;
      });
    });
    (cashierPeople(audit) || []).forEach(function (person) { bucket(person.name); });
    return Object.keys(buckets).map(function (key) {
      var person = buckets[key];
      var scored = scoreCashierItems(checklist, person.items, person.answers, decided);
      scored.name = person.name;
      scored.store = audit.store;
      scored.date = audit.date;
      scored.auditId = audit.id;
      var roles = [];
      if (person.name === String(audit.cashier || '').replace(/\s+/g, ' ').trim()) roles.push('prev');
      if (person.name === String(audit.openingCashier || '').replace(/\s+/g, ' ').trim()) roles.push('current');
      scored.roles = roles;
      return scored;
    });
  }

  function cashierShareText(shift, monthAverage) {
    var band = shift.band || approvalBand(shift.score);
    var lines = [
      'Varsa Group – Cashier Shift Score',
      shift.name || '',
      shift.store || '',
      formatDay(shift.date),
      '',
      'Score: ' + (shift.score == null ? '–' : shift.score) + '/100 – ' + (band ? band.name : ''),
      (shift.ok || 0) + ' OK · ' + (shift.fixed || 0) + ' Fixed · ' + (shift.notOk || 0) + ' Not OK'
    ];
    if (shift.lost && shift.lost.length) {
      lines.push('', 'Points lost');
      shift.lost.forEach(function (row) {
        lines.push('• ' + (row.prompt || row.id) + ' — ' + pointsLostLabel(row.cost, row.critical));
      });
    }
    if (monthAverage != null && monthAverage !== '') lines.push('', 'Month average: ' + monthAverage);
    lines.push('', 'Thank you for your work. – Varsa Group');
    return lines.join('\n');
  }

  function summaryText(audit, counts, issues, score) {
    var when = auditTimes(audit);
    var scoreLine = 'Score';
    if (score && score.soFar) scoreLine += ' so far';
    scoreLine += ': ' + (score && score.score != null ? score.score : '–') + '/100 – ' + (score && score.band ? score.band.name : '');
    var lines = [
      '*' + audit.store + '*',
      formatDay(audit.date),
      'Cashier on previous shift: ' + cashierLabel(audit.cashier),
      'Current cashier: ' + cashierLabel(audit.openingCashier),
      '',
      scoreLine,
      (counts.ok || 0) + ' OK · ' + (counts.fixed || 0) + ' Fixed · ' + (counts.issues || 0) + ' Not OK',
      when
    ];
    var notOk = (issues || []).filter(function (issue) { return issue.result === 'not_ok'; });
    var fixed = (issues || []).filter(function (issue) { return issue.result === 'fixed'; });
    if (notOk.length) {
      lines.push('', '*Not OK*');
      notOk.forEach(function (issue) {
        var extra = detailBits(issue);
        lines.push('• ' + issue.prompt + (extra ? ': ' + extra : ''));
      });
    }
    if (fixed.length) {
      lines.push('', '*Fixed*');
      fixed.forEach(function (issue) {
        var extra = detailBits(issue);
        lines.push('• ' + issue.prompt + (extra ? ': ' + extra : ''));
      });
    }
    return lines.join('\n');
  }

  function meetingText(dateLabel, storeBlocks) {
    var lines = ['*Varsa Group · 2 PM audit review*', dateLabel, ''];
    storeBlocks.forEach(function (block) {
      lines.push('*' + block.store + '*');
      lines.push(block.statusLine);
      if (block.countsLine) lines.push(block.countsLine);
      (block.issues || []).forEach(function (issue) {
        var extra = detailBits(issue);
        var review = issue.review ? ' — Review: ' + issue.review : '';
        lines.push('• ' + issue.prompt + ' (' + resultLabel(issue.result) + ')' + (extra ? ' — ' + extra : '') + review);
      });
      lines.push('');
    });
    return lines.join('\n').replace(/\n+$/, '');
  }

  function mergeAnswer(existing, incoming) {
    existing = existing || {};
    var stale = !!(existing.updatedAt && incoming.updatedAt && existing.updatedAt > incoming.updatedAt);
    var next = {};
    Object.keys(existing).forEach(function (k) { next[k] = existing[k]; });
    if (!stale) {
      ['auditId', 'itemId', 'store', 'date', 'section', 'prompt', 'result', 'note', 'pumps', 'doors', 'tempF', 'tempFlag', 'timeIn', 'timeOut', 'sourceAuditId', 'sourceItemId', 'responsible', 'updatedAt'].forEach(function (k) {
        if (incoming[k] !== undefined) next[k] = incoming[k];
      });
    }
    if (incoming.photo1) next.photo1 = incoming.photo1;
    if (incoming.photo2) next.photo2 = incoming.photo2;
    next.auditId = next.auditId || incoming.auditId || existing.auditId;
    next.itemId = next.itemId || incoming.itemId || existing.itemId;
    return next;
  }

  function mergeAudit(existing, incoming) {
    if (existing && existing.updatedAt && incoming.updatedAt && existing.updatedAt > incoming.updatedAt) return existing;
    var next = {};
    Object.keys(existing || {}).forEach(function (k) { next[k] = existing[k]; });
    Object.keys(incoming || {}).forEach(function (k) { next[k] = incoming[k]; });
    return next;
  }

  function mergeReview(existing, incoming) {
    if (existing && existing.updatedAt && incoming.updatedAt && existing.updatedAt > incoming.updatedAt) return existing;
    var next = {};
    Object.keys(existing || {}).forEach(function (k) { next[k] = existing[k]; });
    Object.keys(incoming || {}).forEach(function (k) { next[k] = incoming[k]; });
    return next;
  }

  function answerKey(auditId, itemId) {
    return auditId + '|' + itemId;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function itemKey(item) {
    if (!item) return '';
    var id = item.itemId != null && String(item.itemId) !== '' ? item.itemId : item.id;
    id = id == null ? '' : String(id);
    if (!id || id === 'undefined') return '';
    return id;
  }

  function decisionSaved(item, decisions) {
    var id = itemKey(item);
    if (!id || !decisions) return false;
    var row = decisions[id];
    if (!row || String(row.itemId || '') !== id) return false;
    if (row.decision !== 'approved' && row.decision !== 'not_approved') return false;
    if (row.queued === false) return false;
    return true;
  }

  function approvalProgress(items, decisions) {
    var list = items || [];
    var open = -1;
    var decided = 0;
    list.forEach(function (item, index) {
      if (decisionSaved(item, decisions)) decided += 1;
      else if (open < 0) open = index;
    });
    return {
      total: list.length,
      decided: decided,
      openIndex: open,
      complete: list.length > 0 && decided === list.length
    };
  }

  function driveFileId(url) {
    var text = String(url || '');
    if (!text || text.indexOf('data:') === 0) return '';
    var file = text.match(/\/file\/d\/([^/?#]+)/) || text.match(/\/d\/([^/?#]+)/);
    if (file) return file[1];
    var query = text.match(/[?&]id=([^&#]+)/);
    if (!query) return '';
    try { return decodeURIComponent(query[1]); } catch (e) { return query[1]; }
  }

  function driveThumb(url) {
    var id = driveFileId(url);
    if (!id) return '';
    return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w1200';
  }

  function driveFallback(url) {
    var id = driveFileId(url);
    if (!id) return '';
    return 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(id);
  }

  function photoView(url) {
    var original = String(url || '');
    if (!original) return null;
    if (original.indexOf('data:') === 0) return { src: original, fallback: '', original: original };
    var src = driveThumb(original);
    if (!src) return { src: original, fallback: '', original: original };
    return { src: src, fallback: driveFallback(original), original: original };
  }

  function photoMarkup(url, alt) {
    var view = photoView(url);
    if (!view) return '';
    return '<figure class="shot">' +
      '<button type="button" class="shot-btn" data-act="zoom" data-src="' + esc(view.original) + '">' +
      '<img alt="' + esc(alt || 'Photo') + '" src="' + esc(view.src) + '"' +
      (view.fallback ? ' data-fallback="' + esc(view.fallback) + '"' : '') + '></button>' +
      '<a class="shot-open" href="' + esc(view.original) + '" target="_blank" rel="noopener">Open photo</a></figure>';
  }

  function photoSet(urls, alt) {
    var html = '';
    (urls || []).forEach(function (url) {
      if (url) html += photoMarkup(url, alt);
    });
    return html;
  }

  function zoomMarkup(url) {
    var view = photoView(url);
    if (!view) return '';
    return '<button type="button" class="zoom" data-act="close-zoom" aria-label="Close photo">' +
      '<img alt="Photo" src="' + esc(view.src) + '"' +
      (view.fallback ? ' data-fallback="' + esc(view.fallback) + '"' : '') + '></button>';
  }

  function isConfiguredUrl(url) {
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url || '');
  }

  function tempFlag(value, min, max) {
    if (value === '' || value == null || isNaN(Number(value))) return false;
    var n = Number(value);
    return n < min || n > max;
  }

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function pinEntry(digits, key) {
    var text = String(digits || '');
    if (key === 'del') return { digits: text.slice(0, -1), submit: false };
    if (key === 'ok') return { digits: text, submit: /^\d{4,6}$/.test(text) };
    if (/^[0-9]$/.test(String(key || '')) && text.length < 6) text += String(key);
    return { digits: text, submit: false };
  }

  function easyPin(pin) {
    var text = String(pin || '');
    if (!/^\d{4,6}$/.test(text)) return false;
    if (/^(\d)\1+$/.test(text)) return true;
    var up = true;
    var down = true;
    var i;
    for (i = 1; i < text.length; i++) {
      var diff = Number(text.charAt(i)) - Number(text.charAt(i - 1));
      if (diff !== 1) up = false;
      if (diff !== -1) down = false;
    }
    if (up || down) return true;
    if (text.length % 2 === 0) {
      var half = text.length / 2;
      if (text.slice(0, half) === text.slice(half)) return true;
    }
    return false;
  }

  function pinProblem(pin, previous) {
    var text = String(pin || '');
    if (!/^\d{4,6}$/.test(text)) return 'Use 4 to 6 digits.';
    if (previous && text === String(previous)) return 'Choose a different PIN from the one you use now.';
    if (easyPin(text)) return 'Choose a PIN that isn\'t easy to guess.';
    return '';
  }

  function pinPad(digits, backspace) {
    var text = String(digits || '');
    var dots = '';
    var i;
    for (i = 0; i < 6; i++) dots += '<div class="dot' + (i < text.length ? ' f' : '') + '"></div>';
    var keys = '';
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function (n) {
      keys += '<button class="key" type="button" data-key="' + n + '">' + n + '</button>';
    });
    keys += '<button class="key go' + (text.length >= 4 ? '' : ' off') + '" type="button" data-key="ok" aria-label="Continue">Go</button>';
    keys += '<button class="key" type="button" data-key="0">0</button>';
    keys += '<button class="key ghost" type="button" data-key="del" aria-label="Delete">' + (backspace || '') + '</button>';
    return { dots: dots, keys: keys };
  }

  return {
    ctParts: ctParts,
    formatTime: formatTime,
    auditTimes: auditTimes,
    formatDay: formatDay,
    formatShort: formatShort,
    greeting: greeting,
    storeByName: storeByName,
    visibleItems: visibleItems,
    sectionHeading: sectionHeading,
    locatorCount: locatorCount,
    numbers: numbers,
    onTimeState: onTimeState,
    onTimeText: onTimeText,
    chipText: chipText,
    itemWaitText: itemWaitText,
    saveGate: saveGate,
    queueLines: queueLines,
    queueSheet: queueSheet,
    offlineBanner: offlineBanner,
    resultLabel: resultLabel,
    isIssue: isIssue,
    countsOf: countsOf,
    issueLines: issueLines,
    detailBits: detailBits,
    itemWeight: itemWeight,
    pointsLostLabel: pointsLostLabel,
    scoreBand: scoreBand,
    scoreAudit: scoreAudit,
    sameResult: sameResult,
    accuracyScore: accuracyScore,
    approvalBand: approvalBand,
    approvalScore: approvalScore,
    chicagoDay: chicagoDay,
    shiftDate: shiftDate,
    recentDates: recentDates,
    weekdayShort: weekdayShort,
    cashierLabel: cashierLabel,
    cashiersFor: cashiersFor,
    auditFinished: auditFinished,
    approvalFinished: approvalFinished,
    scoresVisible: scoresVisible,
    averageScore: averageScore,
    onTimePercent: onTimePercent,
    mostMissed: mostMissed,
    monthDates: monthDates,
    recentMonths: recentMonths,
    monthShort: monthShort,
    resolvedStoreScore: resolvedStoreScore,
    resolvedApprovalScore: resolvedApprovalScore,
    taggedItems: taggedItems,
    cashierPeople: cashierPeople,
    scoreCashierItems: scoreCashierItems,
    scoreAuditCashiers: scoreAuditCashiers,
    itemById: itemById,
    defaultResponsible: defaultResponsible,
    normalizeResponsible: normalizeResponsible,
    isResponsible: isResponsible,
    responsibleValue: responsibleValue,
    responsibleLabel: responsibleLabel,
    cashierShareText: cashierShareText,
    SCORE_GREEN: SCORE_GREEN,
    SCORE_AMBER: SCORE_AMBER,
    SCORE_NAVY: SCORE_NAVY,
    SCORE_GRAY: SCORE_GRAY,
    summaryText: summaryText,
    meetingText: meetingText,
    mergeAnswer: mergeAnswer,
    mergeAudit: mergeAudit,
    mergeReview: mergeReview,
    answerKey: answerKey,
    esc: esc,
    itemKey: itemKey,
    decisionSaved: decisionSaved,
    approvalProgress: approvalProgress,
    driveFileId: driveFileId,
    driveThumb: driveThumb,
    driveFallback: driveFallback,
    photoView: photoView,
    photoMarkup: photoMarkup,
    photoSet: photoSet,
    zoomMarkup: zoomMarkup,
    isConfiguredUrl: isConfiguredUrl,
    tempFlag: tempFlag,
    uid: uid,
    pinEntry: pinEntry,
    easyPin: easyPin,
    pinProblem: pinProblem,
    pinPad: pinPad
  };
});

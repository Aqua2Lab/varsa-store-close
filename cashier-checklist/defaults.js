/* Daily cashier checklist defaults for Thomasville Chevron and Thomasville Outrun.
   Used when live Portal_Ops checklists.start and checklists.end are empty. */
(function (root) {
  'use strict';

  var DEFAULTS = [
    { id: 'till-300', section: 'Start of shift', title: 'Count and verify the $300 register till and change', hint: 'If the drawer is not exactly $300, tell the manager before you start.' },
    { id: 'pumps-paper', section: 'Start of shift', title: 'Check fuel pumps, the forecourt, and pump receipt paper', hint: 'Note any pump that is down, and load receipt paper if a pump is empty.' },
    { id: 'lot-trash', section: 'Start of shift', title: 'Walk the lot and entrance, and empty trash if it is full', hint: 'Pick up litter around the pumps, doors, and parking spots.' },
    { id: 'restrooms', section: 'Start of shift', title: 'Check restrooms: clean, stocked, and working', hint: 'Look at soap, towels, tissue, and the toilet. Clean or restock what is missing.' },
    { id: 'coolers', section: 'During the shift', title: 'Stock and face the coolers', hint: 'Pull drinks forward so the cooler looks full and labels face out.' },
    { id: 'coffee-fountain', section: 'During the shift', title: 'Check the coffee and fountain area', hint: 'Refill cups, lids, ice, and coffee supplies. Wipe spills as you go.' },
    { id: 'counters-clean', section: 'During the shift', title: 'Wipe counters and keep the store clean', hint: 'Keep the register counter, floors, and restrooms in shape through the shift.' },
    { id: 'safe-drops', section: 'During the shift', title: 'Log safe drops when cash is over the $300 till', hint: 'Drop extra cash to the safe and keep the drop receipt.' },
    { id: 'high-value', section: 'During the shift', title: 'Log high-value sales of $30 or more', hint: 'Write down the amount, receipt number, and register time.' },
    { id: 'till-close', section: 'End of shift', title: 'Close the till and complete the safe drop', hint: 'Leave $300 in the drawer. Band the rest with the paperwork and put it in the safe.' },
    { id: 'restock-close', section: 'End of shift', title: 'Restock bags, cups, coolers, and coffee supplies', hint: 'Leave the next cashier ready to start.' },
    { id: 'handoff', section: 'End of shift', title: 'Sweep, mop, and hand off keys, scratchers, and the $300 till', hint: 'Lock scratchers, pass the keys, and confirm the drawer is $300.' }
  ];

  function enabledItems(list) {
    return (list || []).filter(function (item) {
      return item && item.enabled !== false && String(item.title || '').trim();
    }).map(function (item) {
      return {
        id: String(item.id || item.title),
        section: item.section || 'Checklist',
        title: String(item.title).trim(),
        hint: item.hint || (item.photo ? 'Take a photo if your manager asked for one.' : ''),
        photo: !!item.photo
      };
    });
  }

  function assignedTasks(data, user) {
    var out = [];
    if (!user) return out;
    var email = String(user.email || '').trim().toLowerCase();
    var name = String(user.name || '').trim().toLowerCase();
    (data && data.shiftsLive || []).forEach(function (shift) {
      var shiftEmail = String(shift.email || '').trim().toLowerCase();
      var shiftName = String(shift.name || '').trim().toLowerCase();
      if (shiftEmail !== email && shiftName !== name) return;
      (shift.tasks || []).forEach(function (task) {
        if (!task || !String(task.title || '').trim()) return;
        out.push({
          id: 'task-' + (task.id || task.title),
          section: 'Assigned by manager',
          title: String(task.title).trim(),
          hint: task.photo ? 'Your manager asked for a photo with this task.' : 'This task was added for your shift.',
          photo: !!task.photo
        });
      });
    });
    return out;
  }

  function resolveItems(data, user) {
    var start = enabledItems(data && data.checklists && data.checklists.start);
    var end = enabledItems(data && data.checklists && data.checklists.end);
    var base = (!start.length && !end.length) ? DEFAULTS.slice() : start.concat(end);
    return base.concat(assignedTasks(data, user));
  }

  function progressKey(email, date) {
    return String(email || '').trim().toLowerCase() + '|cashier|' + String(date || '');
  }

  function doneCount(items, progress) {
    var map = (progress && progress.items) || {};
    return (items || []).filter(function (item) { return map[item.id] && map[item.id].done; }).length;
  }

  function currentIndex(items, progress) {
    var map = (progress && progress.items) || {};
    var i;
    for (i = 0; i < (items || []).length; i++) {
      if (!(map[items[i].id] && map[items[i].id].done)) return i;
    }
    return (items || []).length;
  }

  var API = {
    DEFAULTS: DEFAULTS,
    resolveItems: resolveItems,
    progressKey: progressKey,
    doneCount: doneCount,
    currentIndex: currentIndex
  };
  root.VARSA_CASHIER_CHECKLIST = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

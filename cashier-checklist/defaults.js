/* Daily cashier checklist defaults for Thomasville Chevron and Thomasville Outrun.
   Used when live Portal_Ops checklists.start and checklists.end are empty. */
(function (root) {
  'use strict';

  var SECTIONS = [
    { id: 'opening', title: 'Opening & $300 Register Till' },
    { id: 'forecourt', title: 'Forecourt, Fuel Pumps & Exterior' },
    { id: 'coolers', title: 'Coolers, Drink Wall & Beer Cave' },
    { id: 'coffee', title: 'Coffee, Fountain & Food Area' },
    { id: 'checkout', title: 'Checkout Counter, Tobacco & Front End' },
    { id: 'restrooms', title: 'Restrooms & Customer Areas' },
    { id: 'floors', title: 'Floors, Trash & Backroom' },
    { id: 'closing', title: 'Closing, Safe Drops & Shift Handoff' }
  ];

  var DEFAULTS = [
    { id: 'till-300', section: SECTIONS[0].title, title: 'Verify the $300 till with all change denominations', hint: 'Count bills and coins. If the drawer is not exactly $300, tell the manager before you start.', photo: 'optional' },
    { id: 'receipt-paper', section: SECTIONS[0].title, title: 'Check register receipt paper and load a spare roll', hint: 'Make sure the printer has paper and a backup roll is at the register.', photo: 'optional' },
    { id: 'pos-ready', section: SECTIONS[0].title, title: 'Confirm the scanner and POS are ready', hint: 'Scan a test item or confirm the register is signed on and the scanner beeps.', photo: 'optional' },

    { id: 'pump-islands', section: SECTIONS[1].title, title: 'Check pump islands and note any pump that is down', hint: 'Walk each island. Write down a pump number if it is down or out of paper.', photo: 'before-after' },
    { id: 'squeegees', section: SECTIONS[1].title, title: 'Restock windshield squeegees and paper towels', hint: 'Fill the buckets and towel holders at the pumps.', photo: 'before-after' },
    { id: 'outdoor-trash', section: SECTIONS[1].title, title: 'Empty outdoor trash cans', hint: 'Check cans at the pumps, entrance, and lot. Replace liners.', photo: 'before-after' },
    { id: 'entry-glass', section: SECTIONS[1].title, title: 'Clean entry glass and the sidewalk', hint: 'Wipe fingerprints off the doors and pick up litter at the entrance.', photo: 'before-after' },

    { id: 'cooler-restock', section: SECTIONS[2].title, title: 'Restock and front-face drinks in the coolers and drink wall', hint: 'Pull bottles forward so labels face out and empty spots are filled.', photo: 'before-after' },
    { id: 'cooler-temps', section: SECTIONS[2].title, title: 'Check cooler temperatures', hint: 'Coolers should hold about 33–40°F. Tell the manager if a cooler is warm.', photo: 'optional' },
    { id: 'cooler-glass', section: SECTIONS[2].title, title: 'Clean cooler glass and shelves', hint: 'Wipe spills and fingerprints so the doors and shelves look clean.', photo: 'before-after' },
    { id: 'beer-cave', section: SECTIONS[2].title, title: 'Restock and tidy the beer cave', hint: 'Face the beer, pick up cardboard, and keep the cave walkable.', photo: 'before-after' },
    { id: 'ice-box', section: SECTIONS[2].title, title: 'Ice box stocked with ice bags', hint: 'Open the ice box / ice merchandiser and confirm ice bags are stocked. Restock if it is empty or low.', photo: 'before-after' },

    { id: 'coffee', section: SECTIONS[3].title, title: 'Brew or check the coffee', hint: 'Make a fresh pot if the coffee is low, old, or empty.', photo: 'before-after' },
    { id: 'cups-lids', section: SECTIONS[3].title, title: 'Restock cups, lids, and condiments', hint: 'Fill cups, lids, stirrers, sugar, and creamer.', photo: 'before-after' },
    { id: 'fountain-wipe', section: SECTIONS[3].title, title: 'Wipe the fountain and food counters', hint: 'Clean drips, ice, and crumbs from the fountain and food area.', photo: 'before-after' },

    { id: 'wipe-counters', section: SECTIONS[4].title, title: 'Wipe the checkout counters', hint: 'Clean the register counter, lottery area, and customer ledge.', photo: 'before-after' },
    { id: 'bags-tobacco', section: SECTIONS[4].title, title: 'Stock bags, tobacco, and impulse items', hint: 'Fill bags at the register and face tobacco and impulse items.', photo: 'before-after' },
    { id: 'register-tidy', section: SECTIONS[4].title, title: 'Tidy the register area', hint: 'Put pens, bags, and supplies back where they belong.', photo: 'before-after' },

    { id: 'restroom-clean', section: SECTIONS[5].title, title: 'Clean toilets, sinks, and mirrors', hint: 'Wipe the toilet, sink, and mirror. Leave the restroom ready for customers.', photo: 'before-after' },
    { id: 'restroom-stock', section: SECTIONS[5].title, title: 'Stock soap, paper towels, and toilet paper', hint: 'Refill dispensers and keep a spare roll in the restroom.', photo: 'before-after' },
    { id: 'restroom-floor', section: SECTIONS[5].title, title: 'Mop the restroom floor and empty the trash', hint: 'Sweep or mop wet spots and replace the trash liner.', photo: 'before-after' },

    { id: 'sales-floor', section: SECTIONS[6].title, title: 'Sweep and mop the sales floor', hint: 'Sweep the aisles and mop spills so the floor is safe.', photo: 'before-after' },
    { id: 'indoor-trash', section: SECTIONS[6].title, title: 'Empty indoor trash', hint: 'Empty cans at the register, coffee area, and sales floor.', photo: 'before-after' },
    { id: 'backroom', section: SECTIONS[6].title, title: 'Tidy the backroom and deliveries', hint: 'Break down boxes, keep a walk path, and put deliveries away.', photo: 'before-after' },

    { id: 'safe-drops', section: SECTIONS[7].title, title: 'Log safe drops', hint: 'Drop extra cash to the safe and keep the drop receipt.', photo: 'optional' },
    { id: 'high-value', section: SECTIONS[7].title, title: 'Log high-value sales over $30', hint: 'Write down the amount, receipt number, and register time.', photo: 'optional' },
    { id: 'till-handoff', section: SECTIONS[7].title, title: 'Verify the $300 till for the next shift', hint: 'Leave exactly $300 in the drawer for the next cashier.', photo: 'optional' },
    { id: 'handoff-notes', section: SECTIONS[7].title, title: 'Complete shift handoff notes', hint: 'Tell the next cashier about pumps down, low stock, or anything left unfinished.', photo: 'optional' }
  ];

  function photoMode(item) {
    if (!item) return 'optional';
    if (item.photo === 'before-after' || item.photo === true) return 'before-after';
    if (item.photo === 'optional' || item.photo === false || item.photo == null) return item.photo === false ? 'optional' : (item.photo || 'optional');
    return 'optional';
  }

  function enabledItems(list) {
    return (list || []).filter(function (item) {
      return item && item.enabled !== false && String(item.title || '').trim();
    }).map(function (item) {
      var photo = item.photo === true || item.photo === 'before-after' ? 'before-after' : 'optional';
      return {
        id: String(item.id || item.title),
        section: item.section || 'Checklist',
        title: String(item.title).trim(),
        hint: item.hint || (photo === 'before-after' ? 'Take a Before photo, finish the task, then take an After photo.' : 'Add a photo or note if it helps the next cashier or manager.'),
        photo: photo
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
          hint: task.photo ? 'Your manager asked for Before and After photos with this task.' : 'This task was added for your shift.',
          photo: task.photo ? 'before-after' : 'optional'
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

  function sectionProgress(items, progress, currentItem) {
    var section = currentItem ? currentItem.section : ((items || [])[0] && items[0].section) || '';
    var inSection = (items || []).filter(function (item) { return item.section === section; });
    var map = (progress && progress.items) || {};
    var done = inSection.filter(function (item) { return map[item.id] && map[item.id].done; }).length;
    var names = [];
    (items || []).forEach(function (item) {
      if (names.indexOf(item.section) === -1) names.push(item.section);
    });
    return {
      section: section,
      sectionIndex: Math.max(0, names.indexOf(section)),
      sectionCount: names.length,
      done: done,
      total: inSection.length
    };
  }

  function photosReady(item, row) {
    if (!item || photoMode(item) !== 'before-after') return true;
    var photos = (row && row.photos) || {};
    return !!(photos.before && photos.after);
  }

  var API = {
    SECTIONS: SECTIONS,
    DEFAULTS: DEFAULTS,
    resolveItems: resolveItems,
    progressKey: progressKey,
    doneCount: doneCount,
    currentIndex: currentIndex,
    sectionProgress: sectionProgress,
    photosReady: photosReady,
    photoMode: photoMode
  };
  root.VARSA_CASHIER_CHECKLIST = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

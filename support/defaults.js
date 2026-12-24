/* Store Support & Stocking shift checklist.
   Walkthrough uses the owner section titles. PR #33 tasks that are not
   already covered stay in the matching section instead of being dropped. */
(function (root) {
  'use strict';

  var ROLE = 'support';
  var ROLE_LABEL = 'Store Support & Stocking';
  var STORES = ['Thomasville Chevron', 'Thomasville Outrun'];
  var DEFAULT_PUMP_COUNTS = {
    'Thomasville Chevron': 8,
    'Thomasville Outrun': 4
  };
  var PUMP_PARTS = [
    { id: 'nozzles', title: 'Nozzles' },
    { id: 'display', title: 'Display' },
    { id: 'body', title: 'Pump body' },
    { id: 'receipt', title: 'Receipt paper' },
    { id: 'towels', title: 'Paper towels' }
  ];
  var WEEKLY_DAYS = {
    washroom: 4,
    cooler: 1
  };

  function weekday(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 3) return -1;
    return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1).getDay();
  }
  function pumpCount(store, settings) {
    var map = (settings && settings.pumpCounts) || DEFAULT_PUMP_COUNTS;
    var n = Number(map[store] != null ? map[store] : DEFAULT_PUMP_COUNTS[store]);
    if (!isFinite(n) || n < 1) n = DEFAULT_PUMP_COUNTS[store] || 4;
    return Math.min(24, Math.round(n));
  }
  function task(id, title, extra) {
    extra = extra || {};
    return {
      id: id,
      title: title,
      photo: extra.photo || 'before-after',
      weekly: !!extra.weekly,
      weeklyDay: extra.weeklyDay,
      confirm: extra.confirm || '',
      confirmLabel: extra.confirmLabel || ''
    };
  }
  function pumpTasks(store, settings) {
    var n = pumpCount(store, settings), out = [], i, p;
    for (i = 1; i <= n; i++) {
      for (p = 0; p < PUMP_PARTS.length; p++) {
        out.push(task('pump-' + i + '-' + PUMP_PARTS[p].id, 'Pump ' + i + ' · ' + PUMP_PARTS[p].title));
      }
    }
    out.push(task('pump-washer', 'Refill windshield washer fluid / squeegee stations at every pump island and replace worn squeegees'));
    return out;
  }
  function sectionCatalog(store, settings) {
    return [
      {
        id: 'surroundings',
        title: 'Building surroundings and dumpster area',
        tasks: [
          task('surr-leaf', 'Leaf blower around the building, lot edges, and dumpster pad'),
          task('surr-pressure', 'Pressure washer on the dumpster pad, sidewalks, and stained concrete'),
          task('surr-weeds', 'Weed removal along curbs, fence lines, and the dumpster enclosure'),
          task('surr-litter', 'Pick up litter and debris across the parking lot, curbs, and storefront'),
          task('surr-entry', 'Sweep storefront sidewalk/entryway')
        ]
      },
      {
        id: 'pumps',
        title: 'Each pump, numbered 1 to N',
        tasks: pumpTasks(store, settings)
      },
      {
        id: 'windows',
        title: 'Inside and outside windows',
        tasks: [
          task('win-inside', 'Inside windows, including the glass entrance doors'),
          task('win-outside', 'Outside windows and storefront glass')
        ]
      },
      {
        id: 'trash',
        title: 'Trash cans',
        tasks: [
          task('trash-outdoor', 'Empty all outdoor trash cans and replace liners'),
          task('trash-indoor', 'Empty indoor trash bins and replace liners'),
          task('trash-wash', 'Pressure wash trash cans if needed')
        ]
      },
      {
        id: 'cooler-glass',
        title: 'Cooler glass and shelves',
        tasks: [
          task('cooler-glass', 'Clean cooler glass doors inside and out'),
          task('cooler-shelves', 'Clean cooler shelves; report broken shelves to the vendor and replace them')
        ]
      },
      {
        id: 'floors',
        title: 'Floor deep clean',
        tasks: [
          task('floor-clean', 'Deep clean the sales floor, spot-clean spills, and mop', {
            confirm: 'wetFloor',
            confirmLabel: 'Wet-floor sign is in place'
          })
        ]
      },
      {
        id: 'dusting',
        title: 'Counter and shelf dusting',
        tasks: [
          task('dust-counter', 'Dust and wipe the sales counter'),
          task('dust-shelves', 'Dust sales-floor shelves, then restock snacks, candy, bags, cups, lids, and straws')
        ]
      },
      {
        id: 'stock',
        title: 'Stock room and cooler room tidy',
        tasks: [
          task('stock-boxes', 'Break down and remove empty cardboard boxes and trash; sweep and organize stockroom aisles'),
          task('stock-forward', 'Pull stock forward on the shelves in the stock room and cooler room'),
          task('stock-fifo', 'Check in and put away vendor deliveries using FIFO (rotate older stock to the front)'),
          task('stock-cooler', 'Restock walk-in cooler / cold vault drinks and flag any low-stock or out-of-stock items')
        ]
      },
      {
        id: 'expired',
        title: 'Expired-items area labeled for vendor pickup',
        tasks: [
          task('expired-label', 'Keep the expired-items area labeled and ready for vendor pickup')
        ]
      },
      {
        id: 'washroom',
        title: 'Weekly washroom deep clean',
        weekly: true,
        weeklyDay: WEEKLY_DAYS.washroom,
        tasks: [
          task('wash-daily', 'Clean and sanitize restrooms (toilets, sinks, mirrors, floors) and restock toilet paper, paper towels, and soap'),
          task('wash-towels', 'Paper towel dispenser', { weekly: true, weeklyDay: WEEKLY_DAYS.washroom }),
          task('wash-dryer', 'Hand dryer', { weekly: true, weeklyDay: WEEKLY_DAYS.washroom }),
          task('wash-lights', 'Lights', { weekly: true, weeklyDay: WEEKLY_DAYS.washroom }),
          task('wash-block', 'Blockages', { weekly: true, weeklyDay: WEEKLY_DAYS.washroom })
        ]
      },
      {
        id: 'drinks',
        title: 'Fountain machine cleaning and coffee brewer cleaning',
        tasks: [
          task('fountain', 'Fountain machine: remove, soak, and sanitize all nozzles and diffusers; scrub drip tray, grates, ice chute, and backsplash; check syrup boxes (BIBs) and CO₂; restock cups, lids, and straws'),
          task('coffee', 'Coffee brewer: clean and sanitize airpots/carafes, brew baskets, and hot water spouts; wipe down counter and condiment bar; restock cups, lids, sleeves, stirrers, sugar, and creamers')
        ]
      },
      {
        id: 'cooler-weekly',
        title: 'Weekly cooler stocking and labeling',
        weekly: true,
        weeklyDay: WEEKLY_DAYS.cooler,
        tasks: [
          task('cooler-stock', 'Weekly cooler stocking', { weekly: true, weeklyDay: WEEKLY_DAYS.cooler }),
          task('cooler-label', 'Weekly cooler labeling', { weekly: true, weeklyDay: WEEKLY_DAYS.cooler })
        ]
      },
      {
        id: 'equipment',
        title: 'Equipment put away and serviced',
        tasks: [
          task('equip-away', 'Put away and service leaf blower, pressure washer, mop, and other equipment')
        ]
      }
    ];
  }
  function taskVisible(item, date) {
    if (!item || !item.weekly) return true;
    return weekday(date) === item.weeklyDay;
  }
  function sectionsFor(store, date, settings) {
    return sectionCatalog(store, settings).map(function (section) {
      return {
        id: section.id,
        title: section.title,
        weekly: !!section.weekly,
        weeklyDay: section.weeklyDay,
        tasks: section.tasks.filter(function (item) { return taskVisible(item, date); })
      };
    }).filter(function (section) { return section.tasks.length > 0; });
  }
  function allTasks(store, date, settings) {
    var out = [];
    sectionsFor(store || STORES[0], date || '', settings).forEach(function (section) {
      section.tasks.forEach(function (item) {
        out.push({
          id: item.id,
          title: item.title,
          section: section.title,
          photo: item.photo,
          weekly: !!item.weekly,
          confirm: item.confirm || '',
          confirmLabel: item.confirmLabel || ''
        });
      });
    });
    return out;
  }
  function emptyPhotos(store, date, settings) {
    var photos = {};
    allTasks(store, date, settings).forEach(function (item) {
      photos[item.id] = { before: [], after: [] };
    });
    return photos;
  }
  function blankDraft(user, store, date, settings) {
    var tasks = {}, notes = {}, times = {}, confirms = {};
    allTasks(store, date, settings).forEach(function (item) {
      tasks[item.id] = false;
      notes[item.id] = '';
      times[item.id] = '';
      if (item.confirm) confirms[item.confirm] = false;
    });
    return {
      store: store || STORES[0],
      date: date || '',
      email: user && user.email || '',
      name: user && user.name || '',
      tasks: tasks,
      notes: notes,
      times: times,
      confirms: confirms,
      photos: emptyPhotos(store, date, settings),
      shiftNotes: '',
      submitted: false
    };
  }
  function doneCount(draft, store, date, settings) {
    var n = 0;
    allTasks(store || (draft && draft.store), date || (draft && draft.date), settings).forEach(function (item) {
      if (draft && draft.tasks && draft.tasks[item.id]) n++;
    });
    return n;
  }
  function completionPct(done, total) {
    if (!total) return 0;
    return Math.round((Number(done) || 0) * 100 / total);
  }
  function photoList(photos, taskId, side) {
    var row = photos && photos[taskId];
    return (row && row[side]) || [];
  }
  function hasPhoto(draft, taskId, side) {
    return photoList(draft && draft.photos, taskId, side).length > 0;
  }
  function validateDraft(draft, settings) {
    var tasks = allTasks(draft && draft.store, draft && draft.date, settings);
    var missing = [];
    tasks.forEach(function (item) {
      if (!(draft.tasks && draft.tasks[item.id])) {
        missing.push(item.title + ' is still open.');
        return;
      }
      if (!hasPhoto(draft, item.id, 'before')) missing.push(item.title + ' needs a Before photo.');
      if (!hasPhoto(draft, item.id, 'after')) missing.push(item.title + ' needs an After photo.');
      if (item.confirm && !(draft.confirms && draft.confirms[item.confirm])) {
        missing.push(item.confirmLabel || 'Required confirmation is missing.');
      }
    });
    return { ok: missing.length === 0, missing: missing, total: tasks.length, done: doneCount(draft, draft.store, draft.date, settings) };
  }
  function metadataReport(draft, settings) {
    var tasks = allTasks(draft.store, draft.date, settings).map(function (item) {
      return {
        id: item.id,
        title: item.title,
        section: item.section,
        done: !!(draft.tasks && draft.tasks[item.id]),
        note: String((draft.notes && draft.notes[item.id]) || '').slice(0, 500),
        completedAt: (draft.times && draft.times[item.id]) || '',
        weekly: !!item.weekly,
        confirm: item.confirm || '',
        confirmed: item.confirm ? !!(draft.confirms && draft.confirms[item.confirm]) : false
      };
    });
    var photos = {};
    Object.keys(draft.photos || {}).forEach(function (taskId) {
      var row = draft.photos[taskId] || {};
      photos[taskId] = {
        before: (row.before || []).map(function (p) { return { id: p.id || '', name: p.name || '' }; }),
        after: (row.after || []).map(function (p) { return { id: p.id || '', name: p.name || '' }; })
      };
    });
    var done = tasks.filter(function (t) { return t.done; }).length;
    return {
      store: draft.store,
      date: draft.date,
      notes: String(draft.shiftNotes || draft.notes || '').slice(0, 2000),
      tasks: tasks,
      photos: photos,
      confirms: draft.confirms || {},
      done: done,
      total: tasks.length,
      pct: completionPct(done, tasks.length)
    };
  }
  function placeholderPhoto(label, fill) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200">' +
      '<rect width="320" height="200" fill="' + fill + '"/>' +
      '<text x="160" y="108" fill="#ffffff" font-size="28" font-family="Arial,sans-serif" text-anchor="middle">' + label + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function demoPhoto(id, label, fill) {
    return { id: id, name: id + '.jpg', dataUrl: placeholderPhoto(label, fill) };
  }
  function demoDraft(user, settings) {
    var store = 'Thomasville Chevron';
    var date = '2026-12-24';
    var draft = blankDraft(user || { email: 'rich.x0423@gmail.com', name: 'Calvin Rich' }, store, date, settings);
    var tasks = allTasks(store, date, settings);
    tasks.forEach(function (item, i) {
      if (i >= Math.max(0, tasks.length - 4)) return;
      draft.tasks[item.id] = true;
      draft.times[item.id] = '2026-12-24T21:' + String(10 + (i % 40)).padStart(2, '0');
      draft.photos[item.id] = {
        before: [demoPhoto('demo-' + item.id + '-before', 'BEFORE', '#8a5a2b')],
        after: [demoPhoto('demo-' + item.id + '-after', 'AFTER', '#0f766e')]
      };
    });
    if (draft.tasks['floor-clean']) draft.confirms.wetFloor = true;
    draft.notes['surr-weeds'] = 'Weeds remain behind the dumpster gate.';
    draft.shiftNotes = 'Washer fluid is low on island 2. One squeegee is cracked. Vanilla syrup BIB is out of stock.';
    return draft;
  }
  function demoReport(settings) {
    var draft = demoDraft(null, settings);
    var meta = metadataReport(draft, settings);
    return {
      id: 'demo-calvin-2026-12-24',
      store: draft.store,
      date: draft.date,
      email: draft.email,
      name: draft.name,
      role: ROLE_LABEL,
      done: meta.done,
      total: meta.total,
      pct: meta.pct,
      notes: draft.shiftNotes,
      tasks: meta.tasks,
      photos: draft.photos,
      confirms: draft.confirms,
      submittedAt: '2026-12-24T22:10'
    };
  }
  function demoRepairs() {
    return [
      {
        id: 'repair-demo-1',
        store: 'Thomasville Chevron',
        email: 'rich.x0423@gmail.com',
        name: 'Calvin Rich',
        text: 'Pump 3 display is dim and hard to read after dark.',
        photo: demoPhoto('demo-repair-1', 'REPAIR', '#1F2A44'),
        status: 'open',
        createdAt: '2026-12-24T21:40',
        updatedAt: '2026-12-24T21:40'
      },
      {
        id: 'repair-demo-2',
        store: 'Thomasville Outrun',
        email: 'rich.x0423@gmail.com',
        name: 'Calvin Rich',
        text: 'Cooler door closer sticks. Vendor notified.',
        photo: null,
        status: 'resolved',
        createdAt: '2026-12-21T21:10',
        updatedAt: '2026-12-22T09:00'
      }
    ];
  }

  var API = {
    ROLE: ROLE,
    ROLE_LABEL: ROLE_LABEL,
    STORES: STORES,
    DEFAULT_PUMP_COUNTS: DEFAULT_PUMP_COUNTS,
    PUMP_PARTS: PUMP_PARTS,
    WEEKLY_DAYS: WEEKLY_DAYS,
    weekday: weekday,
    pumpCount: pumpCount,
    sectionsFor: sectionsFor,
    allTasks: allTasks,
    emptyPhotos: emptyPhotos,
    blankDraft: blankDraft,
    doneCount: doneCount,
    completionPct: completionPct,
    photoList: photoList,
    hasPhoto: hasPhoto,
    validateDraft: validateDraft,
    metadataReport: metadataReport,
    placeholderPhoto: placeholderPhoto,
    demoDraft: demoDraft,
    demoReport: demoReport,
    demoRepairs: demoRepairs
  };
  root.VARSA_SUPPORT_DEFAULTS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

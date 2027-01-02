/* Store Support Daily Checklist for Calvin Rich.
   Every visit is done at OutRun and at Chevron, with a separate tick and
   Before/After photos for each store. */
(function (root) {
  'use strict';

  var ROLE = 'support';
  var ROLE_LABEL = 'Store Support & Stocking';
  var STORES = ['Thomasville Outrun', 'Thomasville Chevron'];
  var STORE_SHORT = {
    'Thomasville Outrun': 'OutRun',
    'Thomasville Chevron': 'Chevron'
  };
  var DEFAULT_PUMP_COUNTS = {
    'Thomasville Chevron': 8,
    'Thomasville Outrun': 4
  };
  var WEEKLY_SUGGESTIONS = [
    'Pressure wash pump islands, sidewalk and trash cans',
    'Take apart and deep clean the coffee brewer',
    'Deep clean floor edges, corners, under coolers and racks',
    'Wipe cooler shelves, report broken shelves to vendor',
    'Repairs with Varun from the Needs repair list'
  ];
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DAY_TASKS = {
    1: {
      id: 'day-monday',
      title: 'Dust counter and shelves; tidy stock room and cooler room; make sure the expired-items area is labeled for vendor pickup'
    },
    4: {
      id: 'day-thursday',
      title: 'Weekly cooler stocking and labeling so cashiers can restock overnight'
    },
    6: {
      id: 'day-saturday',
      title: 'Washroom deep clean (toilet, sink, mirror, paper towel dispenser, hand dryer, lights, clear blockages) and clean the fountain machine with soda cleaner'
    }
  };
  var EVERY_VISIT = [
    { id: 'punch-in', slot: 'First 5 min', title: 'Punch in on the fingerprint clock and take before photos' },
    { id: 'outside', slot: '0:05-0:35', title: 'Outside the building: leaf blower around building, parking lot and dumpster area; pick up trash; pull weeds' },
    { id: 'pumps', slot: '0:35-1:05', title: 'Every pump, starting at #1: clean nozzles, display and pump body; refill receipt paper and paper towels; empty trash cans by the pumps' },
    { id: 'glass', slot: '1:05-1:25', title: 'Glass: entrance doors and windows inside and out, and cooler glass' },
    { id: 'floor', slot: '1:45-1:55', title: 'Floor: mop high-traffic areas with the wet-floor sign out', confirm: 'wetFloor', confirmLabel: 'Wet-floor sign is out' },
    { id: 'punch-out', slot: 'Last 5 min', title: 'Put equipment away, add anything broken to the Needs repair list, take after photos, punch out' }
  ];
  var RULES = [
    'Never more than 4 hours on Monday or Saturday; Thursday can go up to 6 hours.',
    'Always put out the wet-floor sign when cleaning floors.',
    'Before and after photos in the app for every task.',
    'Optional off-day shifts are capped at 4 hours a day.'
  ];

  function weekday(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 3) return -1;
    return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1).getDay();
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoFromDate(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function weekStart(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 3) return '';
    var d = new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1);
    var day = d.getDay();
    var diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return isoFromDate(d);
  }
  function dayLabel(iso) {
    var n = weekday(iso);
    return n >= 0 ? DAY_SHORT[n] : '';
  }
  function dayName(iso) {
    var n = weekday(iso);
    return n >= 0 ? DAY_NAMES[n] : '';
  }
  function storeShort(store) {
    return STORE_SHORT[store] || store || '';
  }
  function pumpCount(store, settings) {
    var map = (settings && settings.pumpCounts) || DEFAULT_PUMP_COUNTS;
    var n = Number(map[store] != null ? map[store] : DEFAULT_PUMP_COUNTS[store]);
    if (!isFinite(n) || n < 1) n = DEFAULT_PUMP_COUNTS[store] || 4;
    return Math.min(24, Math.round(n));
  }
  function weeklyTaskFor(settings, date) {
    var week = weekStart(date);
    var map = (settings && settings.weeklyTasks) || {};
    var text = week && map[week] != null ? String(map[week]) : '';
    if (!text && settings && settings.weeklyTask) text = String(settings.weeklyTask);
    return text;
  }
  function scheduleFor(iso) {
    var day = weekday(iso);
    var thursday = day === 4;
    var scheduled = day === 1 || day === 4 || day === 6;
    if (!scheduled) {
      return {
        scheduled: false,
        hoursEach: 0,
        totalHours: 4,
        cap: 4,
        label: 'Optional off-day shift, capped at 4 hours.',
        outrun: { store: 'Thomasville Outrun', start: '', end: '', label: 'OutRun' },
        chevron: { store: 'Thomasville Chevron', start: '', end: '', label: 'Chevron' }
      };
    }
    return {
      scheduled: true,
      hoursEach: thursday ? 3 : 2,
      totalHours: thursday ? 6 : 4,
      cap: thursday ? 6 : 4,
      label: thursday
        ? 'Thu: OutRun 8:30-11:30 PM, then Chevron 11:45 PM-2:45 AM.'
        : 'Mon and Sat: OutRun 8:30-10:30 PM, then Chevron 10:45 PM-12:45 AM.',
      outrun: {
        store: 'Thomasville Outrun',
        start: '8:30 PM',
        end: thursday ? '11:30 PM' : '10:30 PM',
        label: thursday ? 'OutRun 8:30-11:30 PM' : 'OutRun 8:30-10:30 PM'
      },
      chevron: {
        store: 'Thomasville Chevron',
        start: thursday ? '11:45 PM' : '10:45 PM',
        end: thursday ? '2:45 AM' : '12:45 AM',
        label: thursday ? 'Chevron 11:45 PM-2:45 AM' : 'Chevron 10:45 PM-12:45 AM'
      }
    };
  }
  function task(id, title, extra) {
    extra = extra || {};
    return {
      id: id,
      title: title,
      slot: extra.slot || '',
      photo: extra.photo || 'before-after',
      weekly: !!extra.weekly,
      weeklyDay: extra.weeklyDay,
      confirm: extra.confirm || '',
      confirmLabel: extra.confirmLabel || '',
      section: extra.section || ''
    };
  }
  function dayTask(date) {
    return DAY_TASKS[weekday(date)] || null;
  }
  function visitTasks(date, weeklyAssigned) {
    var out = [];
    var day = dayTask(date);
    EVERY_VISIT.forEach(function (item) {
      if (item.id === 'floor' && day) {
        out.push(task(day.id, day.title, {
          slot: '1:25-1:45',
          weekly: true,
          weeklyDay: weekday(date),
          section: 'Day-specific task'
        }));
      }
      out.push(task(item.id, item.title, {
        slot: item.slot,
        confirm: item.confirm,
        confirmLabel: item.confirmLabel,
        section: 'Every visit'
      }));
    });
    if (weekday(date) === 4) {
      var assigned = String(weeklyAssigned || '').trim() || 'Weekly assigned task given by Varun';
      out.push(task('weekly-assigned', assigned, {
        slot: '2:00-3:00',
        weekly: true,
        weeklyDay: 4,
        section: 'Thursday prep for Friday'
      }));
    }
    return out;
  }
  function sectionsFor(store, date, settings) {
    var weeklyAssigned = weeklyTaskFor(settings, date);
    var visit = [];
    var day = [];
    var thursday = [];
    visitTasks(date, weeklyAssigned).forEach(function (item) {
      if (item.section === 'Day-specific task') day.push(item);
      else if (item.section === 'Thursday prep for Friday') thursday.push(item);
      else visit.push(item);
    });
    var sections = [
      { id: 'every-visit', title: 'Every visit, at each store (first 2 hours)', tasks: visit }
    ];
    if (day.length) {
      sections.push({
        id: 'day-specific',
        title: 'Day-specific task (20-minute slot)',
        weekly: true,
        weeklyDay: weekday(date),
        tasks: day
      });
    }
    if (thursday.length) {
      sections.push({
        id: 'thursday-prep',
        title: 'Thursday only, 3rd hour at each store (2:00-3:00), prep for Friday',
        weekly: true,
        weeklyDay: 4,
        tasks: thursday
      });
    }
    return sections;
  }
  function allTasks(store, date, settings) {
    var out = [];
    sectionsFor(store || STORES[0], date || '', settings).forEach(function (section) {
      section.tasks.forEach(function (item) {
        out.push({
          id: item.id,
          title: item.title,
          slot: item.slot,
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
  function emptyStoreState(store, date, settings) {
    var tasks = {}, notes = {}, times = {}, confirms = {}, photos = {};
    allTasks(store, date, settings).forEach(function (item) {
      tasks[item.id] = false;
      notes[item.id] = '';
      times[item.id] = '';
      photos[item.id] = { before: [], after: [] };
      if (item.confirm) confirms[item.confirm] = false;
    });
    return { store: store, tasks: tasks, notes: notes, times: times, confirms: confirms, photos: photos };
  }
  function emptyPhotos(store, date, settings) {
    return emptyStoreState(store, date, settings).photos;
  }
  function blankDraft(user, store, date, settings) {
    var stores = {};
    STORES.forEach(function (name) {
      stores[name] = emptyStoreState(name, date, settings);
    });
    var first = stores[store || STORES[0]] || stores[STORES[0]];
    return {
      store: store || STORES[0],
      date: date || '',
      email: user && user.email || '',
      name: user && user.name || '',
      weeklyTask: weeklyTaskFor(settings, date),
      stores: stores,
      tasks: first.tasks,
      notes: first.notes,
      times: first.times,
      confirms: first.confirms,
      photos: first.photos,
      shiftNotes: '',
      submitted: false
    };
  }
  function storeState(draft, store) {
    if (!draft) return emptyStoreState(store, '', null);
    if (draft.stores && draft.stores[store]) return draft.stores[store];
    if (draft.store === store || !store) {
      return {
        store: draft.store,
        tasks: draft.tasks || {},
        notes: draft.notes && typeof draft.notes === 'object' ? draft.notes : {},
        times: draft.times || {},
        confirms: draft.confirms || {},
        photos: draft.photos || {}
      };
    }
    return emptyStoreState(store, draft.date, null);
  }
  function doneCount(draft, store, date, settings) {
    var n = 0;
    var target = store || (draft && draft.store);
    var state = storeState(draft, target);
    allTasks(target, date || (draft && draft.date), settings).forEach(function (item) {
      if (state.tasks && state.tasks[item.id]) n++;
    });
    return n;
  }
  function dailyDoneCount(draft, date, settings) {
    var n = 0;
    STORES.forEach(function (store) {
      n += doneCount(draft, store, date, settings);
    });
    return n;
  }
  function dailyTotal(date, settings) {
    return allTasks(STORES[0], date, settings).length * STORES.length;
  }
  function completionPct(done, total) {
    if (!total) return 0;
    return Math.round((Number(done) || 0) * 100 / total);
  }
  function photoList(photos, taskId, side) {
    var row = photos && photos[taskId];
    return (row && row[side]) || [];
  }
  function hasPhoto(draft, taskId, side, store) {
    var photos = draft && draft.photos;
    if (store) photos = storeState(draft, store).photos;
    else if (draft && draft.stores && draft.store) photos = storeState(draft, draft.store).photos;
    return photoList(photos, taskId, side).length > 0;
  }
  function validateStore(draft, store, settings) {
    var date = draft && draft.date;
    var state = storeState(draft, store);
    var tasks = allTasks(store, date, settings);
    var missing = [];
    tasks.forEach(function (item) {
      var label = storeShort(store) + ': ' + item.title;
      if (!(state.tasks && state.tasks[item.id])) {
        missing.push(label + ' is still open.');
        return;
      }
      if (!photoList(state.photos, item.id, 'before').length) missing.push(label + ' needs a Before photo.');
      if (!photoList(state.photos, item.id, 'after').length) missing.push(label + ' needs an After photo.');
      if (item.confirm && !(state.confirms && state.confirms[item.confirm])) {
        missing.push(storeShort(store) + ': ' + (item.confirmLabel || 'Required confirmation is missing.'));
      }
    });
    return { ok: missing.length === 0, missing: missing, total: tasks.length, done: doneCount(draft, store, date, settings) };
  }
  function validateDraft(draft, settings) {
    if (draft && draft.stores) {
      var missing = [];
      var done = 0;
      var total = 0;
      STORES.forEach(function (store) {
        var check = validateStore(draft, store, settings);
        missing = missing.concat(check.missing);
        done += check.done;
        total += check.total;
      });
      return { ok: missing.length === 0, missing: missing, total: total, done: done };
    }
    return validateStore(draft, draft && draft.store, settings);
  }
  function metadataReport(draft, settings, store) {
    store = store || (draft && draft.store);
    var state = storeState(draft, store);
    var date = draft.date;
    var tasks = allTasks(store, date, settings).map(function (item) {
      return {
        id: item.id,
        title: item.title,
        slot: item.slot || '',
        section: item.section,
        done: !!(state.tasks && state.tasks[item.id]),
        note: String((state.notes && state.notes[item.id]) || '').slice(0, 500),
        completedAt: (state.times && state.times[item.id]) || '',
        weekly: !!item.weekly,
        confirm: item.confirm || '',
        confirmed: item.confirm ? !!(state.confirms && state.confirms[item.confirm]) : false
      };
    });
    var photos = {};
    Object.keys(state.photos || {}).forEach(function (taskId) {
      var row = state.photos[taskId] || {};
      photos[taskId] = {
        before: (row.before || []).map(function (p) { return { id: p.id || '', name: p.name || '' }; }),
        after: (row.after || []).map(function (p) { return { id: p.id || '', name: p.name || '' }; })
      };
    });
    var done = tasks.filter(function (t) { return t.done; }).length;
    return {
      store: store,
      date: date,
      notes: String(draft.shiftNotes || '').slice(0, 2000),
      weeklyTask: String(draft.weeklyTask || weeklyTaskFor(settings, date) || '').slice(0, 500),
      tasks: tasks,
      photos: photos,
      confirms: state.confirms || {},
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
  function demoSettings() {
    return {
      pumpCounts: Object.assign({}, DEFAULT_PUMP_COUNTS),
      weeklyTasks: {
        '2026-12-21': 'Deep clean floor edges, corners, under coolers and racks'
      }
    };
  }
  function demoDraft(user, settings) {
    settings = settings || demoSettings();
    var date = '2026-12-24';
    var draft = blankDraft(user || { email: 'rich.x0423@gmail.com', name: 'Calvin Rich' }, STORES[0], date, settings);
    STORES.forEach(function (store, s) {
      var state = draft.stores[store];
      var tasks = allTasks(store, date, settings);
      tasks.forEach(function (item, i) {
        if (i >= Math.max(0, tasks.length - 2)) return;
        state.tasks[item.id] = true;
        state.times[item.id] = '2026-12-24T' + (s ? '23:' : '21:') + String(10 + (i % 40)).padStart(2, '0');
        state.photos[item.id] = {
          before: [demoPhoto('demo-' + storeShort(store) + '-' + item.id + '-before', 'BEFORE', '#8a5a2b')],
          after: [demoPhoto('demo-' + storeShort(store) + '-' + item.id + '-after', 'AFTER', '#1f6b35')]
        };
        if (item.confirm) state.confirms[item.confirm] = true;
      });
    });
    draft.shiftNotes = 'Pump 3 display is dim at Chevron. Cooler door closer sticks at OutRun.';
    draft.weeklyTask = weeklyTaskFor(settings, date);
    return draft;
  }
  function demoReport(settings, store) {
    settings = settings || demoSettings();
    store = store || 'Thomasville Chevron';
    var draft = demoDraft(null, settings);
    var meta = metadataReport(draft, settings, store);
    return {
      id: 'demo-calvin-2026-12-24-' + storeShort(store).toLowerCase(),
      store: store,
      date: draft.date,
      email: draft.email,
      name: draft.name,
      role: ROLE_LABEL,
      done: meta.done,
      total: meta.total,
      pct: meta.pct,
      notes: draft.shiftNotes,
      weeklyTask: meta.weeklyTask,
      tasks: meta.tasks,
      photos: draft.stores[store].photos,
      confirms: draft.stores[store].confirms,
      submittedAt: '2026-12-24T22:10'
    };
  }
  function demoReports(settings) {
    return STORES.map(function (store) { return demoReport(settings, store); });
  }
  function demoRepairs() {
    return [
      {
        id: 'repair-demo-1',
        store: 'Thomasville Chevron',
        email: 'rich.x0423@gmail.com',
        name: 'Calvin Rich',
        text: 'Pump 3 display is dim and hard to read after dark.',
        photo: demoPhoto('demo-repair-1', 'REPAIR', '#14284b'),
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
    STORE_SHORT: STORE_SHORT,
    DEFAULT_PUMP_COUNTS: DEFAULT_PUMP_COUNTS,
    WEEKLY_SUGGESTIONS: WEEKLY_SUGGESTIONS,
    DAY_TASKS: DAY_TASKS,
    EVERY_VISIT: EVERY_VISIT,
    RULES: RULES,
    weekday: weekday,
    weekStart: weekStart,
    dayLabel: dayLabel,
    dayName: dayName,
    storeShort: storeShort,
    pumpCount: pumpCount,
    weeklyTaskFor: weeklyTaskFor,
    scheduleFor: scheduleFor,
    dayTask: dayTask,
    sectionsFor: sectionsFor,
    allTasks: allTasks,
    emptyPhotos: emptyPhotos,
    blankDraft: blankDraft,
    storeState: storeState,
    doneCount: doneCount,
    dailyDoneCount: dailyDoneCount,
    dailyTotal: dailyTotal,
    completionPct: completionPct,
    photoList: photoList,
    hasPhoto: hasPhoto,
    validateDraft: validateDraft,
    validateStore: validateStore,
    metadataReport: metadataReport,
    placeholderPhoto: placeholderPhoto,
    demoSettings: demoSettings,
    demoDraft: demoDraft,
    demoReport: demoReport,
    demoReports: demoReports,
    demoRepairs: demoRepairs
  };
  root.VARSA_SUPPORT_DEFAULTS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

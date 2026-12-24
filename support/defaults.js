/* Store Support & Stocking shift checklist. Walkthrough runs outside to inside. */
(function (root) {
  'use strict';

  var ROLE = 'support';
  var ROLE_LABEL = 'Store Support & Stocking';
  var STORES = ['Thomasville Chevron', 'Thomasville Outrun'];
  var SECTIONS = [
    {
      id: 'lot',
      title: 'Parking Lot & Exterior',
      tasks: [
        { id: 'lot-litter', title: 'Pick up litter and debris across the parking lot, curbs, and storefront', photo: 'none' },
        { id: 'lot-trash', title: 'Empty all outdoor trash cans and replace liners', photo: 'before-after' },
        { id: 'lot-entry', title: 'Sweep storefront sidewalk/entryway and wipe down glass entrance doors', photo: 'none' }
      ]
    },
    {
      id: 'pumps',
      title: 'Gas Pumps & Forecourt',
      tasks: [
        { id: 'pump-clean', title: 'Clean all gas pumps/dispensers — screens, card readers, nozzles, hoses, and island surfaces', photo: 'before-after-multi' },
        { id: 'pump-washer', title: 'Refill windshield washer fluid / squeegee stations at every pump island and replace worn squeegees', photo: 'after' },
        { id: 'pump-towels', title: 'Restock paper towels in all pump-island dispensers', photo: 'after' },
        { id: 'pump-paper', title: 'Check pump receipt paper rolls and wipe down pump toppers', photo: 'none' }
      ]
    },
    {
      id: 'stock',
      title: 'Stockroom & Cooler Room',
      tasks: [
        { id: 'stock-boxes', title: 'Break down and remove empty cardboard boxes and trash; sweep and organize stockroom aisles', photo: 'none' },
        { id: 'stock-fifo', title: 'Check in and put away vendor deliveries using FIFO (rotate older stock to the front)', photo: 'none' },
        { id: 'stock-cooler', title: 'Restock walk-in cooler / cold vault drinks and flag any low-stock or out-of-stock items', photo: 'none' },
        { id: 'stock-shelves', title: 'Restock dry shelves, snacks, candy, bags, cups, lids, and straws on the sales floor', photo: 'after' }
      ]
    },
    {
      id: 'drinks',
      title: 'Fountain & Coffee Machines',
      tasks: [
        { id: 'fountain', title: 'Fountain machine: remove, soak, and sanitize all nozzles and diffusers; scrub drip tray, grates, ice chute, and backsplash; check syrup boxes (BIBs) and CO₂; restock cups, lids, and straws', photo: 'before-after' },
        { id: 'coffee', title: 'Coffee machine: clean and sanitize airpots/carafes, brew baskets, and hot water spouts; wipe down counter and condiment bar; restock cups, lids, sleeves, stirrers, sugar, and creamers', photo: 'before-after' }
      ]
    },
    {
      id: 'inside',
      title: 'Restrooms & Interior Maintenance',
      tasks: [
        { id: 'restrooms', title: 'Clean and sanitize restrooms (toilets, sinks, mirrors, floors) and restock toilet paper, paper towels, and soap', photo: 'after' },
        { id: 'floors', title: 'Mop main store floor, spot-clean spills, and empty indoor trash bins', photo: 'none' }
      ]
    }
  ];

  function allTasks() {
    var out = [];
    SECTIONS.forEach(function (section) {
      section.tasks.forEach(function (task) {
        out.push({ id: task.id, title: task.title, section: section.title, photo: task.photo });
      });
    });
    return out;
  }
  function emptyPhotos() {
    var photos = {};
    allTasks().forEach(function (task) {
      if (task.photo === 'none') return;
      photos[task.id] = { before: [], after: [] };
    });
    return photos;
  }
  function blankDraft(user, store, date) {
    var tasks = {};
    allTasks().forEach(function (task) { tasks[task.id] = false; });
    return {
      store: store || STORES[0],
      date: date || '',
      email: user && user.email || '',
      name: user && user.name || '',
      tasks: tasks,
      photos: emptyPhotos(),
      notes: '',
      submitted: false
    };
  }
  function doneCount(draft) {
    var n = 0;
    allTasks().forEach(function (task) { if (draft && draft.tasks && draft.tasks[task.id]) n++; });
    return n;
  }
  function photoList(photos, taskId, side) {
    var row = photos && photos[taskId];
    return (row && row[side]) || [];
  }
  function metadataReport(draft) {
    var tasks = allTasks().map(function (task) {
      return { id: task.id, title: task.title, section: task.section, done: !!(draft.tasks && draft.tasks[task.id]) };
    });
    var photos = {};
    Object.keys(draft.photos || {}).forEach(function (taskId) {
      var row = draft.photos[taskId] || {};
      photos[taskId] = {
        before: (row.before || []).map(function (p) { return { id: p.id || '', name: p.name || '' }; }),
        after: (row.after || []).map(function (p) { return { id: p.id || '', name: p.name || '' }; })
      };
    });
    return {
      store: draft.store,
      date: draft.date,
      notes: String(draft.notes || '').slice(0, 2000),
      tasks: tasks,
      photos: photos,
      done: doneCount(draft),
      total: tasks.length
    };
  }
  function placeholderPhoto(label, fill) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200">' +
      '<rect width="320" height="200" fill="' + fill + '"/>' +
      '<text x="160" y="108" fill="#ffffff" font-size="28" font-family="Arial,sans-serif" text-anchor="middle">' + label + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function demoDraft(user) {
    var draft = blankDraft(user || { email: 'rich.x0423@gmail.com', name: 'Calvin Rich' }, 'Thomasville Chevron', '2026-12-24');
    var doneIds = ['lot-litter', 'lot-trash', 'lot-entry', 'pump-clean', 'pump-washer', 'pump-towels', 'pump-paper', 'stock-boxes', 'stock-fifo', 'stock-cooler', 'stock-shelves', 'fountain'];
    doneIds.forEach(function (id) { draft.tasks[id] = true; });
    draft.photos['lot-trash'] = {
      before: [{ id: 'demo-lot-before', name: 'lot-before.jpg', dataUrl: placeholderPhoto('BEFORE', '#8a5a2b') }],
      after: [{ id: 'demo-lot-after', name: 'lot-after.jpg', dataUrl: placeholderPhoto('AFTER', '#0f766e') }]
    };
    draft.photos['pump-clean'] = {
      before: [
        { id: 'demo-pump-before-1', name: 'pump-1-before.jpg', dataUrl: placeholderPhoto('PUMP 1 BEFORE', '#8a5a2b') },
        { id: 'demo-pump-before-2', name: 'pump-2-before.jpg', dataUrl: placeholderPhoto('PUMP 2 BEFORE', '#7c4a24') }
      ],
      after: [
        { id: 'demo-pump-after-1', name: 'pump-1-after.jpg', dataUrl: placeholderPhoto('PUMP 1 AFTER', '#0f766e') },
        { id: 'demo-pump-after-2', name: 'pump-2-after.jpg', dataUrl: placeholderPhoto('PUMP 2 AFTER', '#115e59') }
      ]
    };
    draft.photos['pump-washer'] = { before: [], after: [{ id: 'demo-washer-after', name: 'washer-after.jpg', dataUrl: placeholderPhoto('AFTER', '#0f766e') }] };
    draft.photos['pump-towels'] = { before: [], after: [{ id: 'demo-towels-after', name: 'towels-after.jpg', dataUrl: placeholderPhoto('AFTER', '#0f766e') }] };
    draft.photos['stock-shelves'] = { before: [], after: [{ id: 'demo-shelves-after', name: 'shelves-after.jpg', dataUrl: placeholderPhoto('AFTER', '#0f766e') }] };
    draft.photos.fountain = {
      before: [{ id: 'demo-fountain-before', name: 'fountain-before.jpg', dataUrl: placeholderPhoto('BEFORE', '#8a5a2b') }],
      after: [{ id: 'demo-fountain-after', name: 'fountain-after.jpg', dataUrl: placeholderPhoto('AFTER', '#0f766e') }]
    };
    draft.photos.coffee = {
      before: [{ id: 'demo-coffee-before', name: 'coffee-before.jpg', dataUrl: placeholderPhoto('BEFORE', '#8a5a2b') }],
      after: [{ id: 'demo-coffee-after', name: 'coffee-after.jpg', dataUrl: placeholderPhoto('AFTER', '#0f766e') }]
    };
    draft.photos.restrooms = { before: [], after: [{ id: 'demo-restroom-after', name: 'restroom-after.jpg', dataUrl: placeholderPhoto('AFTER', '#0f766e') }] };
    draft.notes = 'Washer fluid is low on island 2. One squeegee is cracked. Vanilla syrup BIB is out of stock.';
    return draft;
  }
  function demoReport() {
    var draft = demoDraft();
    var meta = metadataReport(draft);
    return {
      id: 'demo-calvin-2026-12-24',
      store: draft.store,
      date: draft.date,
      email: draft.email,
      name: draft.name,
      role: ROLE_LABEL,
      done: meta.done,
      total: meta.total,
      notes: draft.notes,
      tasks: meta.tasks,
      photos: draft.photos,
      submittedAt: '2026-12-24T14:10'
    };
  }

  var API = {
    ROLE: ROLE,
    ROLE_LABEL: ROLE_LABEL,
    STORES: STORES,
    SECTIONS: SECTIONS,
    allTasks: allTasks,
    emptyPhotos: emptyPhotos,
    blankDraft: blankDraft,
    doneCount: doneCount,
    photoList: photoList,
    metadataReport: metadataReport,
    placeholderPhoto: placeholderPhoto,
    demoDraft: demoDraft,
    demoReport: demoReport
  };
  root.VARSA_SUPPORT_DEFAULTS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

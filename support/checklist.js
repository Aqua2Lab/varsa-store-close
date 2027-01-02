/* Store Support Daily Checklist with per-store ticks and required before/after photos. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var defaults = VARSA_SUPPORT_DEFAULTS;
  var storeApi = VARSA_SUPPORT_STORE;
  var photosApi = SupportPhotos;

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }
  function demo() { return qs('demo') === '1'; }
  function homeHref() { return demo() ? '../?demo=1' : '../'; }
  function parentHref() { return '../cashier-ops/?menu=shift' + (demo() ? '&demo=1' : ''); }
  function loadSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || data.demo !== demo() || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }
  function todayISO() {
    var d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function nowStamp() {
    return new Date().toISOString().slice(0, 16);
  }

  var session = loadSession();
  if (!session) { location.replace(homeHref()); return; }
  if (session.user.role !== 'support') {
    location.replace(homeHref());
    return;
  }

  var state = {
    date: demo() ? '2026-12-24' : todayISO(),
    draft: null,
    settings: storeApi.settingsOf(),
    repairs: [],
    flash: '',
    busy: false,
    repairStore: defaults.STORES[0],
    repairText: '',
    repairPhoto: null
  };

  function currentUser() { return session.user; }
  function weeklyAssigned() { return defaults.weeklyTaskFor(state.settings, state.date) || (state.draft && state.draft.weeklyTask) || ''; }
  function tasksNow(store) { return defaults.allTasks(store || defaults.STORES[0], state.date, state.settings); }
  function sectionsNow() { return defaults.sectionsFor(defaults.STORES[0], state.date, state.settings); }
  function storeBlock(store) {
    if (!state.draft.stores) state.draft.stores = {};
    if (!state.draft.stores[store]) state.draft.stores[store] = defaults.blankDraft(currentUser(), store, state.date, state.settings).stores[store];
    return state.draft.stores[store];
  }
  function loadDraft() {
    state.draft = storeApi.getDraft(currentUser(), defaults.STORES[0], state.date);
    state.draft.date = state.date;
    state.draft.email = currentUser().email;
    state.draft.name = currentUser().name;
    state.draft.weeklyTask = weeklyAssigned();
    if (!state.draft.stores) {
      var rebuilt = defaults.blankDraft(currentUser(), defaults.STORES[0], state.date, state.settings);
      defaults.STORES.forEach(function (store) {
        rebuilt.stores[store] = defaults.storeState(state.draft, store);
      });
      rebuilt.shiftNotes = state.draft.shiftNotes || '';
      state.draft = rebuilt;
    }
    defaults.STORES.forEach(function (store) { storeBlock(store); });
    if (typeof state.draft.shiftNotes !== 'string') state.draft.shiftNotes = '';
  }
  function persist() { storeApi.saveDraft(state.draft); }
  function photoSrc(photo) { return photo && photo.dataUrl ? photo.dataUrl : ''; }
  function photoKey(store, taskId, side, i) {
    return defaults.storeShort(store) + '-' + taskId + '-' + side + '-' + i;
  }

  function thumbs(store, task, side) {
    var block = storeBlock(store);
    var list = defaults.photoList(block.photos, task.id, side);
    var imgs = list.map(function (photo, i) {
      return '<img alt="' + h(defaults.storeShort(store) + ' ' + side + ' photo ' + (i + 1)) + '" data-photo="' + h(photoKey(store, task.id, side, i)) + '" src="' + h(photoSrc(photo)) + '">';
    }).join('');
    var add = '<label class="file-btn">Add ' + (side === 'before' ? 'Before' : 'After') +
      '<input type="file" accept="image/*" capture="environment" data-store="' + h(store) + '" data-task="' + h(task.id) + '" data-side="' + h(side) + '"></label>';
    return '<div class="photo-side" data-side-block="' + h(defaults.storeShort(store) + '-' + task.id + '-' + side) + '"><h3>' + (side === 'before' ? 'Before' : 'After') + ' <span class="need">required</span></h3><div class="thumbs">' + imgs + '</div>' + add + '</div>';
  }
  function storeTick(store, task) {
    var block = storeBlock(store);
    var checked = block.tasks[task.id] ? ' checked' : '';
    var confirm = task.confirm
      ? '<label class="confirm"><input type="checkbox" data-store="' + h(store) + '" data-confirm="' + h(task.confirm) + '"' + (block.confirms[task.confirm] ? ' checked' : '') + '> ' + h(task.confirmLabel) + ' <span class="need">required</span></label>'
      : '';
    return '<div class="store-tick" data-store-tick="' + h(defaults.storeShort(store) + '-' + task.id) + '">' +
      '<label class="task-top"><input type="checkbox" data-store="' + h(store) + '" data-check="' + h(task.id) + '"' + checked + '><span>' + h(defaults.storeShort(store)) + ' tick</span></label>' +
      confirm +
      '<div class="photos">' + thumbs(store, task, 'before') + thumbs(store, task, 'after') + '</div></div>';
  }
  function taskHtml(task) {
    var weekly = task.weekly ? ' <span class="weekly">Day task</span>' : '';
    return '<article class="task" data-task="' + h(task.id) + '">' +
      (task.slot ? '<p class="slot">' + h(task.slot) + '</p>' : '') +
      '<p class="task-title">' + h(task.title) + weekly + ' <b>(Before &amp; After photos at each store)</b></p>' +
      '<div class="store-grid">' + defaults.STORES.map(function (store) { return storeTick(store, task); }).join('') + '</div>' +
      '</article>';
  }
  function repairsHtml() {
    var rows = (state.repairs || []).map(function (item) {
      var photo = item.photo ? '<img alt="Repair photo" data-repair-photo="' + h(item.id) + '" src="' + h(photoSrc(item.photo)) + '">' : '';
      var toggle = item.status === 'open'
        ? '<button type="button" class="btn secondary" data-resolve="' + h(item.id) + '">Mark resolved</button>'
        : '<button type="button" class="btn secondary" data-reopen="' + h(item.id) + '">Reopen</button>';
      return '<article class="repair" data-repair="' + h(item.id) + '"><p><b>' + h(item.status === 'resolved' ? 'Resolved' : 'Open') + ':</b> ' + h(item.text) + '</p>' +
        '<p class="muted">' + h(item.store) + ' · ' + h(item.name) + '</p>' + photo + toggle + '</article>';
    }).join('') || '<p class="muted">No Needs repair items yet.</p>';
    return '<section class="section" data-section="repairs"><h2>Needs repair list</h2>' +
      '<div class="card"><label for="repair-store">Store</label><select id="repair-store">' + defaults.STORES.map(function (name) {
        return '<option value="' + h(name) + '"' + (state.repairStore === name ? ' selected' : '') + '>' + h(defaults.storeShort(name)) + '</option>';
      }).join('') + '</select>' +
      '<label for="repair-text">New repair item</label>' +
      '<textarea id="repair-text" placeholder="Broken shelf, dim pump display, leaking fountain nozzle">' + h(state.repairText) + '</textarea>' +
      '<label class="file-btn">Optional photo<input type="file" accept="image/*" capture="environment" id="repair-photo"></label>' +
      (state.repairPhoto ? '<div class="thumbs"><img alt="Repair preview" src="' + h(photoSrc(state.repairPhoto)) + '"></div>' : '') +
      '<button type="button" class="btn" id="save-repair">Add to Needs repair</button></div>' + rows + '</section>';
  }
  function headerHtml(user) {
    var schedule = defaults.scheduleFor(state.date);
    var assigned = weeklyAssigned();
    return '<section class="card checklist-head" id="checklist-head">' +
      '<h1>Calvin Rich - Store Support Daily Checklist</h1>' +
      '<div class="head-grid">' +
      '<div><label for="shift-date">Date</label><input id="shift-date" type="date" value="' + h(state.date) + '"></div>' +
      '<div><p class="muted">Day</p><p id="shift-day"><b>' + h(defaults.dayLabel(state.date) || defaults.dayName(state.date)) + '</b></p></div>' +
      '<div class="weekly-assigned"><p class="muted">Weekly assigned task</p><p id="weekly-assigned"><b>' + h(assigned || 'Not set yet') + '</b></p><p class="muted">Set by admin. Read-only on this page.</p></div>' +
      '</div>' +
      '<div class="schedule" id="shift-schedule"><p class="muted">Schedule</p><p>' + h(schedule.label) + '</p>' +
      (schedule.scheduled ? '<p>' + h(schedule.outrun.label) + ', then ' + h(schedule.chevron.label) + '.</p>' : '') +
      '</div>' +
      '<p class="muted">Employee</p><p id="employee-name"><b>' + h(user.name) + '</b></p>' +
      '</section>';
  }
  function rulesHtml() {
    return '<section class="card rules" id="rules-box"><h2>Rules</h2><ul>' +
      defaults.RULES.map(function (line) { return '<li>' + h(line) + '</li>'; }).join('') +
      '</ul></section>';
  }
  function render() {
    var user = currentUser();
    var done = defaults.dailyDoneCount(state.draft, state.date, state.settings);
    var total = defaults.dailyTotal(state.date, state.settings);
    var pct = defaults.completionPct(done, total);
    var sections = sectionsNow();
    var visit = sections.filter(function (s) { return s.id === 'every-visit'; })[0];
    var day = sections.filter(function (s) { return s.id === 'day-specific'; })[0];
    var thursday = sections.filter(function (s) { return s.id === 'thursday-prep'; })[0];
    var visitTasks = (visit && visit.tasks) || [];
    var beforeDay = visitTasks.filter(function (t) { return t.id !== 'floor' && t.id !== 'punch-out'; });
    var afterDay = visitTasks.filter(function (t) { return t.id === 'floor' || t.id === 'punch-out'; });
    var html = '<section class="section" data-section="every-visit"><h2>' + h((visit && visit.title) || 'Every visit, at each store (first 2 hours)') + '</h2>' +
      beforeDay.map(taskHtml).join('') +
      (day ? '<p class="muted slot-note">1:25-1:45: Day-specific task (see section 2)</p>' : '') +
      '</section>';
    if (day) {
      html += '<section class="section day-specific" data-section="day-specific"><h2>' + h(day.title) + '</h2>' +
        day.tasks.map(taskHtml).join('') + '</section>';
    }
    html += '<section class="section" data-section="every-visit-close"><h2>Every visit, continued</h2>' +
      afterDay.map(taskHtml).join('') + '</section>';
    if (thursday) {
      html += '<section class="section thursday-prep" data-section="thursday-prep"><h2>' + h(thursday.title) + '</h2>' +
        thursday.tasks.map(taskHtml).join('') + '</section>';
    }
    var sectionsHtml = html;
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">Store Support Daily Checklist</p></div>' +
      '<div class="toolbar"><a class="help" href="' + h(demo() ? '../tickets/?demo=1' : '../tickets/') + '">? Help</a>' +
      '<a class="back" id="back" href="' + h(parentHref()) + '">Back</a>' +
      '<a class="back home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>' +
      '<div class="wrap">' +
      headerHtml(user) +
      rulesHtml() +
      '<section class="card shift-bar">' +
      '<div><p class="muted">Completion</p><p class="counter" id="done-count">' + done + ' / ' + total + ' store ticks done · ' + pct + '%</p></div>' +
      '<div><button type="button" class="btn" id="submit-top">Submit Shift Report</button></div>' +
      '</section>' +
      (state.flash ? '<div class="flash" id="flash">' + h(state.flash) + '</div>' : '') +
      sectionsHtml +
      repairsHtml() +
      '<section class="card" data-section="notes"><h2>Needs repair / Notes</h2>' +
      '<label for="shift-notes">Anything broken or notes from this shift</label>' +
      '<textarea id="shift-notes" placeholder="Broken shelf, dim pump display, low receipt paper">' + h(state.draft.shiftNotes || '') + '</textarea>' +
      '<button type="button" class="btn" id="submit-bottom">Submit Shift Report</button></section>' +
      '</div>';
    fillLivePhotos();
  }
  function fillLivePhotos() {
    defaults.STORES.forEach(function (store) {
      var block = storeBlock(store);
      tasksNow(store).forEach(function (task) {
        ['before', 'after'].forEach(function (side) {
          defaults.photoList(block.photos, task.id, side).forEach(function (photo, i) {
            if (photo.dataUrl) return;
            storeApi.photoSrc(photo).then(function (src) {
              var img = document.querySelector('[data-photo="' + photoKey(store, task.id, side, i) + '"]');
              if (img && src) img.src = src;
            });
          });
        });
      });
    });
    (state.repairs || []).forEach(function (item) {
      if (!item.photo || item.photo.dataUrl) return;
      storeApi.photoSrc(item.photo).then(function (src) {
        var img = document.querySelector('[data-repair-photo="' + item.id + '"]');
        if (img && src) img.src = src;
      });
    });
  }
  function addFiles(store, taskId, side, files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    state.busy = true;
    var chain = Promise.resolve();
    var block = storeBlock(store);
    list.forEach(function (file) {
      chain = chain.then(function () {
        return photosApi.compressFile(file).then(function (out) {
          return photosApi.blobToDataUrl(out.blob).then(function (dataUrl) {
            return storeApi.uploadPhoto(state.draft, taskId, side, dataUrl, store).then(function (saved) {
              if (storeApi.isAuthError(saved)) {
                setTimeout(function () { storeApi.goSignIn(); }, 800);
                throw new Error(storeApi.failMessage(saved, 'Could not save the photo.'));
              }
              if (!saved || !saved.ok) throw new Error((saved && saved.error) || 'Could not save the photo.');
              block.photos[taskId] = block.photos[taskId] || { before: [], after: [] };
              block.photos[taskId][side] = [{ id: saved.id, name: file.name || (taskId + '-' + side + '.jpg'), dataUrl: dataUrl, width: out.width, height: out.height, size: out.size, type: 'image/jpeg' }];
            });
          });
        });
      });
    });
    chain.then(function () {
      persist();
      state.busy = false;
      render();
    }).catch(function (err) {
      state.busy = false;
      state.flash = err && err.message ? err.message : 'Could not save the photo.';
      render();
    });
  }
  function addRepairPhoto(file) {
    if (!file) return;
    photosApi.compressFile(file).then(function (out) {
      return photosApi.blobToDataUrl(out.blob).then(function (dataUrl) {
        return storeApi.uploadPhoto(state.draft, 'repair', 'photo', dataUrl, state.repairStore).then(function (saved) {
          if (storeApi.isAuthError(saved)) {
            setTimeout(function () { storeApi.goSignIn(); }, 800);
            throw new Error(storeApi.failMessage(saved, 'Could not save the photo.'));
          }
          if (!saved || !saved.ok) throw new Error((saved && saved.error) || 'Could not save the photo.');
          state.repairPhoto = { id: saved.id, name: file.name || 'repair.jpg', dataUrl: dataUrl };
          render();
        });
      });
    }).catch(function (err) {
      state.flash = err && err.message ? err.message : 'Could not save the photo.';
      render();
    });
  }
  function submit() {
    persist();
    storeApi.submit(state.draft).then(function (res) {
      if (storeApi.isAuthError(res)) {
        state.flash = storeApi.failMessage(res, 'Could not submit the shift report.');
        render();
        setTimeout(function () { storeApi.goSignIn(); }, 800);
        return;
      }
      state.flash = res && res.ok ? 'Shift report submitted for OutRun and Chevron.' : ((res && res.error) || 'Could not submit the shift report.');
      render();
    });
  }
  function loadRepairs() {
    return storeApi.listRepairs({}).then(function (res) {
      if (storeApi.isAuthError(res)) {
        state.flash = storeApi.failMessage(res, 'Could not load Needs repair.');
        setTimeout(function () { storeApi.goSignIn(); }, 800);
        return;
      }
      state.repairs = (res && res.ok && res.repairs) || [];
    });
  }

  document.getElementById('app').addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.id === 'shift-date') {
      persist();
      state.date = t.value;
      loadDraft();
      render();
      return;
    }
    if (t.id === 'repair-store') {
      state.repairStore = t.value;
      return;
    }
    var store = t.getAttribute('data-store');
    var check = t.getAttribute('data-check');
    if (check && store) {
      var block = storeBlock(store);
      if (t.checked && (!defaults.photoList(block.photos, check, 'before').length || !defaults.photoList(block.photos, check, 'after').length)) {
        t.checked = false;
        state.flash = 'Add a Before photo and an After photo for ' + defaults.storeShort(store) + ' before marking this task done.';
        render();
        return;
      }
      block.tasks[check] = !!t.checked;
      block.times[check] = t.checked ? nowStamp() : '';
      persist();
      render();
      return;
    }
    var confirm = t.getAttribute('data-confirm');
    if (confirm && store) {
      storeBlock(store).confirms[confirm] = !!t.checked;
      persist();
      return;
    }
    if (t.id === 'repair-photo') {
      addRepairPhoto(t.files && t.files[0]);
      return;
    }
    if (t.type === 'file' && t.getAttribute('data-task')) {
      addFiles(t.getAttribute('data-store'), t.getAttribute('data-task'), t.getAttribute('data-side'), t.files);
    }
  });
  document.getElementById('app').addEventListener('input', function (ev) {
    if (ev.target.id === 'shift-notes') {
      state.draft.shiftNotes = ev.target.value;
      persist();
    }
    if (ev.target.id === 'repair-text') state.repairText = ev.target.value;
  });
  document.getElementById('app').addEventListener('click', function (ev) {
    if (ev.target.id === 'submit-top' || ev.target.id === 'submit-bottom') submit();
    if (ev.target.id === 'save-repair') {
      storeApi.saveRepair({
        store: state.repairStore,
        email: currentUser().email,
        name: currentUser().name,
        text: state.repairText,
        photo: state.repairPhoto,
        status: 'open'
      }).then(function (res) {
        if (storeApi.isAuthError(res)) {
          state.flash = storeApi.failMessage(res, 'Could not save the repair item.');
          render();
          setTimeout(function () { storeApi.goSignIn(); }, 800);
          return;
        }
        state.flash = res && res.ok ? 'Needs repair item saved.' : ((res && res.error) || 'Could not save the repair item.');
        if (res && res.ok) { state.repairText = ''; state.repairPhoto = null; }
        return loadRepairs();
      }).then(render);
    }
    var resolve = ev.target.getAttribute('data-resolve');
    var reopen = ev.target.getAttribute('data-reopen');
    var id = resolve || reopen;
    if (id) {
      var item = (state.repairs || []).filter(function (r) { return r.id === id; })[0];
      if (!item) return;
      item.status = resolve ? 'resolved' : 'open';
      storeApi.saveRepair(item).then(function (res) {
        if (!res || !res.ok) {
          state.flash = storeApi.failMessage(res, 'Could not update the Needs repair item.');
          if (storeApi.isAuthError(res)) { setTimeout(function () { storeApi.goSignIn(); }, 800); return; }
          render();
          return;
        }
        return loadRepairs().then(render);
      });
    }
  });

  storeApi.loadSettings().then(function (res) {
    if (storeApi.isAuthError(res)) {
      state.flash = storeApi.failMessage(res, 'Could not load the weekly assigned task.');
      setTimeout(function () { storeApi.goSignIn(); }, 800);
      return;
    }
    if (res && res.ok && res.settings) state.settings = res.settings;
    else {
      state.settings = { pumpCounts: {}, weeklyTasks: {} };
      state.flash = storeApi.failMessage(res, 'Could not load the weekly assigned task.');
    }
    loadDraft();
    return loadRepairs();
  }).then(function () {
    if (state.draft) render();
  });
})();

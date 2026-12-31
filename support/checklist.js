/* Store Support & Stocking shift checklist with required before/after photos. */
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
    store: 'Thomasville Chevron',
    date: demo() ? '2026-12-24' : todayISO(),
    draft: null,
    settings: storeApi.settingsOf(),
    repairs: [],
    flash: '',
    busy: false,
    repairText: '',
    repairPhoto: null
  };

  function currentUser() { return session.user; }
  function tasksNow() { return defaults.allTasks(state.store, state.date, state.settings); }
  function sectionsNow() { return defaults.sectionsFor(state.store, state.date, state.settings); }
  function loadDraft() {
    state.draft = storeApi.getDraft(currentUser(), state.store, state.date);
    state.draft.store = state.store;
    state.draft.date = state.date;
    state.draft.email = currentUser().email;
    state.draft.name = currentUser().name;
    if (!state.draft.notes || typeof state.draft.notes === 'string') state.draft.notes = {};
    if (!state.draft.times) state.draft.times = {};
    if (!state.draft.confirms) state.draft.confirms = {};
    if (typeof state.draft.shiftNotes !== 'string') state.draft.shiftNotes = typeof state.draft.notes === 'string' ? state.draft.notes : '';
  }
  function persist() { storeApi.saveDraft(state.draft); }
  function photoSrc(photo) { return photo && photo.dataUrl ? photo.dataUrl : ''; }

  function thumbs(task, side) {
    var list = defaults.photoList(state.draft.photos, task.id, side);
    var imgs = list.map(function (photo, i) {
      return '<img alt="' + h(side + ' photo ' + (i + 1)) + '" data-photo="' + h(task.id + '-' + side + '-' + i) + '" src="' + h(photoSrc(photo)) + '">';
    }).join('');
    var add = '<label class="file-btn">Add ' + (side === 'before' ? 'Before' : 'After') +
      '<input type="file" accept="image/*" capture="environment" data-task="' + h(task.id) + '" data-side="' + h(side) + '"></label>';
    return '<div class="photo-side" data-side-block="' + h(task.id + '-' + side) + '"><h3>' + (side === 'before' ? 'Before' : 'After') + ' <span class="need">required</span></h3><div class="thumbs">' + imgs + '</div>' + add + '</div>';
  }
  function photoBlock(task) {
    return '<div class="photos">' + thumbs(task, 'before') + thumbs(task, 'after') + '</div>';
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
    return '<section class="section" data-section="repairs"><h2>Needs repair</h2>' +
      '<div class="card"><label for="repair-text">New repair item</label>' +
      '<textarea id="repair-text" placeholder="Broken shelf, dim pump display, leaking fountain nozzle">' + h(state.repairText) + '</textarea>' +
      '<label class="file-btn">Optional photo<input type="file" accept="image/*" capture="environment" id="repair-photo"></label>' +
      (state.repairPhoto ? '<div class="thumbs"><img alt="Repair preview" src="' + h(photoSrc(state.repairPhoto)) + '"></div>' : '') +
      '<button type="button" class="btn" id="save-repair">Add to Needs repair</button></div>' + rows + '</section>';
  }
  function render() {
    var user = currentUser();
    var list = tasksNow();
    var done = defaults.doneCount(state.draft, state.store, state.date, state.settings);
    var total = list.length;
    var pct = defaults.completionPct(done, total);
    var sections = sectionsNow().map(function (section) {
      var tasks = section.tasks.map(function (task) {
        var checked = state.draft.tasks[task.id] ? ' checked' : '';
        var weekly = task.weekly ? ' <span class="weekly">Weekly</span>' : '';
        var confirm = task.confirm
          ? '<label class="confirm"><input type="checkbox" data-confirm="' + h(task.confirm) + '"' + (state.draft.confirms[task.confirm] ? ' checked' : '') + '> ' + h(task.confirmLabel) + ' <span class="need">required</span></label>'
          : '';
        return '<article class="task" data-task="' + h(task.id) + '"><label class="task-top"><input type="checkbox" data-check="' + h(task.id) + '"' + checked + '><span>' + h(task.title) + weekly +
          ' <b>(Before &amp; After photos)</b></span></label>' + confirm + photoBlock(task) +
          '<label for="note-' + h(task.id) + '">Optional note</label><input id="note-' + h(task.id) + '" data-note="' + h(task.id) + '" value="' + h((state.draft.notes && state.draft.notes[task.id]) || '') + '" placeholder="What still needs attention">' +
          '</article>';
      }).join('');
      var weeklyNote = section.weekly ? '<p class="muted">Shown on the weekly day only, so it does not nag every shift.</p>' : '';
      return '<section class="section" data-section="' + h(section.id) + '"><h2>' + h(section.title) + '</h2>' + weeklyNote + tasks + '</section>';
    }).join('');
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div><p class="brand"><a class="brand-home" href="' + h(homeHref()) + '">Varsa Group</a></p><p class="user-line">Shift Checklist &amp; Photos</p></div>' +
      '<div class="toolbar"><a class="help" href="' + h(demo() ? '../tickets/?demo=1' : '../tickets/') + '">? Help</a>' +
      '<a class="back" id="back" href="' + h(parentHref()) + '">Back</a>' +
      '<a class="back home" id="home" href="' + h(homeHref()) + '">Home</a></div></header>' +
      '<div class="wrap">' +
      '<section class="card shift-bar">' +
      '<div><label for="store">Store</label><select id="store">' + defaults.STORES.map(function (name) {
        return '<option' + (state.store === name ? ' selected' : '') + '>' + h(name) + '</option>';
      }).join('') + '</select></div>' +
      '<div><label for="shift-date">Shift Date</label><input id="shift-date" type="date" value="' + h(state.date) + '"></div>' +
      '<div><p class="muted">Employee</p><p id="employee-name"><b>' + h(user.name) + '</b></p></div>' +
      '<div><p class="muted">Completion</p><p class="counter" id="done-count">' + done + ' / ' + total + ' tasks done · ' + pct + '%</p></div>' +
      '<div><button type="button" class="btn" id="submit-top">Submit Shift Report</button></div>' +
      '</section>' +
      (state.flash ? '<div class="flash" id="flash">' + h(state.flash) + '</div>' : '') +
      sections +
      repairsHtml() +
      '<section class="card"><label for="shift-notes">Shift Notes / Supply Alerts</label>' +
      '<textarea id="shift-notes" placeholder="Broken squeegee, low washer fluid, out-of-stock syrup BIB">' + h(state.draft.shiftNotes || '') + '</textarea>' +
      '<button type="button" class="btn" id="submit-bottom">Submit Shift Report</button></section>' +
      '</div>';
    fillLivePhotos();
  }
  function fillLivePhotos() {
    tasksNow().forEach(function (task) {
      ['before', 'after'].forEach(function (side) {
        defaults.photoList(state.draft.photos, task.id, side).forEach(function (photo, i) {
          if (photo.dataUrl) return;
          storeApi.photoSrc(photo).then(function (src) {
            var img = document.querySelector('[data-photo="' + task.id + '-' + side + '-' + i + '"]');
            if (img && src) img.src = src;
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
  function addFiles(taskId, side, files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    state.busy = true;
    var chain = Promise.resolve();
    list.forEach(function (file) {
      chain = chain.then(function () {
        return photosApi.compressFile(file).then(function (out) {
          return photosApi.blobToDataUrl(out.blob).then(function (dataUrl) {
            return storeApi.uploadPhoto(state.draft, taskId, side, dataUrl).then(function (saved) {
              if (!saved || !saved.ok) throw new Error((saved && saved.error) || 'Could not save the photo.');
              state.draft.photos[taskId] = state.draft.photos[taskId] || { before: [], after: [] };
              state.draft.photos[taskId][side] = [{ id: saved.id, name: file.name || (taskId + '-' + side + '.jpg'), dataUrl: dataUrl, width: out.width, height: out.height, size: out.size, type: 'image/jpeg' }];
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
        return storeApi.uploadPhoto(state.draft, 'repair', 'photo', dataUrl).then(function (saved) {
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
      state.flash = res && res.ok ? 'Shift report submitted for ' + state.store + '.' : ((res && res.error) || 'Could not submit the shift report.');
      render();
    });
  }
  function loadRepairs() {
    return storeApi.listRepairs({ store: state.store }).then(function (res) {
      state.repairs = (res && res.repairs) || [];
    });
  }

  document.getElementById('app').addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.id === 'store') {
      persist();
      state.store = t.value;
      loadDraft();
      loadRepairs().then(render);
      return;
    }
    if (t.id === 'shift-date') {
      persist();
      state.date = t.value;
      loadDraft();
      render();
      return;
    }
    var check = t.getAttribute('data-check');
    if (check) {
      if (t.checked && (!defaults.hasPhoto(state.draft, check, 'before') || !defaults.hasPhoto(state.draft, check, 'after'))) {
        t.checked = false;
        state.flash = 'Add a Before photo and an After photo before marking this task done.';
        render();
        return;
      }
      state.draft.tasks[check] = !!t.checked;
      state.draft.times[check] = t.checked ? nowStamp() : '';
      persist();
      render();
      return;
    }
    var confirm = t.getAttribute('data-confirm');
    if (confirm) {
      state.draft.confirms[confirm] = !!t.checked;
      persist();
      return;
    }
    if (t.id === 'repair-photo') {
      addRepairPhoto(t.files && t.files[0]);
      return;
    }
    if (t.type === 'file' && t.getAttribute('data-task')) {
      addFiles(t.getAttribute('data-task'), t.getAttribute('data-side'), t.files);
    }
  });
  document.getElementById('app').addEventListener('input', function (ev) {
    if (ev.target.id === 'shift-notes') {
      state.draft.shiftNotes = ev.target.value;
      persist();
    }
    var note = ev.target.getAttribute('data-note');
    if (note) {
      state.draft.notes[note] = ev.target.value;
      persist();
    }
    if (ev.target.id === 'repair-text') state.repairText = ev.target.value;
  });
  document.getElementById('app').addEventListener('click', function (ev) {
    if (ev.target.id === 'submit-top' || ev.target.id === 'submit-bottom') submit();
    if (ev.target.id === 'save-repair') {
      storeApi.saveRepair({
        store: state.store,
        email: currentUser().email,
        name: currentUser().name,
        text: state.repairText,
        photo: state.repairPhoto,
        status: 'open'
      }).then(function (res) {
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
      storeApi.saveRepair(item).then(loadRepairs).then(render);
    }
  });

  storeApi.loadSettings().then(function (res) {
    if (res && res.settings) state.settings = res.settings;
    loadDraft();
    return loadRepairs();
  }).then(render);
})();

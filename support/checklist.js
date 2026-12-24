/* Store Support & Stocking shift checklist with before/after photos. */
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
    flash: '',
    busy: false
  };

  function currentUser() {
    return session.user;
  }
  function loadDraft() {
    state.draft = storeApi.getDraft(currentUser(), state.store, state.date);
    state.draft.store = state.store;
    state.draft.date = state.date;
    state.draft.email = currentUser().email;
    state.draft.name = currentUser().name;
  }
  function persist() { storeApi.saveDraft(state.draft); }
  function photoSrc(photo) { return photo && photo.dataUrl ? photo.dataUrl : ''; }

  function thumbs(task, side) {
    var list = defaults.photoList(state.draft.photos, task.id, side);
    var imgs = list.map(function (photo, i) {
      return '<img alt="' + h(side + ' photo ' + (i + 1)) + '" data-photo="' + h(task.id + '-' + side + '-' + i) + '" src="' + h(photoSrc(photo)) + '">';
    }).join('');
    var add = '<label class="file-btn">Add ' + (side === 'before' ? 'Before' : 'After') +
      '<input type="file" accept="image/*" capture="environment" data-task="' + h(task.id) + '" data-side="' + h(side) + '"' +
      (task.photo === 'before-after-multi' ? ' multiple' : '') + '></label>';
    return '<div class="photo-side" data-side-block="' + h(task.id + '-' + side) + '"><h3>' + (side === 'before' ? 'Before' : 'After') + '</h3><div class="thumbs">' + imgs + '</div>' + add + '</div>';
  }
  function photoBlock(task) {
    if (task.photo === 'none') return '';
    if (task.photo === 'after') return '<div class="photos">' + thumbs(task, 'after') + '</div>';
    return '<div class="photos">' + thumbs(task, 'before') + thumbs(task, 'after') + '</div>';
  }
  function render() {
    var user = currentUser();
    var done = defaults.doneCount(state.draft);
    var total = defaults.allTasks().length;
    var sections = defaults.SECTIONS.map(function (section) {
      var tasks = section.tasks.map(function (task) {
        var checked = state.draft.tasks[task.id] ? ' checked' : '';
        return '<article class="task" data-task="' + h(task.id) + '"><label class="task-top"><input type="checkbox" data-check="' + h(task.id) + '"' + checked + '><span>' + h(task.title) +
          (task.photo !== 'none' ? ' <b>(' + (task.photo === 'after' ? 'After photo' : 'Before & After photo') + (task.photo === 'before-after-multi' ? 's' : '') + ')</b>' : '') +
          '</span></label>' + photoBlock(task) + '</article>';
      }).join('');
      return '<section class="section" data-section="' + h(section.id) + '"><h2>' + h(section.title) + '</h2>' + tasks + '</section>';
    }).join('');
    document.getElementById('app').innerHTML =
      '<header class="topbar"><div><p class="brand">Varsa Group</p><p class="user-line">Shift Checklist &amp; Photos</p></div>' +
      '<div class="toolbar"><a class="help" href="' + h(demo() ? '../tickets/?demo=1' : '../tickets/') + '">? Help</a>' +
      '<a class="back" id="back" href="' + h(homeHref()) + '">Back</a></div></header>' +
      '<div class="wrap">' +
      '<section class="card shift-bar">' +
      '<div><label for="store">Store</label><select id="store">' + defaults.STORES.map(function (name) {
        return '<option' + (state.store === name ? ' selected' : '') + '>' + h(name) + '</option>';
      }).join('') + '</select></div>' +
      '<div><label for="shift-date">Shift Date</label><input id="shift-date" type="date" value="' + h(state.date) + '"></div>' +
      '<div><p class="muted">Employee</p><p id="employee-name"><b>' + h(user.name) + '</b></p></div>' +
      '<div><p class="muted">Completion</p><p class="counter" id="done-count">' + done + ' / ' + total + ' tasks done</p></div>' +
      '<div><button type="button" class="btn" id="submit-top">Submit Shift Report</button></div>' +
      '</section>' +
      (state.flash ? '<div class="flash" id="flash">' + h(state.flash) + '</div>' : '') +
      sections +
      '<section class="card"><label for="shift-notes">Shift Notes / Supply Alerts</label>' +
      '<textarea id="shift-notes" placeholder="Broken squeegee, low washer fluid, out-of-stock syrup BIB">' + h(state.draft.notes) + '</textarea>' +
      '<button type="button" class="btn" id="submit-bottom">Submit Shift Report</button></section>' +
      '</div>';
    fillLivePhotos();
  }
  function fillLivePhotos() {
    defaults.allTasks().forEach(function (task) {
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
              var photo = { id: saved.id, name: file.name || (taskId + '-' + side + '.jpg'), dataUrl: dataUrl, width: out.width, height: out.height, size: out.size, type: 'image/jpeg' };
              if (defaults.allTasks().filter(function (t) { return t.id === taskId; })[0].photo === 'before-after-multi') {
                state.draft.photos[taskId][side] = (state.draft.photos[taskId][side] || []).concat([photo]);
              } else {
                state.draft.photos[taskId][side] = [photo];
              }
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
  function submit() {
    persist();
    storeApi.submit(state.draft).then(function (res) {
      state.flash = res && res.ok ? 'Shift report submitted for ' + state.store + '.' : ((res && res.error) || 'Could not submit the shift report.');
      render();
    });
  }

  document.getElementById('app').addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.id === 'store') {
      persist();
      state.store = t.value;
      loadDraft();
      render();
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
      state.draft.tasks[check] = !!t.checked;
      persist();
      var done = defaults.doneCount(state.draft);
      var total = defaults.allTasks().length;
      var counter = document.getElementById('done-count');
      if (counter) counter.textContent = done + ' / ' + total + ' tasks done';
      return;
    }
    if (t.type === 'file' && t.getAttribute('data-task')) {
      addFiles(t.getAttribute('data-task'), t.getAttribute('data-side'), t.files);
    }
  });
  document.getElementById('app').addEventListener('input', function (ev) {
    if (ev.target.id === 'shift-notes') {
      state.draft.notes = ev.target.value;
      persist();
    }
  });
  document.getElementById('app').addEventListener('click', function (ev) {
    if (ev.target.id === 'submit-top' || ev.target.id === 'submit-bottom') submit();
  });

  loadDraft();
  render();
})();

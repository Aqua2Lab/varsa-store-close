(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE;
  var session = ui.requireSession();
  if (!session) return;
  var kind = ui.qs('kind') === 'end' ? 'end' : 'start';
  var data = store.load();
  var key = session.user.email + '|' + kind + '|' + new Date().toISOString().slice(0, 10);
  var progress = data.progress[key] || { items: {}, startedAt: new Date().toISOString(), cashier: session.user.name };
  function items() {
    var base = (data.checklists[kind] || []).filter(function (item) { return item.enabled !== false; });
    var special = [];
    (data.shiftsLive || []).forEach(function (shift) {
      if (shift.email !== session.user.email && shift.name !== session.user.name) return;
      (shift.tasks || []).forEach(function (task) {
        special.push({ id: 'task-' + task.id, section: 'Assigned by Manager', title: task.title, photo: !!task.photo, special: true });
      });
    });
    return kind === 'start' ? base.concat(special) : base;
  }
  function saveProgress() {
    data.progress[key] = progress;
    store.save(data);
  }
  function render() {
    var list = items();
    var done = list.filter(function (item) { return progress.items[item.id] && progress.items[item.id].done; }).length;
    var rows = list.map(function (item) {
      var st = progress.items[item.id] || {};
      return '<div class="item" data-item="' + ui.h(item.id) + '"><input type="checkbox" data-check="' + ui.h(item.id) + '"' + (st.done ? ' checked' : '') + '>' +
        '<div><b>' + ui.h(item.title) + '</b><div class="muted">' + ui.h(item.section) + (item.photo ? ' · Photo required' : '') + '</div>' +
        (item.photo ? '<input type="file" accept="image/*" data-photo="' + ui.h(item.id) + '">' : '') +
        (item.order ? '<button type="button" class="btn secondary" data-order="' + ui.h(item.title) + '">Needs Ordering</button>' : '') +
        (st.photoName ? '<div class="ok">Photo saved</div>' : '') +
        '</div></div>';
    }).join('');
    document.getElementById('app').innerHTML = ui.header(kind === 'end' ? 'End of Shift' : 'Start of Shift', ui.cashierMenuHref('shift')) +
      '<div class="wrap"><p class="banner" id="sync-banner">Saved on phone · pending sync</p>' +
      '<p><b>' + done + ' / ' + list.length + ' Done</b></p>' + rows +
      '<button type="button" class="btn teal" id="submit-shift"' + (done === list.length ? '' : ' disabled') + '>Shift Complete — Submit</button></div>';
  }
  document.getElementById('app').addEventListener('change', function (ev) {
    var id = ev.target.getAttribute('data-check');
    if (id) {
      progress.items[id] = progress.items[id] || {};
      progress.items[id].done = ev.target.checked;
      progress.items[id].at = new Date().toISOString();
      saveProgress();
      render();
    }
    var photo = ev.target.getAttribute('data-photo');
    if (photo && ev.target.files && ev.target.files[0]) {
      progress.items[photo] = progress.items[photo] || {};
      progress.items[photo].photoName = ev.target.files[0].name;
      saveProgress();
      render();
    }
  });
  document.getElementById('app').addEventListener('click', function (ev) {
    var order = ev.target.getAttribute('data-order');
    if (order) {
      data.orders.push({ id: store.uid('ord'), item: order, store: ui.store(), cashier: session.user.name, status: 'Open', note: 'From checklist', at: new Date().toISOString() });
      store.save(data);
      ev.target.textContent = 'Added to Order Requests';
    }
    if (ev.target.id === 'submit-shift') {
      var started = new Date(progress.startedAt).getTime();
      var late = kind === 'start' && Date.now() - started > 60 * 60 * 1000;
      data.progress[key].status = late ? 'Delayed' : 'On-Time';
      data.progress[key].submittedAt = new Date().toISOString();
      store.save(data);
      document.getElementById('sync-banner').textContent = late ? 'Submitted · Delayed' : 'Submitted · On-Time';
    }
  });
  render();
})();

(function () {
  var ui = VARSA_OPS_UI, store = VARSA_OPS_STORE;
  var session = ui.requireSession({ manager: true });
  if (!session) return;
  var data = store.load();
  var kind = 'start';
  function render() {
    var list = data.checklists[kind] || [];
    document.getElementById('app').innerHTML = ui.header('Checklist Editor', ui.href('../manager/')) +
      '<div class="wrap"><div class="toolbar"><button type="button" data-kind="start" aria-pressed="' + (kind === 'start') + '">Start of Shift</button><button type="button" data-kind="end" aria-pressed="' + (kind === 'end') + '">End of Shift</button></div>' +
      '<div class="card"><label>New item</label><input id="new-item"><button class="btn" id="add-item" type="button">Add Item</button></div>' +
      list.map(function (item, i) {
        return '<div class="card" data-edit="' + ui.h(item.id) + '"><input data-title="' + ui.h(item.id) + '" value="' + ui.h(item.title) + '">' +
          '<label><input type="checkbox" data-photo="' + ui.h(item.id) + '"' + (item.photo ? ' checked' : '') + '> Photo proof</label>' +
          '<label><input type="checkbox" data-enabled="' + ui.h(item.id) + '"' + (item.enabled === false ? '' : ' checked') + '> Enabled</label>' +
          '<button type="button" class="btn secondary" data-up="' + i + '">Move up</button> <button type="button" class="btn secondary" data-remove="' + ui.h(item.id) + '">Remove</button></div>';
      }).join('') + '</div>';
  }
  document.getElementById('app').addEventListener('click', function (ev) {
    var k = ev.target.getAttribute('data-kind');
    if (k) { kind = k; render(); }
    if (ev.target.id === 'add-item') {
      data.checklists[kind].push({ id: store.uid('item'), section: kind === 'end' ? 'End of Shift' : 'Start of Shift', title: document.getElementById('new-item').value, photo: false, order: false, enabled: true });
      store.save(data); render();
    }
    var up = ev.target.getAttribute('data-up');
    if (up != null && Number(up) > 0) {
      var list = data.checklists[kind];
      var i = Number(up);
      var tmp = list[i - 1]; list[i - 1] = list[i]; list[i] = tmp;
      store.save(data); render();
    }
    var rm = ev.target.getAttribute('data-remove');
    if (rm) {
      data.checklists[kind] = data.checklists[kind].filter(function (item) { return item.id !== rm; });
      store.save(data); render();
    }
  });
  document.getElementById('app').addEventListener('change', function (ev) {
    var title = ev.target.getAttribute('data-title');
    var photo = ev.target.getAttribute('data-photo');
    var en = ev.target.getAttribute('data-enabled');
    data.checklists[kind].forEach(function (item) {
      if (title && item.id === title) item.title = ev.target.value;
      if (photo && item.id === photo) item.photo = ev.target.checked;
      if (en && item.id === en) item.enabled = ev.target.checked;
    });
    store.save(data);
  });
  render();
})();

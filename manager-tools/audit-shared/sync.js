/* Background sync. The screen never waits on this.
   Each queued save uses audit id + item id. The server updates that same row. */
(function (root) {
  var ENV = null;
  var status = { configured: false, online: true, pending: 0, syncing: false, failed: false, activeId: '', queue: [] };
  var failedIds = {};
  var listeners = [];
  var timer = null;
  var delayMs = 2500;
  var flushing = false;

  function emit() {
    var snap = {
      configured: status.configured,
      online: status.online,
      pending: status.pending,
      syncing: status.syncing
    };
    listeners.forEach(function (fn) {
      try { fn(snap); } catch (e) { /* keep the queue moving */ }
    });
  }

  function queueEntry(row) {
    var payload = row.payload || {};
    var answer = payload.answer || {};
    var item = payload.item || {};
    var photo = payload.photo || {};
    return {
      id: row.id,
      kind: row.kind || '',
      itemId: answer.itemId || item.itemId || payload.itemId || '',
      prompt: answer.prompt || item.prompt || payload.prompt || photo.label || ''
    };
  }

  function refreshPending() {
    return root.AuditDB.all('queue').then(function (rows) {
      var live = {};
      status.queue = rows.map(function (row) {
        live[row.id] = true;
        return queueEntry(row);
      });
      Object.keys(failedIds).forEach(function (id) { if (!live[id]) delete failedIds[id]; });
      status.pending = rows.length;
      status.failed = Object.keys(failedIds).length > 0;
      if (!rows.length) status.activeId = '';
      emit();
      return rows;
    });
  }

  function configured() {
    if (root.AUDIT_MOCK) return true;
    return root.AuditFormat.isConfiguredUrl(ENV && ENV.webAppUrl);
  }

  function stampOf(payload) {
    if (!payload) return '';
    var audit = payload.audit || payload.approval || {};
    return String(audit.updatedAt || payload.updatedAt || payload.ackedAt || '');
  }

  function enqueue(record) {
    var row = {
      id: record.dedupeKey,
      dedupeKey: record.dedupeKey,
      kind: record.kind,
      photoId: record.photoId || '',
      slot: record.slot || 0,
      payload: record.payload,
      enqueuedAt: Date.now()
    };
    return root.AuditDB.change('queue', record.dedupeKey, function (existing) {
      if (existing && stampOf(existing.payload) > stampOf(record.payload)) return null;
      if (existing && existing.enqueuedAt) row.enqueuedAt = existing.enqueuedAt;
      return row;
    }).then(function (wrote) {
      return refreshPending().then(function () {
        if (wrote) schedule(50);
      });
    });
  }

  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(flush, ms == null ? delayMs : ms);
  }

  function jsonp(params) {
    return new Promise(function (resolve, reject) {
      var cb = 'vaudit_' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
      var script = document.createElement('script');
      var timerId = setTimeout(function () { cleanup(); reject(new Error('offline')); }, 20000);
      function cleanup() {
        clearTimeout(timerId);
        try { delete root[cb]; } catch (e) { root[cb] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      }
      root[cb] = function (data) { cleanup(); resolve(data); };
      script.onerror = function () { cleanup(); reject(new Error('offline')); };
      var qs = Object.keys(params).map(function (k) {
        return encodeURIComponent(k) + '=' + encodeURIComponent(params[k] == null ? '' : params[k]);
      }).join('&');
      script.src = ENV.webAppUrl + '?' + qs + '&callback=' + cb;
      document.body.appendChild(script);
    });
  }

  function postReal(payload) {
    return fetch(ENV.webAppUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (res.type === 'opaque') return null;
      return res.text().then(function (text) {
        try { return JSON.parse(text); } catch (e) { return null; }
      });
    });
  }

  function confirm(payload) {
    var answer = payload.answer || {};
    var audit = payload.audit || {};
    return jsonp({
      action: 'confirm',
      kind: payload.action,
      auditId: audit.id || payload.auditId || '',
      itemId: answer.itemId || payload.itemId || '',
      updatedAt: (answer.updatedAt || audit.updatedAt || payload.updatedAt || payload.ackedAt || '')
    });
  }

  function postFallback(payload) {
    return fetch(ENV.webAppUrl, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload)
    }).then(function () { return wait(900); }).then(function () {
      return confirm(payload);
    }).then(function (checked) {
      if (checked && checked.ok && checked.found) return checked;
      throw new Error('not confirmed');
    });
  }

  function callApi(payload) {
    if (root.AUDIT_MOCK) {
      var ready = root.AUDIT_MOCK.ready || Promise.resolve();
      return ready.then(function () { return root.AUDIT_MOCK.handle(payload); });
    }
    return postReal(payload).then(function (res) {
      if (res && res.ok) return res;
      return postFallback(payload);
    }, function () {
      return postFallback(payload);
    });
  }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function withPhoto(item) {
    if (item.kind !== 'photo' || !item.photoId) return Promise.resolve(item.payload);
    return root.AuditDB.get('photos', item.photoId).then(function (photo) {
      if (!photo || !photo.blob) return null;
      return root.AuditPhotos.blobToDataUrl(photo.blob).then(function (dataUrl) {
        var payload = JSON.parse(JSON.stringify(item.payload));
        payload.photo = payload.photo || {};
        payload.photo.dataUrl = dataUrl;
        payload.photo.slot = item.slot;
        return payload;
      });
    });
  }

  function forget(id) {
    return root.AuditDB.del('queue', id).then(function () {
      status.queue = (status.queue || []).filter(function (row) { return row.id !== id; });
      status.pending = status.queue.length;
      delete failedIds[id];
      if (status.activeId === id) status.activeId = '';
      status.failed = Object.keys(failedIds).length > 0;
      emit();
    });
  }

  function flush() {
    if (flushing) return Promise.resolve();
    status.configured = configured();
    status.online = navigator.onLine;
    if (!status.configured || !status.online) {
      status.syncing = false;
      return refreshPending();
    }
    flushing = true;
    status.syncing = true;
    emit();
    return root.AuditDB.all('queue').then(function (rows) {
      rows.sort(function (a, b) { return a.enqueuedAt - b.enqueuedAt; });
      var chain = Promise.resolve();
      rows.forEach(function (item) {
        chain = chain.then(function () {
          if (!navigator.onLine) throw new Error('offline');
          status.activeId = item.id;
          emit();
          return withPhoto(item).then(function (payload) {
            if (!payload) return forget(item.id);
            return callApi(payload).then(function (res) {
              if (res && res.pin) return forget(item.id);
              if (!res || !res.ok) throw new Error((res && res.error) || 'not confirmed');
              return rememberLinks(item, res).then(function () {
                return forget(item.id);
              });
            });
          });
        });
      });
      return chain;
    }).then(function () {
      status.failed = false;
      status.activeId = '';
      failedIds = {};
      delayMs = 2500;
    }, function () {
      if (status.activeId) failedIds[status.activeId] = true;
      status.failed = true;
      status.activeId = '';
      delayMs = Math.min(delayMs * 2, 60000);
      schedule(delayMs);
    }).then(function () {
      flushing = false;
      status.syncing = false;
      status.online = navigator.onLine;
      status.configured = configured();
      return refreshPending();
    }).then(function () {
      if (status.pending && status.online && status.configured) schedule(400);
    });
  }

  function rememberLinks(item, res) {
    if (!res || (!res.photo1 && !res.photo2)) return Promise.resolve();
    var answer = item.payload && item.payload.answer;
    var audit = item.payload && item.payload.audit;
    if (!answer || !audit) return Promise.resolve();
    var key = root.AuditFormat.answerKey(audit.id, answer.itemId);
    return root.AuditDB.get('answers', key).then(function (row) {
      if (!row) return;
      if (res.photo1) row.photo1 = res.photo1;
      if (res.photo2) row.photo2 = res.photo2;
      return root.AuditDB.put('answers', row);
    });
  }

  var warmed = false;
  function warm() {
    if (warmed) return;
    warmed = true;
    read('ping', {});
  }

  function post(payload) {
    status.configured = configured();
    status.online = navigator.onLine;
    if (!status.configured) return Promise.resolve({ ok: false, error: 'Not connected yet' });
    if (!status.online) return Promise.resolve({ ok: false, error: 'Offline' });
    return callApi(payload).catch(function () {
      return { ok: false, error: 'Offline' };
    });
  }

  function read(action, params) {
    status.configured = configured();
    status.online = navigator.onLine;
    if (!status.configured) return Promise.resolve({ ok: false, error: 'Not connected yet' });
    if (!status.online) return Promise.resolve({ ok: false, error: 'Offline' });
    params = params || {};
    params.action = action;
    return readOnce(params).catch(function () {
      return readOnce(params);
    }).catch(function () {
      return { ok: false, error: 'Offline' };
    });
  }

  function readOnce(params) {
    if (root.AUDIT_MOCK) {
      var ready = root.AUDIT_MOCK.ready || Promise.resolve();
      return ready.then(function () { return root.AUDIT_MOCK.handle(params); });
    }
    return jsonp(params);
  }

  function retry(id) {
    if (id) delete failedIds[id];
    else failedIds = {};
    status.failed = Object.keys(failedIds).length > 0;
    status.online = navigator.onLine;
    delayMs = 2500;
    if (!status.online || !status.configured) {
      emit();
      return Promise.resolve();
    }
    return flush();
  }

  function start(env) {
    ENV = env;
    status.configured = configured();
    status.online = navigator.onLine;
    window.addEventListener('online', function () {
      status.online = true;
      delayMs = 2500;
      flush();
    });
    window.addEventListener('offline', function () {
      status.online = false;
      emit();
    });
    return refreshPending().then(function () { schedule(400); });
  }

  root.AuditSync = {
    start: start,
    warm: warm,
    enqueue: enqueue,
    flush: flush,
    retry: retry,
    read: read,
    post: post,
    onStatus: function (fn) { listeners.push(fn); fn(status); },
    getStatus: function () {
      status.configured = configured();
      status.online = navigator.onLine;
      return {
        configured: status.configured,
        online: status.online,
        pending: status.pending,
        syncing: status.syncing,
        failed: status.failed,
        queue: (status.queue || []).map(function (row) {
          return {
            id: row.id,
            kind: row.kind,
            itemId: row.itemId,
            prompt: row.prompt,
            active: row.id === status.activeId,
            failed: !!failedIds[row.id]
          };
        })
      };
    }
  };
})(typeof self !== 'undefined' ? self : this);

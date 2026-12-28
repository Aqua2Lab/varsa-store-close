/* Offline queue and automatic sync for the cashier daily checklist. */
(function (root) {
  'use strict';

  var db = root.CashierChecklistDB;
  var photosApi = root.CashierChecklistPhotos;
  var syncing = false;

  function session() {
    try { return JSON.parse(localStorage.getItem('varsa.portal.session.v1') || 'null'); } catch (e) { return null; }
  }
  function demo() {
    var s = session();
    return !!(s && s.demo);
  }
  function token() {
    var s = session();
    if (!s || s.demo || !s.token) return '';
    return s.token;
  }
  function apiUrl() {
    try { return (typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.WEB_APP_URL) || ''; } catch (e) { return ''; }
  }
  function post(action, payload) {
    var url = apiUrl();
    if (!url || typeof fetch !== 'function') return Promise.resolve({ ok: false, error: 'The portal API URL is not set yet.' });
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload || {} })
    }).then(function (res) { return res.json(); }).catch(function () {
      return { ok: false, error: 'The portal could not reach the server. Try again.' };
    });
  }
  function draftId(email, date, store) {
    return [String(email || '').toLowerCase(), date || '', store || ''].join('|');
  }
  function photoId(email, date, store, taskId, side) {
    return [String(email || '').toLowerCase(), date || '', store || '', taskId || '', side || ''].join('|');
  }

  function blankDraft(user, store, date) {
    return {
      id: draftId(user && user.email, date, store),
      email: user && user.email,
      name: user && user.name,
      store: store,
      date: date,
      notes: '',
      items: {},
      updatedAt: new Date().toISOString()
    };
  }

  function loadDraft(user, store, date) {
    var id = draftId(user && user.email, date, store);
    return db.get('drafts', id).then(function (row) {
      return row || blankDraft(user, store, date);
    });
  }

  function saveDraft(draft) {
    draft.updatedAt = new Date().toISOString();
    return db.put('drafts', draft).then(function () { return draft; });
  }

  function enqueue(job) {
    job.tries = job.tries || 0;
    job.updatedAt = new Date().toISOString();
    return db.put('queue', job);
  }

  function pendingCount() {
    return db.all('queue').then(function (rows) { return (rows || []).length; });
  }

  function savePhoto(draft, taskId, side, file) {
    return photosApi.compressFile(file).then(function (out) {
      var id = photoId(draft.email, draft.date, draft.store, taskId, side);
      var row = {
        id: id,
        email: draft.email,
        date: draft.date,
        store: draft.store,
        taskId: taskId,
        side: side,
        blob: out.blob,
        width: out.width,
        height: out.height,
        size: out.size,
        type: 'image/jpeg',
        remoteId: '',
        updatedAt: new Date().toISOString()
      };
      draft.items[taskId] = draft.items[taskId] || { done: false, notes: '', photos: {} };
      draft.items[taskId].photos = draft.items[taskId].photos || {};
      draft.items[taskId].photos[side] = { id: id, local: true };
      return db.put('photos', row).then(function () { return saveDraft(draft); }).then(function () {
        return enqueue({
          id: 'photo:' + id,
          kind: 'photo',
          photoId: id,
          draftId: draft.id
        });
      }).then(function () { return row; });
    });
  }

  function photoUrl(id) {
    return db.get('photos', id).then(function (row) {
      if (!row || !row.blob) return '';
      return URL.createObjectURL(row.blob);
    });
  }

  function reportFromDraft(draft, items) {
    var tasks = (items || []).map(function (item) {
      var st = (draft.items && draft.items[item.id]) || {};
      var photos = st.photos || {};
      return {
        id: item.id,
        title: item.title,
        section: item.section,
        done: !!st.done,
        notes: st.notes || '',
        photos: {
          before: photos.before && photos.before.remoteId ? { id: photos.before.remoteId } : (photos.before || null),
          after: photos.after && photos.after.remoteId ? { id: photos.after.remoteId } : (photos.after || null)
        }
      };
    });
    return {
      id: draft.id,
      store: draft.store,
      date: draft.date,
      email: draft.email,
      name: draft.name,
      notes: draft.notes || '',
      tasks: tasks,
      done: tasks.filter(function (t) { return t.done; }).length,
      total: tasks.length
    };
  }

  function queueReport(draft, items) {
    var report = reportFromDraft(draft, items);
    return enqueue({
      id: 'report:' + draft.id,
      kind: 'report',
      draftId: draft.id,
      report: report
    });
  }

  function uploadPhotoJob(job) {
    return db.get('photos', job.photoId).then(function (photo) {
      if (!photo) return db.del('queue', job.id);
      if (photo.remoteId) return db.del('queue', job.id);
      if (demo() || !token()) {
        photo.remoteId = 'local-' + photo.id;
        return db.put('photos', photo).then(function () { return db.del('queue', job.id); });
      }
      return photosApi.blobToDataUrl(photo.blob).then(function (dataUrl) {
        return post('cashierPhoto', {
          token: token(),
          clientPhotoId: photo.id,
          store: photo.store,
          date: photo.date,
          taskId: photo.taskId,
          side: photo.side,
          dataUrl: dataUrl
        }).then(function (res) {
          if (!res || !res.ok) throw new Error((res && res.error) || 'Photo sync failed.');
          photo.remoteId = res.id;
          return db.put('photos', photo).then(function () {
            return db.get('drafts', job.draftId).then(function (draft) {
              if (draft && draft.items[photo.taskId] && draft.items[photo.taskId].photos) {
                draft.items[photo.taskId].photos[photo.side] = { id: photo.id, remoteId: res.id };
                return saveDraft(draft);
              }
            });
          }).then(function () { return db.del('queue', job.id); });
        });
      });
    });
  }

  function uploadReportJob(job) {
    return db.get('drafts', job.draftId).then(function (draft) {
      var report = job.report;
      if (draft) {
        report = reportFromDraft(draft, (job.report && job.report.tasks) || []);
        (report.tasks || []).forEach(function (task) {
          var st = draft.items[task.id] || {};
          var photos = st.photos || {};
          task.photos = {
            before: photos.before && photos.before.remoteId ? { id: photos.before.remoteId } : null,
            after: photos.after && photos.after.remoteId ? { id: photos.after.remoteId } : null
          };
        });
      }
      if (demo() || !token()) {
        report.submittedAt = new Date().toISOString();
        return db.put('reports', report).then(function () { return db.del('queue', job.id); });
      }
      return post('cashierSync', { token: token(), report: report }).then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || 'Checklist sync failed.');
        return db.put('reports', res.report || report).then(function () { return db.del('queue', job.id); });
      });
    });
  }

  function syncNow() {
    if (syncing) return pendingCount().then(function (n) { return { ok: true, pending: n, syncing: true }; });
    if (!navigator.onLine) {
      return pendingCount().then(function (n) { return { ok: false, offline: true, pending: n }; });
    }
    syncing = true;
    return db.all('queue').then(function (jobs) {
      jobs = (jobs || []).slice().sort(function (a, b) {
        if (a.kind === b.kind) return 0;
        return a.kind === 'photo' ? -1 : 1;
      });
      var chain = Promise.resolve();
      jobs.forEach(function (job) {
        chain = chain.then(function () {
          var run = job.kind === 'photo' ? uploadPhotoJob(job) : uploadReportJob(job);
          return run.catch(function (err) {
            job.tries = (job.tries || 0) + 1;
            job.error = err && err.message ? err.message : 'Sync failed';
            return db.put('queue', job);
          });
        });
      });
      return chain;
    }).then(function () {
      syncing = false;
      return pendingCount().then(function (n) { return { ok: n === 0, pending: n }; });
    }).catch(function (err) {
      syncing = false;
      return pendingCount().then(function (n) {
        return { ok: false, pending: n, error: err && err.message ? err.message : 'Sync failed' };
      });
    });
  }

  function statusText(pending, online, busy) {
    if (busy) return 'Syncing…';
    if (!online && !pending) return 'Offline · Checklist saved on phone — will sync automatically';
    if (!online) return 'Offline · ' + pending + ' item' + (pending === 1 ? '' : 's') + ' saved on phone — will sync automatically';
    if (pending) return 'Online · ' + pending + ' item' + (pending === 1 ? '' : 's') + ' waiting to sync';
    return 'Online · All synced';
  }

  function listReports(filter) {
    if (demo() || !token()) {
      return db.all('reports').then(function (rows) {
        return {
          ok: true,
          reports: (rows || []).filter(function (r) {
            if (filter && filter.store && r.store !== filter.store) return false;
            if (filter && filter.date && r.date !== filter.date) return false;
            return true;
          })
        };
      });
    }
    return post('cashierList', { token: token(), store: filter && filter.store, date: filter && filter.date });
  }

  function remotePhotoSrc(fileId) {
    if (!fileId) return Promise.resolve('');
    if (String(fileId).indexOf('local-') === 0) {
      return photoUrl(String(fileId).slice(6));
    }
    if (demo() || !token()) return photoUrl(fileId);
    return post('cashierPhotoGet', { token: token(), fileId: fileId }).then(function (res) {
      if (!res || !res.ok || !res.base64) return '';
      return 'data:' + (res.mimeType || 'image/jpeg') + ';base64,' + res.base64;
    });
  }

  root.CashierChecklistSync = {
    draftId: draftId,
    photoId: photoId,
    loadDraft: loadDraft,
    saveDraft: saveDraft,
    savePhoto: savePhoto,
    photoUrl: photoUrl,
    queueReport: queueReport,
    pendingCount: pendingCount,
    syncNow: syncNow,
    statusText: statusText,
    listReports: listReports,
    remotePhotoSrc: remotePhotoSrc,
    isSyncing: function () { return syncing; }
  };
})(typeof window !== 'undefined' ? window : global);

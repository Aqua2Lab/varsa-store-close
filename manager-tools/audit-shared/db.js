/* IndexedDB for one audit environment. The database name is the storage namespace. */
(function (root) {
  var db = null;
  var name = '';

  function open(dbName) {
    name = dbName;
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(dbName, 3);
      req.onupgradeneeded = function () {
        var base = req.result;
        ['audits', 'answers', 'photos', 'queue', 'meta', 'review', 'checks', 'checkAnswers', 'approvals', 'approvalItems'].forEach(function (store) {
          if (!base.objectStoreNames.contains(store)) base.createObjectStore(store, { keyPath: 'id' });
        });
      };
      req.onsuccess = function () { db = req.result; resolve(db); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function tx(store, mode) {
    return db.transaction(store, mode).objectStore(store);
  }

  function reqToPromise(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function put(store, value) {
    return reqToPromise(tx(store, 'readwrite').put(value));
  }

  function get(store, id) {
    return reqToPromise(tx(store, 'readonly').get(id));
  }

  function del(store, id) {
    return reqToPromise(tx(store, 'readwrite').delete(id));
  }

  function all(store) {
    return reqToPromise(tx(store, 'readonly').getAll());
  }

  function change(storeName, id, mutate) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, 'readwrite');
      var store = tx.objectStore(storeName);
      var getReq = store.get(id);
      var wrote = false;
      getReq.onsuccess = function () {
        var next = mutate(getReq.result);
        if (!next) return;
        wrote = true;
        store.put(next);
      };
      tx.oncomplete = function () { resolve(wrote); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  function meta(id, value) {
    if (arguments.length === 1) {
      return get('meta', id).then(function (row) { return row ? row.value : undefined; });
    }
    return put('meta', { id: id, value: value });
  }

  root.AuditDB = {
    open: open,
    put: put,
    get: get,
    del: del,
    all: all,
    change: change,
    meta: meta,
    name: function () { return name; }
  };
})(typeof self !== 'undefined' ? self : this);

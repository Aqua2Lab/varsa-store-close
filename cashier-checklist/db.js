/* IndexedDB for the cashier daily checklist. Photos stay as blobs so localStorage quota is never used. */
(function (root) {
  'use strict';

  var DB_NAME = 'varsa.cashier.checklist.v1';
  var db = null;

  function open() {
    if (db) return Promise.resolve(db);
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var base = req.result;
        if (!base.objectStoreNames.contains('drafts')) base.createObjectStore('drafts', { keyPath: 'id' });
        if (!base.objectStoreNames.contains('photos')) base.createObjectStore('photos', { keyPath: 'id' });
        if (!base.objectStoreNames.contains('queue')) base.createObjectStore('queue', { keyPath: 'id' });
        if (!base.objectStoreNames.contains('reports')) base.createObjectStore('reports', { keyPath: 'id' });
      };
      req.onsuccess = function () { db = req.result; resolve(db); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function store(name, mode) {
    return db.transaction(name, mode).objectStore(name);
  }

  function reqToPromise(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function put(name, value) {
    return open().then(function () { return reqToPromise(store(name, 'readwrite').put(value)); });
  }
  function get(name, id) {
    return open().then(function () { return reqToPromise(store(name, 'readonly').get(id)); });
  }
  function del(name, id) {
    return open().then(function () { return reqToPromise(store(name, 'readwrite').delete(id)); });
  }
  function all(name) {
    return open().then(function () { return reqToPromise(store(name, 'readonly').getAll()); });
  }

  root.CashierChecklistDB = {
    NAME: DB_NAME,
    open: open,
    put: put,
    get: get,
    del: del,
    all: all
  };
})(typeof window !== 'undefined' ? window : global);

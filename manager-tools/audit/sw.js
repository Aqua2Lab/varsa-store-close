var AUDIT_CACHE = 'varsa-audit-live-v1';
var AUDIT_CACHE_PREFIX = 'varsa-audit-live-';
var AUDIT_ASSETS = [
  'index.html',
  'review.html',
  'env.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  '../audit-shared/app.css',
  '../audit-shared/checklist.js',
  '../audit-shared/format.js',
  '../audit-shared/db.js',
  '../audit-shared/photos.js',
  '../audit-shared/sync.js',
  '../audit-shared/icons.js',
  '../audit-shared/mock.js',
  '../audit-shared/walk.js',
  '../audit-shared/review.js'
];
importScripts('../audit-shared/sw-core.js');

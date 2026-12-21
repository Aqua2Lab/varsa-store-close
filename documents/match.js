/* Pay stub and document matching. Exact first + last name only. No substring matches. */
(function (root) {
  'use strict';

  var MAX_DOC_BYTES = 10 * 1024 * 1024;

  function normalizeName(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/['’.]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }
  function nameParts(fullName) {
    var parts = normalizeName(fullName).split(' ').filter(Boolean);
    if (parts.length < 2) return { first: parts[0] || '', last: '' };
    return { first: parts[0], last: parts[parts.length - 1] };
  }
  function fileBase(fileName) {
    return String(fileName || '').replace(/\.[^.]+$/, '');
  }
  function tokens(fileName) {
    return fileBase(fileName).split(/[_\s-]+/).filter(Boolean).map(normalizeName);
  }
  function paystubPeriod(fileName, folderName) {
    var file = String(fileName || '');
    var folder = String(folderName || '');
    var dated = /^(\d{4}-\d{2}-\d{2})_to_(\d{4}-\d{2}-\d{2})_/i.exec(file);
    if (dated) return { start: dated[1], end: dated[2], label: dated[1] + ' to ' + dated[2] };
    var week = /Week\s+(\d{4}-\d{2}-\d{2})\s+to\s+(\d{4}-\d{2}-\d{2})(?:\s+\(Paid\s+(\d{4}-\d{2}-\d{2})\))?/i.exec(folder);
    if (week) {
      return {
        start: week[1],
        end: week[2],
        paid: week[3] || '',
        label: week[1] + ' to ' + week[2] + (week[3] ? ' · Paid ' + week[3] : '')
      };
    }
    return { start: '', end: '', label: folder || fileBase(file) };
  }
  function paystubMatches(fileName, fullName) {
    var person = nameParts(fullName);
    if (!person.first || !person.last) return false;
    var base = fileBase(fileName);
    var dated = /^\d{4}-\d{2}-\d{2}_to_\d{4}-\d{2}-\d{2}_Paystub_([^_]+)_([^_.]+)$/i.exec(base);
    if (dated) {
      return normalizeName(dated[1]) === person.last && normalizeName(dated[2]) === person.first;
    }
    var parts = tokens(fileName);
    if (parts.length < 2) return false;
    return parts[0] === person.last && parts[1] === person.first;
  }
  function folderMatchesEmployee(folderName, person) {
    var folder = normalizeName(folderName);
    var full = normalizeName(person && person.name);
    var empId = normalizeName(person && person.empId);
    if (!folder) return false;
    if (full && folder === full) return true;
    if (empId && folder === empId) return true;
    return false;
  }
  function allowedFile(files, fileId) {
    var id = String(fileId || '');
    if (!id) return null;
    var i;
    for (i = 0; i < (files || []).length; i++) {
      if (String(files[i].id) === id) return files[i];
    }
    return null;
  }
  function sortNewest(items) {
    return (items || []).slice().sort(function (a, b) {
      var ae = a.end || a.start || '';
      var be = b.end || b.start || '';
      if (ae !== be) return ae < be ? 1 : -1;
      return String(a.fileName || '').localeCompare(String(b.fileName || ''));
    });
  }
  function canDownload(allowed, fileId, size) {
    var file = allowedFile(allowed, fileId);
    if (!file) return { ok: false, unauthorized: true, code: 403, error: 'That document is not available for this sign-in.' };
    if (size != null && Number(size) > MAX_DOC_BYTES) {
      return { ok: false, error: 'That file is too large to open here.' };
    }
    return { ok: true, file: file };
  }

  var API = {
    MAX_DOC_BYTES: MAX_DOC_BYTES,
    normalizeName: normalizeName,
    nameParts: nameParts,
    paystubPeriod: paystubPeriod,
    paystubMatches: paystubMatches,
    folderMatchesEmployee: folderMatchesEmployee,
    allowedFile: allowedFile,
    sortNewest: sortNewest,
    canDownload: canDownload
  };
  root.VARSA_DOCS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

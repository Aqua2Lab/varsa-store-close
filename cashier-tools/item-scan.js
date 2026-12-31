/* Camera barcode scan for Item Not Scanning.
   Uses the same counting-app stack: @zxing/library 0.21.3, ScannerKit
   (scanner.js), BarcodeDetector formats, back camera, 3-frame lock,
   UPC-E expanded to UPC-A, beep + vibrate. Catalog matching is skipped
   here because a won't-scan item may be missing from the store list. */
(function (root) {
  'use strict';

  var SCAN_FORMATS = ['upc_e', 'upc_a', 'ean_13', 'ean_8'];
  var CONFIRM_FRAMES = 3;
  var actx = null;
  var scanStream = null;
  var scanGen = 0;
  var scanTimer = 0;
  var scanMiss = 0;
  var detectorPromise = null;
  var scanConfirm = null;
  var locked = '';
  var torchOn = false;
  var grabCanvas = null;
  var grabCtx = null;
  var field = null;
  var overlay = null;
  var statusEl = null;
  var upcEl = null;
  var camEl = null;
  var videoEl = null;
  var torchBtn = null;
  var msgEl = null;

  function $(sel, r) { return (r || document).querySelector(sel); }

  function getScanConfirm() {
    if (!scanConfirm && root.ScannerKit && ScannerKit.createScanConfirmer) {
      scanConfirm = ScannerKit.createScanConfirmer(CONFIRM_FRAMES);
    }
    return scanConfirm;
  }
  function resetScanConfirm() { if (scanConfirm) scanConfirm.reset(); }

  function beep() {
    try {
      actx = actx || new (root.AudioContext || root.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = 'square';
      o.frequency.value = 1800;
      g.gain.setValueAtTime(0.25, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.15);
      o.connect(g);
      g.connect(actx.destination);
      o.start();
      o.stop(actx.currentTime + 0.15);
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate(80);
  }

  function stopScanCamera() {
    scanGen++;
    if (scanTimer) { clearTimeout(scanTimer); scanTimer = 0; }
    if (scanStream) {
      scanStream.getTracks().forEach(function (t) { t.stop(); });
      scanStream = null;
    }
    if (videoEl && videoEl.srcObject) videoEl.srcObject = null;
    torchOn = false;
    if (torchBtn) { torchBtn.hidden = true; torchBtn.classList.remove('on'); }
  }

  function openScanCamera() {
    var attempts = [
      { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, advanced: [{ focusMode: 'continuous' }] }, audio: false },
      { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
      { video: { facingMode: 'environment' }, audio: false }
    ];
    var stream, err, i;
    function tryNext(idx) {
      if (idx >= attempts.length) return Promise.reject(err || new Error('camera'));
      return navigator.mediaDevices.getUserMedia(attempts[idx]).then(function (s) {
        return s;
      }).catch(function (e) {
        err = e;
        return tryNext(idx + 1);
      });
    }
    return tryNext(0).then(function (s) {
      stream = s;
      var track = stream.getVideoTracks()[0];
      var caps = {};
      try { caps = track.getCapabilities ? track.getCapabilities() : {}; } catch (e) { caps = {}; }
      var ready = Promise.resolve();
      try {
        if (caps.focusMode && caps.focusMode.indexOf('continuous') >= 0) {
          ready = track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(function () {});
        }
      } catch (e) {}
      return ready.then(function () {
        if (torchBtn) {
          var hasTorch = !!(caps.torch || (caps.fillLightMode && caps.fillLightMode.indexOf('torch') >= 0));
          torchBtn.hidden = !hasTorch;
        }
        return stream;
      });
    });
  }

  function setTorch(on) {
    if (!scanStream) return Promise.resolve();
    var track = scanStream.getVideoTracks()[0];
    if (!track || !track.applyConstraints) return Promise.resolve();
    return track.applyConstraints({ advanced: [{ torch: !!on }] }).then(function () {
      torchOn = !!on;
      if (torchBtn) torchBtn.classList.toggle('on', torchOn);
    }).catch(function () {});
  }

  function ensureDetector() {
    if (!('BarcodeDetector' in root)) return Promise.resolve(null);
    if (!detectorPromise) {
      detectorPromise = (async function () {
        try {
          var want = SCAN_FORMATS.slice();
          var formats = want;
          if (BarcodeDetector.getSupportedFormats) {
            var ok = await BarcodeDetector.getSupportedFormats();
            formats = want.filter(function (f) { return ok.indexOf(f) >= 0; });
          }
          if (!formats.length) return null;
          return new BarcodeDetector({ formats: formats });
        } catch (e) { return null; }
      })();
    }
    return detectorPromise;
  }

  function ensureGrab() {
    if (!grabCanvas) {
      grabCanvas = document.createElement('canvas');
      grabCtx = grabCanvas.getContext('2d', { willReadFrequently: true });
    }
  }

  function guideImage(v) {
    var W = v.videoWidth, H = v.videoHeight;
    if (!W || !H || !camEl) return null;
    var frame = camEl.querySelector('.frame');
    if (!frame) return null;
    ensureGrab();
    var vr = v.getBoundingClientRect(), fr = frame.getBoundingClientRect();
    var k = Math.max(vr.width / W, vr.height / H), ox = (vr.width - W * k) / 2, oy = (vr.height - H * k) / 2;
    var padX = fr.width * 0.12, padY = fr.height * 0.22;
    var sx = (fr.left - vr.left - padX - ox) / k, sy = (fr.top - vr.top - padY - oy) / k;
    var sw = (fr.width + padX * 2) / k, sh = (fr.height + padY * 2) / k;
    sx = Math.max(0, sx); sy = Math.max(0, sy); sw = Math.min(W - sx, sw); sh = Math.min(H - sy, sh);
    if (sw < 24 || sh < 24) return null;
    var dw = Math.round(sw), dh = Math.round(sh);
    grabCanvas.width = dw; grabCanvas.height = dh; grabCtx.imageSmoothingEnabled = false;
    grabCtx.drawImage(v, sx, sy, sw, sh, 0, 0, dw, dh);
    var img = grabCtx.getImageData(0, 0, dw, dh);
    return { data: img.data, width: dw, height: dh };
  }

  function fullImage(v) {
    var W = v.videoWidth, H = v.videoHeight;
    if (!W || !H) return null;
    ensureGrab();
    var scale = Math.min(1, 1280 / Math.max(W, H)), dw = Math.round(W * scale), dh = Math.round(H * scale);
    grabCanvas.width = dw; grabCanvas.height = dh; grabCtx.imageSmoothingEnabled = scale === 1 ? false : true;
    grabCtx.drawImage(v, 0, 0, dw, dh);
    var img = grabCtx.getImageData(0, 0, dw, dh);
    return { data: img.data, width: dw, height: dh };
  }

  function showUpc(info) {
    if (!upcEl) return;
    upcEl.textContent = info.upca || info.code || '';
  }

  function fillField(info) {
    if (!field || !info || !info.code) return;
    field.value = info.upca || info.code;
    field.classList.remove('invalid');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function closeOverlay() {
    stopScanCamera();
    locked = '';
    resetScanConfirm();
    if (overlay) overlay.hidden = true;
    document.body.classList.remove('scan-open');
  }

  function showDenied() {
    var text = 'Camera access was blocked. Type the barcode instead.';
    if (statusEl) statusEl.textContent = text;
    if (msgEl) { msgEl.hidden = false; msgEl.textContent = text; }
    if (root.DOC_API && DOC_API.say) DOC_API.say(text, true, 6000);
  }

  function lockCode(info) {
    if (!info || !info.code || locked) return;
    locked = info.code;
    beep();
    stopScanCamera();
    if (camEl) camEl.classList.add('locked');
    if (statusEl) statusEl.textContent = 'Barcode scanned';
    showUpc(info);
    fillField(info);
    setTimeout(closeOverlay, 280);
  }

  function considerCameraHit(info) {
    var confirmer = getScanConfirm();
    if (!confirmer) { if (info && info.code) lockCode(info); return; }
    if (!info || !info.code) {
      confirmer.reset();
      if (!locked && statusEl && /Hold steady/.test(String(statusEl.textContent || ''))) {
        statusEl.textContent = 'Point the camera at a barcode';
      }
      return;
    }
    var hit = confirmer.push(info);
    if (!hit) {
      if (!locked && statusEl) statusEl.textContent = 'Hold steady on the barcode';
      return;
    }
    lockCode(hit);
  }

  async function readFrame(v, gen) {
    if (gen !== scanGen || locked) return;
    try {
      var det = await ensureDetector();
      if (gen !== scanGen || locked) return;
      if (det) {
        var found = await det.detect(v);
        if (found && found.length && root.ScannerKit) {
          var info = ScannerKit.normalizeBarcode(found[0].rawValue, found[0].format);
          if (info && info.code) { considerCameraHit(info); return; }
        }
      }
    } catch (e) {}
    if (typeof ZXing === 'undefined' || !root.ScannerKit) { considerCameraHit(null); return; }
    scanMiss++;
    var sideways = scanMiss % 2 === 0, thorough = scanMiss % 4 === 0;
    var hit = null;
    try {
      var g = guideImage(v);
      if (g) hit = ScannerKit.decodeScanImage(ZXing, g.data, g.width, g.height, { rotate: sideways, thorough: thorough });
      if (!hit && !thorough && scanMiss % 5 === 0) {
        var f = fullImage(v);
        if (f) hit = ScannerKit.decodeScanImage(ZXing, f.data, f.width, f.height, { rotate: true, thorough: false });
      }
    } catch (e) {}
    if (gen !== scanGen || locked) return;
    if (hit) considerCameraHit(hit); else considerCameraHit(null);
  }

  function pump(gen) {
    if (gen !== scanGen || locked) return;
    var v = videoEl;
    if (v && v.videoWidth) {
      readFrame(v, gen).then(function () {
        if (gen === scanGen && !locked) scanTimer = setTimeout(function () { pump(gen); }, 160);
      });
      return;
    }
    scanTimer = setTimeout(function () { pump(gen); }, 120);
  }

  function startScan() {
    stopScanCamera();
    locked = '';
    scanMiss = 0;
    resetScanConfirm();
    if (camEl) camEl.classList.remove('locked');
    if (statusEl) statusEl.textContent = 'Point the camera at a barcode';
    if (upcEl) upcEl.textContent = '';
    if (msgEl) { msgEl.hidden = true; msgEl.textContent = ''; }
    var gen = scanGen;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showDenied();
      return;
    }
    openScanCamera().then(function (stream) {
      if (gen !== scanGen) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      scanStream = stream;
      videoEl.playsInline = true;
      videoEl.setAttribute('playsinline', '');
      videoEl.muted = true;
      videoEl.srcObject = stream;
      return videoEl.play();
    }).then(function () {
      if (gen === scanGen) pump(gen);
    }).catch(function () {
      if (scanStream) { scanStream.getTracks().forEach(function (t) { t.stop(); }); scanStream = null; }
      showDenied();
    });
  }

  function openOverlay() {
    if (!overlay) return;
    overlay.hidden = false;
    document.body.classList.add('scan-open');
    try {
      actx = actx || new (root.AudioContext || root.webkitAudioContext)();
      if (actx && actx.resume) actx.resume();
    } catch (e) {}
    startScan();
  }

  function wrapField(input) {
    if (!input || input.closest('.scanrow')) return input.closest('.scanrow');
    var row = document.createElement('div');
    row.className = 'scanrow';
    input.parentNode.insertBefore(row, input);
    row.appendChild(input);
    return row;
  }

  function ensureButton(row) {
    var btn = document.getElementById('scanBarcode');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scanbtn';
    btn.id = 'scanBarcode';
    btn.setAttribute('aria-label', 'Scan barcode');
    btn.innerHTML = '<span class="cam-ic" aria-hidden="true">📷</span> Scan';
    row.appendChild(btn);
    return btn;
  }

  function ensureOverlay() {
    var el = document.getElementById('scanOverlay');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'scanOverlay';
    el.className = 'scan-overlay';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Scan barcode');
    el.innerHTML = '<div class="scan-overlay-top"><h2>Scan barcode</h2><div style="display:flex;gap:8px"><button type="button" class="scan-torch" id="scanTorch" hidden>Light</button><button type="button" class="scan-cancel" id="scanCancel">Cancel</button></div></div>' +
      '<div class="scan-cam" id="scanCam"><video id="scanVideo" playsinline muted autoplay></video><div class="frame"></div><div class="laser"></div></div>' +
      '<div class="scan-status" id="scanStatus">Point the camera at a barcode</div>' +
      '<div class="scan-upc" id="scanUpc"></div>' +
      '<p class="scan-hint">Hold the barcode inside the box. Tap Cancel to type it instead.</p>';
    document.body.appendChild(el);
    return el;
  }

  function ensureMsg(row) {
    var el = document.getElementById('scanMsg');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'scanMsg';
    el.className = 'scan-msg';
    el.hidden = true;
    row.parentNode.insertBefore(el, row.nextSibling);
    return el;
  }

  function bind() {
    field = document.querySelector('input[name=upc]');
    if (!field) return;
    var row = wrapField(field);
    var btn = ensureButton(row);
    overlay = ensureOverlay();
    statusEl = document.getElementById('scanStatus');
    upcEl = document.getElementById('scanUpc');
    camEl = document.getElementById('scanCam');
    videoEl = document.getElementById('scanVideo');
    torchBtn = document.getElementById('scanTorch');
    msgEl = ensureMsg(row);
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      openOverlay();
    });
    document.getElementById('scanCancel').addEventListener('click', function () { closeOverlay(); });
    if (torchBtn) torchBtn.addEventListener('click', function () { setTorch(!torchOn); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay && !overlay.hidden) closeOverlay();
    });
  }

  root.ITEM_SCAN = {
    open: openOverlay,
    close: closeOverlay,
    formats: SCAN_FORMATS.slice(),
    confirmFrames: CONFIRM_FRAMES
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(typeof window !== 'undefined' ? window : global);

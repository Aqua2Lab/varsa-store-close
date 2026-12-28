/* Compress a phone photo before it is stored. Max 1200px JPEG at about 0.75 quality. */
(function (root) {
  'use strict';

  function compressFile(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var maxEdge = 1200;
        var scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
        var w = Math.max(1, Math.round(img.width * scale));
        var h = Math.max(1, Math.round(img.height * scale));
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(function (blob) {
          if (!blob) { reject(new Error('Could not save the photo')); return; }
          resolve({ blob: blob, width: w, height: h, quality: 0.75, type: 'image/jpeg', size: blob.size });
        }, 'image/jpeg', 0.75);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read the photo'));
      };
      img.src = url;
    });
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(blob);
    });
  }

  root.CashierChecklistPhotos = { compressFile: compressFile, blobToDataUrl: blobToDataUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CashierChecklistPhotos;
})(typeof window !== 'undefined' ? window : global);

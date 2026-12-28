/* Scan-ready SVG barcodes for the cashier BTC catalog.
   UPC-A, EAN-13, ITF-14, and Code 128. Black bars on white with quiet zones. */
(function (root) {
  'use strict';

  var L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  var G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
  var R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
  var EAN_PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  var ITF = ['00110','10001','01001','11000','00101','10100','01100','00011','10010','01010'];
  var C128 = [
    '11011001100','11001101100','11001100110','10010011000','10010001100','10001001100','10011001000','10011000100','10001100100','11001001000',
    '11001000100','11000100100','10110011100','10011011100','10011001110','10111001100','10011101100','10011100110','11001110010','11001011100',
    '11001001110','11011100100','11001110100','11101101110','11101001100','11100101100','11100100110','11101100100','11100110100','11100110010',
    '11011011000','11011000110','11000110110','10100011000','10001011000','10001000110','10110001000','10001101000','10001100010','11010001000',
    '11000101000','11000100010','10110111000','10110001110','10001101110','10111011000','10111000110','10001110110','11101110110','11010001110',
    '11000101110','11011101000','11011100010','11011101110','11101011000','11101000110','11100010110','11101101000','11101100010','11100011010',
    '11101111010','11001000010','11110001010','10100110000','10100001100','10010110000','10010000110','10000101100','10000100110','10110010000',
    '10110000100','10011010000','10011000010','10000110100','10000110010','11000010010','11001010000','11110111010','11000010100','10001111010',
    '10100111100','10010111100','10010011110','10111100100','10011110100','10011110010','11110100100','11110010100','11110010010','11011011110',
    '11011110110','11110110110','10101111000','10100011110','10001011110','10111101000','10111100010','11110101000','11110100010','10111011110',
    '10111101110','11101011110','11110101110','11010000100','11010010000','11010011100','1100011101011'
  ];

  function digitsOnly(value) {
    return String(value || '').replace(/\D+/g, '');
  }

  function gs1CheckDigit(body) {
    var total = 0, i, n;
    var chars = String(body || '').split('').reverse();
    for (i = 0; i < chars.length; i++) {
      n = chars[i].charCodeAt(0) - 48;
      total += n * (i % 2 === 0 ? 3 : 1);
    }
    return String((10 - (total % 10)) % 10);
  }

  function classify(upc, sku) {
    var raw = digitsOnly(upc);
    if (raw.length === 12 && gs1CheckDigit(raw.slice(0, 11)) === raw.charAt(11)) {
      return { kind: 'UPCA', code: raw, fallback: false };
    }
    if (raw.length === 13 && gs1CheckDigit(raw.slice(0, 12)) === raw.charAt(12)) {
      return { kind: 'EAN13', code: raw, fallback: false };
    }
    if (raw.length === 14 && gs1CheckDigit(raw.slice(0, 13)) === raw.charAt(13)) {
      return { kind: 'ITF14', code: raw, fallback: false };
    }
    if (raw) return { kind: 'CODE128', code: raw, fallback: false };
    return { kind: 'CODE128', code: String(sku || '0'), fallback: true };
  }

  function escapeXml(text) {
    return String(text || '').replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  function bitsToSvg(bits, text, opts) {
    opts = opts || {};
    var quiet = opts.quiet == null ? 12 : opts.quiet;
    var module = opts.module == null ? 2 : opts.module;
    var barH = opts.height || 64;
    var font = opts.fontSize || 13;
    var labelH = font + 8;
    var width = (bits.length + quiet * 2) * module;
    var height = barH + labelH;
    var rects = [];
    var i = 0;
    while (i < bits.length) {
      if (bits.charAt(i) === '1') {
        var start = i;
        while (i < bits.length && bits.charAt(i) === '1') i++;
        rects.push('<rect x="' + ((quiet + start) * module) + '" y="0" width="' + ((i - start) * module) + '" height="' + barH + '"/>');
      } else {
        i++;
      }
    }
    var label = escapeXml(text);
    var cls = opts.cls || 'bc';
    return '<svg class="' + cls + '" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height +
      '" width="' + width + '" height="' + height + '" role="img" aria-label="Barcode ' + label +
      '" shape-rendering="crispEdges">' +
      '<rect width="100%" height="100%" fill="#FFFFFF"/>' +
      '<g fill="#000000">' + rects.join('') + '</g>' +
      '<text x="' + (width / 2) + '" y="' + (barH + font + 1) +
      '" text-anchor="middle" font-size="' + font +
      '" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" fill="#000000">' +
      label + '</text></svg>';
  }

  function encodeUpca(code) {
    var bits = '101', i;
    for (i = 0; i < 6; i++) bits += L[+code.charAt(i)];
    bits += '01010';
    for (i = 6; i < 12; i++) bits += R[+code.charAt(i)];
    bits += '101';
    return bits;
  }

  function encodeEan13(code) {
    var parity = EAN_PARITY[+code.charAt(0)];
    var bits = '101', i, digit, set;
    for (i = 0; i < 6; i++) {
      digit = +code.charAt(i + 1);
      set = parity.charAt(i) === 'G' ? G : L;
      bits += set[digit];
    }
    bits += '01010';
    for (i = 7; i < 13; i++) bits += R[+code.charAt(i)];
    bits += '101';
    return bits;
  }

  function encodeItf14(code) {
    var bits = '1010', i, a, b, j, wideA, wideB;
    for (i = 0; i < 14; i += 2) {
      a = ITF[+code.charAt(i)];
      b = ITF[+code.charAt(i + 1)];
      for (j = 0; j < 5; j++) {
        wideA = a.charAt(j) === '1';
        wideB = b.charAt(j) === '1';
        bits += wideA ? '111' : '1';
        bits += wideB ? '000' : '0';
      }
    }
    bits += '11101';
    return bits;
  }

  function encodeCode128(text) {
    var value = String(text || '');
    var codes = [104];
    var i, ch, checksum;
    for (i = 0; i < value.length; i++) {
      ch = value.charCodeAt(i);
      if (ch < 32 || ch > 127) ch = 63;
      codes.push(ch - 32);
    }
    checksum = codes[0];
    for (i = 1; i < codes.length; i++) checksum += codes[i] * i;
    codes.push(checksum % 103);
    codes.push(106);
    return codes.map(function (n) { return C128[n]; }).join('');
  }

  function bitsFor(info) {
    if (info.kind === 'UPCA') return encodeUpca(info.code);
    if (info.kind === 'EAN13') return encodeEan13(info.code);
    if (info.kind === 'ITF14') return encodeItf14(info.code);
    return encodeCode128(info.code);
  }

  function svgFor(upc, sku, hint, opts) {
    var info = hint && hint.kind ? hint : classify(upc, sku);
    return bitsToSvg(bitsFor(info), info.code, opts);
  }

  var api = {
    classify: classify,
    svgFor: svgFor,
    gs1CheckDigit: gs1CheckDigit,
    digitsOnly: digitsOnly
  };
  root.BTC_BARCODE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : global);

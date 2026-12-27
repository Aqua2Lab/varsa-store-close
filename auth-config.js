/* Varsa Group PIN gate.
   A hash is SHA-256 of the UTF-8 text: salt + ":" + pin
   To replace one:
     node scripts/pin-hash.js 1234
   Then paste the printed salt and hash under manager or cashier.
   1234 in that example is not a PIN that is set here. */
var VARSA_AUTH = {
  manager: {
    salt: "3cb3ead12368c494a9a88b4eadc5a5f9",
    hash: "2d8096d4db6931e7418d69156a4ebe2864dcdda7fbf66ff1544614e7ca7f2bfe"
  },
  cashier: {
    salt: "9f9b86c1f3827db09f94b65402ce0c89",
    hash: "be5eeaed1cef3e89257128ed87ae902c0d885cb634b30224c8de163d6c219937"
  }
};

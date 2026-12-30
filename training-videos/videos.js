/* Training video list. Add a video here to show it on /training-videos/.
   Use file for a clip in this folder, or url for an external MP4 / Google Drive link.
   Optional note is plain text shown under that video. */
(function (root) {
  'use strict';

  var VIDEOS = [
    {
      id: 'pump-receipt-paper',
      title: 'Pump Receipt Paper Reload',
      description: 'How to open the pump printer with the key and load a new receipt paper roll.',
      file: 'media/training_pump_receipt_paper.mp4',
      poster: 'media/training_pump_receipt_paper.jpg'
    },
    {
      id: 'slushie-mixing',
      title: 'Slushie Mixing',
      description: 'How to mix the slushie machine product.',
      file: 'media/training_slushie_mixing.mp4',
      poster: 'media/training_slushie_mixing.jpg',
      note: 'Frazil bag: one bag per mixing jug. Half warm water, add the bag, shake, top up with cold water to the arrow. Slush Puppie 1-gallon base: 1 part base to 5 parts water. Do not pour a whole base jug into one mixing jug.'
    }
  ];

  function driveFileId(url) {
    var text = String(url || '');
    var file = /drive\.google\.com\/file\/d\/([^/?#]+)/i.exec(text);
    if (file) return file[1];
    var open = /drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([^&#]+)/i.exec(text);
    if (open) return open[1];
    return '';
  }

  function sourceOf(video) {
    return String((video && (video.file || video.url)) || '').trim();
  }

  function playerKind(video) {
    var src = sourceOf(video);
    if (!src) return '';
    if (driveFileId(src) || /drive\.google\.com\/file\/d\/[^/]+\/preview/i.test(src)) return 'drive';
    return 'video';
  }

  function playerSrc(video) {
    var src = sourceOf(video);
    var id = driveFileId(src);
    if (id) return 'https://drive.google.com/file/d/' + id + '/preview';
    return src;
  }

  var API = {
    VIDEOS: VIDEOS,
    driveFileId: driveFileId,
    sourceOf: sourceOf,
    playerKind: playerKind,
    playerSrc: playerSrc
  };
  root.VARSA_TRAINING_VIDEOS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

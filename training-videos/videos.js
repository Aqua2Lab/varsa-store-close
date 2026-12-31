/* Training video list. Add a video here to show it on /training-videos/.
   Use file for a clip in this folder, or url for an external MP4 / Google Drive link.
   Optional note is plain text shown under that video.
   Optional parts is an ordered list of clips shown together in the same card. */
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
    },
    {
      id: 'coffee-canister-cleaning',
      title: 'Community Coffee Machine Cleaning',
      description: 'Clean the canister pipe, then run the nightly cleaning pouch on the BUNN machine. Part 2 is night shift only.',
      file: 'media/training_coffee_canister_cleaning.mp4',
      poster: 'media/training_coffee_canister_cleaning.jpg',
      note: 'Handle gently — the clear plastic pipe on the front of the Community Coffee canister is delicate. Locate the small black plastic piece at the top of the clear plastic pipe. Press and hold that top black plastic piece downward to release the top of the pipe. With your other hand, pinch the lower part of the plastic pipe and pull it outward to remove the pipe completely. Use the cleaning brush/tool to clean inside the plastic pipe. To put it back, insert the bottom of the pipe into its lower slot first, then angle the top back into the upper housing and push in until the black plastic piece snaps back up and locks.',
      parts: [
        {
          id: 'canister-pipe',
          title: 'Part 1: Dismantle & clean the plastic pipe on the canister',
          file: 'media/training_coffee_canister_cleaning.mp4',
          poster: 'media/training_coffee_canister_cleaning.jpg',
          note: 'Handle gently — the clear plastic pipe on the front of the Community Coffee canister is delicate. Locate the small black plastic piece at the top of the clear plastic pipe. Press and hold that top black plastic piece downward to release the top of the pipe. With your other hand, pinch the lower part of the plastic pipe and pull it outward to remove the pipe completely. Use the cleaning brush/tool to clean inside the plastic pipe. To put it back, insert the bottom of the pipe into its lower slot first, then angle the top back into the upper housing and push in until the black plastic piece snaps back up and locks.'
        },
        {
          id: 'cleaning-pouch',
          title: 'Part 2: Nightly cleaning pouch (0:54, night shift only)',
          file: 'media/coffee-machine-cleaning-pouch.mp4',
          poster: 'media/coffee-machine-cleaning-pouch.jpg',
          note: '1. Night shift only, do this at the end of the night.\n2. Pull out the black brew funnel from the BUNN coffee machine.\n3. Put ONE vendor-provided cleaning pouch in the funnel in place of the filter and coffee.\n4. Slide the funnel back into its slot.\n5. Press Brew on any button (A, B or C, it doesn\'t matter which), with the coffee pot/carafe under the funnel.\n6. Let it brew all the way through; the machine cleans itself.\n7. When it finishes, rinse out the coffee pot/carafe.'
        }
      ]
    },
    {
      id: 'fountain-nozzle-cleaning',
      title: 'Fountain Machine: Remove & Reinstall Nozzles for Cleaning',
      description: 'How to remove the fountain drink machine black outer nozzle and white inner diffuser for cleaning, and put them back so the dispenser runs cleanly.',
      file: 'media/training_fountain_nozzle_cleaning.mp4',
      poster: 'media/training_fountain_nozzle_cleaning.jpg',
      note: 'To remove: twist the black outer nozzle to the left (counter-clockwise) and pull it straight down. Reach up and pull the white inner diffuser straight down out of the spout. Wash and clean both the black nozzle and the white diffuser. To reinstall: hold the clean white diffuser with the narrower end up and the wider, ridged base facing down, then push it straight up into the spout. Push the black outer nozzle straight up over the diffuser and twist to the right (clockwise) until it locks in place.'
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

  function clipsOf(video) {
    if (video && video.parts && video.parts.length) return video.parts;
    return video ? [video] : [];
  }

  var API = {
    VIDEOS: VIDEOS,
    driveFileId: driveFileId,
    sourceOf: sourceOf,
    playerKind: playerKind,
    playerSrc: playerSrc,
    clipsOf: clipsOf
  };
  root.VARSA_TRAINING_VIDEOS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

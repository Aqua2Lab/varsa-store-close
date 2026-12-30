/* Training video list, Drive preview helper, and gated page files.
   Run: node training-videos/videos.test.js */
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var videos = require('./videos.js');
var page = require('./page.js');

assert.strictEqual(page.SESSION_KEY, 'varsa.portal.session.v1');
assert.strictEqual(videos.VIDEOS.length, 4);
assert.strictEqual(videos.VIDEOS[0].id, 'pump-receipt-paper');
assert.strictEqual(videos.VIDEOS[0].title, 'Pump Receipt Paper Reload');
assert.strictEqual(videos.VIDEOS[0].description, 'How to open the pump printer with the key and load a new receipt paper roll.');
assert.strictEqual(videos.VIDEOS[0].file, 'media/training_pump_receipt_paper.mp4');
assert.strictEqual(videos.VIDEOS[1].id, 'slushie-mixing');
assert.strictEqual(videos.VIDEOS[1].title, 'Slushie Mixing');
assert.strictEqual(videos.VIDEOS[1].description, 'How to mix the slushie machine product.');
assert.strictEqual(videos.VIDEOS[1].file, 'media/training_slushie_mixing.mp4');
assert.strictEqual(videos.VIDEOS[1].note, 'Frazil bag: one bag per mixing jug. Half warm water, add the bag, shake, top up with cold water to the arrow. Slush Puppie 1-gallon base: 1 part base to 5 parts water. Do not pour a whole base jug into one mixing jug.');
assert.strictEqual(videos.VIDEOS[2].id, 'coffee-canister-cleaning');
assert.strictEqual(videos.VIDEOS[2].title, 'Community Coffee Canister: Dismantle & Clean Plastic Pipe');
assert.strictEqual(videos.VIDEOS[2].description, 'How to carefully dismantle the delicate clear plastic pipe on the front of the Community Coffee canister, clean it, and snap it back into place.');
assert.strictEqual(videos.VIDEOS[2].file, 'media/training_coffee_canister_cleaning.mp4');
assert.strictEqual(videos.VIDEOS[2].poster, 'media/training_coffee_canister_cleaning.jpg');
assert.ok(videos.VIDEOS[2].note.indexOf('Handle gently') >= 0);
assert.ok(videos.VIDEOS[2].note.indexOf('small black plastic piece') >= 0);
assert.ok(videos.VIDEOS[2].note.indexOf('snaps back up and locks') >= 0);
assert.strictEqual(videos.VIDEOS[3].id, 'fountain-nozzle-cleaning');
assert.strictEqual(videos.VIDEOS[3].title, 'Fountain Machine: Remove & Reinstall Nozzles for Cleaning');
assert.strictEqual(videos.VIDEOS[3].description, 'How to remove the fountain drink machine black outer nozzle and white inner diffuser for cleaning, and put them back so the dispenser runs cleanly.');
assert.strictEqual(videos.VIDEOS[3].file, 'media/training_fountain_nozzle_cleaning.mp4');
assert.strictEqual(videos.VIDEOS[3].poster, 'media/training_fountain_nozzle_cleaning.jpg');
assert.ok(videos.VIDEOS[3].note.indexOf('twist the black outer nozzle to the left') >= 0);
assert.ok(videos.VIDEOS[3].note.indexOf('white inner diffuser') >= 0);
assert.ok(videos.VIDEOS[3].note.indexOf('twist to the right (clockwise) until it locks') >= 0);

var root = path.join(__dirname);
assert.ok(fs.existsSync(path.join(root, 'index.html')));
assert.ok(fs.existsSync(path.join(root, 'media', 'training_pump_receipt_paper.mp4')));
assert.ok(fs.existsSync(path.join(root, 'media', 'training_slushie_mixing.mp4')));
assert.ok(fs.existsSync(path.join(root, 'media', 'training_coffee_canister_cleaning.mp4')));
assert.ok(fs.existsSync(path.join(root, 'media', 'training_fountain_nozzle_cleaning.mp4')));
assert.ok(fs.existsSync(path.join(root, 'media', 'training_pump_receipt_paper.jpg')));
assert.ok(fs.existsSync(path.join(root, 'media', 'training_slushie_mixing.jpg')));
assert.ok(fs.existsSync(path.join(root, 'media', 'training_coffee_canister_cleaning.jpg')));
assert.ok(fs.existsSync(path.join(root, 'media', 'training_fountain_nozzle_cleaning.jpg')));
assert.ok(fs.statSync(path.join(root, 'media', 'training_pump_receipt_paper.mp4')).size > 1000);
assert.ok(fs.statSync(path.join(root, 'media', 'training_slushie_mixing.mp4')).size > 1000);
assert.ok(fs.statSync(path.join(root, 'media', 'training_coffee_canister_cleaning.mp4')).size > 1000);
assert.ok(fs.statSync(path.join(root, 'media', 'training_fountain_nozzle_cleaning.mp4')).size > 1000);

assert.strictEqual(videos.playerKind(videos.VIDEOS[0]), 'video');
assert.strictEqual(videos.playerSrc(videos.VIDEOS[0]), 'media/training_pump_receipt_paper.mp4');
assert.strictEqual(videos.driveFileId('https://drive.google.com/file/d/FILE123/view?usp=sharing'), 'FILE123');
assert.strictEqual(videos.playerKind({ url: 'https://drive.google.com/file/d/FILE123/view' }), 'drive');
assert.strictEqual(videos.playerSrc({ url: 'https://drive.google.com/file/d/FILE123/view' }), 'https://drive.google.com/file/d/FILE123/preview');
assert.strictEqual(videos.playerKind({ url: 'https://cdn.example.com/clip.mp4' }), 'video');
assert.strictEqual(videos.playerSrc({ url: 'https://cdn.example.com/clip.mp4' }), 'https://cdn.example.com/clip.mp4');

var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var pageJs = fs.readFileSync(path.join(root, 'page.js'), 'utf8');
assert.ok(html.indexOf('videos.js') >= 0);
assert.ok(html.indexOf('page.js') >= 0);
assert.ok(pageJs.indexOf("SESSION_KEY = 'varsa.portal.session.v1'") >= 0);
assert.ok(pageJs.indexOf("postJson('login'") >= 0);
assert.ok(pageJs.indexOf('same email and password you use to check your hours') >= 0);
assert.ok(pageJs.indexOf('playsinline') >= 0);
assert.strictEqual(pageJs.indexOf('Pump Receipt Paper Reload'), -1);

console.log('training-videos/videos.test.js ok');

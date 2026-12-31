/* Employee Portal Training player.
   Same step player, spoken voice-over, and scored quiz as Counting App Training. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var PASS_SCORE = 12;

  var STEPS = [
    {
      title: 'Sign in',
      text: 'This is the Varsa Group sign-in screen for Thomasville Chevron and Thomasville Outrun. Use it when you open the portal and you are not signed in. Type your work email and password, then tap Sign In. If you forgot the password, tap Forgot password.',
      image: 'img/sign-in.png',
      alt: 'Varsa Portal sign-in screen'
    },
    {
      title: 'Home',
      text: 'Home is the first screen after you sign in. Check your name at the top. Read the Today and Tomorrow schedule lines so you know where and when you work. Start every portal task from Home.',
      image: 'img/home.png',
      alt: 'Cashier Home with name and Today and Tomorrow schedule lines'
    },
    {
      title: "Today's Updates",
      text: "Managers post short notes for your store or both stores. Read Today's Updates at the start of the shift. Unread notes are highlighted. After you understand a note, tap Mark as read. The unread count drops after you mark it read.",
      image: 'img/home.png',
      alt: "Today's Updates on cashier Home with Mark as read"
    },
    {
      title: 'My Shift menu',
      text: 'Open My Shift for checklist, till close, voids, cash box handover, high-value sales, and Expenses. Tap the tool you need. Use Back to return here, or Home to return to the six buttons.',
      image: 'img/menu-shift.png',
      alt: 'My Shift menu'
    },
    {
      title: 'Daily Shift Checklist',
      text: 'Use Daily Shift Checklist at the start of the shift. Open My Shift, then Daily Shift Checklist. Choose your store, check each task, and add photos where the form asks. Keep the till at three hundred dollars. Stock new behind old.',
      image: 'img/shift-checklist.png',
      alt: 'Daily Shift Checklist'
    },
    {
      title: 'Till Close',
      text: 'Do a till close at the end of every shift. This is a till close, not a store close. Count the till and keep three hundred dollars. If the drawer is short by more than ten dollars, call Varun immediately. Post the bundle photo in the WhatsApp group, then submit.',
      image: 'img/till-close.png',
      alt: 'Till Close form'
    },
    {
      title: 'Void and No-Sale',
      text: 'Log every void and every drawer open right away, with a photo of the slip. Open My Shift, then Void and No-Sale. Type the reason, add the slip photo, and send it before the next customer. Never give a fuel refund.',
      image: 'img/void-nosale.png',
      alt: 'Void and No-Sale form'
    },
    {
      title: 'Three hundred dollar cash box handover',
      text: 'Use this when you take the extra till. Count the cash box and confirm it has three hundred dollars, then start the shift. Lock the cash box when it is not in use. If the drawer is short by more than ten dollars, call Varun immediately.',
      image: 'img/cash-box.png',
      alt: 'Three hundred dollar Cash Box Handover guide'
    },
    {
      title: 'High-value sales, thirty dollars and up',
      text: 'Log any sale of thirty dollars or more so it can count toward the monthly scorecard. Open My Shift, then High-Value Sales. Enter the sale amount, receipt number, register time, and what was sold. Tap Submit Sale for Points. A manager verifies the sale before points are awarded.',
      image: 'img/high-value.png',
      alt: 'High-Value Sales form'
    },
    {
      title: 'Expenses',
      text: 'Use Expenses when cash leaves the drawer for a store purchase. Enter the amount and reason, add the receipt photo, and save. Post a photo and the details of every payout in the WhatsApp group. No photo means it counts as a shortage.',
      image: 'img/expenses.png',
      alt: 'Store paid-out Expenses form'
    },
    {
      title: 'My Schedule and Hours',
      text: 'Open My Schedule and Hours to see assigned shifts and clock hours. From Home, tap My Schedule and Hours. Then tap My Schedule or My Hours.',
      image: 'img/menu-time.png',
      alt: 'My Schedule and Hours menu'
    },
    {
      title: 'My Schedule',
      text: 'Use My Schedule to see your assigned day, store, time, and hours. Open My Schedule and Hours, then My Schedule. Read each shift card. Check the store name before you leave for work.',
      image: 'img/my-schedule.png',
      alt: 'My Schedule list of assigned shifts'
    },
    {
      title: 'My Hours',
      text: 'Review clock hours for the week. Open My Schedule and Hours, then My Hours. Check each day and the week total. Tell a manager before Monday at eight in the morning if a punch looks wrong.',
      image: 'img/my-hours.png',
      alt: 'My Hours clock hours for the week'
    },
    {
      title: 'Store Tools',
      text: 'Open Store Tools for counting, the catalog, orders, scanning problems, supplies, help, and vendor deliveries. From Home, tap Store Tools, then pick the tool you need. Vendor Deliveries is the section at the bottom for Delivery Intake and Check Upload.',
      image: 'img/menu-store.png',
      alt: 'Store Tools menu with Vendor Deliveries'
    },
    {
      title: 'Counting Tool',
      text: 'Use the Counting Tool when you count inventory. Pick Thomasville Chevron or Thomasville Outrun, type your name, then scan or type each barcode. Open Counting App Training before your first count. Put new stock behind the old stock.',
      image: 'img/counting-tool.png',
      alt: 'Counting Tool start screen'
    },
    {
      title: 'BTC Catalog',
      text: 'Use BTC Catalog to search products, photos, and barcodes. The cashier catalog does not show prices. Open Store Tools, then BTC Catalog. Search by name or scan a barcode when you need to identify an item.',
      image: 'img/btc-catalog.png',
      alt: 'Cashier BTC Catalog'
    },
    {
      title: 'Order Requests',
      text: 'Log low or missing items for Sunday ordering. Open Store Tools, then Order Requests. Type the item and a short note, then tap Submit Order Request.',
      image: 'img/orders.png',
      alt: 'Order Requests form'
    },
    {
      title: 'Item Not Scanning',
      text: 'Use this when an item will not scan at the register. Take a photo of the item, shelf, or tag. Tap the camera Scan button, or type the barcode. Enter the store, product name, and your name, then tap Send.',
      image: 'img/item-not-scanning.png',
      alt: 'Item Not Scanning form with the camera Scan button'
    },
    {
      title: 'Supply Request',
      text: 'Ask for bags, bands, cleaning supplies, receipt paper, and other store supplies. Open Store Tools, then Supply Request. Choose the item, stock level, and how urgent it is, then tap Send Request.',
      image: 'img/supply-request.png',
      alt: 'Supply Request form'
    },
    {
      title: 'Help and Requests',
      text: 'Send a scheduling, HR, salary, equipment, or general request to management. Open Store Tools, then Help and Requests. You can also tap Help on many screens. Pick a category, type the details, and tap Submit to Management.',
      image: 'img/tickets.png',
      alt: 'Help and Requests form'
    },
    {
      title: 'Delivery Intake',
      text: 'Check the vendor invoice while the vendor rep is still in the store. Enter the vendor, invoice number, and total. Answer the check questions, including shorts and damage. Save Delivery before the rep leaves. Put new stock behind the old stock.',
      image: 'img/delivery-intake.png',
      alt: 'Delivery Intake form'
    },
    {
      title: 'Check Upload',
      text: 'Upload a photo of a vendor check with the amount and the invoice it pays. Open Store Tools, then Vendor Deliveries, then Check Upload. Photo the front of the check only. Do not type bank account numbers. Enter the store, check number, date, amount, invoice, and vendor, then tap Upload Check.',
      image: 'img/check-upload.png',
      alt: 'Check Upload form'
    },
    {
      title: 'Training lessons',
      text: 'Use Training lessons for cash-handling and closing steps for your store. Open Training, then Training lessons. Finish Mandatory Training first. Then pick the cash box handover or the cash-handling sticker lesson, and choose Thomasville Chevron or Thomasville Outrun.',
      image: 'img/training-hub.png',
      alt: 'Training lessons hub'
    },
    {
      title: 'Training Videos',
      text: 'Watch these clips for pump receipt paper, slushie mixing, coffee cleaning, and fountain nozzles. Open Training, then Training Videos. Tap a clip and watch it before you do that task.',
      image: 'img/training-videos.png',
      alt: 'Training Videos list'
    },
    {
      title: 'Cashier Employee Handbook',
      text: 'Open the handbook when you need the cashier rules for both stores. Read the section that matches your question. Never give a fuel refund. If the drawer is short by more than ten dollars, call Varun immediately.',
      image: 'img/handbook.png',
      alt: 'Training menu showing the Cashier Employee Handbook card'
    },
    {
      title: 'My Pay and Documents',
      text: 'Open My Pay and Documents for pay stubs, personal files, and personal expense reimbursement. From Home, tap My Pay and Documents. Then tap Pay Stubs and Documents, or Personal Expense Reimbursement.',
      image: 'img/menu-pay.png',
      alt: 'My Pay and Documents menu'
    },
    {
      title: 'Pay Stubs and Documents',
      text: 'View or download your own pay stubs and personal files. Open My Pay and Documents, then Pay Stubs and Documents. Tap View or Download on the file you need. You only see your own files.',
      image: 'img/documents.png',
      alt: 'Pay Stubs and Documents list'
    },
    {
      title: 'Personal Expense Reimbursement',
      text: 'Use this when you paid for a store purchase with your own money. Open My Pay and Documents, then Personal Expense Reimbursement. Enter the date, amount, vendor, and details. Add the receipt photo and submit.',
      image: 'img/personal-expense.png',
      alt: 'Personal Expense Reimbursement form'
    },
    {
      title: 'My Performance',
      text: 'Open My Performance for your monthly scorecard and feedback from managers. From Home, tap My Performance. Then tap Monthly Scorecard or My Feedback.',
      image: 'img/menu-performance.png',
      alt: 'My Performance menu'
    },
    {
      title: 'Monthly Scorecard',
      text: 'See your thirty-dollar sales points, on-time audits, and order requests. Open My Performance, then Monthly Scorecard. Read your points, on-time percent, and order count.',
      image: 'img/scorecard.png',
      alt: 'Monthly Scorecard'
    },
    {
      title: 'My Feedback',
      text: 'Read notes managers left for you. Newest notes are first. Unread notes are highlighted. Tap Acknowledge after you read an unread note.',
      image: 'img/my-feedback.png',
      alt: 'My Feedback with Acknowledge button'
    }
  ];

  var QUIZ = [
    {
      q: 'A customer asks for a fuel refund. What do you do?',
      choices: ['Give the refund from the till', 'Never give a fuel refund', 'Ask the customer to come back tomorrow', 'Void the sale and keep the cash'],
      answer: 1,
      explain: 'Never give a fuel refund.'
    },
    {
      q: 'The drawer is short by more than ten dollars. What do you do?',
      choices: ['Wait until the next shift', 'Take the shortage out of your pay without telling anyone', 'Call Varun immediately', 'Hide the shortage in the safe drop'],
      answer: 2,
      explain: 'If a drawer is short by more than ten dollars, call Varun immediately.'
    },
    {
      q: 'What must you post for every payout, or any cash leaving the drawer?',
      choices: ['Only a note on a slip', 'A photo and the details in the WhatsApp group', 'Nothing if the amount is small', 'A text to the next cashier only'],
      answer: 1,
      explain: 'Post a photo and the details of every payout or any cash leaving the drawer in the WhatsApp group.'
    },
    {
      q: 'A payout has no photo in the WhatsApp group. How does that count?',
      choices: ['It still counts as paid out', 'It counts as a shortage', 'It can wait until payroll', 'It is fine if a manager saw it'],
      answer: 1,
      explain: 'No photo means the payout counts as a shortage.'
    },
    {
      q: 'How much cash should stay in the till?',
      choices: ['Whatever is left after the shift', 'Two hundred dollars', 'Three hundred dollars', 'Five hundred dollars'],
      answer: 2,
      explain: 'Keep the till at three hundred dollars. It must start and end with exactly three hundred dollars.'
    },
    {
      q: 'Where does new stock go?',
      choices: ['In front of the old stock', 'Behind the old stock', 'On the floor until later', 'In the back room only'],
      answer: 1,
      explain: 'Stock new behind old so the older date sells first.'
    },
    {
      q: 'When do you do a till close?',
      choices: ['Only on Sunday night', 'At the end of every shift', 'Only when the store closes for the night', 'Only if the drawer looks short'],
      answer: 1,
      explain: 'Do a till close at the end of every shift. This is a till close, not a store close.'
    },
    {
      q: 'An item will not scan. How can you enter the barcode on Item Not Scanning?',
      choices: ['Skip the barcode', 'Tap the camera Scan button, or type the barcode', 'Guess the last four digits', 'Ask the customer to scan it'],
      answer: 1,
      explain: 'On Item Not Scanning, tap the camera Scan button or type the barcode, then send the photo and name.'
    },
    {
      q: 'After you read a note in Today\'s Updates, what do you tap?',
      choices: ['Sign out', 'Mark as read', 'Delete the note', 'Help'],
      answer: 1,
      explain: 'Tap Mark as read after you understand the note. The unread count then drops.'
    },
    {
      q: 'What do you confirm when you take the extra till cash box?',
      choices: ['That it has any amount of cash', 'That it has three hundred dollars', 'That it is empty', 'That the lock is broken'],
      answer: 1,
      explain: 'Count the cash box and confirm it has three hundred dollars, then start the shift. Lock the cash box when it is not in use.'
    },
    {
      q: 'When do you log a high-value sale?',
      choices: ['Only for lottery tickets', 'When a sale is thirty dollars or more', 'Only at store close', 'Only if the customer asks'],
      answer: 1,
      explain: 'Log any sale of thirty dollars or more so it can count toward the monthly scorecard.'
    },
    {
      q: 'When do you check a vendor invoice on Delivery Intake?',
      choices: ['The next morning', 'While the vendor rep is still in the store', 'After the product is already on the shelf', 'Only if something looks damaged'],
      answer: 1,
      explain: 'Check the vendor invoice while the vendor rep is still in the store, and save Delivery before the rep leaves.'
    },
    {
      q: 'A manager left you an unread note on My Feedback. What do you tap after you read it?',
      choices: ['Delete', 'Acknowledge', 'Forward', 'Ignore'],
      answer: 1,
      explain: 'Tap Acknowledge after you read an unread note on My Feedback.'
    },
    {
      q: 'You just voided a sale. What do you do next?',
      choices: ['Wait until the end of the week', 'Log it right away on Void and No-Sale, with a photo of the slip', 'Tell the next customer only', 'Put the slip in the trash'],
      answer: 1,
      explain: 'Log every void and every drawer open right away, with a photo of the slip.'
    },
    {
      q: 'A punch on My Hours looks wrong. When do you tell a manager?',
      choices: ['At the end of the month', 'Before Monday at eight in the morning', 'Only if payroll asks', 'Never, the clock is always right'],
      answer: 1,
      explain: 'Review clock hours for the week, and tell a manager before Monday at eight in the morning if a punch looks wrong.'
    }
  ];

  var state = {
    screen: 'start',
    name: '',
    step: 0,
    quiz: 0,
    score: 0,
    picked: null,
    answers: [],
    muted: false,
    unlocked: false,
    playing: true,
    needsPlay: false,
    finishedAt: ''
  };

  var advanceTimer = 0;
  var speechWatch = 0;
  var speakGen = 0;
  var currentUtterance = null;

  function demo() {
    return /(?:\?|&)demo=1(?:&|$)/.test(location.search);
  }
  function withDemo(href) {
    if (!demo() || !href || href.charAt(0) === '#' || /^https?:/i.test(href)) return href;
    return href + (href.indexOf('?') >= 0 ? '&demo=1' : '?demo=1');
  }
  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function sessionUser() {
    try {
      var session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!session || !session.user || !session.exp || Date.now() > session.exp || session.demo !== demo()) return null;
      return session.user;
    } catch (e) {
      return null;
    }
  }
  function quizScore() {
    var total = 0;
    for (var i = 0; i < QUIZ.length; i++) {
      if (state.answers[i] === QUIZ[i].answer) total += 1;
    }
    return total;
  }
  function stampNow() {
    try {
      return new Date().toLocaleString('en-US', {
        timeZone: 'America/Chicago',
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      }) + ' CT';
    } catch (e) {
      return new Date().toLocaleString();
    }
  }
  function pickVoice() {
    if (!window.speechSynthesis || !window.speechSynthesis.getVoices) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    var i;
    var fallback = null;
    for (i = 0; i < voices.length; i++) {
      if (/^en(-|_)US/i.test(voices[i].lang || '')) return voices[i];
      if (!fallback && /^en/i.test(voices[i].lang || '')) fallback = voices[i];
    }
    return fallback;
  }
  function clearTimers() {
    if (advanceTimer) { clearTimeout(advanceTimer); advanceTimer = 0; }
    if (speechWatch) { clearTimeout(speechWatch); speechWatch = 0; }
  }
  function stopSpeech() {
    speakGen += 1;
    currentUtterance = null;
    clearTimers();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }
  function wordCount(text) {
    var parts = String(text || '').trim().split(/\s+/).filter(Boolean);
    return parts.length;
  }
  function readingMs(text) {
    return Math.max(2000, wordCount(text) * 450);
  }
  function splitSentences(text) {
    var raw = String(text || '').replace(/\s+/g, ' ').trim();
    if (!raw) return [];
    var parts = raw.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [raw];
    return parts.map(function (part) { return part.trim(); }).filter(Boolean);
  }
  function unlockSpeech() {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      state.unlocked = false;
      return false;
    }
    try {
      var warm = new SpeechSynthesisUtterance('Ready');
      warm.lang = 'en-US';
      warm.rate = 1;
      warm.volume = 0.01;
      window.speechSynthesis.speak(warm);
      state.unlocked = true;
      return true;
    } catch (e) {
      state.unlocked = false;
      return false;
    }
  }
  function speechBusy() {
    return !!(window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending));
  }
  function speakUtterance(text, gen, onEnd) {
    var finished = false;
    var started = false;
    function finish() {
      if (finished || gen !== speakGen) return;
      finished = true;
      if (currentUtterance === line) currentUtterance = null;
      clearTimers();
      onEnd();
    }
    function pollWhileSpeaking(thenFn) {
      if (finished || gen !== speakGen) return;
      if (speechBusy()) {
        speechWatch = setTimeout(function () { pollWhileSpeaking(thenFn); }, 400);
        return;
      }
      thenFn();
    }
    var line = new SpeechSynthesisUtterance(text);
    currentUtterance = line;
    line.lang = 'en-US';
    line.rate = 1;
    var voice = pickVoice();
    if (voice) line.voice = voice;
    line.onstart = function () {
      if (gen !== speakGen || currentUtterance !== line) return;
      started = true;
    };
    line.onend = function () {
      if (gen !== speakGen || currentUtterance !== line) return;
      finish();
    };
    line.onerror = function (ev) {
      var err = ev && ev.error;
      if (err === 'interrupted' || err === 'canceled' || err === 'cancelled') return;
      if (gen !== speakGen || currentUtterance !== line) return;
    };
    window.speechSynthesis.speak(line);
    speechWatch = setTimeout(function startWatch() {
      if (finished || gen !== speakGen) return;
      if (started) {
        pollWhileSpeaking(function () {});
        return;
      }
      if (speechBusy()) {
        speechWatch = setTimeout(startWatch, 400);
        return;
      }
      speechWatch = setTimeout(function fallbackDone() {
        if (finished || gen !== speakGen) return;
        if (speechBusy()) {
          speechWatch = setTimeout(fallbackDone, 400);
          return;
        }
        finish();
      }, readingMs(text));
    }, 4000);
  }
  function speak(text, onDone) {
    stopSpeech();
    var gen = speakGen;
    if (!state.unlocked || !window.speechSynthesis) {
      state.needsPlay = true;
      return;
    }
    state.needsPlay = false;
    if (state.muted) {
      if (!onDone) return;
      advanceTimer = setTimeout(function () {
        if (gen !== speakGen) return;
        onDone();
      }, readingMs(text) + 1500);
      return;
    }
    var sentences = splitSentences(text);
    var index = 0;
    function nextSentence() {
      if (gen !== speakGen) return;
      if (index >= sentences.length) {
        if (!onDone) return;
        advanceTimer = setTimeout(function () {
          if (gen !== speakGen) return;
          onDone();
        }, 1500);
        return;
      }
      var sentence = sentences[index];
      index += 1;
      speakUtterance(sentence, gen, nextSentence);
    }
    if (!sentences.length) {
      if (!onDone) return;
      advanceTimer = setTimeout(function () {
        if (gen !== speakGen) return;
        onDone();
      }, 1500);
      return;
    }
    nextSentence();
  }
  function speakStep() {
    var step = STEPS[state.step];
    speak(step.title + '. ' + step.text, function () {
      if (!state.playing || state.screen !== 'steps') return;
      goNextStep();
    });
  }
  function speakQuiz() {
    speak(QUIZ[state.quiz].q);
  }
  function goNextStep() {
    stopSpeech();
    if (state.step === STEPS.length - 1) {
      state.playing = false;
      state.screen = 'quiz';
      state.quiz = 0;
      state.score = 0;
      state.picked = null;
      state.answers = [];
      render();
      speakQuiz();
      return;
    }
    state.step += 1;
    render();
    speakStep();
  }
  function el(html) {
    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    return wrap;
  }
  function render() {
    var app = document.getElementById('app');
    app.innerHTML = '';
    if (state.screen === 'start') app.appendChild(startView());
    else if (state.screen === 'steps') app.appendChild(stepView());
    else if (state.screen === 'quiz') app.appendChild(quizView());
    else app.appendChild(scoreView());
  }

  function startView() {
    var user = sessionUser();
    var preset = state.name || (user && user.name) || '';
    var node = el(
      '<section class="card">' +
        '<p class="kicker">Thomasville Chevron · Thomasville Outrun</p>' +
        '<h1>Employee Portal Training</h1>' +
        '<p>This lesson walks through every cashier screen in the Varsa Group portal. It reads each step out loud, then gives a scored quiz.</p>' +
        '<p>Type your name. Your manager can see it on the score screen.</p>' +
        '<label for="cashierName">Your name</label>' +
        '<input id="cashierName" autocomplete="name" placeholder="Your name" value="' + h(preset) + '">' +
        '<p class="note" id="startNote" hidden>Please type your name.</p>' +
        '<button class="start" id="startBtn" type="button" style="margin-top:16px;width:100%">Start</button>' +
      '</section>'
    );
    var root = node.firstChild;
    root.querySelector('#startBtn').onclick = function () {
      var name = root.querySelector('#cashierName').value.trim();
      if (!name) {
        root.querySelector('#startNote').hidden = false;
        return;
      }
      state.name = name;
      unlockSpeech();
      state.playing = true;
      state.screen = 'steps';
      state.step = 0;
      render();
      speakStep();
      if (state.needsPlay) render();
    };
    return root;
  }

  function stepView() {
    var step = STEPS[state.step];
    var pct = Math.round(((state.step + 1) / STEPS.length) * 100);
    var node = el(
      '<div>' +
        '<div class="top"><span>Step ' + (state.step + 1) + ' of ' + STEPS.length + '</span>' +
        '<div class="top-controls">' +
          '<button class="play" id="playBtn" type="button">' + (state.playing && state.unlocked && !state.needsPlay ? 'Pause' : 'Play') + '</button>' +
          '<button class="mute" id="muteBtn" type="button">' + (state.muted ? 'Unmute' : 'Mute') + '</button>' +
        '</div></div>' +
        '<div class="bar" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' +
        '<section class="card">' +
          '<h1>' + h(step.title) + '</h1>' +
          '<p id="stepText">' + h(step.text) + '</p>' +
          '<div class="shot"><img src="' + h(step.image) + '" alt="' + h(step.alt) + '"></div>' +
          '<p class="scroll-hint" hidden>Scroll the picture to see more.</p>' +
          (state.needsPlay || !state.unlocked ? '<p class="play-prompt" id="playPrompt">Tap Play to hear this step.</p>' : '') +
          '<button class="replay" id="replayBtn" type="button">🔊 Replay</button>' +
        '</section>' +
        '<div class="nav">' +
          '<button class="back-step" id="backBtn" type="button">Back</button>' +
          '<button class="next" id="nextBtn" type="button">' + (state.step === STEPS.length - 1 ? 'Start quiz' : 'Next') + '</button>' +
        '</div>' +
      '</div>'
    );
    var root = node.firstChild;
    var shot = root.querySelector('.shot');
    var hint = root.querySelector('.scroll-hint');
    var img = shot.querySelector('img');
    function showScrollHint() {
      hint.hidden = shot.scrollHeight <= shot.clientHeight + 4;
    }
    if (img.complete) showScrollHint();
    else img.onload = showScrollHint;
    requestAnimationFrame(showScrollHint);
    root.querySelector('#playBtn').onclick = function () {
      if (state.playing && state.unlocked && !state.needsPlay) {
        state.playing = false;
        stopSpeech();
        render();
        return;
      }
      unlockSpeech();
      state.playing = true;
      speakStep();
      render();
    };
    root.querySelector('#muteBtn').onclick = function () {
      state.muted = !state.muted;
      if (state.muted) stopSpeech();
      else if (state.playing) speakStep();
      render();
    };
    root.querySelector('#replayBtn').onclick = function () {
      unlockSpeech();
      state.playing = true;
      speakStep();
      render();
    };
    root.querySelector('#backBtn').onclick = function () {
      stopSpeech();
      if (state.step === 0) {
        state.playing = false;
        state.screen = 'start';
        render();
        return;
      }
      state.step -= 1;
      render();
      if (state.playing) speakStep();
    };
    root.querySelector('#nextBtn').onclick = function () {
      goNextStep();
    };
    return root;
  }

  function quizView() {
    var item = QUIZ[state.quiz];
    var answered = state.picked !== null;
    var choices = item.choices.map(function (choice, index) {
      var cls = 'choice';
      if (answered && index === item.answer) cls += ' right';
      else if (answered && index === state.picked) cls += ' wrong';
      return '<button class="' + cls + '" type="button" data-choice="' + index + '"' + (answered ? ' disabled' : '') + '>' + h(choice) + '</button>';
    }).join('');
    var node = el(
      '<div>' +
        '<div class="top"><span>Question ' + (state.quiz + 1) + ' of ' + QUIZ.length + '</span>' +
        '<button class="mute" id="muteBtn" type="button">' + (state.muted ? 'Unmute' : 'Mute') + '</button></div>' +
        '<div class="bar" aria-hidden="true"><span style="width:' + Math.round(((state.quiz + 1) / QUIZ.length) * 100) + '%"></span></div>' +
        '<section class="card">' +
          '<h1>' + h(item.q) + '</h1>' +
          choices +
          (answered ? '<div class="explain">' + h(item.explain) + '</div>' : '') +
          '<button class="replay" id="replayBtn" type="button">🔊 Replay</button>' +
        '</section>' +
        '<div class="nav">' +
          '<button class="back-step" id="backBtn" type="button">Back</button>' +
          '<button class="next" id="nextBtn" type="button"' + (answered ? '' : ' disabled') + '>' + (state.quiz === QUIZ.length - 1 ? 'See score' : 'Next') + '</button>' +
        '</div>' +
      '</div>'
    );
    var root = node.firstChild;
    root.querySelector('#muteBtn').onclick = function () {
      state.muted = !state.muted;
      if (state.muted) stopSpeech();
      else speakQuiz();
      render();
    };
    root.querySelector('#replayBtn').onclick = function () { speakQuiz(); };
    Array.prototype.forEach.call(root.querySelectorAll('[data-choice]'), function (btn) {
      btn.onclick = function () {
        if (state.picked !== null) return;
        state.picked = Number(btn.getAttribute('data-choice'));
        state.answers[state.quiz] = state.picked;
        state.score = quizScore();
        render();
        speak(item.explain);
      };
    });
    root.querySelector('#backBtn').onclick = function () {
      stopSpeech();
      if (state.quiz === 0) {
        state.screen = 'steps';
        state.step = STEPS.length - 1;
        state.picked = null;
        state.playing = false;
        render();
        speakStep();
        return;
      }
      state.quiz -= 1;
      state.picked = state.answers[state.quiz] == null ? null : state.answers[state.quiz];
      render();
      speakQuiz();
    };
    root.querySelector('#nextBtn').onclick = function () {
      if (state.picked === null) return;
      stopSpeech();
      if (state.quiz === QUIZ.length - 1) {
        state.score = quizScore();
        state.finishedAt = stampNow();
        state.screen = 'score';
        render();
        speak(scoreLine());
        return;
      }
      state.quiz += 1;
      state.picked = state.answers[state.quiz] == null ? null : state.answers[state.quiz];
      render();
      speakQuiz();
    };
    return root;
  }

  function scoreLine() {
    var passed = state.score >= PASS_SCORE;
    return state.name + ', you scored ' + state.score + ' out of ' + QUIZ.length + '. ' + (passed ? 'You passed.' : 'Please review the steps and try again.');
  }

  function scoreView() {
    var passed = state.score >= PASS_SCORE;
    var node = el(
      '<section class="card">' +
        '<h1>Training score</h1>' +
        '<p class="note" id="scoreName">' + h(state.name) + '</p>' +
        '<p class="stamp" id="scoreWhen">' + h(state.finishedAt) + '</p>' +
        '<p class="score" id="scoreLine">You scored ' + state.score + '/' + QUIZ.length + '</p>' +
        '<p class="' + (passed ? 'pass' : 'fail') + '" id="scoreResult">' + (passed ? 'Passed. You got 12 or more.' : 'Not yet. You need 12 or more to pass.') + '</p>' +
        '<p>Take a screenshot of this screen for your manager. Scores stay on this phone and are not sent anywhere.</p>' +
        '<button class="start" id="retakeBtn" type="button" style="width:100%">Retry</button>' +
        '<button class="ghost" id="reviewBtn" type="button" style="width:100%">Review the steps</button>' +
      '</section>'
    );
    var root = node.firstChild;
    root.querySelector('#retakeBtn').onclick = function () {
      stopSpeech();
      state.screen = 'quiz';
      state.quiz = 0;
      state.score = 0;
      state.picked = null;
      state.answers = [];
      state.finishedAt = '';
      render();
      speakQuiz();
    };
    root.querySelector('#reviewBtn').onclick = function () {
      stopSpeech();
      state.screen = 'steps';
      state.step = 0;
      state.playing = true;
      render();
      speakStep();
    };
    return root;
  }

  function boot() {
    if (!sessionUser()) {
      location.replace(demo() ? '../../?demo=1' : '../../');
      return;
    }
    var home = document.getElementById('home');
    var back = document.getElementById('back');
    var brand = document.querySelector('.brand-home');
    if (home) home.setAttribute('href', withDemo('../../'));
    if (brand) brand.setAttribute('href', withDemo('../../'));
    if (back) back.setAttribute('href', withDemo('../../cashier-ops/?menu=training'));
    if (window.speechSynthesis && window.speechSynthesis.getVoices) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = function () { pickVoice(); };
    }
    window.PortalTraining = {
      STEPS: STEPS,
      QUIZ: QUIZ,
      PASS_SCORE: PASS_SCORE,
      state: state,
      quizScore: quizScore,
      splitSentences: splitSentences,
      readingMs: readingMs,
      unlockSpeech: unlockSpeech
    };
    render();
  }

  boot();
})();

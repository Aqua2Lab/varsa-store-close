/* Daily Shift Checklist — cashier duties for Thomasville Chevron and Thomasville OutRun.
   Drafts save in localStorage per store + cashier + shift. Submit posts to the Shift Checklist tab. */
(function () {
  'use strict';

  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WEEKDAY_TASKS = {
    1: [
      { id: 'wd-mon-cooler-order', title: 'Monday: cooler order', help: 'Place or confirm the cooler order as Management directs.' },
      { id: 'wd-mon-clean', title: 'Monday: shelf and cooler cleaning', help: 'Clean cooler floor, under shelves, and merchandise shelves.' },
      { id: 'wd-mon-punches', title: 'Monday: notify Management of clock punch fixes by 8:00 AM', help: 'Tell Management about any missed or wrong clock-in / clock-out punches by 8:00 AM. Management handles payroll fixes.' },
      { id: 'wd-mon-btc', title: 'Monday: BTC order and missing items after 12:00 PM', help: 'After 12:00 PM, tell Management about the BTC order and any missing items that should be on a vendor order.' }
    ],
    2: [
      { id: 'wd-tue-cooler', title: 'Tuesday: put away cooler deliveries after pricing', help: 'Price first, then put cooler product away. Older stock to the front.' },
      { id: 'wd-tue-glass', title: 'Tuesday: clean cooler and beer-cave glass', help: 'Clean cooler glass and beer-cave glass, floors, and walls.' }
    ],
    3: [
      { id: 'wd-wed-under', title: 'Wednesday: clean under coffee and slush counters', help: 'Pull what you can safely move and clean under the coffee and slush counters.' },
      { id: 'wd-wed-glass', title: 'Wednesday: clean main-door glass and glass walls', help: 'Clean main-door glass and glass walls inside and out.' }
    ],
    4: [
      { id: 'wd-thu-truck', title: 'Thursday: truck delivery day — check every delivery against invoice/order while the vendor is on site', help: 'Count, size, price, expiry, and damage. Do not sign until the check is done.' },
      { id: 'wd-thu-cooler-order', title: 'Thursday: cooler order', help: 'Place or confirm the cooler order as Management directs.' },
      { id: 'wd-thu-shelves', title: 'Thursday: clean all merchandise shelves', help: 'Clean all merchandise shelves, including bottoms.' }
    ],
    5: [
      { id: 'wd-fri-supply', title: 'Friday: thorough supply check', help: 'Register / pump / calculator paper, bags, clips and staples, coffee / food / trash / cleaning supplies, order book, and emergency change.' },
      { id: 'wd-fri-cooler', title: 'Friday: put away cooler deliveries after pricing', help: 'Price first, then put cooler product away.' },
      { id: 'wd-fri-pumps', title: 'Friday: clean all pumps and nozzles', help: 'Clean every pump and nozzle. Wipe spills and trash at the island.' }
    ],
    6: [
      { id: 'wd-sat-restrooms', title: 'Saturday: deep-clean both restrooms', help: 'Walls, ceiling, door, faucets, cans, fixtures, toilets, seats, and sinks.' }
    ],
    0: [
      { id: 'wd-sun-cans', title: 'Sunday: clean exteriors of pump and front-gate trash cans', help: 'Wipe the outside of pump trash cans and front-gate trash cans.' }
    ]
  };

  var ITEMS = [
    { id: 'clock-in', phase: 'start', area: 'Clock-in & communication', title: 'Clock in on the NGTeco fingerprint clock', help: 'Use your own finger. If you missed the clock-in, report it to Management right away. Never clock for anyone else.', na: false },
    { id: 'comm-book', phase: 'start', area: 'Clock-in & communication', title: 'Read and sign the communication book', help: 'Follow every note. If you do not understand an entry, ask Management.', na: false },

    { id: 'till-count', phase: 'start', area: 'Till & register', title: 'Count the till within 5 minutes, before the outgoing cashier leaves', help: 'Count with the outgoing cashier. Include every change denomination. After you accept the till, shortages are yours.', na: false },
    { id: 'started-300', phase: 'start', area: 'Till & register', title: 'Starting till exactly $300?', help: 'Every till must start at $300.', kind: 'till300', na: false },
    { id: 'change-funds', phase: 'start', area: 'Till & register', title: 'Count the emergency change bundle, change safe, and rolled coins', help: 'Count these with the outgoing cashier before they leave. You cannot later say you did not count.', na: false },
    { id: 'cig-count', phase: 'start', area: 'Till & register', title: 'Count cigarettes and tobacco (packs and cartons)', help: 'Use the current count sheet. Once you start counting, you control that stock.', na: false },
    { id: 'cig-match', phase: 'start', area: 'Till & register', title: 'Cigarette / tobacco shift-change count confirmed matching the outgoing cashier?', help: 'Your starting count must match the outgoing cashier. If it does not, recount, write it on the shift report, and call management.', kind: 'cigmatch', na: false },
    { id: 'tamper', phase: 'start', area: 'Till & register', title: 'Inspect the pin pad, register, and pumps for tampering', help: 'Look for anything unusual. Report it to Management. Do not let a technician touch equipment until you call management.', na: false },
    { id: 'office-keys', phase: 'start', area: 'Till & register', title: 'Office tidy, keys intact, at least 5 signed checks on hand', help: 'Cashiers only verify that at least 5 signed checks are in the office and that keys stay together. Signing checks, payroll, scheduling, and bank deposits stay with Management.', na: false },
    { id: 'lockbox', phase: 'start', area: 'Till & register', title: 'OutRun: morning lock box code rotated', help: 'The morning cashier rotates the lock box code.', when: { store: 'Thomasville OutRun' }, na: false },

    { id: 'wash-clean', phase: 'start', area: 'Washrooms', title: 'Check and clean both restrooms', help: 'Toilets, seats, sinks, walls, and odor. Clean now if anything is dirty.', na: false },
    { id: 'wash-stock', phase: 'start', area: 'Washrooms', title: 'Restock toilet paper, towels, and soap', help: 'Both restrooms need paper and soap before you leave this step.', na: false },
    { id: 'wash-photo', phase: 'start', area: 'Washrooms', title: 'Post a washroom photo in WhatsApp within 15 minutes', help: 'Take the photo and post it in the group.', na: false },

    { id: 'trash-in', phase: 'start', area: 'Trash', title: 'Empty inside trash within 15 minutes', help: 'Every cashier does inside trash every shift.', na: false },
    { id: 'trash-out', phase: 'start', area: 'Trash', title: 'Check outside trash and empty it if full', help: 'Walk the pump cans and outside cans.', na: true },
    { id: 'trash-photo', phase: 'start', area: 'Trash', title: 'Photo of main trash bin fullness posted', help: 'Show how full the main trash bin is.', na: false },

    { id: 'coffee-clean', phase: 'start', area: 'Coffee machine', title: 'Clean the coffee station, fill coffee, and test it', help: 'Station clean. Brew if needed. Taste or test that coffee is pouring.', na: false },
    { id: 'coffee-urn', phase: 'start', area: 'Coffee machine', title: 'Coffee urn at or above the middle sight-glass mark, with gauge photo', help: 'If the urn is below the middle mark, brew more. Photo the gauge.', na: false },
    { id: 'coffee-stock', phase: 'start', area: 'Coffee machine', title: 'Restock coffee, cappuccino, creamer, flavoring, cups, lids, stirrers, sugar, and napkins', help: 'The coffee station should be ready for customers.', na: false },

    { id: 'fountain-test', phase: 'start', area: 'Fountain & slushy', title: 'Test every fountain flavor', help: 'If a flavor is weak or watery, replace the BIB syrup immediately or report it in the Varsa Management Group.', na: false },
    { id: 'fountain-co2', phase: 'start', area: 'Fountain & slushy', title: 'Check CO2 cylinder seal and leaks', help: 'Cylinder sealed, secured, no leak. Report a leak in the Varsa Management Group.', na: false },
    { id: 'fountain-ice', phase: 'start', area: 'Fountain & slushy', title: 'Check ice and refill', help: 'Add ice if the fountain is low.', na: false },
    { id: 'slushy', phase: 'start', area: 'Fountain & slushy', title: 'Check the slushy machine', help: 'Product, cleanliness, and that it is working.', na: true },
    { id: 'fountain-stock', phase: 'start', area: 'Fountain & slushy', title: 'Stock cups, lids, straws, and napkins', help: 'Fountain and slushy station stocked.', na: false },

    { id: 'peanuts', phase: 'start', area: 'Boiled peanuts & food', title: 'Fill the peanut box and water; inspect the peanut machine and photo it', help: 'Peanuts filled, water filled, machine checked, photo posted if asked.', na: true },
    { id: 'fresh-food', phase: 'start', area: 'Boiled peanuts & food', title: 'Make any required fresh food', help: 'Make the fresh food this store requires at the start of the shift.', na: true },
    { id: 'food-clean', phase: 'start', area: 'Boiled peanuts & food', title: 'Clean tongs, spoons, microwave, and counters', help: 'Food-service tools and counters clean and dry.', na: false },

    { id: 'prev-issues', phase: 'start', area: 'Previous shift & extra tasks', title: 'Report any mess or issues left by the previous shift, with a photo', help: 'If the last shift left trash, a mess, or other problems, photo it and post it.', kind: 'prev', na: true },
    { id: 'extra-tasks', phase: 'start', area: 'Previous shift & extra tasks', title: 'Ask Management for today\'s additional tasks and post them in WhatsApp within 30 minutes', help: 'Ask: "What are my additional tasks today?" Then post the tasks in the group.', kind: 'tasks', na: false },
    { id: 'walkthrough', phase: 'start', area: 'Previous shift & extra tasks', title: 'Morning walkthrough posted in the Varsa Management Group', help: 'OutRun by 10:00 AM. Chevron by 12:00 PM.', na: true },

    { id: 'cooler-temp', phase: 'during', area: 'Cooler & stocking', title: 'Log cooler temperature (target 33–40°F), time in, time out, and photo', help: 'Write the temperature and the time you went in and came out. Photo the thermometer. If it is outside 33–40°F, call management.', kind: 'cooler', na: false },
    { id: 'cooler-restock', phase: 'during', area: 'Cooler & stocking', title: 'Full daily cooler restock; face drink labels forward', help: 'Every cooler door stocked. No empty spot while that item is in the cooler room.', na: false },
    { id: 'cooler-rotate', phase: 'during', area: 'Cooler & stocking', title: 'Rotate back stock: older product to the front', help: 'First in, first out.', na: false },
    { id: 'broken-racks', phase: 'during', area: 'Cooler & stocking', title: 'Check for broken cooler racks and log door number(s)', help: 'If a rack is broken and drinks can fall, write the door number(s) and report it.', kind: 'racks', na: true },
    { id: 'ice-bags', phase: 'during', area: 'Cooler & stocking', title: 'Ice box stocked with ice bags', help: 'Open the ice box / ice merchandiser and confirm ice bags are stocked. Restock or make bags if it is empty or low.', na: true },
    { id: 'aisles', phase: 'during', area: 'Cooler & stocking', title: 'Walk every aisle, face shelves, check expiry dates, and pull expired items', help: 'Older items in front. Pull anything expired.', na: false },
    { id: 'price-labels', phase: 'during', area: 'Cooler & stocking', title: 'Every item has a price label', help: 'Price product before it goes on the shelf, including impulse and novelty items.', na: false },
    { id: 'empty-shelf', phase: 'during', area: 'Cooler & stocking', title: 'Photo empty shelves with barcode labels and report low stock', help: 'Photo the empty shelf and its barcode label so it can be ordered.', na: true },
    { id: 'deliveries', phase: 'during', area: 'Cooler & stocking', title: 'Check deliveries against the invoice while the vendor is on site', help: 'Counts, sizes, pricing, expiry, and damage. Count Sanico before signing. Post the signed invoice photo the same day and file the original.', na: true },
    { id: 'stockroom', phase: 'during', area: 'Cooler & stocking', title: 'Keep the stockroom organized and check for Pepsi leaks', help: 'Old cartons out. No leak. Extra stock brought to the front if aisles are empty.', na: false },

    { id: 'pumps-work', phase: 'during', area: 'Fuel & pumps', title: 'Check that every pump works; log down pump number(s)', help: 'If a pump is down, write the pump number and report it in the Varsa Management Group.', kind: 'pumps', na: false },
    { id: 'pump-spills', phase: 'during', area: 'Fuel & pumps', title: 'Check pumps for spills and trash', help: 'No trash, oil, or gas spills at the pumps.', na: false },
    { id: 'gas-photo', phase: 'during', area: 'Fuel & pumps', title: 'Photo the gas price on the big sign and on a pump', help: 'Both photos posted as directed.', na: false },
    { id: 'pump-paper', phase: 'during', area: 'Fuel & pumps', title: 'Refill pump receipt paper and windshield-washer fluid', help: 'Paper loaded in every pump. Washer fluid topped up.', na: false },
    { id: 'air-vac', phase: 'during', area: 'Fuel & pumps', title: 'Test the air and vacuum machine', help: 'Test both air and vacuum.', na: true },
    { id: 'fuel-rules', phase: 'during', area: 'Fuel & pumps', title: 'Follow prepay and fuel-price rules', help: 'Do not turn on a pump unless you know how the customer is paying. Cash customers prepay. Change fuel prices only when Management tells you. Price up: sign first, then register. Price down: register first, then sign.', na: false },

    { id: 'restroom-2hr', phase: 'during', area: 'Floors, counters, restrooms & trash', title: 'Recheck restrooms about every 2 hours', help: 'Clean, paper, soap, seats, and sinks.', na: false },
    { id: 'floors', phase: 'during', area: 'Floors, counters, restrooms & trash', title: 'Sweep the front door, sweep and mop floors, vacuum mats', help: 'Put out wet-floor signs when mopping.', na: false },
    { id: 'counter', phase: 'during', area: 'Floors, counters, restrooms & trash', title: 'Clear and dust the front counter, candy, and racks', help: 'Keep the counter clear. Dust candy and merchandise racks.', na: false },
    { id: 'atm', phase: 'during', area: 'Floors, counters, restrooms & trash', title: 'Check that the ATM works', help: 'If the ATM is down, report it to Management.', na: true },
    { id: 'rain-leak', phase: 'during', area: 'Floors, counters, restrooms & trash', title: 'Rain leak check in the office', help: 'Look for water in the office after rain. Report a leak right away.', na: true },
    { id: 'lot-trash', phase: 'during', area: 'Floors, counters, restrooms & trash', title: 'Empty outside trash (at least by 12 PM and 8 PM) and pick up lot / entrance litter', help: 'Walk the lot and entrance. Empty cans if full.', na: false },
    { id: 'activity', phase: 'during', area: 'Floors, counters, restrooms & trash', title: 'Update pending items on the activity sheet before 2:00 PM', help: 'Go through every pending item and update it.', na: true },
    { id: 'safe-drops', phase: 'during', area: 'Cash, ID & payouts', title: 'Make safe drops when the drawer exceeds the limit', help: 'Write name, date, shift, and amount in pen. Never cancel a safe drop. Keep void and no-sale tickets with reasons.', na: true },
    { id: 'id-check', phase: 'during', area: 'Cash, ID & payouts', title: 'Check IDs for 21+ alcohol, tobacco, and vapes', help: 'If you cannot confirm the customer is 21 or older, do not sell.', na: false },
    { id: 'no-payouts', phase: 'during', area: 'Cash, ID & payouts', title: 'No payouts without Management approval', help: 'Do not pay out or loan cash from the drawer unless Management approved that payout first.', na: false },

    { id: 'end-clean', phase: 'end', area: 'End of shift & handover', title: 'Clean and dry coffee, fountain (trays / drains / nozzles), slushy, and food-service stations', help: 'Finish this before the next cashier takes over if you can.', na: false },
    { id: 'end-refill', phase: 'end', area: 'End of shift & handover', title: 'Refill ice, cups, lids, bags, and coolers', help: 'Leave the next shift stocked.', na: false },
    { id: 'end-restroom', phase: 'end', area: 'End of shift & handover', title: 'Final restroom check', help: 'Both restrooms clean and stocked.', na: false },
    { id: 'end-counter', phase: 'end', area: 'End of shift & handover', title: 'Return counter merchandise to the shelves', help: 'Put back items a customer did not buy.', na: false },
    { id: 'prepays', phase: 'end', area: 'End of shift & handover', title: 'Wait for pending prepays and close only your shift', help: 'Never run close daily, monthly, or yearly unless Management assigned that close to you.', na: false },
    { id: 'leave-300', phase: 'end', area: 'End of shift & handover', title: 'Leave exactly $300 in the till and prep the next shift\'s $300 till', help: 'The next cashier must start at $300.', na: false },
    { id: 'final-drop', phase: 'end', area: 'End of shift & handover', title: 'Band extra cash with a slip and make the final safe drop', help: 'Write name, date, shift, and amount in pen.', na: false },
    { id: 'drop-photo', phase: 'end', area: 'End of shift & handover', title: 'Post a photo of the banded cash and slip within 10 minutes', help: 'Photo the banded cash and the slip, then post it.', na: false },
    { id: 'bundle', phase: 'end', area: 'End of shift & handover', title: 'Bundle card slips, voids, no-sales, returns, and the cashier close report', help: 'Keep tickets in order. Write date, shift, and your name.', na: false },
    { id: 'short-over', phase: 'end', area: 'End of shift & handover', title: 'If cash or cigarettes are short or over: recount, write it on the shift report, call management immediately', help: 'Do not leave until Management instructs you. If cash and cigarettes both match, mark Done.', na: true },
    { id: 'extra-done', phase: 'end', area: 'End of shift & handover', title: 'Complete and photo all assigned extra tasks', help: 'Photo finished extra tasks and post them.', na: true },
    { id: 'keys', phase: 'end', area: 'End of shift & handover', title: 'Hand off keys and brief the next cashier', help: 'Tell the next cashier about pump issues, low stock, and deliveries. Keep keys intact.', na: false },
    { id: 'logout', phase: 'end', area: 'End of shift & handover', title: 'Log out of the register and clock out', help: 'Log out of sales, then clock out on the NGTeco clock with your own finger.', na: false },

    { id: 'night-wash', phase: 'night', area: 'Night shift', title: 'Full proper washroom cleaning by 10:30 PM, with WhatsApp photo', help: 'Night shift: full washroom clean, then post the photo.', when: { shift: 'Night' }, na: false },
    { id: 'night-aisle', phase: 'night', area: 'Night shift', title: 'Aisle facing and expiry rotation by 10:30 PM, with WhatsApp photo', help: 'Face every aisle, rotate older stock forward, pull expired items, post the photo.', when: { shift: 'Night' }, na: false },
    { id: 'night-drops', phase: 'night', area: 'Night shift', title: 'Smaller, more frequent safe drops', help: 'Late at night, drop smaller amounts more often. Write name, date, shift, and amount in pen.', when: { shift: 'Night' }, na: true },
    { id: 'chev-clean', phase: 'night', area: 'Night shift', title: 'Chevron: deeper coffee and fountain cleaning', help: 'Night cashiers do the deeper clean of coffee and fountain equipment.', when: { store: 'Thomasville Chevron', shift: 'Night' }, na: false },
    { id: 'chev-clock', phase: 'night', area: 'Night shift', title: 'Chevron 24/7: clock out at 11:58 PM and clock in 12:00–12:02 AM', help: 'If you work past midnight, clock OUT at 11:58 PM and clock back IN between 12:00 AM and 12:02 AM.', when: { store: 'Thomasville Chevron', shift: 'Night' }, na: false },

    { id: 'close-11', phase: 'night', area: 'Daily Close', title: '11:00 PM store close', help: 'Assigned cashier only. Run the store close at 11:00 PM.', when: { dailyClose: true }, na: false },
    { id: 'tank-report', phase: 'night', area: 'Daily Close', title: 'Print tank / fuel inventory report and fuel sales report', help: 'Print both reports and keep them with the close paperwork.', when: { dailyClose: true }, na: false },
    { id: 'bundles-check', phase: 'night', area: 'Daily Close', title: 'Check earlier bundles against their slips', help: 'If a bundle does not match, call management.', when: { dailyClose: true }, na: true },
    { id: 'night-drop', phase: 'night', area: 'Daily Close', title: 'Night drop and photos by 11:15 PM', help: 'Put the night drop in the safe and post photos by 11:15 PM.', when: { dailyClose: true }, na: false },
    { id: 'nightly-form', phase: 'night', area: 'Daily Close', title: 'Complete the Nightly Store Close form', help: 'Use the store close report numbers. If short or over after rechecking, submit and call management.', when: { dailyClose: true }, na: false },
    { id: 'outrun-close', phase: 'night', area: 'OutRun closing', title: 'OutRun end-of-day closing', help: 'No customers remaining, pumps stopped, equipment and lights set, doors locked, alarm set.', when: { store: 'Thomasville OutRun', closeOutrun: true }, na: false }
  ];

  var PHASES = [
    { id: 'start', title: 'Phase 1 — Start of Shift', sub: 'First 5–15 minutes' },
    { id: 'during', title: 'Phase 2 — During Shift', sub: 'Keep the store ready while you sell' },
    { id: 'end', title: 'Phase 3 — End of Shift & Handover', sub: 'Till, drop, keys, clock out', hash: 'end-of-shift' },
    { id: 'night', title: 'Phase 4 — Night Shift & Daily Close', sub: 'Shown for night shift, Daily Close, or OutRun closing' }
  ];

  var state = {
    store: '',
    cashier: '',
    email: '',
    role: '',
    shift: '',
    dailyClose: false,
    answers: {},
    fields: {},
    reasons: {},
    open: { start: true, during: true, end: true, night: true },
    signedIn: false,
    login: { email: '', step: 'email', name: '', error: '' }
  };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function chicagoParts() {
    var fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago', weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit'
    });
    var parts = {};
    fmt.formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
    var weekday = DAYS.indexOf(parts.weekday);
    return { weekday: weekday, label: parts.weekday, date: parts.year + '-' + parts.month + '-' + parts.day };
  }
  function weekdayItems() {
    var day = chicagoParts().weekday;
    return (WEEKDAY_TASKS[day] || []).map(function (t) {
      return { id: t.id, phase: 'during', area: 'Today\'s weekday task', title: t.title, help: t.help, na: true, weekday: true };
    });
  }
  function allItems() { return ITEMS.concat(weekdayItems()); }
  function visible(item) {
    var w = item.when || {};
    if (w.store && state.store !== w.store) return false;
    if (w.shift && state.shift !== w.shift) return false;
    if (w.dailyClose && !state.dailyClose) return false;
    if (w.closeOutrun) {
      if (state.store !== 'Thomasville OutRun') return false;
      if (!(state.shift === 'Night' || state.dailyClose)) return false;
    }
    if (item.phase === 'night') {
      var anyNight = state.shift === 'Night' || state.dailyClose || (state.store === 'Thomasville OutRun' && (state.shift === 'Night' || state.dailyClose));
      if (!anyNight && item.when) return false;
    }
    return true;
  }
  function visibleItems() { return allItems().filter(visible); }
  function draftKey() {
    if (!state.store || !state.shift || !(state.email || state.cashier)) return '';
    var who = (state.email || state.cashier).trim().toLowerCase();
    return 'vc_shift_draft:' + state.store + '|' + who + '|' + state.shift;
  }
  function saveDraft() {
    var key = draftKey();
    if (!key) return;
    try {
      localStorage.setItem('vc_shift_last', JSON.stringify({ store: state.store, cashier: state.cashier, email: state.email, shift: state.shift }));
      localStorage.setItem(key, JSON.stringify({
        store: state.store, cashier: state.cashier, shift: state.shift, dailyClose: state.dailyClose,
        answers: state.answers, fields: state.fields, reasons: state.reasons, savedAt: Date.now()
      }));
      var el = $('#draftStatus');
      if (el) el.textContent = 'Draft saved on this phone';
    } catch (e) {}
  }
  function loadDraft() {
    var key = draftKey();
    if (!key) return;
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return;
      var data = JSON.parse(raw);
      state.answers = data.answers || {};
      state.fields = data.fields || {};
      state.reasons = data.reasons || {};
      if (typeof data.dailyClose === 'boolean') state.dailyClose = data.dailyClose;
      var el = $('#draftStatus');
      if (el) el.textContent = 'Draft restored';
    } catch (e) {}
  }
  function clearDraft() {
    var key = draftKey();
    if (key) localStorage.removeItem(key);
  }
  function answered(item) {
    var a = state.answers[item.id];
    if (!a) return false;
    if (a === 'Not Done' && !(state.reasons[item.id] || '').trim()) return false;
    if (item.kind === 'till300') {
      if (state.fields.started_300 === 'Yes') return true;
      if (state.fields.started_300 === 'No' && String(state.fields.start_actual || '').trim() !== '') return true;
      return false;
    }
    if (item.kind === 'cigmatch') {
      if (state.fields.cig_match === 'Yes') return true;
      if (state.fields.cig_match === 'No' && (state.reasons[item.id] || '').trim()) return true;
      return false;
    }
    if (item.kind === 'cooler' && a === 'Done') {
      return String(state.fields.cooler_temp || '').trim() !== '' && String(state.fields.cooler_in || '').trim() !== '' && String(state.fields.cooler_out || '').trim() !== '';
    }
    if (item.kind === 'tasks' && a === 'Done') return String(state.fields.esm_tasks || '').trim() !== '';
    return true;
  }
  function progress() {
    var items = visibleItems();
    var done = items.filter(answered).length;
    return { done: done, total: items.length };
  }

  function chipRow(item) {
    var a = state.answers[item.id] || '';
    var opts = item.na === false ? ['Done', 'Not Done'] : ['Done', 'Not Done', 'N/A'];
    return '<div class="status-chips" data-item="' + esc(item.id) + '">' + opts.map(function (o) {
      var cls = o === 'Done' ? 'done' : o === 'Not Done' ? 'not' : 'na';
      return '<button type="button" class="st ' + cls + (a === o ? ' on' : '') + '" data-status="' + esc(o) + '">' + esc(o) + '</button>';
    }).join('') + '</div>';
  }
  function extraFields(item) {
    var a = state.answers[item.id] || '';
    var html = '';
    if (item.kind === 'till300') {
      var v = state.fields.started_300 || '';
      html += '<div class="q">Did you start with exactly $300?</div><div class="status-chips" data-field="started_300">' +
        ['Yes', 'No'].map(function (o) { return '<button type="button" class="st ' + (o === 'Yes' ? 'done' : 'not') + (v === o ? ' on' : '') + '" data-set="started_300" data-val="' + o + '">' + o + '</button>'; }).join('') + '</div>';
      if (v === 'No') {
        html += '<label>Actual amount in the till</label><input type="number" step="0.01" min="0" inputmode="decimal" data-input="start_actual" value="' + esc(state.fields.start_actual || '') + '" placeholder="0.00">' +
          '<div class="note bad">Call management right away. Every till must start at $300.</div>';
      }
    }
    if (item.kind === 'cigmatch') {
      var cv = state.fields.cig_match || '';
      html += '<div class="q">Does your count match the outgoing cashier?</div><div class="status-chips">' +
        ['Yes', 'No'].map(function (o) { return '<button type="button" class="st ' + (o === 'Yes' ? 'done' : 'not') + (cv === o ? ' on' : '') + '" data-set="cig_match" data-val="' + o + '">' + o + '</button>'; }).join('') + '</div>';
      if (cv === 'No') html += '<div class="note bad">Recount. If it still does not match, write it on the shift report and call management. Do not leave until Management instructs you.</div>';
    }
    if (item.kind === 'cooler') {
      html += '<div class="grid"><div><label>Cooler temperature (°F)</label><input type="number" step="0.1" inputmode="decimal" data-input="cooler_temp" value="' + esc(state.fields.cooler_temp || '') + '" placeholder="36"></div>' +
        '<div><label>Time in</label><input type="time" data-input="cooler_in" value="' + esc(state.fields.cooler_in || '') + '"></div>' +
        '<div><label>Time out</label><input type="time" data-input="cooler_out" value="' + esc(state.fields.cooler_out || '') + '"></div></div>';
      var t = parseFloat(state.fields.cooler_temp);
      if (!isNaN(t) && (t < 33 || t > 40)) html += '<div class="note bad">Cooler is outside 33–40°F. Call management and report it in the Varsa Management Group.</div>';
    }
    if (item.kind === 'racks') {
      html += '<label>Broken cooler rack door number(s) <small>(leave blank if none)</small></label><input type="text" data-input="broken_racks" value="' + esc(state.fields.broken_racks || '') + '" placeholder="e.g. 3, 7">';
    }
    if (item.kind === 'pumps') {
      html += '<label>Down pump number(s) <small>(leave blank if every pump works)</small></label><input type="text" data-input="down_pumps" value="' + esc(state.fields.down_pumps || '') + '" placeholder="e.g. 2, 5">';
    }
    if (item.kind === 'prev') {
      html += '<label>What did you find? <small>(if anything)</small></label><textarea data-input="prev_details" placeholder="e.g. trash full, floor dirty, empty shelves">' + esc(state.fields.prev_details || '') + '</textarea>';
    }
    if (item.kind === 'tasks') {
      html += '<label>Today\'s additional tasks from Management</label><textarea data-input="esm_tasks" placeholder="e.g. restock cooler, clean shelves in aisle 2">' + esc(state.fields.esm_tasks || '') + '</textarea>';
    }
    if (a === 'Not Done') {
      html += '<label>Why was this not done? *</label><textarea data-reason="' + esc(item.id) + '" required placeholder="Write the reason">' + esc(state.reasons[item.id] || '') + '</textarea>';
    }
    return html;
  }
  function renderItem(item) {
    var a = state.answers[item.id] || '';
    return '<article class="task' + (item.weekday ? ' today' : '') + (a === 'Done' ? ' is-done' : a === 'Not Done' ? ' is-not' : a === 'N/A' ? ' is-na' : '') + '" data-task="' + esc(item.id) + '">' +
      '<h3>' + esc(item.title) + '</h3><p>' + esc(item.help) + '</p>' + chipRow(item) + extraFields(item) + '</article>';
  }
  function render() {
    var root = $('#checklistRoot');
    if (!root) return;
    var day = chicagoParts();
    var p = progress();
    $('#progressCount').textContent = p.done + ' / ' + p.total + ' completed';
    $('#progressFill').style.width = (p.total ? Math.round(p.done / p.total * 100) : 0) + '%';
    $('#weekdayBanner').innerHTML = '<b>' + esc(day.label) + '</b> · ' + esc(day.date) + ' · weekday tasks for today are highlighted in Phase 2.';
    $$('[data-store-btn]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-store-btn') === state.store); });
    $$('[data-shift-btn]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-shift-btn') === state.shift); });
    $('#dailyClose').checked = !!state.dailyClose;
    if ($('#cashierName')) $('#cashierName').value = state.cashier;
    if ($('#cashierEmail')) $('#cashierEmail').value = state.email || '';
    var html = PHASES.map(function (phase) {
      var items = visibleItems().filter(function (it) { return it.phase === phase.id; });
      if (!items.length) return '';
      var areas = [];
      items.forEach(function (it) { if (areas.indexOf(it.area) < 0) areas.push(it.area); });
      var body = areas.map(function (area) {
        return '<h4>' + esc(area) + '</h4>' + items.filter(function (it) { return it.area === area; }).map(renderItem).join('');
      }).join('');
      var idAttr = phase.hash ? ' id="' + phase.hash + '"' : ' id="phase-' + phase.id + '"';
      return '<details class="phase card"' + idAttr + (state.open[phase.id] ? ' open' : '') + ' data-phase="' + phase.id + '"><summary><span><b>' + esc(phase.title) + '</b><small>' + esc(phase.sub) + '</small></span><em>' +
        items.filter(answered).length + '/' + items.length + '</em></summary>' + body + '</details>';
    }).join('');
    if (!state.store || !state.cashier || !state.shift) {
      html = '<section class="card"><p class="note info">Choose the store, type your name, and pick Day or Night. Then the checklist opens and your draft can save.</p></section>' + html;
    }
    root.innerHTML = html;
    saveDraft();
  }

  function collectPayload() {
    var items = visibleItems();
    var details = items.map(function (it) {
      return { id: it.id, title: it.title, status: state.answers[it.id] || '', reason: state.reasons[it.id] || '' };
    });
    var notDone = details.filter(function (d) { return d.status === 'Not Done'; }).map(function (d) {
      return d.title + (d.reason ? ' (' + d.reason + ')' : '');
    });
    var p = progress();
    var started = state.fields.started_300 || '';
    var washDone = state.answers['wash-clean'] === 'Done';
    var washPhoto = state.answers['wash-photo'] === 'Done' ? 'Yes' : (state.answers['wash-photo'] === 'N/A' ? 'N/A' : 'No');
    var inside = state.answers['trash-in'] === 'Done' ? 'Yes' : 'No';
    var outsideAns = state.answers['trash-out'];
    var prev = state.answers['prev-issues'];
    var payload = {
      form: 'shift_checklist',
      store: state.store,
      cashier: state.cashier,
      shift: state.shift,
      email: state.email || '',
      started_300: started,
      start_actual: started === 'No' ? (state.fields.start_actual || '') : '',
      inside_trash: inside,
      outside_trash: outsideAns === 'Done' || outsideAns === 'N/A' ? 'Yes' : (outsideAns ? 'No' : ''),
      outside_result: outsideAns === 'Done' ? 'Checked / emptied if full' : (outsideAns === 'N/A' ? 'Not full – skipped' : ''),
      washroom_condition: washDone ? 'Clean & stocked' : (state.answers['wash-clean'] === 'Not Done' ? 'Very dirty' : ''),
      washroom_cleaned: washDone ? 'Yes' : (state.answers['wash-clean'] ? 'No' : ''),
      washroom_photo: washPhoto === 'N/A' ? 'No' : washPhoto,
      prev_issues: prev === 'Done' ? 'Yes' : (prev === 'N/A' ? 'No' : (prev ? 'Yes' : '')),
      prev_details: state.fields.prev_details || '',
      prev_photo: prev === 'Done' ? 'Yes' : (prev === 'N/A' ? '' : (prev ? 'No' : '')),
      esm_tasks: state.fields.esm_tasks || '',
      tasks_posted: state.answers['extra-tasks'] === 'Done' ? 'Yes' : (state.answers['extra-tasks'] ? 'No' : ''),
      completion_summary: p.done + ' / ' + p.total + ' completed',
      not_done_items: notDone.join(' | '),
      cooler_temp: state.fields.cooler_temp || '',
      cooler_times: [state.fields.cooler_in, state.fields.cooler_out].filter(Boolean).join(' to '),
      down_pumps: state.fields.down_pumps || '',
      broken_racks: state.fields.broken_racks || '',
      checklist_details_json: JSON.stringify({
        dailyClose: state.dailyClose,
        weekday: chicagoParts().label,
        email: state.email || '',
        role: state.role || '',
        cig_match: state.fields.cig_match || state.answers['cig-match'] || '',
        answers: details,
        fields: state.fields,
        reasons: state.reasons
      })
    };
    var files = $('[name=files_json]');
    if (files && files.value) payload.files_json = files.value;
    return payload;
  }
  function validate() {
    if (!state.store) return 'Choose the store';
    if (!state.signedIn) return 'Sign in with your Employee Portal account';
    if (!state.cashier.trim()) return 'Sign in again so your name is filled in';
    if (!state.shift) return 'Choose Day or Night';
    var missing = visibleItems().filter(function (it) { return !answered(it); });
    if (missing.length) return 'Finish every visible item. First open: ' + missing[0].title;
    if (state.fields.started_300 === 'No' && !String(state.fields.start_actual || '').trim()) return 'Enter the actual till amount';
    return '';
  }
  function say(msg, fail) {
    var toast = $('#toast');
    toast.textContent = msg;
    toast.classList.toggle('fail', !!fail);
    toast.classList.add('show');
    clearTimeout(say.t);
    say.t = setTimeout(function () { toast.classList.remove('show'); }, 3800);
  }
  function submit() {
    var err = validate();
    if (err) { say(err, true); return; }
    if (state.fields.started_300 === 'No') {
      say('Call management right away. Every till must start at $300.', true);
    }
    var data = collectPayload();
    if (!/^https:\/\/script\.google\.com\//.test(WEB_APP_URL)) { say('Setup needed: WEB_APP_URL is not set in config.js', true); return; }
    localStorage.setItem('vc_cashier', data.cashier);
    localStorage.setItem('vc_store', data.store);
    var btn = $('#submitBtn');
    btn.disabled = true; btn.textContent = 'Sending...';
    fetch(WEB_APP_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(data) })
      .then(function () {
        say('Sent! Thank you, ' + data.cashier + '.');
        clearDraft();
        state.answers = {}; state.fields = {}; state.reasons = {};
        render();
      })
      .catch(function () { say('Could not send. Check internet and try again.', true); })
      .then(function () { btn.disabled = false; btn.textContent = 'Submit Daily Shift Checklist'; });
  }

  function bind() {
    document.body.addEventListener('click', function (ev) {
      var storeBtn = ev.target.closest('[data-store-btn]');
      if (storeBtn) { state.store = storeBtn.getAttribute('data-store-btn'); loadDraft(); render(); return; }
      var shiftBtn = ev.target.closest('[data-shift-btn]');
      if (shiftBtn) { state.shift = shiftBtn.getAttribute('data-shift-btn'); loadDraft(); render(); return; }
      var st = ev.target.closest('[data-status]');
      if (st) {
        var wrap = st.closest('[data-item]');
        state.answers[wrap.getAttribute('data-item')] = st.getAttribute('data-status');
        render();
        return;
      }
      var set = ev.target.closest('[data-set]');
      if (set) {
        state.fields[set.getAttribute('data-set')] = set.getAttribute('data-val');
        if (set.getAttribute('data-set') === 'started_300') {
          state.answers['started-300'] = set.getAttribute('data-val') === 'Yes' ? 'Done' : 'Not Done';
          if (set.getAttribute('data-val') === 'No') state.reasons['started-300'] = state.reasons['started-300'] || 'Till did not start at $300';
        }
        if (set.getAttribute('data-set') === 'cig_match') {
          state.answers['cig-match'] = set.getAttribute('data-val') === 'Yes' ? 'Done' : 'Not Done';
          if (set.getAttribute('data-val') === 'No') state.reasons['cig-match'] = state.reasons['cig-match'] || 'Cigarette / tobacco count did not match';
        }
        render();
      }
    });
    document.body.addEventListener('input', function (ev) {
      var input = ev.target.getAttribute('data-input');
      if (input) { state.fields[input] = ev.target.value; saveDraft(); updateProgressOnly(); }
      var reason = ev.target.getAttribute('data-reason');
      if (reason) { state.reasons[reason] = ev.target.value; saveDraft(); updateProgressOnly(); }
    });
    document.body.addEventListener('change', function (ev) {
      if (ev.target.id === 'dailyClose') { state.dailyClose = ev.target.checked; render(); }
      if (ev.target.getAttribute('data-input') === 'cooler_temp') render();
    });
    document.body.addEventListener('toggle', function (ev) {
      if (ev.target.matches('details.phase')) state.open[ev.target.getAttribute('data-phase')] = ev.target.open;
    }, true);
    $('#submitBtn').addEventListener('click', submit);
    var host = $('#attachHost');
    if (host) host.addEventListener('submit', function (ev) { ev.preventDefault(); submit(); });
    $('#loginForm').addEventListener('submit', onLoginSubmit);
    $('#loginBack').addEventListener('click', function () {
      state.login.step = 'email';
      state.login.error = '';
      renderLogin();
    });
    $('#signOutBtn').addEventListener('click', signOut);
  }
  function showApp(on) {
    $('#loginCard').hidden = !!on;
    $('#appShell').hidden = !on;
    $('#submitDock').hidden = !on;
    $('#authStatus').hidden = true;
  }
  function renderLogin() {
    var step = state.login.step;
    $('#loginEmail').value = state.login.email;
    $('#loginEmail').readOnly = step !== 'email';
    $('#loginPasswordBlock').hidden = step === 'email';
    $('#loginConfirmBlock').hidden = step !== 'register';
    $('#loginPasswordLabel').textContent = step === 'register' ? 'New password' : 'Password';
    $('#loginPassword').setAttribute('autocomplete', step === 'register' ? 'new-password' : 'current-password');
    $('#loginWelcome').textContent = step === 'register'
      ? 'First time for ' + state.login.name + '. Create a password you will remember.'
      : (step === 'password' ? 'Welcome back, ' + state.login.name + '.' : '');
    $('#loginSubmit').textContent = step === 'email' ? 'Continue' : (step === 'register' ? 'Create password and sign in' : 'Sign in');
    $('#loginBack').hidden = step === 'email';
    var err = $('#loginError');
    err.hidden = !state.login.error;
    err.textContent = state.login.error || '';
  }
  function applyUser(user) {
    state.signedIn = true;
    state.cashier = (user && user.name) || '';
    state.email = (user && user.email) || '';
    state.role = (user && user.role) || '';
    $('#signedAs').textContent = 'Signed in as ' + (state.cashier || 'team');
    $('#signedEmail').textContent = state.email;
    localStorage.setItem('vc_cashier', state.cashier);
    showApp(true);
    loadDraft();
    render();
    openEndIfNeeded();
  }
  function signOut() {
    VARSA_PORTAL_AUTH.clearSession();
    state.signedIn = false;
    state.cashier = '';
    state.email = '';
    state.role = '';
    state.answers = {};
    state.fields = {};
    state.reasons = {};
    state.login = { email: '', step: 'email', name: '', error: '' };
    showApp(false);
    renderLogin();
  }
  function onLoginSubmit(ev) {
    ev.preventDefault();
    var email = ($('#loginEmail').value || '').trim();
    state.login.email = email;
    if (!email) { state.login.error = 'Enter your work email.'; renderLogin(); return; }
    if (state.login.step === 'email') {
      VARSA_PORTAL_AUTH.lookup(email).then(function (res) {
        if (!res || !res.ok) { state.login.error = (res && res.error) || 'Could not check that email.'; renderLogin(); return; }
        if (!res.found) { state.login.error = 'That email is not on the active Varsa Group roster.'; renderLogin(); return; }
        state.login.name = res.name || '';
        state.login.step = res.hasPassword ? 'password' : 'register';
        state.login.error = '';
        renderLogin();
        $('#loginPassword').focus();
      });
      return;
    }
    var password = $('#loginPassword').value || '';
    var password2 = $('#loginPassword2').value || '';
    if (state.login.step === 'register') {
      if (password.length < 8) { state.login.error = 'Use at least 8 characters.'; renderLogin(); return; }
      if (password !== password2) { state.login.error = 'Those passwords do not match.'; renderLogin(); return; }
      VARSA_PORTAL_AUTH.register(email, password).then(finishLogin);
      return;
    }
    VARSA_PORTAL_AUTH.login(email, password).then(finishLogin);
  }
  function finishLogin(res) {
    if (!res || !res.ok || !res.user) {
      state.login.error = (res && res.error) || 'Sign in failed. Try again.';
      renderLogin();
      return;
    }
    applyUser(res.user);
  }
  function openEndIfNeeded() {
    var hash = (location.hash || '').replace('#', '');
    var kindEnd = /(?:\?|&)kind=end(?:&|$)/.test(location.search) || hash === 'end-of-shift';
    if (kindEnd) {
      state.open.end = true;
      var el = document.getElementById('end-of-shift');
      if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
  }
  function updateProgressOnly() {
    var p = progress();
    $('#progressCount').textContent = p.done + ' / ' + p.total + ' completed';
    $('#progressFill').style.width = (p.total ? Math.round(p.done / p.total * 100) : 0) + '%';
  }
  function boot() {
    state.store = localStorage.getItem('vc_store') || '';
    if (state.store !== 'Thomasville Chevron' && state.store !== 'Thomasville OutRun') state.store = '';
    var hour = parseInt(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }).format(new Date()), 10);
    state.shift = hour >= 18 || hour < 5 ? 'Night' : 'Day';
    try {
      var last = JSON.parse(localStorage.getItem('vc_shift_last') || 'null');
      if (last && last.store && last.shift) {
        state.store = last.store;
        state.shift = last.shift;
      }
    } catch (e) {}
    bind();
    renderLogin();
    VARSA_PORTAL_AUTH.verifySession().then(function (session) {
      if (session && session.user) applyUser(session.user);
      else {
        showApp(false);
        renderLogin();
      }
    });
  }

  window.VARSA_SHIFT_CHECKLIST = {
    ITEMS: ITEMS,
    WEEKDAY_TASKS: WEEKDAY_TASKS,
    collectPayload: collectPayload,
    visibleItems: visibleItems,
    state: state,
    refresh: function () { saveDraft(); render(); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

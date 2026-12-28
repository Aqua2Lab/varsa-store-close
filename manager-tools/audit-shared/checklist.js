/* Varsa Group · Store Audit checklist.
   Edit this file to change the walkthrough. The live app and the test app both use it.
   Wording matches the paper "Daily Opening Walkthrough" sheet.
   days: [1] means Monday only (0 is Sunday). stores limits an item to those store names.
   kind "photo" is a required photo. photo "issue" means a photo is required only for Not OK or Fixed.
   photo "required" on a check item means a photo is required for every answer, OK included.
   locator "pump" or "door" asks for the number when something is wrong.
   cashier "prev", "opening", or "both" is the default Responsible chip. Omit it and the chip starts on Previous. The auditor can change it to Previous, Current, Both, Support Staff, or None. Scores follow the saved choice. Support Staff and None do not count against either cashier. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AUDIT_CHECKLIST = api;
})(typeof self !== 'undefined' ? self : this, function () {
  var cashiers = [
    'Allison Watkins',
    'Felicity Moore',
    'Latrice Boykin',
    'Letavia Evans',
    'Miracle McRae',
    'Natilie Chapman',
    'Nicole Anderson',
    'Nicole McCall',
    'Porshia Robinson',
    'Sabrina Williams'
  ];
  return {
    timezone: 'America/Chicago',
    auditor: { name: 'Cashier Audit', short: 'CA', greetingName: 'Cashier Audit' },
    reviewer: { short: 'VS' },
    assignees: ['Cashier Audit', 'Varun', 'Sanchari', 'Cashier on duty'],
    checkers: ['Varun Shah', 'Sanchari Shah'],
    cooler: { min: 33, max: 40 },
    /* Point weights. Everything else is worth 1.
       These are the cash and safety items, worth 3.
       Edit this list to move an item in or out. */
    critical: [
      'cash-change',
      'cash-lockbox',
      'pumps-working',
      'pumps-spills',
      'pumps-paper',
      'floor-atm',
      'cooler-temp',
      'fountain-co2',
      'office-order',
      'office-checks',
      'office-keys',
      'after-report',
      'vendor-sign'
    ],
    stores: [
      {
        id: 'chevron',
        name: 'Thomasville Chevron',
        deadline: '12:00',
        deadlineLabel: '12:00 PM',
        pumps: 8,
        coolerDoors: 12,
        cashiers: cashiers
      },
      {
        id: 'outrun',
        name: 'Thomasville OutRun',
        deadline: '10:00',
        deadlineLabel: '10:00 AM',
        pumps: 8,
        coolerDoors: 12,
        cashiers: cashiers
      }
    ],
    sections: [
      {
        number: 1,
        id: 'outside',
        title: 'Outside',
        items: [
          { id: 'outside-walk', prompt: 'Walk around the building' },
          { id: 'outside-trash-photo', kind: 'photo', photo: 'required', prompt: 'Photos: main trash bin (how full)', detail: 'Photos: main trash bin (how full) and gas price on big sign' },
          { id: 'outside-sign-photo', kind: 'photo', photo: 'required', prompt: 'Photos: gas price on big sign', detail: 'Photos: main trash bin (how full) and gas price on big sign' },
          { id: 'outside-litter', cashier: 'prev', prompt: 'Note any litter in lot and entrance' }
        ]
      },
      {
        number: 2,
        id: 'cash',
        title: 'Cash line',
        items: [
          { id: 'cash-checkin', prompt: 'Check in with cashier on duty' },
          { id: 'cash-registers', cashier: 'prev', prompt: 'Registers working, clean and tidy' },
          { id: 'cash-change', cashier: 'prev', prompt: 'Enough change at register' },
          { id: 'cash-lockbox', cashier: 'opening', prompt: 'OutRun: lock box code rotated by the morning cashier', stores: ['Thomasville OutRun'] }
        ]
      },
      {
        number: 3,
        id: 'pumps',
        title: 'Pumps',
        items: [
          { id: 'pumps-working', prompt: 'Every pump working (write pump # if not)', locator: 'pump' },
          { id: 'pumps-spills', cashier: 'prev', prompt: 'No trash, oil or gas spills at pumps', locator: 'pump' },
          { id: 'pumps-price-photo', kind: 'photo', photo: 'required', prompt: 'Photo of gas price on a pump', locator: 'pump', locatorOptional: true },
          { id: 'pumps-paper', cashier: 'prev', prompt: 'Receipt paper loaded in every pump (refill if low)', locator: 'pump' },
          { id: 'pumps-air', prompt: 'Air vacuum and tire air machine are working (test both)' }
        ]
      },
      {
        number: 4,
        id: 'floor',
        title: 'Inside floor',
        items: [
          { id: 'floor-clean', cashier: 'prev', prompt: 'Floor and washrooms clean' },
          { id: 'floor-atm', prompt: 'ATM working' }
        ]
      },
      {
        number: 5,
        id: 'shelves',
        title: 'Shelves',
        items: [
          { id: 'shelves-aisles', prompt: 'Every shelf checked aisle by aisle' },
          { id: 'shelves-expiry', prompt: 'Random check: at least 1 item per aisle not expired' },
          { id: 'shelves-facing', cashier: 'prev', prompt: 'Facing done right; older items in front' },
          { id: 'price-tags', cashier: 'opening', photo: 'issue', prompt: 'Price tags on impulse and novelty items', detail: 'Every impulse-buy item and novelty box at the counter and on displays has a price label or price tag on it. Mark Not OK if any item is missing a price.' },
          { id: 'shelves-empty-photo', prompt: 'Photo of any empty shelf with its barcode label, for adding to the order', photo: 'issue' }
        ]
      },
      {
        number: 6,
        id: 'cooler',
        title: 'Cooler room – daily full restock',
        items: [
          { id: 'cooler-temp', kind: 'temp', photo: 'required', prompt: 'Temp ____°F (33–40) · Time in cooler ____ to ____' },
          { id: 'cooler-stocked', cashier: 'prev', prompt: 'Every cooler door fully stocked and faced, drink labels turned to the front', locator: 'door' },
          { id: 'cooler-rotate', prompt: 'Back stock rotated: older product to front' },
          { id: 'cooler-rack', prompt: 'No broken rack causing drinks to fall (write door # if broken)', locator: 'door' },
          { id: 'cooler-empty', cashier: 'prev', prompt: 'No empty cooler spot while that item is in the cooler room', locator: 'door' },
          { id: 'cooler-ice', cashier: 'prev', prompt: 'Ice box stocked with ice bags', detail: 'Open the ice box / ice merchandiser and confirm ice bags are stocked. Mark Not OK if the ice box is empty or low.' },
          { id: 'cooler-oos', prompt: 'Items out of stock listed for order' }
        ]
      },
      {
        number: 7,
        id: 'fountain',
        title: 'Fountain & coffee',
        items: [
          { id: 'fountain-co2', prompt: 'CO2 cylinder sealed, secured, no leak' },
          { id: 'fountain-test', cashier: 'prev', prompt: 'Fountain tested' },
          { id: 'fountain-flavors', cashier: 'prev', photo: 'issue', prompt: 'Every fountain drink flavor checked and pouring; any empty/out flavor replaced right away', detail: 'Test each fountain valve. If any flavor is out or pouring water or weak, replace the syrup box immediately. Mark Fixed if you replaced it, or Not OK if it cannot be replaced (report it in the Varsa Management Group).' },
          { id: 'coffee-level', cashier: 'prev', photo: 'required', prompt: 'Coffee urn level at or above the middle mark on the sight glass (not near empty)', detail: 'Check the coffee level on the sight glass. If it is below the middle mark, brew more coffee. Take a photo of the gauge.' },
          { id: 'fountain-cups', cashier: 'prev', prompt: 'Cups/straws stocked; peanut box and water filled' },
          { id: 'fountain-clean', cashier: 'prev', prompt: 'Station clean' }
        ]
      },
      {
        number: 8,
        id: 'back',
        title: 'Back room & stock room',
        items: [
          { id: 'back-deliveries', prompt: 'All deliveries (BTC boxes and other vendors) unloaded and stocked on shelves' },
          { id: 'back-front', cashier: 'prev', prompt: 'All extra stock in the back brought to the front: no stock in the back while front aisles are empty' },
          { id: 'back-organized', prompt: 'Stockroom organized, old cartons out; no Pepsi leak' },
          { id: 'back-clean', cashier: 'prev', prompt: 'No empty boxes, totes emptied, everything clean' }
        ]
      },
      {
        number: 9,
        id: 'office',
        title: 'Office',
        items: [
          { id: 'office-order', prompt: 'Office in order; rolled coins checked' },
          { id: 'office-checks', prompt: 'At least 5 signed checks on hand (minimum)' },
          { id: 'office-keys', prompt: 'All keys intact and kept together in one place' }
        ]
      },
      {
        id: 'after',
        title: 'After the walk',
        items: [
          { id: 'after-fixes', prompt: 'Fixes done with cashier as soon as possible: litter pickup, restocking shelves, cleaning' },
          { id: 'after-crew-photo', prompt: 'Photo of any issue posted in Fuel and Fun Crew', photo: 'issue' },
          { id: 'after-report', prompt: 'Anything beyond what you can fix or decide (pump down, broken equipment, cooler not holding temp, leak, safety issue): report right away in the Varsa Management Group with photo and details', photo: 'issue' },
          { id: 'after-posted', prompt: 'Completed sheet posted in the Varsa Management Group: OutRun by 10:00 AM, Chevron by 12:00 PM' }
        ]
      },
      {
        id: 'everyday',
        title: 'Every day',
        items: [
          { id: 'day-activity', prompt: 'Before 2:00 PM: go through every pending item on the activity sheet and update it' },
          { id: 'day-calls', prompt: 'Calls only for very urgent matters. Everything else goes in the Varsa Management Group' }
        ]
      },
      {
        id: 'vendors',
        title: 'Vendors & deliveries',
        detail: 'Now that we have groups with all vendors, check which vendor comes when and when they take orders, and work with them so we are always stocked up.',
        items: [
          { id: 'vendor-calendar', prompt: "Keep a calendar of every vendor's delivery and order days for each store" },
          { id: 'vendor-there', prompt: 'Know which vendor is coming to which store and be available when the delivery arrives' },
          { id: 'vendor-check', prompt: 'Every delivery is physically checked by the Store Manager' },
          { id: 'vendor-sign', prompt: 'All checks are signed only by the Store Manager, never by a cashier' }
        ]
      },
      {
        id: 'mondays',
        title: 'Mondays only',
        items: [
          { id: 'mon-punches', days: [1], prompt: 'By 8:00 AM: all incorrect clock-in/clock-out punches fixed and every discrepancy cleared, ready for payroll' },
          { id: 'mon-btc', days: [1], prompt: 'After 12:00 PM: BTC order completed' },
          { id: 'mon-missing', days: [1], prompt: 'After 12:00 PM: every vendor told about missing items that should be on their order (anything empty on the shelf or in the cooler and not in the stock room)' }
        ]
      }
    ]
  };
});

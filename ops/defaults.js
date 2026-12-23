/* Default Start / End of Shift checklist items, including the opening audit checks. */
(function (root) {
  'use strict';
  var START = [
    { id: 'till-300', section: 'Starting Till', title: 'Count Starting Till ($300)', photo: false, order: false },
    { id: 'pump-trash', section: 'Outdoor Cleanliness', title: 'Main & Pump Trash (as-found photo)', photo: true, order: false },
    { id: 'lot-litter', section: 'Outdoor Cleanliness', title: 'Lot & Entrance Litter', photo: true, order: false },
    { id: 'pump-spills', section: 'Outdoor Cleanliness', title: 'Pump Area Clean', photo: true, order: false },
    { id: 'pump-paper', section: 'Outdoor Cleanliness', title: 'Pump Receipt Paper Loaded', photo: false, order: true },
    { id: 'hand-towel', section: 'Restroom Inspection', title: 'Hand Towel', photo: true, order: true },
    { id: 'tissue', section: 'Restroom Inspection', title: 'Tissue Paper', photo: true, order: true },
    { id: 'towel-dispenser', section: 'Restroom Inspection', title: 'Hand Towel Dispenser Working', photo: true, order: false },
    { id: 'soap', section: 'Restroom Inspection', title: 'Soap Dispenser Working', photo: true, order: false },
    { id: 'commode-clear', section: 'Restroom Inspection', title: 'Commode Clear', photo: true, order: false },
    { id: 'commode-ok', section: 'Restroom Inspection', title: 'Commode Operational', photo: true, order: false },
    { id: 'odor', section: 'Restroom Inspection', title: 'Any Odor / Smell', photo: false, order: false },
    { id: 'fountain', section: 'Equipment Inspection', title: 'Fountain Machine', photo: true, order: false },
    { id: 'counter', section: 'Equipment Inspection', title: 'Countertop', photo: true, order: false },
    { id: 'peanut', section: 'Equipment Inspection', title: 'Peanut Machine', photo: true, order: false },
    { id: 'slushy', section: 'Equipment Inspection', title: 'Slushy Machine', photo: true, order: false },
    { id: 'pumps', section: 'Equipment Inspection', title: 'Pumps Working (note pump # if down)', photo: true, order: false },
    { id: 'vacuum', section: 'Equipment Inspection', title: 'Air Vacuum & Tire Air Machine', photo: true, order: false }
  ];
  var END = [
    { id: 'till-close', section: 'End of Shift', title: 'Till Close & Safe Drop Receipt', photo: true, order: false },
    { id: 'sweep', section: 'End of Shift', title: 'Sweep & Mop Sales Floor', photo: true, order: false },
    { id: 'restock', section: 'End of Shift', title: 'Restock Bags, Cups & Coolers', photo: true, order: true },
    { id: 'keys', section: 'End of Shift', title: 'Lock Scratchers & Hand Off Keys', photo: false, order: false }
  ];
  var API = { START: START, END: END };
  root.VARSA_OPS_DEFAULTS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

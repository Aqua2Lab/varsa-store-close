/* Cashier training modules. Add a module here to show it on /training/.
   Steps below are copied from the cashier closing stickers and cash-handling guide. */
(function (root) {
  'use strict';

  var MODULES = [
    {
      id: 'cash-handling-sticker',
      title: 'Cashier Cash-Handling & Closing Sticker',
      description: 'Shift change and closing steps for the register at your store.',
      intro: 'Follow every step, every shift. Do not skip the safe drop.',
      stores: {
        chevron: {
          id: 'chevron',
          name: 'Thomasville Chevron',
          register: 'Gilbarco Passport',
          title: 'Thomasville Chevron · Cash Handling: Shift Change & Closing',
          sections: [
            {
              id: 'safe-drop',
              title: 'Step 1: Safe Drop (every shift)',
              steps: [
                { n: 1, text: 'Touch <b>No Sale</b> and take out the drawer.' },
                { n: 2, text: 'Count all the money.' },
                { n: 3, text: 'Leave <span class="money">$300</span> in the drawer.' },
                { n: 4, text: 'Count the rest (everything other than the $300).' },
                { n: 5, text: 'Touch <b>Safe Drop</b> on the screen, enter the amount that is left other than the $300, touch <b>+</b>, then <b>Finalize</b>.' }
              ]
            },
            {
              id: 'close-till',
              title: 'Step 2: Close Till (every shift)',
              steps: [
                { n: 6, text: 'Touch <b>More</b>, then <b>Close Till</b>. Touch <b>Yes</b>, enter the operator number, then <b>Yes</b> to balance.' },
                { n: 7, text: 'On the Till Balance screen, enter the <span class="money">$300</span> left in the drawer, touch <b>+</b>, then <b>Finalize</b> to print the <b>Till Report</b>. A minus (-) on Over/Short means over.' }
              ]
            },
            {
              id: 'mid-shift',
              title: '3A: Mid-Shift Change',
              steps: [
                { n: 8, text: 'Touch <b>More</b> twice, then <b>Tools</b>, then <b>Shift Close</b>. Wait for the close receipt to print.' },
                { n: 9, text: 'Tally the drawer against the printed Till Report.' },
                { n: 10, text: 'Hand over the <span class="money">$300</span> in the drawer to the next cashier.' }
              ]
            },
            {
              id: 'night-close',
              title: '3B: Night / Day Close',
              steps: [
                { n: 8, text: '<span class="warn">Do NOT</span> run Shift Close.' },
                { n: 9, text: 'Touch <b>More</b> twice, then <b>Tools</b>, then <b>Store Close</b>. Wait for the close receipt to print.' },
                { n: 10, text: 'Tally the drawer against the printed Till Report.' },
                { n: 11, text: 'Touch <b>More</b>, then <b>Sign Off</b>, if still signed on.' }
              ]
            },
            {
              id: 'safe',
              title: 'Step 4: Into the Safe (after 3A or 3B)',
              steps: [
                { n: 12, text: 'Rubber-band the counted cash (the exact Safe Drop amount, everything other than the $300) together with all the paperwork.' },
                { n: 13, text: 'Place the bundle in the safe.' }
              ]
            },
            {
              id: 'handoff',
              title: 'Handoff Check: New Cashier',
              steps: [
                { n: 1, text: 'Count the drawer <b>before</b> starting.' },
                { n: 2, text: 'Confirm exactly <span class="money">$300</span> is in it.' },
                { n: 3, text: '<span class="warn">Not $300? Report it to the manager before starting your shift.</span>' }
              ]
            }
          ]
        },
        outrun: {
          id: 'outrun',
          name: 'Thomasville Outrun',
          register: 'Verifone Ruby2',
          title: 'Thomasville Outrun · Cash Handling: Shift Change & Closing',
          sections: [
            {
              id: 'safe-drop',
              title: 'Step 1: Safe Drop (every shift)',
              steps: [
                { n: 1, text: 'Press <b>No Sale</b> and take out the drawer.' },
                { n: 2, text: 'Count all the money.' },
                { n: 3, text: 'Leave <span class="money">$300</span> in the drawer.' },
                { n: 4, text: 'Count the rest (everything other than the $300).' },
                { n: 5, text: 'Press <b>Safe Drop</b> on the screen and enter the amount that is left other than the $300.' }
              ]
            },
            {
              id: 'cashier-report',
              title: 'Step 2: Cashier Report (every shift)',
              steps: [
                { n: 6, text: 'Press <b>Cashier Report (Option 1)</b>. It does not print.' }
              ]
            },
            {
              id: 'mid-shift',
              title: '3A: Mid-Shift Change',
              steps: [
                { n: 7, text: 'Press <b>Close Shift Report (Option 6)</b> and print it.' },
                { n: 8, text: 'Tally the drawer against the printed shift report.' },
                { n: 9, text: 'Hand over the <span class="money">$300</span> in the drawer to the next cashier.' }
              ]
            },
            {
              id: 'night-close',
              title: '3B: Night / Day Close',
              steps: [
                { n: 7, text: '<span class="warn">Do NOT</span> run the Shift Report.' },
                { n: 8, text: 'Press <b>Close Daily Report (Option 7)</b> and print it.' },
                { n: 9, text: 'Tally the drawer against the printed report.' },
                { n: 10, text: 'Press <b>X, X</b> to exit, then <b>X</b> at the top right. It logs you out automatically.' }
              ]
            },
            {
              id: 'safe',
              title: 'Step 4: Into the Safe (after 3A or 3B)',
              steps: [
                { n: 11, text: 'Rubber-band the counted cash (the exact Safe Drop amount, everything other than the $300) together with all the paperwork.' },
                { n: 12, text: 'Place the bundle in the safe.' }
              ]
            },
            {
              id: 'handoff',
              title: 'Handoff Check: New Cashier',
              steps: [
                { n: 1, text: 'Count the drawer <b>before</b> starting.' },
                { n: 2, text: 'Confirm exactly <span class="money">$300</span> is in it.' },
                { n: 3, text: '<span class="warn">Not $300? Report it to the manager before starting your shift.</span>' }
              ]
            }
          ]
        }
      }
    }
  ];

  var GUIDES = [
    {
      id: 'cash-box-handover',
      title: '$300 Shift Handover Process (Cash Box)',
      description: 'Count the extra till, load $300, then refill the cash box and make a Safe Drop.',
      href: 'cash-box-handover/'
    },
    {
      id: 'counting-app-training',
      title: 'Counting App Training',
      description: 'How to count stock with the counting app.',
      href: 'https://aqua2lab.github.io/barcode-scanner/training.html',
      external: true,
      mandatory: true
    },
    {
      id: 'employee-portal-training',
      title: 'Employee Portal Training',
      description: 'Spoken step-by-step player for every cashier screen, then a scored quiz.',
      href: 'portal/',
      mandatory: true
    }
  ];

  var API = { MODULES: MODULES, GUIDES: GUIDES };
  root.VARSA_TRAINING = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : global);

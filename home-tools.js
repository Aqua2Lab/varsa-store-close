/* Varsa Group portal tool catalog.
   Cashiers see store tools only. Managers, store managers, and owners also see manager tools.
   Role names match portal/PortalApi.gs: cashier, manager, admin.
   Set enabled: true on a cashier tool to show it on the cashier dashboard again.
   Managers and owners still see every store tool, including ones hidden from cashiers. */
(function (root) {
  'use strict';

  var HANDBOOK = 'https://docs.google.com/document/d/1vQjqLjGieR6AYwnJVMOlK54bCtEt9f-bYu_75o4cCnY/edit';
  var ITEM_PHOTO_URL = 'https://aqua2lab.github.io/barcode-scanner/item-photo.html';
  var COUNTING_TOOL = 'https://aqua2lab.github.io/barcode-scanner/';
  var COUNTING_TRAINING = 'https://aqua2lab.github.io/barcode-scanner/training.html';
  var DAILY_AVERAGE_TICKET = 'https://docs.google.com/spreadsheets/d/1oelZwFodcIcruB8CwhpBhFm62bLlnLHuxX4KKUl-bLk/edit#gid=374092386';

  var CASHIER_TOOLS = [
    { id: 'cashier-checklist', name: 'Complete the Daily Checklist', description: 'Step-by-step shift guide — check off tasks one by one.', href: 'cashier-checklist/', group: 'cashier', enabled: false },
    { id: 'hours', name: 'My Hours', description: 'Clock hours for this week. Review by Monday 8:00 AM.', href: 'portal/#hours', group: 'cashier', enabled: true },
    { id: 'my-schedule', name: 'My Schedule', description: 'Your assigned shifts: day, store, time, and hours.', href: 'my-schedule/', group: 'cashier', enabled: true },
    { id: 'training', name: 'Training lessons', description: 'Cash-handling and closing steps for your store.', href: 'training/', group: 'cashier', enabled: true },
    { id: 'training-videos', name: 'Training Videos', description: 'Pump receipt paper, slushie mixing, coffee canister, and fountain nozzle cleaning clips for your shift.', href: 'training-videos/', group: 'cashier', enabled: true },
    { id: 'documents', name: 'Pay Stubs & Documents', description: 'Your own pay stubs and personal files.', href: 'documents/', group: 'cashier', enabled: true },
    { id: 'personal-expense', name: 'Personal Expense Reimbursement', description: 'Submit an out-of-pocket store purchase with the receipt photo and amount.', href: 'expenses/', group: 'cashier', enabled: true },
    { id: 'portal', name: 'Hours & Schedule', description: 'My Hours and My Schedule in the Employee Portal.', href: 'portal/', group: 'cashier', enabled: false },
    { id: 'store-close', name: 'Nightly Store Close', description: 'Fill the close from the Ruby2 store close report.', href: 'store-close/', group: 'cashier', enabled: false },
    { id: 'till-close', name: 'Till Close', description: 'End of every shift. This is a till close, not a store close.', href: 'cashier-tools/till_close.html', group: 'cashier', enabled: true },
    { id: 'shift-start', name: 'Daily Shift Checklist', description: 'Start of shift through handover: till $300, restrooms, cooler, pumps, and every daily duty.', href: 'cashier-tools/shift_checklist.html', group: 'cashier', enabled: true },
    { id: 'shift-end', name: 'End of Shift', description: 'Same Daily Shift Checklist, opened at End of Shift and handover.', href: 'cashier-tools/shift_checklist.html?kind=end', group: 'cashier', enabled: false },
    { id: 'high-value', name: 'High-Value Sales ($30+)', description: 'Log a sale above $30 with receipt number and register time.', href: 'sales/', group: 'cashier', enabled: true },
    { id: 'scorecard', name: 'Monthly Scorecard', description: 'Your $30+ points, on-time audits, and order requests.', href: 'scorecard/', group: 'cashier', enabled: true },
    { id: 'order-requests', name: 'Order Requests', description: 'Log low or missing items for Sunday ordering.', href: 'orders/', group: 'cashier', enabled: true },
    { id: 'pricing-tools', name: 'Pricing Tools', description: 'Report items that will not scan and check price history.', href: 'pricing/', group: 'cashier', enabled: true },
    { id: 'help-tickets', name: 'Help & Requests', description: 'Scheduling, HR, salary, equipment, and general requests.', href: 'tickets/', group: 'cashier', enabled: true },
    { id: 'onboarding', name: 'Onboarding', description: 'Submit missing hiring forms and view submitted copies.', href: 'onboarding/', group: 'cashier', enabled: false },
    { id: 'cashier-audit', name: 'Cashier Audit', description: 'Opening walkthrough for Thomasville Chevron and Thomasville Outrun.', href: 'manager-tools/audit/home.html', group: 'cashier', enabled: false },
    { id: 'cashier-tools', name: 'Cashier Tools', description: 'Till close, Daily Shift Checklist, voids, and store tools.', href: 'cashier-ops/', group: 'cashier', enabled: false },
    { id: 'cashier-btc-catalog', name: 'BTC Catalog', description: 'Search products, photos, and scannable barcodes. No prices.', href: 'cashier-tools/btc-catalog.html', group: 'cashier', enabled: true },
    { id: 'product-issue', name: 'Product Issue / Low Stock', description: "Won't scan, missing or wrong price, a deal, or low stock.", href: 'cashier-tools/product_issue.html', group: 'cashier', enabled: false },
    { id: 'item-photo-count', name: 'Item Photo Count', description: 'Photo each item, then enter the name and quantity. Use 0 if completely out of stock.', href: ITEM_PHOTO_URL, group: 'cashier', enabled: false },
    { id: 'supply-request', name: 'Supply Request', description: 'Bags, bands, cleaning supplies, and receipt paper.', href: 'cashier-tools/supply_request.html', group: 'cashier', enabled: true },
    { id: 'void-nosale', name: 'Void / No-Sale', description: 'Log a void or drawer open, with a photo of the slip.', href: 'cashier-tools/void_nosale.html', group: 'cashier', enabled: true },
    { id: 'expenses-cashier', name: 'Expenses', description: 'Non-vendor cash out, with a photo of the receipt.', href: 'manager-tools/expenses.html?from=cashier', group: 'cashier', enabled: true },
    { id: 'handbook', name: 'Cashier Employee Handbook', description: 'Handbook for cashiers at both stores.', href: HANDBOOK, group: 'cashier', external: true, enabled: true },
    { id: 'my-schedule-phone', name: 'My Schedule (phone)', description: "One person's shifts on their phone.", href: 'manager-tools/schedule_view.html', group: 'cashier', enabled: false },
    { id: 'cash-box-handover', name: '$300 Cash Box Handover', description: 'Extra till handover. Count the cash box, then start the shift.', href: 'training/cash-box-handover/', group: 'cashier', enabled: true },
    { id: 'counting-tool', name: 'Counting Tool', description: 'Count inventory with the barcode scanner.', href: COUNTING_TOOL, group: 'cashier', external: true, enabled: true, helpHref: COUNTING_TRAINING, helpLabel: 'Help' },
    { id: 'counting-app-training', name: 'Counting App Training', description: 'How to count stock with the counting app.', href: COUNTING_TRAINING, group: 'cashier', external: true, enabled: true },
    { id: 'employee-portal-training', name: 'Employee Portal Training', description: 'Spoken step-by-step player for every cashier screen, then a scored quiz.', href: 'training/portal/', group: 'cashier', enabled: true },
    { id: 'my-feedback', name: 'My Feedback', description: 'Notes managers left for you. Acknowledge each one after you read it.', href: 'feedback/', group: 'cashier', enabled: true },
    { id: 'daily-average-ticket', name: '📊 Daily Average Ticket (updated 10 AM)', description: "Yesterday's average ticket for each cashier, ranked.", href: DAILY_AVERAGE_TICKET, group: 'cashier', external: true, rel: 'noopener', enabled: true }
  ];

  var MANAGER_TOOLS = [
    { id: 'manager-view', name: 'Manager View', description: 'Scheduling board, Store Support Logs, Cashier Daily Checklist Logs, Daily Deposit, sales checks, orders, tickets, and onboarding.', href: 'manager/', group: 'manager' },
    { id: 'post-update', name: 'Post Update', description: "Post Today's Updates for Chevron, Outrun, or both stores, and see who has read them.", href: 'updates/', group: 'manager' },
    { id: 'cashier-checklist-logs', name: 'Cashier Daily Checklist Logs', description: 'Review cashier daily checklists and before/after photos.', href: 'cashier-checklist/logs.html', group: 'manager' },
    { id: 'cashier-expenses', name: 'Cashier Expense Reimbursements', description: 'Review cashier out-of-pocket purchases, receipt photos, and reimbursement status.', href: 'expenses/review.html', group: 'manager' },
    { id: 'manager-home', name: 'Manager Tools', description: 'Reports, audits, and daily checks.', href: 'manager-tools/', group: 'manager' },
    { id: 'btc-catalog', name: 'BTC Catalog', description: 'Interactive wholesale e-book with barcodes, search, and printable PDF.', href: 'manager-tools/btc-catalog.html', group: 'manager' },
    { id: 'manager-documents', name: 'Pay Stubs & Documents', description: 'Your own pay stubs and personal files.', href: 'documents/', group: 'manager' },
    { id: 'staff-schedule', name: 'Staff Schedule', description: 'Plan any week, month, or year, with the labor budget.', href: 'manager-tools/schedule.html', group: 'manager' },
    { id: 'team-hours', name: 'Team Hours & Approvals', description: 'Team clock hours, pick review, and owner approvals.', href: 'portal/', group: 'manager' },
    { id: 'store-close-report', name: 'Store Close Report', description: 'Read-only nightly close totals, short or over, and the month.', href: 'manager-tools/store_close.html', group: 'manager' },
    { id: 'morning-count', name: 'Morning Cash Count', description: 'Safe, night drop, and till closes by 10 AM.', href: 'manager-tools/morning_count.html', group: 'manager' },
    { id: 'audit-review', name: 'Store Audit Management', description: '2 PM review. Problems first.', href: 'manager-tools/audit/review.html', group: 'manager' },
    { id: 'audit-approve', name: 'Store Audit Approval', description: 'Approve the finished Cashier Audit.', href: 'manager-tools/audit/check.html', group: 'manager' },
    { id: 'store-audit', name: 'Store Audit', description: 'Daily opening walkthrough for both stores.', href: 'manager-tools/audit/', group: 'manager' },
    { id: 'post-audit', name: 'Cashier Post Audit', description: 'Did each shift post washroom, trash, till, and task photos?', href: 'manager-tools/post_audit.html', group: 'manager' },
    { id: 'night-audit', name: 'Night Audit', description: 'Camera check of last night, done by 10 AM.', href: 'manager-tools/night_audit.html', group: 'manager' },
    { id: 'store-visit', name: 'Store Visit Audit', description: 'Weekly visit notes for each store.', href: 'manager-tools/store_visit.html', group: 'manager' },
    { id: 'shelf-audit', name: 'Shelf & Stock Audit', description: 'Gaps, expired items, facing, and what to order.', href: 'manager-tools/shelf_audit.html', group: 'manager' },
    { id: 'price-tag', name: 'Price Tag Audit', description: 'Missing price tags put up within 48 hours.', href: 'manager-tools/price_tag_audit.html', group: 'manager' },
    { id: 'cashier-activity', name: 'Cashier Activity', description: 'Latest cashier entries that need a look.', href: 'manager-tools/cashier_activity.html', group: 'manager' },
    { id: 'todays-plan', name: "Today's Plan", description: 'Shift tasks posted in the group by 9:00 AM.', href: 'manager-tools/todays_plan.html', group: 'manager' },
    { id: 'esm-check', name: 'Shift Checklist', description: 'Daily group check-in for the stores.', href: 'manager-tools/shift_check.html', group: 'manager' },
    { id: 'invoice-upload', name: 'Invoice Upload', description: 'Scan a vendor invoice into Drive and the invoices log.', href: 'manager-tools/invoice_upload.html', group: 'manager' },
    { id: 'check-upload', name: 'Check Upload', description: 'Photo of a vendor check, with the amount and invoice it pays.', href: 'manager-tools/check_upload.html', group: 'manager' },
    { id: 'delivery-intake', name: 'Delivery Intake', description: 'Check the invoice while the vendor rep is still here.', href: 'manager-tools/delivery_intake.html', group: 'manager' },
    { id: 'expenses-mgr', name: 'Expenses', description: 'Non-vendor cash out, with a photo or a bill note.', href: 'manager-tools/expenses.html', group: 'manager' },
    { id: 'fuel-price', name: 'Fuel Price Change', description: 'Update the sign and the pumps, then photo the sign.', href: 'cashier-tools/fuel_price.html', group: 'manager' },
    { id: 'inventory-chevron', name: 'Chevron Inventory Scanner', description: 'Scan inventory at Thomasville Chevron.', href: 'https://aqua2lab.github.io/barcode-scanner/', group: 'manager', external: true },
    { id: 'inventory-outrun', name: 'Outrun Inventory Scanner', description: 'Scan inventory at Thomasville Outrun.', href: 'https://aqua2lab.github.io/barcode-scanner/outrun.html', group: 'manager', external: true },
    { id: 'employee-db', name: 'Employee Database', description: 'Employee list for both stores.', href: 'https://docs.google.com/spreadsheets/d/10hCNWA-4w5rOBXqOB8X9iZ__ZqaL3_mhm8lfF8SIYqQ/edit', group: 'manager', external: true },
    { id: 'ops-handbook', name: 'Operations Handbook', description: 'How Thomasville Chevron and Thomasville Outrun are run.', href: 'https://docs.google.com/document/d/1h4xibabx1yMGf-DAJDzn0Q8QHPzYrlMDX5mEtY6U4is/edit', group: 'manager', external: true },
    { id: 'hr-policies', name: 'HR Policies', description: 'Company HR policies.', href: 'https://docs.google.com/document/d/1agAcso7Buhjm1heCJucthVaQy2gSTmcU2YpkIdI8mQ4/edit', group: 'manager', external: true },
    { id: 'link-directory', name: 'Full link directory', description: 'Sheets, forms, Drive folders, and other Varsa Group links.', href: 'hub.html', group: 'manager' }
  ];

  var SUPPORT_TOOLS = [
    { id: 'support-checklist', name: 'Shift Checklist & Photos', description: 'Daily checklist for OutRun and Chevron: tick each task, add Before and After photos, and keep Needs repair / Notes.', href: 'support/', group: 'support' },
    { id: 'hours', name: 'My Hours', description: 'Clock hours for this week. Review by Monday 8:00 AM.', href: 'portal/#hours', group: 'support' },
    { id: 'my-schedule', name: 'My Schedule', description: 'Your assigned shifts: day, store, time, and hours.', href: 'my-schedule/', group: 'support' },
    { id: 'training-videos', name: 'Training Videos', description: 'Pump receipt paper, slushie mixing, coffee canister, and fountain nozzle cleaning clips for your shift.', href: 'training-videos/', group: 'support' },
    { id: 'documents', name: 'Pay Stubs & Documents', description: 'Your own pay stubs and personal files.', href: 'documents/', group: 'support' },
    { id: 'personal-expense', name: 'Personal Expense Reimbursement', description: 'Submit an out-of-pocket store purchase with the receipt photo and amount.', href: 'expenses/', group: 'support' }
  ];

  var MENU_DEFS = [
    { id: 'shift', name: 'My Shift', description: 'Daily Shift Checklist, Till Close, voids, cash box handover, high-value sales, and store paid-outs.', toolIds: ['shift-start', 'till-close', 'void-nosale', 'cash-box-handover', 'high-value', 'expenses-cashier'] },
    { id: 'time', name: 'My Schedule & Hours', description: 'Your assigned shifts and clock hours.', toolIds: ['my-schedule', 'hours'] },
    { id: 'store', name: 'Store Tools', description: 'Counting, BTC Catalog, orders, pricing, supplies, and help requests.', toolIds: ['counting-tool', 'cashier-btc-catalog', 'order-requests', 'pricing-tools', 'supply-request', 'help-tickets'] },
    { id: 'training', name: 'Training', description: 'Mandatory training, lessons, videos, and the cashier handbook.', toolIds: ['counting-app-training', 'employee-portal-training', 'training', 'training-videos', 'handbook'] },
    { id: 'pay', name: 'My Pay & Documents', description: 'Pay stubs, personal files, and expense reimbursement.', toolIds: ['documents', 'personal-expense'] },
    { id: 'performance', name: 'My Performance', description: 'Monthly Scorecard and feedback from managers.', toolIds: ['scorecard', 'my-feedback'] }
  ];

  function isLeader(role) {
    return role === 'manager' || role === 'admin';
  }

  function cashierToolEnabled(tool) {
    return tool && tool.enabled !== false;
  }

  function toolById(id) {
    var i;
    for (i = 0; i < CASHIER_TOOLS.length; i++) if (CASHIER_TOOLS[i].id === id) return CASHIER_TOOLS[i];
    for (i = 0; i < SUPPORT_TOOLS.length; i++) if (SUPPORT_TOOLS[i].id === id) return SUPPORT_TOOLS[i];
    return null;
  }

  function cashierMenus(role) {
    return MENU_DEFS.map(function (menu) {
      var ids = menu.toolIds.slice();
      if (role === 'support' && menu.id === 'shift') ids = ['support-checklist'].concat(ids);
      if (role === 'cashier' && menu.id === 'performance') ids = ids.concat(['daily-average-ticket']);
      var tools = ids.map(toolById).filter(Boolean);
      return {
        id: menu.id,
        name: menu.name,
        description: menu.description,
        href: 'cashier-ops/?menu=' + menu.id,
        group: role === 'support' ? 'support' : 'cashier',
        tools: tools
      };
    });
  }

  function cashierHomeMenus(role) {
    return cashierMenus(role).map(function (menu) {
      return {
        id: 'menu-' + menu.id,
        menuId: menu.id,
        name: menu.name,
        description: menu.description,
        href: menu.href,
        group: menu.group
      };
    });
  }

  function cashierMenu(menuId, role) {
    var menus = cashierMenus(role);
    var i;
    for (i = 0; i < menus.length; i++) if (menus[i].id === menuId) return menus[i];
    return null;
  }

  function cashierOpsTools() {
    var seen = {};
    var out = [];
    cashierMenus('cashier').forEach(function (menu) {
      menu.tools.forEach(function (tool) {
        if (seen[tool.id]) return;
        seen[tool.id] = true;
        out.push(tool);
      });
    });
    return out;
  }

  function cashierOpsSections() {
    return cashierMenus('cashier').map(function (menu) {
      return { id: menu.id, name: menu.name, tools: menu.tools };
    });
  }

  function cashierHomeSections() {
    return cashierMenus('cashier').map(function (menu) {
      return { id: menu.id, name: menu.name, tools: menu.tools };
    });
  }

  function storeSlug(value) {
    var text = String(value == null ? '' : value).trim().toLowerCase();
    if (!text) return '';
    if (text === 'outrun' || text.indexOf('outrun') !== -1) return 'outrun';
    if (text === 'chevron' || text.indexOf('chevron') !== -1) return 'chevron';
    return '';
  }

  function itemPhotoHref(opts) {
    opts = opts || {};
    var params = [];
    var store = storeSlug(opts.store);
    var counter = String(opts.counter == null ? '' : opts.counter).trim();
    if (store) params.push('store=' + encodeURIComponent(store));
    if (counter) params.push('counter=' + encodeURIComponent(counter));
    return params.length ? ITEM_PHOTO_URL + '?' + params.join('&') : ITEM_PHOTO_URL;
  }

  function isHttpHref(href) {
    return /^https?:\/\//i.test(String(href || ''));
  }

  function toolsFor(role) {
    if (role === 'cashier') return cashierHomeMenus('cashier');
    if (role === 'support') return cashierHomeMenus('support');
    if (!isLeader(role)) return [];
    var cashier = CASHIER_TOOLS.slice();
    var manager = MANAGER_TOOLS.slice();
    if (role === 'admin') {
      manager = manager.map(function (tool) {
        if (tool.id !== 'team-hours') return tool;
        return {
          id: tool.id,
          name: 'Approvals, Team Hours & Admin',
          description: 'Approve picks, review team hours, reset a week, and open department links.',
          href: 'portal/#approve',
          group: 'manager'
        };
      });
    } else {
      manager = manager.map(function (tool) {
        if (tool.id !== 'team-hours') return tool;
        return {
          id: tool.id,
          name: 'Team Hours & Review',
          description: 'Team clock hours and shift-pick review.',
          href: 'portal/#team',
          group: 'manager'
        };
      });
    }
    cashier = cashier.filter(function (tool) {
      return tool.id !== 'hours' && tool.id !== 'documents' && tool.id !== 'cashier-tools' && tool.id !== 'cashier-checklist' && tool.id !== 'counting-tool' && tool.id !== 'cash-box-handover' && tool.id !== 'counting-app-training' && tool.id !== 'daily-average-ticket';
    });
    return manager.concat(cashier);
  }

  function groupsFor(role) {
    var tools = toolsFor(role);
    if (role === 'cashier') {
      return [{ id: 'cashier', name: 'Store / Cashier Tools', tools: tools }];
    }
    if (role === 'support') {
      return [{ id: 'support', name: 'Store Support & Stocking', tools: tools }];
    }
    return [
      { id: 'manager', name: 'Manager Tools', tools: tools.filter(function (t) { return t.group === 'manager'; }) },
      { id: 'cashier', name: 'Store / Cashier Tools', tools: tools.filter(function (t) { return t.group === 'cashier'; }) }
    ];
  }

  function roleLabel(user) {
    var role = user && user.role;
    var title = String((user && user.title) || '').toLowerCase();
    if (role === 'admin') return 'Owner';
    if (role === 'manager') {
      if (title.indexOf('store manager') !== -1 || title.indexOf('esm') !== -1) return 'Store Manager';
      return 'Manager';
    }
    if (role === 'support') return 'Store Support & Stocking';
    return 'Cashier';
  }

  root.VARSA_HOME = {
    CASHIER_TOOLS: CASHIER_TOOLS,
    MANAGER_TOOLS: MANAGER_TOOLS,
    SUPPORT_TOOLS: SUPPORT_TOOLS,
    MENU_DEFS: MENU_DEFS,
    toolsFor: toolsFor,
    groupsFor: groupsFor,
    isLeader: isLeader,
    cashierToolEnabled: cashierToolEnabled,
    cashierOpsTools: cashierOpsTools,
    cashierOpsSections: cashierOpsSections,
    cashierHomeSections: cashierHomeSections,
    cashierMenus: cashierMenus,
    cashierHomeMenus: cashierHomeMenus,
    cashierMenu: cashierMenu,
    itemPhotoHref: itemPhotoHref,
    isHttpHref: isHttpHref,
    roleLabel: roleLabel
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.VARSA_HOME;
})(typeof window !== 'undefined' ? window : global);

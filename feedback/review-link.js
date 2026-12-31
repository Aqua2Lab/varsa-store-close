/* Managers see a Give feedback button on cashier submission review views. */
(function () {
  'use strict';

  var SESSION_KEY = 'varsa.portal.session.v1';
  var api = window.VARSA_FEEDBACK;
  if (!api) return;

  function ensureStyle() {
    if (document.getElementById('give-feedback-style')) return;
    var style = document.createElement('style');
    style.id = 'give-feedback-style';
    style.textContent = '.give-feedback{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:8px;padding:8px 12px;border-radius:12px;border:1px solid #1F2A44;background:#fff;color:#1F2A44;font-weight:800;text-decoration:none}';
    document.head.appendChild(style);
  }
  function loadSession() {
    try {
      var data = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!data || !data.user || !data.exp || Date.now() > data.exp) return null;
      return data;
    } catch (e) { return null; }
  }
  function relatedType() {
    var path = String(location.pathname || '');
    if (/till_close/.test(path)) return 'till_close';
    if (/shift_checklist/.test(path) || /cashier-checklist\/logs/.test(path)) return 'shift_checklist';
    if (/void_nosale/.test(path)) return 'void_nosale';
    if (/expenses/.test(path)) return 'expense';
    if (/\/sales\//.test(path)) return 'high_value_sale';
    if (/item_not_scanning/.test(path)) return 'item_not_scanning';
    if (/supply_request/.test(path)) return 'supply_request';
    if (/\/orders\//.test(path)) return 'order_request';
    if (/delivery_intake/.test(path)) return 'delivery_intake';
    if (/check_upload/.test(path)) return 'check_upload';
    if (/\/tickets\//.test(path)) return 'help_request';
    if (/cashier_activity/.test(path)) return 'cashier_activity';
    return 'submission';
  }
  function relatedLabel(type, text) {
    var names = {
      till_close: 'Till Close',
      shift_checklist: 'Daily Shift Checklist',
      void_nosale: 'Void / No-Sale',
      expense: 'Expense',
      high_value_sale: 'High-Value Sale',
      item_not_scanning: 'Item Not Scanning',
      supply_request: 'Supply Request',
      order_request: 'Order Request',
      delivery_intake: 'Delivery Intake',
      check_upload: 'Check Upload',
      help_request: 'Help & Requests',
      cashier_activity: 'Cashier Activity'
    };
    var prefix = names[type] || 'Submission';
    var snippet = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    return snippet ? prefix + ' · ' + snippet : prefix;
  }
  function nameFrom(el) {
    var named = el.getAttribute('data-employee-name') || el.getAttribute('data-cashier') || '';
    if (named) return named;
    var text = el.textContent || '';
    var people = api.demoPeople();
    var i;
    for (i = 0; i < people.length; i++) {
      if (text.indexOf(people[i].name) >= 0) return people[i].name;
    }
    var by = el.querySelector('td:nth-child(3)');
    return by ? String(by.textContent || '').trim() : '';
  }
  function emailFrom(el, name) {
    var email = el.getAttribute('data-employee-email') || '';
    if (email) return email;
    var person = api.personByName(name);
    return person ? person.email : '';
  }
  function addButton(el) {
    if (!el || el.querySelector('[data-give-feedback]')) return;
    var name = nameFrom(el);
    var email = emailFrom(el, name);
    if (!name && !email) return;
    var type = relatedType();
    var id = el.getAttribute('data-sale') || el.getAttribute('data-order') || el.getAttribute('data-ticket') ||
      el.getAttribute('data-expense') || el.getAttribute('data-report') || el.getAttribute('data-id') || '';
    var a = document.createElement('a');
    a.className = 'give-feedback';
    a.setAttribute('data-give-feedback', '1');
    a.href = api.giveHref({
      email: email,
      name: name,
      relatedType: type,
      relatedId: id,
      relatedLabel: relatedLabel(type, el.textContent)
    });
    a.textContent = 'Give feedback';
    el.appendChild(a);
  }
  function scan() {
    var session = loadSession();
    if (!session || !api.canManage(session.user)) return;
    ensureStyle();
    var nodes = document.querySelectorAll('[data-sale], [data-order], [data-ticket], [data-expense], [data-report], .entry, .recent tbody tr, [data-feedback-row]');
    var i;
    for (i = 0; i < nodes.length; i++) addButton(nodes[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();
  setTimeout(scan, 400);
  setTimeout(scan, 1400);
  if (window.MutationObserver) {
    var obs = new MutationObserver(function () { scan(); });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }
})();

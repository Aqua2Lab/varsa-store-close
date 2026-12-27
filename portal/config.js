/* Varsa Group Employee & Manager Portal settings.
   Deploy portal/PortalApi.gs as its own Apps Script web app (Execute as me, Anyone).
   Do not paste it over manager-tools/Code.gs. Paste the new /exec URL below. */
var PORTAL_CONFIG = {
  WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbyihcFHsULc_tukkCOwnFpOVKkRZkGEuJTBSUV2pADbyD_GwhixcxfvpHK66V_viJHLEA/exec',
  EMPLOYEE_SHEET_ID: '10hCNWA-4w5rOBXqOB8X9iZ__ZqaL3_mhm8lfF8SIYqQ',
  ATTENDANCE_SHEET_ID: '1a3qZ7t5muaqRE9oOYxQT9QDYRMM29mZtDWd-6PWJXHs',
  CASHIER_TOOLS_SHEET_ID: '1K1bADx_bBnS2_Rfe8keggyUvmtMNxti1NXcagGuLJ3U',
  STORES: ['Thomasville Chevron', 'Thomasville OutRun'],
  ADMIN_EMAILS: ['varun.shah@gmail.com', 'sancharighosh1980@gmail.com'],
  FIRST_WEEK: '2026-12-07',
  DEMO_NOW: '2026-12-02T15:00',
  DEMO_PASSWORD: 'portal-demo',
  TIMEZONE: 'America/Chicago',
  SCHEDULE_URL: '../manager-tools/schedule.html',
  DEPARTMENTS: [
    {
      id: 'hr',
      name: 'HR',
      links: [
        { name: 'Employee Database', url: 'https://docs.google.com/spreadsheets/d/10hCNWA-4w5rOBXqOB8X9iZ__ZqaL3_mhm8lfF8SIYqQ/edit' },
        { name: 'HR Policies', url: 'https://docs.google.com/document/d/1agAcso7Buhjm1heCJucthVaQy2gSTmcU2YpkIdI8mQ4/edit' },
        { name: 'New-hire checklist', url: 'https://docs.google.com/spreadsheets/d/1_yrUfNRK3D6KFkSdrbfO8btCMYWs9CKbDgpQEUBf0IQ/edit' },
        { name: 'Cashier Employee Handbook', url: 'https://docs.google.com/document/d/1vQjqLjGieR6AYwnJVMOlK54bCtEt9f-bYu_75o4cCnY/edit' },
        { name: 'Operations Handbook', url: 'https://docs.google.com/document/d/1h4xibabx1yMGf-DAJDzn0Q8QHPzYrlMDX5mEtY6U4is/edit' }
      ]
    },
    {
      id: 'operations',
      name: 'Operations',
      links: [
        { name: 'Manager Tools', url: '../manager-tools/' },
        { name: 'Staff Schedule', url: '../manager-tools/schedule.html' },
        { name: 'Store Close Report', url: '../manager-tools/store_close.html' },
        { name: "Today's Plan", url: '../manager-tools/todays_plan.html' },
        { name: 'Cashier Tools', url: '../cashier-tools/' }
      ]
    },
    {
      id: 'inventory',
      name: 'Inventory',
      links: [
        { name: 'Chevron Inventory Scanner', url: 'https://aqua2lab.github.io/barcode-scanner/' },
        { name: 'OutRun Inventory Scanner', url: 'https://aqua2lab.github.io/barcode-scanner/outrun.html' },
        { name: 'Product Issue / Low Stock', url: '../cashier-tools/product_issue.html' },
        { name: 'Office Supply Tracker', url: 'https://aqua2lab.github.io/barcode-scanner/supplies.html' },
        { name: 'BTC Catalog', url: '../manager-tools/btc-catalog.html' }
      ]
    },
    {
      id: 'finance',
      name: 'Finance',
      links: [
        { name: 'Invoice Upload', url: '../manager-tools/invoice_upload.html' },
        { name: 'Check Upload', url: '../manager-tools/check_upload.html' },
        { name: 'Expenses', url: '../manager-tools/expenses.html' },
        { name: 'ACH Payment Setup', url: 'https://aqua2lab.github.io/barcode-scanner/ach.html' }
      ]
    }
  ]
};

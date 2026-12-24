# varsa-store-close

Varsa Group portal for Thomasville Chevron and Thomasville Outrun.

- Home (one sign-in): https://portal.varsagroupllc.com/
- Nightly Store Close: https://portal.varsagroupllc.com/store-close/
- Hours and Schedule: https://portal.varsagroupllc.com/portal/
- Cashier Audit: https://portal.varsagroupllc.com/manager-tools/audit/home.html
- Older PIN directory (still works): https://portal.varsagroupllc.com/hub.html
- Manager Tools: https://portal.varsagroupllc.com/manager-tools/

## One link for everyone

Open https://portal.varsagroupllc.com. You land on the same Employee Portal sign-in used for Hours and Schedule: work email, then password, or first-time password setup. After sign-in you see a phone-first dashboard for your role. Sign out clears the shared session.

The landing page and `/portal/` share `localStorage` key `varsa.portal.session.v1` on this origin. Signing in on either page means the other page does not ask again. Sign out on either page clears that session.

Roles come from the live `PortalApi.gs` login (`user.role`, `user.title`, `user.email`):

- **Cashier:** My Hours, My Schedule, Training, Pay Stubs & Documents, and Cashier Tools, with the header and Sign out. Cashier Tools opens `/cashier-ops/` with Nightly Store Close, Till Close, Cashier Audit, and the other cashier store tools. Training has the cash-handling and closing sticker steps for Thomasville Chevron and Thomasville Outrun. Search, tabs, section titles, and the footer stay hidden. The individual store tools stay off the cashier home screen (`enabled: false`) and are listed on the Cashier Tools page. Manager-only tools are not shown.
- **Store Support & Stocking** (internal role `support`; roster titles such as Store Support, Stocking, Maintenance, or Utility): Shift Checklist & Photos with required Before and After photos, Needs repair, My Hours, My Schedule, and Pay Stubs & Documents. No cashier register, POS, or deposit tools. These employees can sign in with a password or a manager-set PIN. Roster titles such as Store Closer stay on the cashier / Store Closer path.
- **Store Manager / Manager** (for example a Store Manager title): Manager Tools, including Staff Schedule, Store Audit Management, reports, Pay Stubs & Documents, and Store Support Logs in Manager View, plus a Store / Cashier Tools tab with every store tool.
- **Owner / Admin** (Varun Shah, Sanchari Shah, and the admin emails already used by the Employee Portal): the same manager dashboard, with Approvals, Team Hours, and Admin.

Pay Stubs & Documents and Store Support & Stocking need a new `PortalApi.gs` deployment after the owner approves and merges. Until Version 7 is live, `/documents/` shows “Documents are being set up — check back shortly.” Existing deep links such as `/portal/` and `/manager-tools/audit/home.html` still work. Checklist photos are saved to Drive and report metadata is stored on `Support_Checklists`, not in the `Portal_Ops` cell. Needs repair items go on `Support_Repairs`. Pump counts go on `Support_Settings`.

This is a static GitHub Pages site. The dashboard hides tools by role. A person who already knows a page address can still open that file. Tool pages that already ask for their own PIN still do.

Add `?demo=1` to try cashier, Store Support & Stocking (Calvin Rich), store manager, and owner screens without the live sheet. Demo password: `portal-demo`. Demo PIN: `2468`.

Checks: `node home.test.js`, `node home.browser.test.js`, `node support/support.test.js`, and `node support/support.browser.test.js`.

## Nightly Store Close

The close form moved from `/` to `/store-close/` so the root can be the portal. `/store-close.html` redirects there.

## Older home page PIN

`hub.html` still asks for a PIN. This is a convenience gate on a static site, not real security. The pages, the link list, and the hash file are all public. Anyone who knows a page address can still open it.

The PINs are not stored. `auth-config.js` holds a salt and a SHA-256 hash for the manager and for the cashier.

A hash is SHA-256 of the UTF-8 text `salt + ":" + pin`. Generate a pair with a 4 to 8 digit PIN:

```
node scripts/pin-hash.js 1234
```

`1234` in that example is only the shape of the command. Paste the printed `salt` and `hash` into `auth-config.js` under `manager` or `cashier`. Do not commit the PIN. The manager PIN shows every link. The cashier PIN shows cashier tools, till close, nightly store close, the cashier handbook, and My Schedule. A login is remembered on that browser for 12 hours. Log out clears it. Five wrong tries pause the keypad for 60 seconds.

- Staff schedule: https://portal.varsagroupllc.com/manager-tools/schedule.html
- Employee view (one person, phone): https://portal.varsagroupllc.com/manager-tools/schedule_view.html?name=

The schedule page matches the other Manager Tools screens and posts to the same Cashier Tools Intake Apps Script. Paste **`manager-tools/Code.gs`** into that project. Do not paste `cashier-tools/Code.gs` over it. That older file does not include expenses or scheduling.

Add `?demo=1` to the schedule address to try it on this computer without the Google Sheet.

## Redeploy Apps Script (Manage deployments > Edit > New version)

This keeps the existing web app URL (`manager-tools/config.js` `WEB_APP_URL`).

1. Open [Varsa Cashier Tracker](https://docs.google.com/spreadsheets/d/1K1bADx_bBnS2_Rfe8keggyUvmtMNxti1NXcagGuLJ3U/edit) and go to **Extensions > Apps Script**.
2. Replace the project script with the full text of `manager-tools/Code.gs`. Save.
3. **Deploy > Manage deployments**.
4. Pencil **Edit** on the deployment that matches the `/exec` URL in `config.js`.
5. **Version > New version**, then **Deploy**. Do not create a second web app.
6. Reload the `/exec` URL. The JSON includes `"schedule": true` when this version is live.

The first load creates tabs `Employees`, `Schedule_Shifts`, `Schedule_Manager`, and `Schedule_Settings`. A person shows in the dropdowns only when Status is Active and Role is cashier, store closer, support, or manager. Optional script property `MANAGER_PIN` gates the full schedule the same way it gates Store Close and Cashier Activity. The employee phone link does not use the PIN. After a Store Support role change, paste `manager-tools/Code.gs` and deploy a new version of that same Cashier Tools web app. Do not merge or redeploy until the owner approves.

Open hours and shift times are edited in `manager-tools/config.js`. The base pay rate starts at $10.00 and is saved on `Schedule_Settings`. More detail is in `manager-tools/README.md`. Check the date math with `node manager-tools/schedule.test.js`.

## Store Audit

Cashier Audit opening walkthrough for Thomasville Chevron (by 12:00 PM CT) and Thomasville Outrun (by 10:00 AM CT).

- Live: https://portal.varsagroupllc.com/manager-tools/audit/
- Live review (2 PM, PIN): https://portal.varsagroupllc.com/manager-tools/audit/review.html
- Test (separate sheet, amber TEST banner): https://portal.varsagroupllc.com/manager-tools/audit-test/
- Test review: https://portal.varsagroupllc.com/manager-tools/audit-test/review.html

The questions are in `manager-tools/audit-shared/checklist.js`. The phone saves each answer locally and sends it to a Google Sheet. Connect the sheet with `manager-tools/audit/SETUP.md`. Use a separate spreadsheet, photo folder, and Apps Script deployment for TEST and for LIVE. Do not paste `manager-tools/audit-shared/Code.gs` over the Cashier Tools script.

Until `webAppUrl` is filled in, the audit still runs on the phone and the corner says Not connected yet.

Checks: `node manager-tools/audit-shared/audit.test.js` and `node manager-tools/audit-shared/audit.browser.test.js`.

## Daily Deposit

Managers open Daily Deposit from Manager View. Pick the store and business date, then record each cashier drop: cashier from Employee Master, start and end time, bill counts, coins, checks, and deposit bag. Add as many drops as were worked that day. Store Daily Total, Modisoft variance, carryover, already-deposited cash, bank deposit total, sign-off, history, and print all stay on that page. Saved days go through the same `opsSave` / `opsLoad` store as the rest of Manager View.

## Manager Scheduling Board

Managers open Scheduling Board from Manager View. The page shows the weekly store timeline, empty-gap blocks, store and 40-hour caps, and a cashier dropdown from Employee Master. Draft Mode, Live View, Save Draft, Publish to Live, and Discard Draft stay on that board. Save Draft keeps the current draft without changing what cashiers see in Live View. Opening a shift shows **+ Add Another Employee**, which pre-fills the same store, date, and times. Overlapping assignments show a same-shift callout and a confirm button such as **Confirm: Add 2nd Employee**.

Thomasville Chevron uses a 6:00 AM–6:00 AM operating day (24 hours) with standard coverage 6:00 AM–2:00 PM, 2:00 PM–10:00 PM, and 10:00 PM–6:00 AM. Thomasville Outrun stays 5:00 AM–midnight (19 hours). Overnight shifts such as 10:00 PM–6:00 AM stay on that day’s timeline.

Store Support defaults to Monday, Thursday, and Saturday. One shift starts at Thomasville Outrun at 8:30 PM, then continues at Thomasville Chevron. Monday and Saturday are 2 hours + 2 hours. Thursday may be 3 hours + 3 hours. Extra days are allowed up to 4 hours; Thursday is the only day allowed up to 6. The board writes a linked split shift on both store timelines and counts the hours once. Chevron’s 10:30 PM–12:30 AM (or 11:30 PM–2:30 AM on Thursday) segment stays on that scheduling day because the Chevron day runs 6:00 AM to 6:00 AM. Outrun’s segment ends before midnight.

The cashier list uses `PortalApi.gs` action `opsEmployees`, which reads active people from the `EMPLOYEE DataBase` Employee Roster. `Portal_Ops` JSON is stored in 40,000-character chunks (`ops_0`, `ops_1`, …) so a week of rosters can save past the 50,000-character cell limit. After merging a change to `portal/PortalApi.gs`, paste that file into the existing portal Apps Script project and deploy a new version of the same web app. Until that version is live, the board can still fall back to the existing `load` people list, and large `Portal_Ops` saves can still fail.

## Employee portal

Hours, self-scheduling, and approvals stay in `portal/`. The landing page at `/` uses that same login. Add `?demo=1` to try every role without the live sheet.

Deploy `portal/PortalApi.gs` as its own Apps Script web app. Do not paste it over `manager-tools/Code.gs`. Put the new `/exec` URL in `portal/config.js`. After the owner approves and merges Store Support task logs, paste the updated `portal/PortalApi.gs` (Version 7) into the existing portal Apps Script project and deploy a new version of the same web app. The `/exec` URL stays the same. The script needs Drive access so checklist photos can be saved. New tabs: `Support_Repairs` and `Support_Settings`. New actions: `supportRepairList`, `supportRepairSave`, `supportSettings`, `supportSettingsSave`. `supportSubmit` now requires Before and After photos on every task. Do not redeploy until the owner approves. Checks: `node portal/portal.test.js` and `node portal/portal.browser.test.js`.

## Pay Stubs & Documents

`/documents/` lists only the signed-in employee's own files. The page sends the session token. `PortalApi.gs` looks up that employee from the token, then matches pay stubs in Drive folder `1pyDqCV6ZeJXVn-OyqU8AR32jAuImqyDe` (`Varsa Group LLC/Payroll/Pay Stubs`). Weekly folders currently look like `Week 2026-12-07 to 2026-12-13 (Paid 2026-12-13)`. Files match `Last_First_….pdf` or `YYYY-MM-DD_to_YYYY-MM-DD_Paystub_Last_First.pdf`. Matching uses the employee's exact first and last name after normalizing case and punctuation. A download re-checks that the file id is in that employee's own allowed list.

Optional Script Properties:
- `PAY_STUBS_FOLDER_ID` overrides the Pay Stubs folder.
- `EMPLOYEE_DOCS_FOLDER_ID` is a root folder of per-employee subfolders named with the employee's full name or Employee ID.

Optional `EMPLOYEE DataBase` columns: `DocsFolderId`, `Documents Folder`, or `Documents Folder ID`.

After merging, paste the updated `portal/PortalApi.gs` into the existing portal Apps Script project and deploy a new version of the same web app. The `/exec` URL stays the same. The script needs Drive access to the Pay Stubs folder. Checks: `node documents/documents.test.js`.

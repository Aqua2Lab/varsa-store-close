# varsa-store-close

Varsa Group portal for Thomasville Chevron and Thomasville Outrun.

- Home (one sign-in): https://portal.varsagroupllc.com/
- Nightly Store Close: https://portal.varsagroupllc.com/store-close/
- Hours and Schedule: https://portal.varsagroupllc.com/portal/
- Cashier Audit: https://portal.varsagroupllc.com/manager-tools/audit/home.html
- Daily Shift Checklist: https://portal.varsagroupllc.com/cashier-tools/shift_checklist.html
- Cashier BTC Catalog: https://portal.varsagroupllc.com/cashier-tools/btc-catalog.html
- $300 Shift Handover Process (Cash Box): https://portal.varsagroupllc.com/training/cash-box-handover/
- Older PIN directory (still works): https://portal.varsagroupllc.com/hub.html
- Manager Tools: https://portal.varsagroupllc.com/manager-tools/

## One link for everyone

Open https://portal.varsagroupllc.com. You land on one Sign in screen: email and password, with Show / Hide, Create an account, and Forgot password. Every active roster role uses that same screen. After sign-in you see a phone-first dashboard for your role. Sign out clears the shared session.

The landing page and `/portal/` share `localStorage` key `varsa.portal.session.v1` on this origin. Signing in on either page means the other page does not ask again. Sign out on either page clears that session.

Roles come from the live `PortalApi.gs` login (`user.role`, `user.title`, `user.email`):

- **Cashier:** Home shows a small today/tomorrow schedule snippet under the signed-in name, then **Today's Updates**, then five buttons: My Shift, My Schedule & Hours, Store Tools, Training, and My Pay & Documents. The schedule snippet reads the live manager board (`Portal_Ops` `shiftsLive`) through `myShiftsToday`. Today's Updates shows store notices with Not read / Read, a Mark as read button, and an unread count. Each button opens `/cashier-ops/?menu=` with that menu’s tools, a Home button, and Back to Home. My Shift has Daily Shift Checklist, Till Close, Void / No-Sale, $300 Cash Box Handover, High-Value Sales ($30+), and Expenses. My Schedule & Hours has My Schedule, My Hours, and Monthly Scorecard. Store Tools has Counting Tool, BTC Catalog, Order Requests, Pricing Tools, Supply Request, and Help & Requests. Training has Training lessons, Training Videos, Counting App Training, and the Cashier Employee Handbook. Counting App Training opens https://aqua2lab.github.io/barcode-scanner/training.html in a new tab. The same guide is on `/training/`. The Store Tools Counting Tool tile has a Help link to that training page. My Pay & Documents has Pay Stubs & Documents and Personal Expense Reimbursement. Tool pages keep Home at the top and Back to the parent menu. `/cashier-tools/` redirects to My Shift. Nightly Store Close, End of Shift, Product Issue / Low Stock, Onboarding, Cashier Audit, Item Photo Count, and My Schedule (phone) stay off the cashier menus; managers and owners still see those tools. Search, tabs, and the footer stay hidden. Manager-only tools are not shown. Cashiers no longer see a Pick Shifts tab; `/portal/` opens My Hours and My Schedule.
- **Store Support & Stocking** (internal role `support`; roster titles such as Store Support, Stocking, Maintenance, or Utility): the same today/tomorrow snippet, Today's Updates, and five Home buttons. My Shift also includes Shift Checklist & Photos: Calvin Rich's daily checklist for OutRun and Chevron, with a tick and required Before and After photos at each store, the weekly assigned task, and Needs repair / Notes. These employees sign in with email and password. Roster titles such as Store Closer stay on the cashier / Store Closer path.
- **Store Manager / Manager** (for example a Store Manager title): Manager Tools, including Post Update, Staff Schedule, Store Audit Management, reports, Pay Stubs & Documents, Cashier Expense Reimbursements, Cashier Daily Checklist Logs, and Store Support Logs in Manager View, plus a Store / Cashier Tools tab with every store tool.
- **Owner / Admin** (Varun Shah, Sanchari Shah, and the admin emails already used by the Employee Portal): the same manager dashboard, with Approvals, Team Hours, and Admin.

Pay Stubs & Documents, Store Support & Stocking, the cashier Daily Checklist photo sync, and Personal Expense Reimbursement need a new `PortalApi.gs` deployment after merge. Until that version is live, `/documents/` shows “Documents are being set up — check back shortly.” Existing deep links such as `/portal/` and `/manager-tools/audit/home.html` still work. Store Support photos stay on `Support_Checklists`. Needs repair items go on `Support_Repairs`. Pump counts and the weekly assigned task go on `Support_Settings`. After this daily checklist change, paste `portal/PortalApi.gs` and deploy a new version of the same portal web app so the weekly assigned task can save. Cashier Daily Checklist photos go to Drive folder `Varsa Group Cashier Checklist Photos`, and report metadata is stored on `Cashier_Checklists`, not in the `Portal_Ops` cell. Managers open Cashier Daily Checklist Logs from Manager View. Optional Script Property: `CASHIER_PHOTOS_FOLDER_ID`. Expense receipts are saved to Drive folder `Varsa Group Cashier Expense Receipts` and rows are stored on `Cashier_Expenses`.

This is a static GitHub Pages site. The dashboard hides tools by role. A person who already knows a page address can still open that file. Tool pages that already ask for their own PIN still do.

Add `?demo=1` to try cashier, Store Support & Stocking (Calvin Rich), store manager, and owner screens without the live sheet. Demo password: `portal-demo`. Demo PIN: `2468`.

Checks: `node home.test.js`, `node home.nav.test.js`, `node home.browser.test.js`, `node home.manager-back.browser.test.js`, `node home.cashier-nav.browser.test.js`, `node my-schedule/schedule.test.js`, `node my-schedule/schedule.browser.test.js`, `node portal/my-schedule.test.js`, `node updates/updates.test.js`, `node updates/updates.browser.test.js`, `node feedback/feedback.test.js`, `node feedback/feedback.browser.test.js`, `node training-videos/videos.test.js`, `node training-videos/videos.browser.test.js`, `node training/handover.test.js`, `node training/handover.browser.test.js`, `node training/portal/portal.test.js`, `node training/portal/portal.browser.test.js`, `node cashier-checklist/checklist.test.js`, `node cashier-checklist/checklist.browser.test.js`, `node support/support.test.js`, `node support/support.browser.test.js`, `node expenses/expenses.test.js`, and `node expenses/expenses.browser.test.js`.

## $300 Shift Handover Process (Cash Box)

Cashiers open **My Shift** from the portal home screen, then **$300 Cash Box Handover**. The same guide is also listed under Training lessons. The same guide is also a direct phone link that does not need a sign-in:

https://portal.varsagroupllc.com/training/cash-box-handover/

The page shows the cash box photo and the four extra-till steps: the incoming cashier counts the $300 cash box, the outgoing cashier closes the register, the incoming cashier loads $300 and starts working, then the outgoing cashier refills the extra till and makes a Safe Drop. The Training Videos page links here as well.

## Employee Portal Training

Cashiers open **Training**, then **Mandatory Training**, then **Employee Portal Training**. The same player is at `/training/portal/` after the portal sign-in.

The lesson is a phone player like Counting App Training: one screen per cashier tool, a phone screenshot, a spoken voice-over, Play / Pause, Replay, Mute, Back, Next, and a progress bar. Each step is read sentence by sentence and advances only after the last sentence finishes. If the phone has not unlocked speech yet, the step stays on screen and asks the cashier to tap Play. After the last step it gives 15 questions. Pass is 12 or more. The score screen shows the cashier name, score, pass or fail, and the date and time so they can screenshot it and send it in. Retry starts the quiz again.

Checks: `node training/portal/portal.test.js` and `node training/portal/portal.browser.test.js`.

## Training Videos

Cashiers, Store Support, managers, and owners open **Training Videos** from the portal home screen after the same email-and-password sign-in used for My Hours. `/training-videos/` reads the shared `varsa.portal.session.v1` session. Signed-out visitors see the sign-in form and not the video list. The hours page footer also links here.

The clips live in `training-videos/media/` and play inline on a phone. Add another video by appending one object to `VIDEOS` in `training-videos/videos.js`:

```
{ id: 'new-clip', title: 'Title', description: 'One line.', file: 'media/new-clip.mp4' }
```

Use `url` instead of `file` for an external MP4 or a Google Drive link. Drive links open in a preview player. Optional `poster` is a still image shown before play. Optional `note` is plain text under that video. Optional `parts` is an ordered list of clips shown together in the same card, each with its own `title`, `file` or `url`, `poster`, and `note`. The Community Coffee Machine Cleaning lesson uses two parts: canister pipe cleaning, then the nightly cleaning pouch.

## BTC Catalog

Managers open **BTC Catalog** from Manager Tools or the portal dashboard. The page is an interactive e-book of the ZiiZii BTC Wholesale catalog: department and category banners, product photos, cost, SRP, PROMO badges on promotional cigarette SKUs, and scannable barcodes.

The bundled catalog has **5,565 items** (5,054 active + 511 discontinued) and **5,091 photos**. The printable A4 PDF is **200 pages**.

- Live: https://portal.varsagroupllc.com/manager-tools/btc-catalog.html
- Printable A4 PDF: `manager-tools/BTC_ZiiZii_Full_Catalog_A4.pdf`
- Compact catalog JSON: `manager-tools/btc-catalog.json`
- Rebuild the JSON after a fresh ZiiZii export: `python3 scripts/build-btc-catalog.py --catalog path/to/ziizii.json --index path/to/catalog_index.json --out manager-tools/btc-catalog.json`

When the input rows already include `department`, `image_url`, `is_promo`, `barcode_kind`, and `barcode_value`, the build script uses those fields directly and keeps the source catalog order.

**Sync from ZiiZii** calls `PortalApi.gs` action `syncBtcCatalog`. After merging, paste the updated `portal/PortalApi.gs` into the existing portal Apps Script project and deploy a new version of the same web app. Then add Script Properties:

- `BTC_SYNC_WEBHOOK_URL` — Grok Bot / Cursor automation webhook that pulls ZiiZii and rebuilds the catalog (`https://api2.cursor.sh/automations/webhook/...`)
- `BTC_SYNC_WEBHOOK_SECRET` — shared secret sent as `Authorization: Bearer <secret>` and `X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the JSON body>`
- `BTC_CATALOG_JSON_URL` — optional live JSON URL the e-book reloads after a finished sync

Until those properties are set, the Sync button explains what to add and does not crash. Managers can also use **Import ZiiZii JSON** to load a fresh export on that device.

Checks: `node manager-tools/btc-catalog.test.js`.

Cashiers open a separate **price-free** BTC Catalog from Cashier Tools. It has no wholesale cost, SRP, or deal prices. Search is instant and typo-tolerant, items are grouped by department and brand, photos stay high resolution, and every card has a vector barcode plus a Scan Barcode view for the BTC Order App.

- Live: https://portal.varsagroupllc.com/cashier-tools/btc-catalog.html
- Price-free catalog JSON: `cashier-tools/btc-catalog.json`
- Rebuild after the manager catalog changes: `python3 scripts/build-cashier-btc-catalog.py`

Checks: `node cashier-tools/btc-catalog.test.js` and `node cashier-tools/btc-catalog.browser.test.js`.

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

The Daily Shift Checklist writes extra columns on the Shift Checklist tab starting at column S (`completion_summary` through `checklist_details_json`). Columns A–R stay in the same order. After this deploy, the first checklist submit adds those headers if they are missing.

The first load creates tabs `Employees`, `Schedule_Shifts`, `Schedule_Manager`, and `Schedule_Settings`. A person shows in the dropdowns only when Status is Active and Role is cashier, store closer, support, or manager. Optional script property `MANAGER_PIN` gates the full schedule the same way it gates Store Close and Cashier Activity. The employee phone link does not use the PIN. After a Store Support role change, paste `manager-tools/Code.gs` and deploy a new version of that same Cashier Tools web app.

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

Hours, assigned schedules, and remaining pick approvals stay in `portal/`. Cashiers see My Hours and My Schedule there. The landing page at `/` uses that same email and password login. Add `?demo=1` to try every role without the live sheet.

Deploy `portal/PortalApi.gs` as its own Apps Script web app. Do not paste it over `manager-tools/Code.gs`. Put the new `/exec` URL in `portal/config.js`. After merging sign-in, Store Support task logs, the cashier Daily Checklist, or Personal Expense Reimbursement, paste the updated `portal/PortalApi.gs` into the existing portal Apps Script project and deploy a new version of the same web app. The `/exec` URL stays the same. Forgot password emails a My Hours reset code, so the script needs permission to send mail. Passwords are verified against the My Hours Users tab. Until that version is live, Sign in and Create an account still work with the current login and register actions, and Forgot password asks the employee to have an owner reset the password. The script needs Drive access so checklist photos and cashier expense receipts can be saved. Store Support Version 7 adds tabs `Support_Repairs` and `Support_Settings` and actions `supportRepairList`, `supportRepairSave`, `supportSettings`, and `supportSettingsSave`. `supportSubmit` requires Before and After photos on every task. Version 12 stores the weekly assigned task on `Support_Settings` and snapshots it on each submitted report. Checks: `node portal/portal.test.js` and `node portal/portal.browser.test.js`.

## Pay Stubs & Documents

`/documents/` lists only the signed-in employee's own files. The page sends the session token. `PortalApi.gs` looks up that employee from the token, then matches pay stubs in Drive folder `1pyDqCV6ZeJXVn-OyqU8AR32jAuImqyDe` (`Varsa Group LLC/Payroll/Pay Stubs`). Weekly folders currently look like `Week 2026-12-07 to 2026-12-13 (Paid 2026-12-13)`. Files match `Last_First_….pdf` or `YYYY-MM-DD_to_YYYY-MM-DD_Paystub_Last_First.pdf`. Matching uses the employee's exact first and last name after normalizing case and punctuation. A download re-checks that the file id is in that employee's own allowed list.

Personal documents come from the I-9 folder `1c5uoI-eNCCd_B35GXzokGcFn6x3inxeI` (`I-9_Last_First.pdf`), the Varsa Group Onboarding folder `1Pj0sQJfl1fAHEbLBIGrZTWUbZEV7YBbZ` (per-person subfolders such as `2026-12-24 Rich Calvin 0bddc5a9`), and `06 Hiring & HR` (`First_Last_Offer_Letter.pdf`). A file is shown only when its name carries that employee's own name as Last_First or First_Last. Every file in an employee's own onboarding folder goes to that employee. Folders with `test` in the name are skipped.

Optional Script Properties:
- `PAY_STUBS_FOLDER_ID` overrides the Pay Stubs folder. If that id is wrong or fails, the script falls back to the known Pay Stubs folder.
- `EMPLOYEE_DOCS_FOLDER_ID` is a root folder of per-employee subfolders named with the employee's full name or Employee ID.
- `EMPLOYEE_PERSONAL_DOCS_FOLDER_IDS` overrides the I-9, onboarding, and Hiring & HR folder ids (comma- or space-separated).

Optional `EMPLOYEE DataBase` columns: `DocsFolderId`, `Documents Folder`, or `Documents Folder ID`.

After merging, paste the updated `portal/PortalApi.gs` into the existing portal Apps Script project and deploy a new version of the same web app. The `/exec` URL stays the same. The script needs Drive access to the Pay Stubs folder and the personal document folders. If Drive permission is missing, the owner can run `authorizeDrive` from the Apps Script editor to re-authorize. Checks: `node documents/documents.test.js` and `node documents/allowed-docs.test.js`.

## Personal Expense Reimbursement

Cashiers, Store Support & Stocking, store managers, and owners open **Personal Expense Reimbursement** from the portal home screen. The form records the store, purchase date, amount, vendor, what was bought, and a receipt photo. Phone photos are compressed to about 1200px JPEG before upload. Each person sees **My Submitted Expenses** with Pending, Approved, and Reimbursed.

Store managers and owners open **Cashier Expense Reimbursements** from Manager View. They can filter by store and status, open the receipt photo, add an optional note, and move a submission from Pending to Approved to Reimbursed.

Live rows go on the `Cashier_Expenses` tab. Receipt images go in Drive folder `Varsa Group Cashier Expense Receipts`, or in the folder id in Script Property `CASHIER_EXPENSE_RECEIPTS_FOLDER_ID`. After merging, paste the updated `portal/PortalApi.gs` into the existing portal Apps Script project and deploy a new version of the same web app. The `/exec` URL stays the same. Add `?demo=1` to preview the cashier form and the manager review screen with sample expenses. Checks: `node expenses/expenses.test.js` and `node expenses/expenses.browser.test.js`.

## Today's Updates

Cashiers and Store Support see **Today's Updates** at the top of Home, above the five menu buttons. Each active update shows the title, message, who posted it, the Central Time stamp, the store (Chevron, Outrun, or Both), and **Not read** or **Read**. Unread updates stay highlighted until the employee taps **Mark as read**. An unread count badge sits on the section title. If nothing is active, Home shows **No new updates**. If the portal Apps Script has not been redeployed yet, Home shows **Updates unavailable** and the five buttons still work.

Managers and owners open **Post Update** from Manager Home or Manager View. The form takes a title, message, store (Both / Chevron / Outrun), and an optional expiry date (default 7 days). Posted updates list read tracking for every active employee on that store, with **Read** (time) or **Not read**, plus a count such as `5 of 8 read`. Managers can archive or delete an update.

Live rows go on the `Updates` and `Update_Reads` tabs of the Varsa Cashier Tools spreadsheet. The first `updatesList`, `updatePost`, or `setupPortal` call creates those tabs if they are missing. Home also calls `myShiftsToday`, which reads today and tomorrow from the live scheduling board key `shiftsLive` on `Portal_Ops` and matches the signed-in employee by email, then name. After merging, paste the updated `portal/PortalApi.gs` into the existing portal Apps Script project and deploy a new version of the same web app. The `/exec` URL stays the same. Until that version is live, the schedule snippet stays hidden. Manager Home also shows a compact Today's Updates card with Seen and Not seen yet names from `updateReads`. That card stays hidden when there are no active updates or the API is unavailable. Add `?demo=1` to preview sample updates and a sample today/tomorrow schedule. Checks: `node updates/updates.test.js` and `node updates/updates.browser.test.js`.

## My Performance and Give Feedback

Cashiers and Store Support open **My Performance** from Home for Monthly Scorecard and My Feedback. Cashiers also see **📊 Daily Average Ticket (updated 10 AM)**, which opens the same Google Sheet for every cashier in a new tab. The caption under that card is “Yesterday's average ticket for each cashier, ranked.” That link is frontend only and does not need an Apps Script redeploy. Managers open **Give Feedback** from Manager View. Live rows go on the `Feedback` tab of the Varsa Cashier Tools spreadsheet. The first `feedbackGive`, `feedbackMine`, `feedbackAck`, `feedbackList`, or `setupPortal` call creates that tab if it is missing. After merging, paste the updated `portal/PortalApi.gs` into the existing portal Apps Script project and deploy a new version of the same web app. The `/exec` URL stays the same. Until that version is live, My Feedback and Give Feedback stay hidden or ask for the redeploy. Add `?demo=1` to preview the full give, unread, and acknowledge flow. Checks: `node feedback/feedback.test.js` and `node feedback/feedback.browser.test.js`.

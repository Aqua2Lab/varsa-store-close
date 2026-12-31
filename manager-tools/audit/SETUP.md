# Connect the Store Audit to Google

The phone app is already on the website. It saves each answer on the phone even before these steps. The corner says **Not connected yet** until you finish.

Do this whole list **twice**.

1. First time, make the **TEST** sheet. Practice there. It never mixes with the real audit.
2. Second time, make the **LIVE** sheet. That is the real daily audit.

Leave the Cashier Post Audit page and its script alone. That script is for a different checklist. Pasting this audit script over it can break the cashier tools. The audit needs its own spreadsheet, its own photo folder, and its own web address.

## Names

| | TEST (do this first) | LIVE (the real one) |
|---|---|---|
| Spreadsheet | Varsa Store Audit TEST | Varsa Store Audit |
| Photo folder | Varsa Store Audit Photos TEST | Varsa Store Audit Photos |
| Phone link | https://aqua2lab.github.io/varsa-store-close/manager-tools/audit-test/ | https://aqua2lab.github.io/varsa-store-close/manager-tools/audit/ |
| Review link (2 PM, asks for a PIN) | https://aqua2lab.github.io/varsa-store-close/manager-tools/audit-test/review.html | https://aqua2lab.github.io/varsa-store-close/manager-tools/audit/review.html |
| My scores (Cashier Audit PIN) | https://aqua2lab.github.io/varsa-store-close/manager-tools/audit-test/myscores.html | https://aqua2lab.github.io/varsa-store-close/manager-tools/audit/myscores.html |
| File that gets the web address | `manager-tools/audit-test/env.js` | `manager-tools/audit/env.js` |

The review link is not on the Cashier Audit screen. Bookmark it for the 2 PM meeting. My scores is on the Cashier Audit home screen and uses a different PIN. Cashier scores is linked from the review page and uses MANAGER_PIN. The script adds an OpeningCashier column at the end of Audits and a Responsible column at the end of Answers the next time it runs. The screen label for OpeningCashier is Current cashier. Responsible can be Previous, Current, Both, Support Staff, or None. Support Staff and None do not count against either cashier on Cashier scores. No new script property is required. After this Responsible change, paste the updated `manager-tools/audit-shared/Code.gs` and deploy a new version of the same audit web app. `portal/PortalApi.gs` is unchanged.

## Steps

1. On a computer, open [Google Drive](https://drive.google.com) while logged in as the Varsa account that should own the sheet.
2. Click **New → Google Sheets**. Name the spreadsheet from the table above.
3. Click **New → Folder**. Name the folder from the table above. Leave the folder empty.
4. Copy the spreadsheet id. It is the long text in the address bar between `/d/` and `/edit`.
   Example: `https://docs.google.com/spreadsheets/d/THIS_PART/edit`
5. Open the new folder. Copy the folder id. It is the text after `/folders/`.
6. Open the spreadsheet. Click **Extensions → Apps Script**.
7. Delete the sample code in the editor (`function myFunction`).
8. Open `manager-tools/audit-shared/Code.gs` from this project. Select all of it, copy, and paste it into the script editor. Click the save icon.
9. Click the gear (**Project Settings**). Under **Script properties**, click **Add script property** five times:

   | Property | Value |
   |---|---|
   | SHEET_ID | the spreadsheet id from step 4 |
   | DRIVE_FOLDER_ID | the folder id from step 5 |
   | REVIEW_PIN | a 4-digit PIN you choose for the 2 PM review |
   | MANAGER_PIN | a different 4-digit PIN for Varun and Sanchari's manager approval |
   | JONATHAN_PIN | a different 4-digit PIN for the Cashier Audit My scores page |

   Do not use 1234. Do not use the same number for these PINs. Do not text a PIN to the store. REVIEW_PIN is for the 2 PM meeting. MANAGER_PIN is only for Varun and Sanchari when they approve a finished Cashier Audit. JONATHAN_PIN is only for Cashier Audit on My scores. A finished audit shows there only after a manager approval is finished. Changing a PIN later does not need a new deploy. Edit the property and save.

10. Click **Deploy → New deployment**.
11. Click the gear next to "Select type" and choose **Web app**.
12. Set **Execute as** to **Me**. Set **Who has access** to **Anyone**. Click **Deploy**.
13. Google asks for permission. Click **Allow**. The script needs the spreadsheet and the photo folder.
14. Copy the **Web app URL**. It ends in `/exec`.
15. Paste that URL into the config file from the table, between the quotes on the `webAppUrl` line. If you do not edit the site yourself, send the URL to Varun and say whether it is TEST or LIVE.
16. Open the `/exec` URL in a browser. You should see `"ok": true` and `"ready": true`. If it says `"ready": false`, SHEET_ID, DRIVE_FOLDER_ID, or REVIEW_PIN is missing. Manager approval also needs MANAGER_PIN. My scores also needs JONATHAN_PIN. Without that PIN the My scores screen says the PIN is not right.
17. On the phone, open the phone link from the table. In the browser menu, tap **Add to Home Screen**. The test app is named **Audit TEST** and has a different icon. The real app is named **Store Audit**.

## After it is connected

Answers still save on the phone first. The phone then sends each answer to the sheet. The corner says **Saved** when the sheet has it, **Saved on phone, N waiting** when some are still on the phone, and **Offline** when there is no signal. Closing the app or a dead battery does not erase the audit. Opening it again continues on the same question.

Photos go in the Drive folder, one folder per store and per date. The sheet stores the photo link.

The 2 PM review uses the PIN from step 9. Follow up items show again at the start of the next audit for that store.

## If the script is updated later

1. Open the spreadsheet → **Extensions → Apps Script**.
2. Replace the code with the new `Code.gs`. Save.
3. **Deploy → Manage deployments → pencil Edit → Version: New version → Deploy.**
4. Do not make a second web app. The `/exec` URL stays the same.

## Changing the questions

The questions are in `manager-tools/audit-shared/checklist.js`. Edit the words there. The test app and the live app use the same list. Pump count and cooler door count are at the top of that file, on each store.

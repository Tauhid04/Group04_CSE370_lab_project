# How to explain and demonstrate the website

“Our frontend is HTML, CSS and JavaScript. PHP handles the backend, and a new MySQL database stores the records. We use raw SQL with prepared statements. Each member has three features, and feature comments identify the corresponding code.”

## Member 1: reporting, management and details

1. Sign in as Ayan. Open **Report an item** and publish a lost or found report with a written description. Explain that PHP inserts the shared `Report` record and one subtype record together.
2. Open **My reports**. Edit the USB-drive description. Show that the original submission time stays the same. Open its close confirmation and close it if you want to demonstrate that step; the record is kept.
3. Open **Browse items → Green notebook**. Show its written description, category, location, event time, report time and current custody. Explain that no picture upload is needed and private ownership evidence is not displayed here.

Handoff: “Member 2 will show how students find relevant reports and how the system recognises successful returns.”

## Member 2: search, rewards and statistics

4. Search **notebook**, or filter by Book / Library / Green. Then open **My reports → Green notebook → Find matches**. Explain the simple score: category 40, location 20, color 20 and a shared item-name word 20. Scores suggest possible matches; they do not prove ownership.
5. Open **Contributions**. Ayan initially has zero points. For a visible change, use the book-return sequence below. Explain that a real handover within 14 days earns exactly 10 points for the finder, once. Approval alone, late returns and donations earn zero.
6. Open **Statistics**. Choose a start date at least 30 days before today, then apply the period. Show totals and category/location/status groups. Explain `COUNT`, `GROUP BY` and date filters in `summary.php`.

## Member 3: claims, handover, donation and administration

7. Sign in as Rafi. Open **Database book → Submit ownership claim**. Enter private proof, for example “My initials are written inside the back cover.” Submit it and show **My claims → Pending**.
8. Sign in as Admin. Open **Claim verification → Database book**. Enter a review reason and approve. Explain that the item has not been returned yet and no reward has been earned.
9. On the handover screen, confirm physical collection and record the actual handover. The report becomes Returned and the claim becomes Fulfilled. Sign in as Ayan to show the new **10 points**.
10. To demonstrate a late return, let Rafi claim **Scientific calculator**, then approve and hand over as Admin. It was reported 20 days ago, so Ayan's total remains unchanged.
11. As Admin, open **Donation handling**. **Black umbrella** is eligible after 21 days. Enter the recipient and note. The completion button stays disabled until physical availability is confirmed. Record the donation and show the retained donation history.
12. The **Red water bottle** is blocked by a pending claim. Open verification, reject that claim with a reason, then return to Donation handling. It becomes eligible. Explain that the claim is retained as Rejected; it is not moved or deleted. Complete a donation if desired.
13. Open **Overview** and **Activity history**. Counts update from the records. Show who performed each action and when. Explain that AuditLog makes these actions traceable.

## Simple answers to likely questions

**Why separate frontend and backend files?** JavaScript handles what the user sees. PHP handles permissions, rules and SQL. Keeping those responsibilities in separate files makes them easier to read.

**What is PDO?** PHP's database connection tool. We prepare an SQL statement, then supply values separately. This avoids mixing user input into SQL syntax.

**What is JSON?** The small data format PHP sends back to JavaScript, such as a report list or a success message.

**What is a session?** The server remembers the signed-in user and role between requests. The browser does not get to choose its own admin role.

**Why a transaction?** A report and its subtype must be saved together. A handover, claim-status update, report-status update and audit entry also belong together. If a step fails, the transaction rolls back.

**Why lock a report row?** Two admins could click at the same time. Locking makes the second request wait, then check the updated outcome before doing anything.

**Where are the points stored?** There is no extra Reward table. PHP calculates 10 or 0 from each completed handover and the report's original submission time, then totals them.

**What starts the 14 days?** The found report's original submission timestamp. Editing its description or event time does not restart it.

**Why is AuditLog needed?** It records important actions with the actor, action, time and explanation so an admin can trace what happened.

**Do you use stored procedures?** No. This website uses ordinary SQL statements written directly inside the PHP files, which are easier for us to explain.

**Does the donation happen automatically after 14 days?** No. It becomes eligible only after more than 14 days. An admin must resolve active claims, confirm the physical item is available and record the actual recipient.

After demonstrating, run `database/03_validation.sql` in phpMyAdmin. Only say the checks passed after observing their results. Permanent outcomes will remain for the next session; a repeat presentation needs fresh demonstration data in a separate database.

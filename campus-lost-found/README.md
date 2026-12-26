# Campus Lost & Found — CSE370 Website

A desktop website using HTML, CSS, JavaScript, PHP and MySQL/MariaDB. No mobile app, framework, ORM, stored procedures, database views, triggers, picture uploads or build tools are required.

The website follows the approved green-and-white Figma design. Its buttons and forms use real database records. It does not depend on the old `cse370_campus_lab` database.

## Run with XAMPP

1. Copy this entire folder into your XAMPP `htdocs` folder. Rename the copied folder **campus-lost-found**. With the usual installation, the result is `C:\xampp\htdocs\campus-lost-found\index.html`.
2. Start **Apache** and **MySQL** from the XAMPP Control Panel.
3. Open **http://localhost/phpmyadmin/**. Choose **Import**, select `database/01_schema.sql` from this project and click **Go**. This creates the new **cse370_website** database and its 11 tables.
4. Select **cse370_website** in the left sidebar. Import `database/02_demo_data.sql` once. It creates the demo students, the admin account and useful presentation cases.
5. Open `backend/config.php`. The defaults are host `127.0.0.1`, port `3306`, username `root`, blank password. Change these only if your XAMPP MySQL settings differ.
6. Open **http://localhost/campus-lost-found/**. If Apache uses another port, include it, for example `http://localhost:8080/campus-lost-found/`.
7. Sign in with a demo account below, or register a new student.

Do not open `index.html` by double-clicking it or through VS Code Live Server: PHP must run through Apache. Import the two new database files, not the older lab package. The schema deliberately stops if `cse370_website` already exists; it never drops an existing database. Import each file once, not on every presentation.

## Demo accounts

All four fictional demo accounts use password **Campus123!**. Passwords are stored as bcrypt hashes. Public registration creates only student accounts; the admin is provided by the seed file.

| Account | Email | Purpose |
|---|---|---|
| Ayan Finder | ayan@campus.test | Found reports, own-report management, notebook lost report |
| Rafi Owner | rafi@campus.test | Book/calculator claims; seeded bottle claim |
| Nila Student | nila@campus.test | Notebook finder; starts with 10 historical points |
| Campus Admin | admin@campus.test | Verify claims, record returns/donations, review history |

The sign-in page has a collapsible demo-account section that can fill the email/password fields for your lab. These credentials and records are intended for your local course demonstration.

## Clean code organisation

```text
index.html                 Frontend entry page; contains no PHP
frontend/
  styles.css               Figma colors, layouts and shared styles
  app.js                   Screen rendering, forms and JavaScript fetch requests
backend/
  config.php               New database connection settings
  common.php               PDO, prepared statements, sessions, validation and helpers
  auth.php                 Login, student registration and logout
  reports.php              Features 01, 02, 03 and 04
  claims.php               Feature 07: submit claims and read own/admin claim records
  admin.php                Feature 07 reviews/handovers, Feature 08, Feature 09 activity
  summary.php              Feature 05, Feature 06 and Feature 09 dashboard counts
database/
  01_schema.sql            11 tables, primary keys and foreign keys
  02_demo_data.sql         Fictional accounts and relative-date demonstration data
  03_validation.sql        Read-only checks of the new schema and important invariants
docs/
  FEATURE_MAP.md           Each feature's frontend, backend and tables
  FACULTY_EXPLANATION.md   Simple explanation and step-by-step presentation
testing/
  test_website.py          Isolated automated integration checks
```

All nine feature numbers are marked in comments at their implementation locations. A feature can involve more than one file: JavaScript displays it, PHP validates and queries, SQL stores the records.

## How a request works

For example, when a student publishes a found report:

1. The HTML form is displayed by `frontend/app.js`.
2. JavaScript sends the form values to `backend/reports.php` using `fetch`.
3. PHP checks the signed-in account, validates the fields, and runs prepared `INSERT` statements.
4. A transaction saves the `Report`, `FoundReport` and `AuditLog` together.
5. PHP returns a small JSON response. JavaScript displays the updated My Reports page.

There is no `CALL sp_...`. The ordinary `SELECT`, `INSERT` and `UPDATE` statements are visible inside PHP. The only shared SQL helper prepares and executes those statements safely.

## Database and rules

- **Option 8A:** `User` has separate `Student`/`Admin` tables; `Report` has separate `LostReport`/`FoundReport` tables. IDs in subclasses are both primary and foreign keys.
- Reporting and registration save each superclass/subclass pair in one transaction. Admin access comes from the database role, never a browser-supplied role.
- Only the reporting student can edit/close an open report. Pending/approved ownership claims block those changes until an admin resolves them. Reports and history are retained.
- A student cannot claim their own found item. Only one claim may be approved at a time; handover requires approval. Completing a handover resolves competing pending claims with a retained rejection review.
- Exactly **10 points** go to the found-report submitter after a handover completed within **14 elapsed days**, including the exact deadline. The total is calculated from stored handovers; it is not a separate reward table or editable score field. Late returns and donations earn **0**.
- Donation requires **more than 14 elapsed days** from the original report submission, no pending/approved claim, no previous return/donation, and explicit physical-availability confirmation. The actual admin, recipient, time and note are retained.
- The original report submission time never changes through the website. Found/last-seen event time is separate. Changing an event time does not restart the deadline.
- All timestamps are stored in UTC; the website displays and accepts **Asia/Dhaka campus time**. Time comparisons use exact timestamps, not rounded day counts.
- Related actions use transactions and lock the relevant `Report` row to stop two simultaneous requests from approving, handing over or donating the same item twice. Rules are enforced in PHP for this website; independent direct database edits do not run those PHP checks.
- Prepared SQL statements, hashed passwords, session role checks, CSRF tokens and escaped output support safe form handling without adding a framework.

## Testing and repeat demonstrations

`database/03_validation.sql` is read-only. After the demo, the counts should show 11 base tables, 51 columns and 14 foreign keys. Views/procedures/triggers are intentionally zero for this simpler website. Invariant queries should return zero rows.

The automated runner needs Python plus the existing XAMPP PHP/MySQL binaries. It creates a dedicated database server under a temporary test directory and uses port **13380**, not your XAMPP server on 3306. It tests the real HTTP/PHP/MySQL connection and cleans up its own processes. See `testing/TEST_RESULTS.json` for the last run if supplied.

Returns and donations are permanent demo outcomes. For another live presentation, create a separate fresh demonstration database and change the database name in **both** import files and `backend/config.php` before importing them. Keep any existing records you need. No automatic reset/delete button is included.

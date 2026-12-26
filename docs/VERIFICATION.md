# Verification

The website was checked with XAMPP PHP 8.2.12 and MariaDB 10.4.32. The final automated run passed **134 checks with zero failures**, using an isolated database server on port 13380 and HTTP server on port 18088. The old lab database was not used.

The automated checks cover syntax, schema import, login/registration, CSRF, role permissions, search/matching, public versus private data, report creation/editing/closing, claim submission, review, completed handover, exact reward deadline boundaries, late returns, active-claim donation blocks, physical confirmation, repeat-outcome prevention, calculated scores, statistics, audit entries and superclass/subclass consistency.

The desktop website was also exercised in Google Chrome through a separate local preview. Observed working flows included:

- Student login and keyword search with real filtered records.
- Item details, private ownership evidence submission and Pending claim status.
- Admin login, approval with a review reason, handover confirmation and a 10-point finder reward.
- Donation eligibility, disabled completion before availability confirmation, saved recipient/note and retained donation history.
- Dashboard count changes, activity entries and date-filtered statistics.
- Publishing a found report, editing its written description and closing it while retaining the record in My Reports.

The last small changes added server-side collection confirmation, exact shared-word matching, chronological audit ordering and keyboard skip-link handling. PHP/HTTP/database checks passed after those changes. The product uses no static images or third-party runtime libraries. Browser layout was checked at desktop size; no mobile application was created.

These checks cover the local course project. They do not represent a deployment to the internet or a connection to the user's original lab database. `testing/TEST_RESULTS.json` contains the individual automated check results.

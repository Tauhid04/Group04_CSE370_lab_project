# Nine-feature implementation map

| Member | Feature | Website screen | Frontend function | PHP file | Main tables |
|---|---|---|---|---|---|
| 1 | 01 Lost & Found Item Reporting | Report an item; Lost/Found tabs | `reportFormPage` | `reports.php` create | Report, LostReport, FoundReport, AuditLog |
| 1 | 02 My Reports Management | My reports; Edit; Close confirmation | `ownReportsPage`, `reportFormPage`, `closePage` | `reports.php` mine/edit/close | Report, both report subclasses, Claim, AuditLog |
| 1 | 03 Item Description & Details | View item details | `detailPage`, `itemCard` | `reports.php` id | Report, LostReport, FoundReport, User |
| 2 | 04 Advanced Search & Potential Matching | Browse filters; My Reports → Find matches | `browsePage`, `matchesPage` | `reports.php` search/match_id | Report, LostReport, FoundReport |
| 2 | 05 Successful Return Rewards & Contribution Score | Contributions; handover result | `rewardsPage`, `reviewPage` | `summary.php` rewards; `admin.php` handover; `common.php` reward_sql | Report, Claim, Handover, AuditLog |
| 2 | 06 Lost & Found Statistics | Statistics; date range and grouped tables | `statisticsPage` | `summary.php` statistics | Report, LostReport, FoundReport, Handover, Donation |
| 3 | 07 Ownership Claims, Verification & Item Handover | Claim form; My claims; admin verification and handover | `claimFormPage`, `claimsPage`, `reviewPage` | `claims.php`; `admin.php` review/handover | Claim, ClaimReview, Handover, Report, AuditLog |
| 3 | 08 Unclaimed Item Donation Handling | Donation handling; availability confirmation; completed history | `donationsPage`, `donatePage` | `admin.php` candidates/donate | Report, FoundReport, Claim, Handover, Donation, AuditLog |
| 3 | 09 Admin Dashboard & Activity History | Overview; Activity history | `overviewPage`, `activityPage` | `summary.php` dashboard; `admin.php` activity; `common.php` audit | All relevant counts; AuditLog, User |

Supporting login/registration is in `auth.php`. It is not counted as a tenth feature. All screen code is in `frontend/app.js`; PHP files contain no page markup. `styles.css` holds shared styling.

Search for `FEATURE 01` through `FEATURE 09` in the code. Combined sections have multiple feature numbers because a handover both completes Feature 07 and provides the data for Feature 05.

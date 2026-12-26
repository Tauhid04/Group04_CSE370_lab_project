USE `cse370_website`;
-- Expected: 11 tables, 51 columns, 14 foreign keys; no views/procedures/triggers.
SELECT COUNT(*) AS base_tables FROM information_schema.TABLES WHERE TABLE_SCHEMA='cse370_website' AND TABLE_TYPE='BASE TABLE';
SELECT COUNT(*) AS stored_columns FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='cse370_website';
SELECT COUNT(*) AS foreign_keys FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA='cse370_website';
SELECT COUNT(*) AS views FROM information_schema.VIEWS WHERE TABLE_SCHEMA='cse370_website';
SELECT COUNT(*) AS procedures FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA='cse370_website' AND ROUTINE_TYPE='PROCEDURE';
SELECT COUNT(*) AS triggers FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA='cse370_website';
-- Every query below should return ZERO rows. Fully qualified names avoid the old context problem.
SELECT u.user_id FROM cse370_website.`User` u LEFT JOIN cse370_website.Student s USING(user_id) LEFT JOIN cse370_website.Admin a USING(user_id)
 WHERE (s.user_id IS NOT NULL)+(a.user_id IS NOT NULL)<>1;
SELECT r.report_id FROM cse370_website.Report r LEFT JOIN cse370_website.LostReport l USING(report_id) LEFT JOIN cse370_website.FoundReport f USING(report_id)
 WHERE (l.report_id IS NOT NULL)+(f.report_id IS NOT NULL)<>1;
SELECT c.found_report_id,COUNT(*) FROM cse370_website.Handover h JOIN cse370_website.`Claim` c USING(claim_id) GROUP BY c.found_report_id HAVING COUNT(*)>1;
SELECT d.found_report_id FROM cse370_website.Donation d JOIN cse370_website.`Claim` c USING(found_report_id) JOIN cse370_website.Handover h USING(claim_id);
SELECT found_report_id,COUNT(*) FROM cse370_website.`Claim` WHERE status='APPROVED' GROUP BY found_report_id HAVING COUNT(*)>1;

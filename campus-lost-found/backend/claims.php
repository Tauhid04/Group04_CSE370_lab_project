<?php
require __DIR__ . '/common.php';
$user=signed_in();
// FEATURE 07: own claim status for students; full work queue for admins.
if ($_SERVER['REQUEST_METHOD']==='GET') {
    $where=$user['role']==='admin'?'1=1':'c.claimant_id=?';
    $values=$user['role']==='admin'?[]:[$user['user_id']];
    if (isset($_GET['id'])) { $where.=' AND c.claim_id=?';$values[]=positive_id($_GET['id']); }
    $claims=all("SELECT c.*,r.item_name,r.description,r.submitted_at AS report_submitted_at,r.status AS report_status,
        r.reporter_id,u.full_name AS claimant_name,f.full_name AS finder_name,
        h.handover_id,h.handed_over_at,h.handover_location
        FROM `Claim` c JOIN Report r ON r.report_id=c.found_report_id
        JOIN `User` u ON u.user_id=c.claimant_id JOIN `User` f ON f.user_id=r.reporter_id
        LEFT JOIN Handover h ON h.claim_id=c.claim_id WHERE $where ORDER BY c.submitted_at DESC,c.claim_id DESC",$values);
    foreach ($claims as &$claim) $claim['reviews']=all('SELECT cr.*,u.full_name AS admin_name FROM ClaimReview cr JOIN `User` u ON u.user_id=cr.admin_id WHERE cr.claim_id=? ORDER BY cr.review_id',[$claim['claim_id']]);
    unset($claim);respond(['claims'=>$claims]);
}
$user=signed_in('student');$data=post_data();$id=positive_id($data['found_report_id']??0);
$proof=text_value($data,'ownership_evidence',5000);if(mb_strlen($proof)<10) reject('Provide at least 10 characters of ownership evidence.');
db()->beginTransaction();$report=locked_report($id);
if (!one('SELECT report_id FROM FoundReport WHERE report_id=?',[$id]) || $report['status']!=='OPEN') reject('This found item is not available for a claim.');
if ((int)$report['reporter_id']===(int)$user['user_id']) reject('You cannot claim an item you reported as found.');
if (one("SELECT claim_id FROM `Claim` WHERE found_report_id=? AND (status='APPROVED' OR (claimant_id=? AND status='PENDING'))",[$id,$user['user_id']])) reject('This item already has an approved claim, or you already have a pending claim.');
query("INSERT INTO `Claim`(claimant_id,found_report_id,ownership_evidence,status,submitted_at) VALUES (?,?,?,'PENDING',UTC_TIMESTAMP())",[$user['user_id'],$id,$proof]);
$claimId=(int)db()->lastInsertId();audit((int)$user['user_id'],'CLAIM_SUBMITTED',"Claim #$claimId for found report #$id.");db()->commit();
respond(['claim_id'=>$claimId,'message'=>'Claim submitted for admin verification.']);

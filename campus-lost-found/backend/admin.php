<?php
require __DIR__ . '/common.php';
$user=signed_in('admin');
if ($_SERVER['REQUEST_METHOD']==='GET') {
    if (($_GET['view']??'')==='activity') respond(['activities'=>all('SELECT a.*,COALESCE(u.full_name,\'System\') AS actor FROM AuditLog a LEFT JOIN `User` u ON u.user_id=a.actor_user_id ORDER BY a.occurred_at DESC,a.audit_id DESC LIMIT 200')]);
    // FEATURE 08: show old open found reports, including a reason for blocked cases.
    $items=all("SELECT r.*,DATE_ADD(r.submitted_at,INTERVAL 14 DAY) AS deadline,
        (SELECT COUNT(*) FROM `Claim` c WHERE c.found_report_id=r.report_id AND c.status IN ('PENDING','APPROVED')) AS active_claims
        FROM Report r JOIN FoundReport f ON f.report_id=r.report_id
        WHERE r.status='OPEN' AND UTC_TIMESTAMP()>DATE_ADD(r.submitted_at,INTERVAL 14 DAY)
        AND NOT EXISTS(SELECT 1 FROM Donation d WHERE d.found_report_id=r.report_id)
        AND NOT EXISTS(SELECT 1 FROM Handover h JOIN `Claim` c ON c.claim_id=h.claim_id WHERE c.found_report_id=r.report_id)
        ORDER BY r.submitted_at");
    $history=all('SELECT d.*,r.item_name,u.full_name AS admin_name FROM Donation d JOIN Report r ON r.report_id=d.found_report_id JOIN `User` u ON u.user_id=d.admin_id ORDER BY d.donated_at DESC');
    respond(['candidates'=>$items,'donations'=>$history]);
}
$data=post_data();$action=$data['action']??'';
if (!in_array($action,['review','handover','donate'],true)) reject('Unknown admin action.');
db()->beginTransaction();
if ($action==='review' || $action==='handover') {
    $claimId=positive_id($data['claim_id']??0);
    $first=one('SELECT found_report_id FROM `Claim` WHERE claim_id=?',[$claimId]);if(!$first)reject('Claim not found.',404);
    $id=(int)$first['found_report_id'];$report=locked_report($id);
    $claim=one('SELECT * FROM `Claim` WHERE claim_id=? FOR UPDATE',[$claimId]);
    if($report['status']!=='OPEN')reject('This report already has a completed outcome or has been closed.');
    if ($action==='review') {
        // FEATURE 07: approval/rejection keeps a permanent reason and reviewer.
        if($claim['status']!=='PENDING')reject('Only pending claims may be reviewed.');
        $decision=$data['decision']??'';if(!in_array($decision,['APPROVE','REJECT'],true))reject('Select Approve or Reject.');
        $reason=text_value($data,'review_note',2000);if(mb_strlen($reason)<5)reject('Explain your decision in at least 5 characters.');
        if($decision==='APPROVE' && one("SELECT claim_id FROM `Claim` WHERE found_report_id=? AND status='APPROVED'",[$id]))reject('Another claim is already approved for this item.');
        query('INSERT INTO ClaimReview(claim_id,admin_id,decision,review_note,reviewed_at) VALUES (?,?,?,?,UTC_TIMESTAMP())',[$claimId,$user['user_id'],$decision,$reason]);
        query('UPDATE `Claim` SET status=? WHERE claim_id=?',[$decision==='APPROVE'?'APPROVED':'REJECTED',$claimId]);
        audit((int)$user['user_id'],'CLAIM_REVIEWED',"Claim #$claimId: $decision. $reason");
        db()->commit();respond(['message'=>$decision==='APPROVE'?'Claim approved. Record the handover only after collection.':'Claim rejected. The review history has been retained.']);
    }
    // FEATURES 07 + 05: actual collection, not approval, determines the reward.
    if($claim['status']!=='APPROVED')reject('Approve the claim before recording a handover.');
    if(($data['collected']??false)!==true)reject('Confirm that the verified owner has physically received the item.');
    $location=text_value($data,'handover_location',100);$note=text_value($data,'receipt_note',2000,false);
    if(one('SELECT d.donation_id FROM Donation d WHERE d.found_report_id=?',[$id]) || one('SELECT h.handover_id FROM Handover h JOIN `Claim` c ON c.claim_id=h.claim_id WHERE c.found_report_id=?',[$id]))reject('This item already has a completed handover or donation.');
    query('INSERT INTO Handover(claim_id,admin_id,handed_over_at,handover_location,receipt_note) VALUES (?,?,UTC_TIMESTAMP(),?,?)',[$claimId,$user['user_id'],$location,$note]);
    $handover=(int)db()->lastInsertId();
    $points=(int)one('SELECT '.reward_sql().' AS points FROM Handover h JOIN `Claim` c ON c.claim_id=h.claim_id JOIN Report r ON r.report_id=c.found_report_id WHERE h.handover_id=?',[$handover])['points'];
    query("UPDATE `Claim` SET status='FULFILLED' WHERE claim_id=?",[$claimId]);
    // Other pending claims are resolved with an explicit review, never deleted.
    foreach(all("SELECT claim_id FROM `Claim` WHERE found_report_id=? AND status='PENDING'",[$id]) as $other){
        query("INSERT INTO ClaimReview(claim_id,admin_id,decision,review_note,reviewed_at) VALUES (?,?,'REJECT','Item returned to its verified owner.',UTC_TIMESTAMP())",[$other['claim_id'],$user['user_id']]);
        query("UPDATE `Claim` SET status='REJECTED' WHERE claim_id=?",[$other['claim_id']]);
        audit((int)$user['user_id'],'CLAIM_REVIEWED','Claim #'.$other['claim_id'].' rejected: item returned to verified owner.');
    }
    query("UPDATE Report SET status='RETURNED' WHERE report_id=?",[$id]);
    audit((int)$user['user_id'],'ITEM_RETURNED',"Found report #$id handed to verified owner; claim #$claimId fulfilled.");
    if($points===10)audit((int)$user['user_id'],'REWARD_EARNED',"Finder #{$report['reporter_id']} earned 10 points for report #$id.");
    db()->commit();respond(['points'=>$points,'message'=>"Handover recorded. The finder earns $points points."]);
}
// FEATURE 08: strict waiting time + no active claim + physical availability.
$id=positive_id($data['found_report_id']??0);$report=locked_report($id);
if(!one('SELECT report_id FROM FoundReport WHERE report_id=?',[$id]) || $report['status']!=='OPEN')reject('Only open found items may be donated.');
if(!one('SELECT report_id FROM Report WHERE report_id=? AND UTC_TIMESTAMP()>DATE_ADD(submitted_at,INTERVAL 14 DAY)',[$id]))reject('Donation requires MORE THAN 14 days from report submission.');
if(one("SELECT claim_id FROM `Claim` WHERE found_report_id=? AND status IN ('PENDING','APPROVED')",[$id]))reject('Resolve pending claims first. An approved claim awaiting handover blocks donation.');
if(($data['available']??false)!==true)reject('Confirm that the physical item is available.');
if(one('SELECT donation_id FROM Donation WHERE found_report_id=?',[$id]) || one('SELECT h.handover_id FROM Handover h JOIN `Claim` c ON c.claim_id=h.claim_id WHERE c.found_report_id=?',[$id]))reject('This item already has a completed outcome.');
$recipient=text_value($data,'recipient',150);$note=text_value($data,'note',2000);
query('INSERT INTO Donation(found_report_id,admin_id,recipient,donated_at,note) VALUES (?,?,?,UTC_TIMESTAMP(),?)',[$id,$user['user_id'],$recipient,$note]);
query("UPDATE Report SET status='DONATED' WHERE report_id=?",[$id]);
audit((int)$user['user_id'],'ITEM_DONATED',"Report #$id donated to $recipient. Physical availability confirmed. $note");
db()->commit();respond(['message'=>'Donation recorded. Donation earns 0 contribution points.']);

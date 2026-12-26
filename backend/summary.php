<?php
require __DIR__ . '/common.php';
$user=signed_in();$view=$_GET['view']??'statistics';
if($view==='rewards'){
    // FEATURE 05: derived reward total; each completed found-item handover counts once.
    $rows=all('SELECT r.report_id,r.item_name,r.submitted_at,h.handed_over_at,'.reward_sql().' AS points FROM Handover h JOIN `Claim` c ON c.claim_id=h.claim_id JOIN Report r ON r.report_id=c.found_report_id WHERE r.reporter_id=? ORDER BY h.handed_over_at DESC',[$user['user_id']]);
    $total=array_sum(array_column($rows,'points'));respond(['returns'=>$rows,'total'=>$total]);
}
if($view==='dashboard'){
    // FEATURE 09: dashboard counts come from stored records, not hard-coded cards.
    signed_in('admin');
    $counts=one("SELECT (SELECT COUNT(*) FROM Report) AS total_reports,
        (SELECT COUNT(*) FROM LostReport) AS lost_reports,(SELECT COUNT(*) FROM FoundReport) AS found_reports,
        (SELECT COUNT(*) FROM `Claim` WHERE status='PENDING') AS pending_claims,
        (SELECT COUNT(*) FROM Handover) AS completed_returns,(SELECT COUNT(*) FROM Donation) AS completed_donations,
        (SELECT COUNT(*) FROM Report r JOIN FoundReport f ON f.report_id=r.report_id
          WHERE r.status='OPEN' AND UTC_TIMESTAMP()>DATE_ADD(r.submitted_at,INTERVAL 14 DAY)
          AND NOT EXISTS(SELECT 1 FROM `Claim` c WHERE c.found_report_id=r.report_id AND c.status IN ('PENDING','APPROVED'))) AS donation_candidates");
    $counts['total_reward_points']=(int)one('SELECT COALESCE(SUM('.reward_sql().'),0) AS points FROM Handover h JOIN `Claim` c ON c.claim_id=h.claim_id JOIN Report r ON r.report_id=c.found_report_id')['points'];
    respond(['counts'=>$counts]);
}
if($view!=='statistics')reject('Unknown summary.');
// FEATURE 06: date-filtered totals and GROUP BY summaries.
$from=valid_date($_GET['from']??date('Y-m-01'));$to=valid_date($_GET['to']??date('Y-m-d'));
if($from>$to)reject('The start date must come before the end date.');
$start=(new DateTimeImmutable($from,new DateTimeZone('Asia/Dhaka')))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
$end=(new DateTimeImmutable($to,new DateTimeZone('Asia/Dhaka')))->modify('+1 day')->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
$values=[$start,$end];
$counts=one('SELECT COUNT(l.report_id) AS lost_reports,COUNT(f.report_id) AS found_reports FROM Report r LEFT JOIN LostReport l ON l.report_id=r.report_id LEFT JOIN FoundReport f ON f.report_id=r.report_id WHERE r.submitted_at>=? AND r.submitted_at<?',$values);
$counts['completed_returns']=(int)one('SELECT COUNT(*) AS count FROM Handover WHERE handed_over_at>=? AND handed_over_at<?',$values)['count'];
$counts['donations']=(int)one('SELECT COUNT(*) AS count FROM Donation WHERE donated_at>=? AND donated_at<?',$values)['count'];
$groups=[];
foreach(['category','campus_location','status'] as $column) $groups[$column]=all("SELECT $column AS label,COUNT(*) AS count FROM Report WHERE submitted_at>=? AND submitted_at<? GROUP BY $column ORDER BY count DESC,label",$values);
respond(['counts'=>$counts,'groups'=>$groups,'from'=>$from,'to'=>$to]);

<?php
require __DIR__ . '/common.php';
$user = signed_in();
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    // FEATURE 03: complete public item description, without private ownership evidence.
    if (isset($_GET['id'])) {
        $id = positive_id($_GET['id']);
        $report = one(report_select() . ' WHERE r.report_id=?', [$id]);
        if (!$report) reject('Report not found.',404);
        respond(['report' => $report]);
    }
    // FEATURE 04: matching uses simple visible rules, not AI or a stored procedure.
    if (isset($_GET['match_id'])) {
        $lost = one(report_select() . " WHERE r.report_id=? AND l.report_id IS NOT NULL AND r.reporter_id=?", [positive_id($_GET['match_id']),$user['user_id']]);
        if (!$lost) reject('Select one of your own lost reports.',404);
        $items = all(report_select() . " WHERE f.report_id IS NOT NULL AND r.status='OPEN' AND r.reporter_id<>?", [$user['user_id']]);
        foreach ($items as &$item) {
            $score = 0;
            // Category 40 + location 20 + color 20 + shared name word 20 = 100.
            if (strcasecmp($lost['category'],$item['category'])===0) $score += 40;
            if (strcasecmp($lost['campus_location'],$item['campus_location'])===0) $score += 20;
            if ($lost['color'] && strcasecmp($lost['color'],$item['color'] ?? '')===0) $score += 20;
            $words = preg_split('/\W+/u',mb_strtolower($lost['item_name']),-1,PREG_SPLIT_NO_EMPTY);
            $foundWords = preg_split('/\W+/u',mb_strtolower($item['item_name']),-1,PREG_SPLIT_NO_EMPTY);
            foreach ($words as $word) if (mb_strlen($word)>2 && in_array($word,$foundWords,true)) { $score += 20; break; }
            $item['match_score'] = $score;
        }
        unset($item);
        $items = array_values(array_filter($items,fn($item)=>$item['match_score']>0));
        usort($items,fn($a,$b)=>$b['match_score']<=>$a['match_score'] ?: $b['report_id']<=>$a['report_id']);
        respond(['reports'=>$items,'source'=>$lost]);
    }
    // FEATURES 02 + 04: list own reports, or search active campus reports.
    $where = [];$values = [];
    if (isset($_GET['mine'])) { $where[]='r.reporter_id=?';$values[]=$user['user_id']; }
    else $where[]="r.status='OPEN'";
    if (!empty($_GET['q'])) { $where[]='(r.item_name LIKE ? OR r.description LIKE ?)';$values[]='%'.$_GET['q'].'%';$values[]='%'.$_GET['q'].'%'; }
    foreach (['category','campus_location','color'] as $field) if (!empty($_GET[$field])) { $where[]="r.$field=?";$values[]=$_GET[$field]; }
    if (!empty($_GET['type'])) {
        if (!in_array($_GET['type'],['LOST','FOUND'],true)) reject('Choose Lost or Found.');
        $where[]=$_GET['type']==='LOST'?'l.report_id IS NOT NULL':'f.report_id IS NOT NULL';
    }
    foreach (['from','to'] as $key) if (!empty($_GET[$key])) valid_date($_GET[$key]);
    if (!empty($_GET['from']) && !empty($_GET['to']) && $_GET['from']>$_GET['to']) reject('The start date must come before the end date.');
    // Campus dates are translated into UTC before filtering stored timestamps.
    if (!empty($_GET['from'])) { $where[]='r.submitted_at>=?';$values[]=(new DateTimeImmutable($_GET['from'],new DateTimeZone('Asia/Dhaka')))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'); }
    if (!empty($_GET['to'])) { $where[]='r.submitted_at<?';$values[]=(new DateTimeImmutable($_GET['to'],new DateTimeZone('Asia/Dhaka')))->modify('+1 day')->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'); }
    respond(['reports'=>all(report_select().' WHERE '.implode(' AND ',$where).' ORDER BY r.submitted_at DESC,r.report_id DESC',$values)]);
}

$user=signed_in('student');$data=post_data();$action=$data['action']??'';
if (!in_array($action,['create','edit','close'],true)) reject('Unknown report action.');
db()->beginTransaction();
if ($action!=='create') {
    $id=positive_id($data['report_id']??0);$existing=locked_report($id);
    if ((int)$existing['reporter_id']!==(int)$user['user_id']) reject('You may only manage your own reports.',403);
    if ($existing['status']!=='OPEN') reject('Only open reports can be edited or closed.');
    if (one("SELECT claim_id FROM `Claim` WHERE found_report_id=? AND status IN ('PENDING','APPROVED')",[$id])) reject('An ownership claim is being processed. Ask an admin to resolve it before changing this report.');
}
// FEATURE 02: close retains the report, claims and history. Nothing is deleted.
if ($action==='close') {
    query("UPDATE Report SET status='CLOSED' WHERE report_id=?",[$id]);
    audit((int)$user['user_id'],'REPORT_CLOSED',"Report #$id closed by its reporter.");
    db()->commit();respond(['message'=>'Report closed. Its history has been kept.']);
}
// FEATURE 01: one reporting form creates a Report and exactly one subtype.
$name=text_value($data,'item_name',100);$description=text_value($data,'description',5000);
$category=text_value($data,'category',50);$location=text_value($data,'campus_location',100);
$color=text_value($data,'color',40,false);$brand=text_value($data,'brand',60,false);
$event=event_time(text_value($data,'event_at',16));$custody=text_value($data,'custody_note',255,false);
if ($action==='create') {
    $type=$data['report_type']??'';if (!in_array($type,['LOST','FOUND'],true)) reject('Select Lost or Found.');
    query("INSERT INTO Report(reporter_id,item_name,description,category,campus_location,color,brand,status,submitted_at) VALUES (?,?,?,?,?,?,?,'OPEN',UTC_TIMESTAMP())",[$user['user_id'],$name,$description,$category,$location,$color?:null,$brand?:null]);
    $id=(int)db()->lastInsertId();
    if ($type==='LOST') query('INSERT INTO LostReport(report_id,last_seen_at) VALUES (?,?)',[$id,$event]);
    else query('INSERT INTO FoundReport(report_id,found_at,custody_note) VALUES (?,?,?)',[$id,$event,$custody]);
    audit((int)$user['user_id'],'REPORT_CREATED',"$type report #$id: $name");
} else {
    // FEATURE 02: original submitted_at and reporter_id never change when editing.
    query('UPDATE Report SET item_name=?,description=?,category=?,campus_location=?,color=?,brand=? WHERE report_id=?',[$name,$description,$category,$location,$color?:null,$brand?:null,$id]);
    query('UPDATE LostReport SET last_seen_at=? WHERE report_id=?',[$event,$id]);
    query('UPDATE FoundReport SET found_at=?,custody_note=? WHERE report_id=?',[$event,$custody,$id]);
    audit((int)$user['user_id'],'REPORT_EDITED',"Report #$id details updated; original submission retained.");
}
db()->commit();respond(['report_id'=>$id,'message'=>$action==='create'?'Report published.':'Report updated.']);

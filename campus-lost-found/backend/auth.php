<?php
require __DIR__ . '/common.php';
// Supporting authentication. Public registration creates STUDENTS only.
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $_SESSION['csrf'] = $_SESSION['csrf'] ?? bin2hex(random_bytes(32));
    respond(['user' => $_SESSION['user'] ?? null, 'csrf' => $_SESSION['csrf']]);
}
$data = post_data();
$action = $data['action'] ?? '';
if ($action === 'logout') {
    $_SESSION = [];
    session_regenerate_id(true);
    respond(['message' => 'Signed out.']);
}
$email = strtolower(text_value($data, 'email', 150));
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) reject('Enter a valid email address.');
if(!is_string($data['password']??null))reject('A password is required.');
$password = $data['password'];
if (strlen($password) < 8 || strlen($password) > 72) reject('Password must be between 8 and 72 characters.');
if ($action === 'register') {
    $name = text_value($data, 'full_name', 100);
    $number = text_value($data, 'student_no', 30);
    db()->beginTransaction();
    query('INSERT INTO `User`(full_name,email,password_hash) VALUES (?,?,?)', [$name,$email,password_hash($password,PASSWORD_DEFAULT)]);
    $id = (int)db()->lastInsertId();
    query('INSERT INTO Student(user_id,student_no) VALUES (?,?)', [$id,$number]);
    audit($id,'ACCOUNT_CREATED','Student account created.');
    db()->commit();
} elseif ($action !== 'login') reject('Unknown account action.');

$user = one("SELECT u.user_id,u.full_name,u.email,u.password_hash,s.student_no,
    IF(a.user_id IS NULL,'student','admin') AS role FROM `User` u
    LEFT JOIN Student s ON s.user_id=u.user_id LEFT JOIN Admin a ON a.user_id=u.user_id WHERE u.email=?", [$email]);
if (!$user || !password_verify($password, $user['password_hash'])) reject('Email or password is incorrect.', 401);
unset($user['password_hash']);
session_regenerate_id(true);
$_SESSION['user'] = $user;
$_SESSION['csrf'] = bin2hex(random_bytes(32));
respond(['user' => $user, 'csrf' => $_SESSION['csrf'], 'message' => 'Welcome, ' . $user['full_name'] . '.']);

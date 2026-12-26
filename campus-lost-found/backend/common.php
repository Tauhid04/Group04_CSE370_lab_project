<?php
// Shared support only: database connection, sessions, validation and activity log.
declare(strict_types=1);
date_default_timezone_set('UTC');
ini_set('display_errors', '0');
session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off']);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(array $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function reject(string $message, int $status = 422): void {
    throw new RuntimeException($message, $status);
}
// Unexpected database details go to the PHP error log, not the browser.
set_exception_handler(function (Throwable $error): void {
    if (isset($GLOBALS['connection']) && $GLOBALS['connection']->inTransaction()) {
        $GLOBALS['connection']->rollBack();
    }
    if ($error instanceof PDOException) {
        error_log((string)$error);
        $duplicate = ($error->errorInfo[1] ?? 0) === 1062;
        respond(['error' => $duplicate ? 'That record already exists. Check your email or student number.'
            : 'Database request failed. Check backend/config.php and import the new database files.'], $duplicate ? 409 : 500);
    }
    $status = $error instanceof RuntimeException && $error->getCode() >= 400 && $error->getCode() <= 499
        ? $error->getCode() : 500;
    if ($status === 500) error_log((string)$error);
    respond(['error' => $status === 500 ? 'The request could not be completed. See the PHP error log.' : $error->getMessage()], $status);
});

function db(): PDO {
    if (!isset($GLOBALS['connection'])) {
        $config = require __DIR__ . '/config.php';
        $GLOBALS['connection'] = new PDO(
            "mysql:host={$config['host']};port={$config['port']};dbname={$config['database']};charset=utf8mb4",
            $config['username'], $config['password'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
             PDO::ATTR_EMULATE_PREPARES => false]);
        $GLOBALS['connection']->exec("SET time_zone = '+00:00'");
    }
    return $GLOBALS['connection'];
}
// Prepared statements keep user input separate from the SQL statement.
function query(string $sql, array $parameters = []): PDOStatement {
    $statement = db()->prepare($sql);
    $statement->execute($parameters);
    return $statement;
}
function one(string $sql, array $parameters = []): ?array {
    return query($sql, $parameters)->fetch() ?: null;
}
function all(string $sql, array $parameters = []): array {
    return query($sql, $parameters)->fetchAll();
}
function signed_in(?string $role = null): array {
    $user = $_SESSION['user'] ?? null;
    if (!$user) reject('Please sign in to continue.', 401);
    if ($role && $user['role'] !== $role) reject('You do not have permission for this action.', 403);
    return $user;
}
function post_data(): array {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') reject('Use POST for this action.', 405);
    // CSRF token: another website cannot silently submit changes using this session.
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!$token || !hash_equals($_SESSION['csrf'] ?? '', $token)) reject('Session expired. Refresh the page and try again.', 403);
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) reject('Send a valid JSON request.');
    return $input;
}
function text_value(array $input, string $key, int $max, bool $required = true): string {
    if (isset($input[$key]) && !is_scalar($input[$key])) reject('Invalid ' . str_replace('_', ' ', $key) . '.');
    $value = trim((string)($input[$key] ?? ''));
    if ($required && $value === '') reject(ucfirst(str_replace('_', ' ', $key)) . ' is required.');
    if (mb_strlen($value) > $max) reject(ucfirst(str_replace('_', ' ', $key)) . " must be at most $max characters.");
    return $value;
}
function positive_id($value): int {
    if (!filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])) reject('A valid record ID is required.');
    return (int)$value;
}
function valid_date(string $value): string {
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if (!$date || $date->format('Y-m-d') !== $value) reject('Choose a valid date.');
    return $value;
}
function event_time(string $value): string {
    // Forms explicitly use campus time (Asia/Dhaka); the database always stores UTC.
    $date = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $value, new DateTimeZone('Asia/Dhaka'));
    if (!$date || $date->format('Y-m-d\TH:i') !== $value || $date->getTimestamp() > time()) reject('Choose a valid event time that is not in the future.');
    return $date->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}
// FEATURE 09: record who did what and when. Part of the same transaction as its action.
function audit(int $actor, string $action, string $details): void {
    query('INSERT INTO AuditLog(actor_user_id, action, occurred_at, details) VALUES (?, ?, UTC_TIMESTAMP(), ?)', [$actor, $action, $details]);
}
// FEATURE 05: score is calculated from completed handovers, never from a browser value.
function reward_sql(): string {
    return 'CASE WHEN h.handed_over_at >= r.submitted_at AND h.handed_over_at <= DATE_ADD(r.submitted_at, INTERVAL 14 DAY) THEN 10 ELSE 0 END';
}
function report_select(): string {
    return "SELECT r.*, u.full_name AS reporter_name, IF(f.report_id IS NULL, 'LOST', 'FOUND') AS report_type,
        COALESCE(f.found_at,l.last_seen_at) AS event_at, f.custody_note
        FROM Report r JOIN `User` u ON u.user_id=r.reporter_id
        LEFT JOIN FoundReport f ON f.report_id=r.report_id LEFT JOIN LostReport l ON l.report_id=r.report_id";
}
// Important: every change concerning a found item locks the same parent Report row.
// This makes simultaneous approval, handover and donation requests run one at a time.
function locked_report(int $id): array {
    $report = one('SELECT * FROM Report WHERE report_id=? FOR UPDATE', [$id]);
    if (!$report) reject('Report not found.', 404);
    return $report;
}

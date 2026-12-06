<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require __DIR__ . '/rate_limit.php';
require_method('POST');
require_csrf();

$data = read_json();
$username = trim((string) ($data['username'] ?? ''));
$password = (string) ($data['password'] ?? '');
if ($username === '' || $password === '' || mb_strlen($username) > 50 || strlen($password) > 200) {
    json_response(['success' => false, 'error' => 'Credenciales inválidas'], 401);
}

$ip = client_ip();
if (!rate_limit_check('login_ip', $ip, 50, 900) || !rate_limit_check('login_user', strtolower($username), 8, 900)) {
    json_response(['success' => false, 'error' => 'Demasiados intentos. Espera 15 minutos.'], 429);
}

require __DIR__ . '/db.php';
$stmt = $conn->prepare('SELECT id, username, password FROM users WHERE username = ? LIMIT 1');
$stmt->bind_param('s', $username);
$stmt->execute();
$user = $stmt->get_result()->fetch_assoc();

if (!$user || !password_verify($password, $user['password'])) {
    rate_limit_hit('login_ip', $ip, 900);
    rate_limit_hit('login_user', strtolower($username), 900);
    json_response(['success' => false, 'error' => 'Credenciales inválidas'], 401);
}

rate_limit_reset('login_user', strtolower($username));

session_regenerate_id(true);
$now = time();
$_SESSION['user_id'] = (int) $user['id'];
$_SESSION['username'] = (string) $user['username'];
$_SESSION['created_at'] = $now;
$_SESSION['last_activity'] = $now;
$_SESSION['last_regenerated'] = $now;
csrf_token();
json_response(['success' => true]);

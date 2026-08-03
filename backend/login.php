<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require_method('POST');

$now = time();
$attempts = $_SESSION['login_attempts'] ?? ['count' => 0, 'since' => $now];
if (($now - (int) $attempts['since']) > 900) {
    $attempts = ['count' => 0, 'since' => $now];
}
if ((int) $attempts['count'] >= 8) {
    json_response(['success' => false, 'error' => 'Demasiados intentos. Espera 15 minutos.'], 429);
}

$data = read_json();
$username = trim((string) ($data['username'] ?? ''));
$password = (string) ($data['password'] ?? '');
if ($username === '' || $password === '' || mb_strlen($username) > 50 || strlen($password) > 200) {
    json_response(['success' => false, 'error' => 'Credenciales inválidas'], 401);
}

require __DIR__ . '/db.php';
$stmt = $conn->prepare('SELECT id, username, password FROM users WHERE username = ? LIMIT 1');
$stmt->bind_param('s', $username);
$stmt->execute();
$user = $stmt->get_result()->fetch_assoc();

if (!$user || !password_verify($password, $user['password'])) {
    $attempts['count']++;
    $_SESSION['login_attempts'] = $attempts;
    json_response(['success' => false, 'error' => 'Credenciales inválidas'], 401);
}

session_regenerate_id(true);
$_SESSION['user_id'] = (int) $user['id'];
$_SESSION['username'] = (string) $user['username'];
$_SESSION['login_attempts'] = ['count' => 0, 'since' => $now];
csrf_token();
json_response(['success' => true]);

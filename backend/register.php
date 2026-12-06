<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require __DIR__ . '/rate_limit.php';
require_method('POST');
require_csrf();

$data = read_json();
$username = trim((string) ($data['username'] ?? ''));
$password = (string) ($data['password'] ?? '');

if (!preg_match('/^[\p{L}\p{N}_.-]{3,30}$/u', $username)) {
    json_response(['success' => false, 'error' => 'El usuario debe tener entre 3 y 30 caracteres válidos'], 422);
}
if (strlen($password) < 12 || strlen($password) > 200) {
    json_response(['success' => false, 'error' => 'La contraseña debe tener al menos 12 caracteres'], 422);
}

$common = ['123456789012', 'password1234', 'qwertyuiop12', 'administrador', 'contraseña123', 'abcdefghijkl', '1234567890123'];
if (in_array(strtolower($password), $common, true)) {
    json_response(['success' => false, 'error' => 'Esa contraseña es demasiado común'], 422);
}

$configFile = __DIR__ . '/config.php';
$config = is_file($configFile) ? require $configFile : [];
$requiredCode = is_array($config) ? (string) ($config['registration_code'] ?? '') : '';
if ($requiredCode !== '') {
    $providedCode = (string) ($data['registration_code'] ?? '');
    if (!hash_equals($requiredCode, $providedCode)) {
        json_response(['success' => false, 'error' => 'Código de registro inválido'], 403);
    }
}

$ip = client_ip();
if (!rate_limit_check('register_ip', $ip, 3, 3600)) {
    json_response(['success' => false, 'error' => 'Demasiados registros. Intenta más tarde.'], 429);
}
rate_limit_hit('register_ip', $ip, 3600);

require __DIR__ . '/db.php';
$check = $conn->prepare('SELECT id FROM users WHERE username = ? LIMIT 1');
$check->bind_param('s', $username);
$check->execute();
if ($check->get_result()->num_rows > 0) {
    json_response(['success' => false, 'error' => 'El usuario ya existe'], 409);
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$stmt = $conn->prepare('INSERT INTO users (username, password) VALUES (?, ?)');
$stmt->bind_param('ss', $username, $hash);
if (!$stmt->execute()) {
    error_log('TaskFlow register error: ' . $stmt->error);
    json_response(['success' => false, 'error' => 'No se pudo crear la cuenta'], 500);
}
json_response(['success' => true], 201);

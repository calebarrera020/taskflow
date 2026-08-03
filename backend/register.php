<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require_method('POST');

$data = read_json();
$username = trim((string) ($data['username'] ?? ''));
$password = (string) ($data['password'] ?? '');

if (!preg_match('/^[\p{L}\p{N}_.-]{3,30}$/u', $username)) {
    json_response(['success' => false, 'error' => 'El usuario debe tener entre 3 y 30 caracteres válidos'], 422);
}
if (strlen($password) < 8 || strlen($password) > 200) {
    json_response(['success' => false, 'error' => 'La contraseña debe tener al menos 8 caracteres'], 422);
}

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

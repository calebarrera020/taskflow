<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require_method('POST');
$userId = require_user();
require_csrf();
$data = read_json();
$id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);
$title = trim((string) ($data['title'] ?? ''));
if (!$id || $title === '' || mb_strlen($title) > 200) {
    json_response(['success' => false, 'error' => 'Datos inválidos'], 422);
}
require __DIR__ . '/db.php';
$stmt = $conn->prepare('UPDATE tasks SET title = ? WHERE id = ? AND user_id = ?');
$stmt->bind_param('sii', $title, $id, $userId);
$stmt->execute();
if ($stmt->affected_rows === -1) {
    error_log('TaskFlow update task error: ' . $stmt->error);
    json_response(['success' => false, 'error' => 'No se pudo actualizar la tarea'], 500);
}
if ($stmt->affected_rows === 0) {
    $check = $conn->prepare('SELECT id FROM tasks WHERE id = ? AND user_id = ? LIMIT 1');
    $check->bind_param('ii', $id, $userId);
    $check->execute();
    if ($check->get_result()->num_rows === 0) {
        json_response(['success' => false, 'error' => 'Tarea no encontrada'], 404);
    }
}
json_response(['success' => true]);

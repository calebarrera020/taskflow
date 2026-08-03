<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require_method('POST');
$userId = require_user();
require_csrf();
$data = read_json();
$id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);
$completed = $data['completed'] ?? null;
if (!$id || !in_array($completed, [0, 1, '0', '1'], true)) {
    json_response(['success' => false, 'error' => 'Datos inválidos'], 422);
}
$completed = (int) $completed;
require __DIR__ . '/db.php';
$stmt = $conn->prepare('UPDATE tasks SET completed = ? WHERE id = ? AND user_id = ?');
$stmt->bind_param('iii', $completed, $id, $userId);
$stmt->execute();
if ($stmt->affected_rows < 1) {
    json_response(['success' => false, 'error' => 'Tarea no encontrada'], 404);
}
json_response(['success' => true]);

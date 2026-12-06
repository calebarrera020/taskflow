<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require_method('POST');
$userId = require_user();
require_csrf();
$data = read_json();
$id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);
if (!$id) {
    json_response(['success' => false, 'error' => 'Tarea inválida'], 422);
}
require __DIR__ . '/db.php';
$stmt = $conn->prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?');
$stmt->bind_param('ii', $id, $userId);
$stmt->execute();
if ($stmt->affected_rows < 1) {
    json_response(['success' => false, 'error' => 'Tarea no encontrada'], 404);
}
json_response(['success' => true]);

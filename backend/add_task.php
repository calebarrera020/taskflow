<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require_method('POST');
$userId = require_user();
require_csrf();
$data = read_json();

$title = trim((string) ($data['title'] ?? ''));
$priority = (string) ($data['priority'] ?? 'Low');
$category = (string) ($data['category'] ?? 'Other');
$dueDate = trim((string) ($data['due_date'] ?? ''));
if ($title === '' || mb_strlen($title) > 200) {
    json_response(['success' => false, 'error' => 'La tarea debe tener entre 1 y 200 caracteres'], 422);
}
if (!in_array($priority, ['Low', 'Medium', 'High'], true)) {
    json_response(['success' => false, 'error' => 'Prioridad inválida'], 422);
}
if (!in_array($category, ['Work', 'Personal', 'Study', 'Other'], true)) {
    json_response(['success' => false, 'error' => 'Categoría inválida'], 422);
}
if ($dueDate !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dueDate)) {
    json_response(['success' => false, 'error' => 'Fecha inválida'], 422);
}
$dueDate = $dueDate === '' ? null : $dueDate;

require __DIR__ . '/db.php';
$stmt = $conn->prepare('INSERT INTO tasks (title, priority, category, due_date, user_id) VALUES (?, ?, ?, ?, ?)');
$stmt->bind_param('ssssi', $title, $priority, $category, $dueDate, $userId);
if (!$stmt->execute()) {
    error_log('TaskFlow add task error: ' . $stmt->error);
    json_response(['success' => false, 'error' => 'No se pudo guardar la tarea'], 500);
}
json_response(['success' => true], 201);

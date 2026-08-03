<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require_method('GET');
$userId = require_user();
require __DIR__ . '/db.php';

$stmt = $conn->prepare('SELECT id, title, priority, category, due_date, completed FROM tasks WHERE user_id = ? ORDER BY id DESC');
$stmt->bind_param('i', $userId);
$stmt->execute();
$result = $stmt->get_result();
$tasks = [];
while ($row = $result->fetch_assoc()) {
    $tasks[] = $row;
}
json_response(['success' => true, 'tasks' => $tasks]);

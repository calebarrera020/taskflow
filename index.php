<?php
declare(strict_types=1);
require __DIR__ . '/backend/api_bootstrap.php';
if (empty($_SESSION['user_id'])) {
    header('Location: auth/login.html');
    exit;
}
$username = htmlspecialchars((string) ($_SESSION['username'] ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$csrf = htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8');
header('Cache-Control: no-store');
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="<?= $csrf ?>">
    <title>TaskFlow</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<div class="container">
    <div class="top-bar">
        <div>
            <h1>TaskFlow</h1>
            <p class="subtitle">Manage your daily tasks efficiently</p>
        </div>
        <div class="user-box">
            <span>👤 <?= $username ?></span>
            <button id="themeToggle" type="button">🌙 Mode</button>
            <button id="logoutButton" type="button">Logout</button>
        </div>
    </div>

    <div class="task-form">
        <input type="text" id="taskInput" maxlength="200" placeholder="Add a new task...">
        <select id="priorityInput">
            <option value="Low">🟢 Low</option>
            <option value="Medium">🟠 Medium</option>
            <option value="High">🔴 High</option>
        </select>
        <select id="categoryInput">
            <option value="Work">💼 Work</option>
            <option value="Personal">🏠 Personal</option>
            <option value="Study">📚 Study</option>
            <option value="Other">⭐ Other</option>
        </select>
        <input type="date" id="dateInput">
        <button id="addButton" type="button">Add</button>
    </div>

    <div class="filters">
        <button type="button" data-filter="all">All</button>
        <button type="button" data-filter="pending">Pending</button>
        <button type="button" data-filter="completed">Completed</button>
    </div>
    <div class="stats">
        <p id="pendingCount">Pending: 0</p>
        <p id="completedCount">Completed: 0</p>
    </div>
    <input type="text" id="searchInput" placeholder="Search tasks...">
    <ul id="taskList"></ul>
</div>
<div id="toast"></div>
<script src="assets/js/app.js"></script>
</body>
</html>

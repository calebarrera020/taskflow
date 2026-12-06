<?php
declare(strict_types=1);

if (!defined('TASKFLOW_APP')) {
    http_response_code(404);
    exit;
}

mysqli_report(MYSQLI_REPORT_OFF);
$credentialsFile = __DIR__ . '/db.credentials.php';

if (!is_file($credentialsFile)) {
    error_log('TaskFlow: falta backend/db.credentials.php');
    json_response(['success' => false, 'error' => 'Servicio temporalmente no disponible'], 503);
}

$db = require $credentialsFile;
if (!is_array($db) || !isset($db['host'], $db['user'], $db['password'], $db['database'])) {
    error_log('TaskFlow: configuración de base de datos inválida');
    json_response(['success' => false, 'error' => 'Servicio temporalmente no disponible'], 503);
}

$conn = new mysqli($db['host'], $db['user'], $db['password'], $db['database']);
if ($conn->connect_errno) {
    error_log('TaskFlow DB connection error: ' . $conn->connect_error);
    json_response(['success' => false, 'error' => 'Servicio temporalmente no disponible'], 503);
}
$conn->set_charset('utf8mb4');

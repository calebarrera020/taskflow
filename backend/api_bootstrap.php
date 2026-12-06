<?php
declare(strict_types=1);

if (!defined('TASKFLOW_APP')) {
    define('TASKFLOW_APP', true);
}

function app_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    session_name('taskflow_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();

    $now = time();
    $createdAt = (int) ($_SESSION['created_at'] ?? 0);
    $lastActivity = (int) ($_SESSION['last_activity'] ?? 0);
    $isAuthenticated = !empty($_SESSION['user_id']);

    if ($isAuthenticated) {
        if ($createdAt > 0 && ($now - $createdAt > 43200 || $now - $lastActivity > 1800)) {
            $_SESSION = [];
            session_regenerate_id(true);
            return;
        }

        $_SESSION['last_activity'] = $now;

        if ($now - (int) ($_SESSION['last_regenerated'] ?? 0) > 900) {
            session_regenerate_id(true);
            $_SESSION['last_regenerated'] = $now;
        }
    }

    if ($createdAt === 0) {
        $_SESSION['created_at'] = $now;
    }
}

function json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function require_method(string $method): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $method) {
        header('Allow: ' . $method);
        json_response(['success' => false, 'error' => 'Método no permitido'], 405);
    }
}

function require_same_origin(): void
{
    $host = $_SERVER['HTTP_HOST'] ?? '';
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== preg_replace('/:\d+$/', '', $host)) {
        json_response(['success' => false, 'error' => 'Solicitud no permitida'], 403);
    }

    $site = strtolower($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '');
    if ($site !== '' && !in_array($site, ['same-origin', 'same-site', 'none'], true)) {
        json_response(['success' => false, 'error' => 'Solicitud no permitida'], 403);
    }
}

function read_json(): array
{
    $raw = file_get_contents('php://input');
    $data = json_decode($raw ?: '', true);
    if (!is_array($data)) {
        json_response(['success' => false, 'error' => 'Datos inválidos'], 400);
    }
    return $data;
}

function require_user(): int
{
    $userId = filter_var($_SESSION['user_id'] ?? null, FILTER_VALIDATE_INT);
    if (!$userId) {
        json_response(['success' => false, 'error' => 'Sesión no válida'], 401);
    }
    return (int) $userId;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function require_csrf(): void
{
    $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if ($provided === '' || !hash_equals(csrf_token(), $provided)) {
        json_response(['success' => false, 'error' => 'Solicitud no válida'], 403);
    }
}

app_start_session();
require_same_origin();

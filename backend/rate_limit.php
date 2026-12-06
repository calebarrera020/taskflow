<?php
declare(strict_types=1);

function rate_limit_dir(): string
{
    $dir = sys_get_temp_dir() . '/taskflow_rl_' . substr(hash('sha256', __DIR__), 0, 12);
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    return $dir;
}

function rate_limit_file(string $scope, string $id): string
{
    return rate_limit_dir() . '/' . hash('sha256', $scope . '|' . $id) . '.json';
}

function rate_limit_read(string $file, int $window): array
{
    $now = time();
    $data = ['count' => 0, 'since' => $now];

    if (is_file($file)) {
        $decoded = json_decode((string) @file_get_contents($file), true);
        if (is_array($decoded) && isset($decoded['count'], $decoded['since'])) {
            $data = $decoded;
        }
    }

    if ($now - (int) $data['since'] > $window) {
        $data = ['count' => 0, 'since' => $now];
    }

    return $data;
}

function rate_limit_check(string $scope, string $id, int $max, int $window): bool
{
    $data = rate_limit_read(rate_limit_file($scope, $id), $window);
    return (int) $data['count'] < $max;
}

function rate_limit_hit(string $scope, string $id, int $window): void
{
    $file = rate_limit_file($scope, $id);
    $data = rate_limit_read($file, $window);
    $data['count'] = (int) $data['count'] + 1;
    @file_put_contents($file, json_encode($data), LOCK_EX);
}

function rate_limit_reset(string $scope, string $id): void
{
    @unlink(rate_limit_file($scope, $id));
}

function client_ip(): string
{
    return (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
}

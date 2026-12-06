<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';
require_method('GET');
json_response(['success' => true, 'token' => csrf_token()]);

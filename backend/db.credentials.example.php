<?php
if (!defined('TASKFLOW_APP')) {
    http_response_code(404);
    exit;
}

// Copia este archivo como db.credentials.php y completa los datos en el servidor.
// Nunca subas db.credentials.php a GitHub ni lo compartas.
return [
    'host' => 'TU_HOST_MYSQL',
    'user' => 'TU_USUARIO_MYSQL',
    'password' => 'TU_CONTRASENA_NUEVA',
    'database' => 'TU_BASE_DE_DATOS',
];

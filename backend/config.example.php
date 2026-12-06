<?php
if (!defined('TASKFLOW_APP')) {
    http_response_code(404);
    exit;
}

// Copia este archivo como config.php en el servidor.
// Si registration_code no está vacío, el registro exigirá ese código.
return [
    'registration_code' => '',
];

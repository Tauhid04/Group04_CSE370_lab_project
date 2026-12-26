<?php
// Local XAMPP settings. This is a NEW database, separate from cse370_campus_lab.
// Environment overrides let the automated checks use an isolated test server.
return [
    'host' => getenv('CAMPUS_DB_HOST') ?: '127.0.0.1',
    'port' => getenv('CAMPUS_DB_PORT') ?: '3306',
    'database' => getenv('CAMPUS_DB_NAME') ?: 'cse370_website',
    'username' => getenv('CAMPUS_DB_USER') ?: 'root',
    'password' => getenv('CAMPUS_DB_PASSWORD') ?: '',
];

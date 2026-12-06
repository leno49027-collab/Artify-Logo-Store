<?php
declare(strict_types=1);

/**
 * Artify Core Configuration, Database Connection & Security Helpers
 */

if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.use_strict_mode', '1');
    ini_set('session.cookie_httponly', '1');
    ini_set('session.cookie_samesite', 'Lax');
    session_start();
}

define('APP_NAME', 'Artify');
define('BASE_URL', '/Artify_Marketplace');

define('DB_HOST', '127.0.0.1');
define('DB_NAME', 'artify_marketplace');
define('DB_USER', 'root');
define('DB_PASS', '');

// Load optional server-side secrets without ever exposing them to client code
$secretsPath = __DIR__ . '/../config/secrets.php';
$APP_SECRETS = file_exists($secretsPath) ? (require $secretsPath) : [];

function getSecret(string $key, string $default = ''): string
{
    global $APP_SECRETS;
    $envVal = getenv($key);
    if ($envVal !== false && $envVal !== '') {
        return $envVal;
    }
    if (isset($APP_SECRETS[$key]) && is_string($APP_SECRETS[$key]) && $APP_SECRETS[$key] !== '') {
        return $APP_SECRETS[$key];
    }
    return $default;
}

function getDB(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
    }
    return $pdo;
}

function e(?string $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function formatPrice(float|string $amount): string
{
    return '$' . number_format((float) $amount, 2);
}

function csrfToken(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function verifyCsrfToken(?string $token): bool
{
    if (empty($_SESSION['csrf_token']) || empty($token)) {
        return false;
    }
    return hash_equals($_SESSION['csrf_token'], $token);
}

function isLoggedIn(): bool
{
    return !empty($_SESSION['user_id']);
}

function isAdmin(): bool
{
    return !empty($_SESSION['user_id']) && ($_SESSION['user_role'] ?? '') === 'admin';
}

function requireLogin(string $redirect = '/Artify_Marketplace/login.php'): void
{
    if (!isLoggedIn()) {
        header('Location: ' . $redirect);
        exit;
    }
}

function requireAdmin(): void
{
    if (!isAdmin()) {
        header('Location: ' . BASE_URL . '/admin/login.php');
        exit;
    }
}

function getCartCount(PDO $pdo): int
{
    if (isLoggedIn()) {
        $stmt = $pdo->prepare('SELECT COALESCE(SUM(quantity), 0) FROM cart WHERE user_id = ?');
        $stmt->execute([$_SESSION['user_id']]);
        return (int) $stmt->fetchColumn();
    }
    $sid = session_id();
    $stmt = $pdo->prepare('SELECT COALESCE(SUM(quantity), 0) FROM cart WHERE session_token = ?');
    $stmt->execute([$sid]);
    return (int) $stmt->fetchColumn();
}

function validateAndStoreImageUpload(array $file, string $uploadDir): array
{
    if (!isset($file['error']) || $file['error'] !== UPLOAD_ERR_OK) {
        return ['ok' => false, 'error' => 'Please choose a valid image file to upload.'];
    }

    $maxBytes = 5 * 1024 * 1024; // 5 MB
    if ($file['size'] > $maxBytes) {
        return ['ok' => false, 'error' => 'Image file must be smaller than 5 MB.'];
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);
    $allowedMimes = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    if (!isset($allowedMimes[$mime])) {
        return ['ok' => false, 'error' => 'Only JPG, PNG, WEBP, and GIF images are allowed.'];
    }

    if (@getimagesize($file['tmp_name']) === false) {
        return ['ok' => false, 'error' => 'Uploaded file is not a valid image.'];
    }

    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }

    $ext = $allowedMimes[$mime];
    $safeName = 'artify_' . date('Ymd_His') . '_' . bin2hex(random_bytes(5)) . '.' . $ext;
    $destPath = rtrim($uploadDir, '/\\') . DIRECTORY_SEPARATOR . $safeName;

    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        return ['ok' => false, 'error' => 'Failed to save uploaded image on the server.'];
    }

    return ['ok' => true, 'path' => 'uploads/' . $safeName];
}

function flashSet(string $type, string $message): void
{
    $_SESSION['flash'] = ['type' => $type, 'message' => $message];
}

function flashGet(): ?array
{
    if (!empty($_SESSION['flash'])) {
        $f = $_SESSION['flash'];
        unset($_SESSION['flash']);
        return $f;
    }
    return null;
}

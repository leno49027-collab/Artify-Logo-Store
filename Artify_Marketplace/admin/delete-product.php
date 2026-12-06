<?php
require_once __DIR__ . '/../includes/config.php';
requireAdmin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !verifyCsrfToken($_POST['csrf_token'] ?? '')) {
    flashSet('error', 'Invalid delete request.');
    header('Location: ' . BASE_URL . '/admin/dashboard.php');
    exit;
}

$productId = (int) ($_POST['product_id'] ?? 0);
if ($productId > 0) {
    $pdo = getDB();
    $del = $pdo->prepare('DELETE FROM products WHERE id = ?');
    $del->execute([$productId]);
    flashSet('success', 'Product deleted from catalog.');
}

header('Location: ' . BASE_URL . '/admin/dashboard.php');
exit;

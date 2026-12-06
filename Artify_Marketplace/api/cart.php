<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/config.php';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Method not allowed']);
    exit;
}

if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'message' => 'Invalid CSRF token']);
    exit;
}

$pdo = getDB();
$action = $_POST['action'] ?? '';
$productId = (int) ($_POST['product_id'] ?? 0);

if ($action === 'add' && $productId > 0) {
    $check = $pdo->prepare('SELECT id FROM products WHERE id = ?');
    $check->execute([$productId]);
    if (!$check->fetch()) {
        echo json_encode(['ok' => false, 'message' => 'Product not found']);
        exit;
    }

    if (isLoggedIn()) {
        $stmt = $pdo->prepare('SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?');
        $stmt->execute([$_SESSION['user_id'], $productId]);
        $row = $stmt->fetch();
        if ($row) {
            $upd = $pdo->prepare('UPDATE cart SET quantity = quantity + 1 WHERE id = ?');
            $upd->execute([$row['id']]);
        } else {
            $ins = $pdo->prepare('INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, 1)');
            $ins->execute([$_SESSION['user_id'], $productId]);
        }
    } else {
        $sid = session_id();
        $stmt = $pdo->prepare('SELECT id, quantity FROM cart WHERE session_token = ? AND product_id = ?');
        $stmt->execute([$sid, $productId]);
        $row = $stmt->fetch();
        if ($row) {
            $upd = $pdo->prepare('UPDATE cart SET quantity = quantity + 1 WHERE id = ?');
            $upd->execute([$row['id']]);
        } else {
            $ins = $pdo->prepare('INSERT INTO cart (session_token, product_id, quantity) VALUES (?, ?, 1)');
            $ins->execute([$sid, $productId]);
        }
    }

    echo json_encode(['ok' => true, 'cart_count' => getCartCount($pdo)]);
    exit;
}

echo json_encode(['ok' => false, 'message' => 'Invalid cart action']);

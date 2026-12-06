<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'Shopping Cart — Artify';
$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
        flashSet('error', 'Invalid security token.');
        header('Location: ' . BASE_URL . '/cart.php');
        exit;
    }

    $action = $_POST['action'] ?? '';
    $cartId = (int) ($_POST['cart_id'] ?? 0);

    if ($action === 'remove' && $cartId > 0) {
        if (isLoggedIn()) {
            $del = $pdo->prepare('DELETE FROM cart WHERE id = ? AND user_id = ?');
            $del->execute([$cartId, $_SESSION['user_id']]);
        } else {
            $del = $pdo->prepare('DELETE FROM cart WHERE id = ? AND session_token = ?');
            $del->execute([$cartId, session_id()]);
        }
        flashSet('success', 'Item removed from cart.');
        header('Location: ' . BASE_URL . '/cart.php');
        exit;
    }

    if ($action === 'update' && $cartId > 0) {
        $qty = max(1, min(20, (int) ($_POST['quantity'] ?? 1)));
        if (isLoggedIn()) {
            $upd = $pdo->prepare('UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?');
            $upd->execute([$qty, $cartId, $_SESSION['user_id']]);
        } else {
            $upd = $pdo->prepare('UPDATE cart SET quantity = ? WHERE id = ? AND session_token = ?');
            $upd->execute([$qty, $cartId, session_id()]);
        }
        header('Location: ' . BASE_URL . '/cart.php');
        exit;
    }
}

if (isLoggedIn()) {
    $stmt = $pdo->prepare(
        'SELECT c.id AS cart_id, c.quantity, p.id AS product_id, p.name, p.price, p.image_path, cat.name AS category_name
         FROM cart c
         INNER JOIN products p ON p.id = c.product_id
         INNER JOIN categories cat ON cat.id = p.category_id
         WHERE c.user_id = ?
         ORDER BY c.created_at DESC'
    );
    $stmt->execute([$_SESSION['user_id']]);
} else {
    $stmt = $pdo->prepare(
        'SELECT c.id AS cart_id, c.quantity, p.id AS product_id, p.name, p.price, p.image_path, cat.name AS category_name
         FROM cart c
         INNER JOIN products p ON p.id = c.product_id
         INNER JOIN categories cat ON cat.id = p.category_id
         WHERE c.session_token = ?
         ORDER BY c.created_at DESC'
    );
    $stmt->execute([session_id()]);
}
$items = $stmt->fetchAll();

$total = 0.0;
foreach ($items as $item) {
    $total += ((float) $item['price']) * ((int) $item['quantity']);
}

require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title">Shopping Cart</h1>
        <p class="section-sub">Review your selected digital products before checkout.</p>
      </div>
      <a href="<?= BASE_URL ?>/explore.php" class="btn btn-secondary btn-sm">Continue Browsing</a>
    </div>

    <?php if (empty($items)): ?>
      <div class="panel">
        <h3>Your shopping cart is empty</h3>
        <p class="muted-meta">Explore logos, digital art, and templates to add designs to your bag.</p>
        <a href="<?= BASE_URL ?>/explore.php" class="btn btn-primary">Explore Designs</a>
      </div>
    <?php else: ?>
      <table class="data-table">
        <thead>
          <tr>
            <th>Design</th>
            <th>Category</th>
            <th>Unit Price</th>
            <th>Quantity</th>
            <th>Subtotal</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($items as $item): ?>
            <tr>
              <td>
                <a href="<?= BASE_URL ?>/product.php?id=<?= (int) $item['product_id'] ?>" style="font-weight:600;">
                  <?= e($item['name']) ?>
                </a>
              </td>
              <td><?= e($item['category_name']) ?></td>
              <td class="price-mono"><?= formatPrice($item['price']) ?></td>
              <td>
                <form method="POST" action="<?= BASE_URL ?>/cart.php" style="display:flex; gap:6px; align-items:center;">
                  <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
                  <input type="hidden" name="action" value="update">
                  <input type="hidden" name="cart_id" value="<?= (int) $item['cart_id'] ?>">
                  <input type="number" name="quantity" value="<?= (int) $item['quantity'] ?>" min="1" max="20" class="form-control" style="width:72px; padding:6px 10px;">
                  <button type="submit" class="btn btn-secondary btn-sm">Update</button>
                </form>
              </td>
              <td class="price-mono"><?= formatPrice((float) $item['price'] * (int) $item['quantity']) ?></td>
              <td>
                <form method="POST" action="<?= BASE_URL ?>/cart.php">
                  <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
                  <input type="hidden" name="action" value="remove">
                  <input type="hidden" name="cart_id" value="<?= (int) $item['cart_id'] ?>">
                  <button type="submit" class="btn btn-danger btn-sm">Remove</button>
                </form>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>

      <div class="panel" style="margin-top:24px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px;">
        <div>
          <span class="muted-meta">Order Total</span>
          <div class="price-mono" style="font-size:1.75rem;"><?= formatPrice($total) ?></div>
        </div>
        <a href="<?= BASE_URL ?>/checkout.php" class="btn btn-primary">Proceed to Checkout</a>
      </div>
    <?php endif; ?>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'Orders & Confirmation — Artify';
$pdo = getDB();

$confirmedCode = trim($_GET['confirmed'] ?? '');
$confirmedOrder = null;

if ($confirmedCode !== '') {
    $stmt = $pdo->prepare(
        'SELECT o.*, p.gateway, p.transaction_ref, p.payment_mode, p.payment_status
         FROM orders o
         LEFT JOIN payments p ON p.order_id = o.id
         WHERE o.order_number = ?'
    );
    $stmt->execute([$confirmedCode]);
    $confirmedOrder = $stmt->fetch();
}

$orders = [];
if (isLoggedIn()) {
    $ostmt = $pdo->prepare(
        'SELECT o.*, p.gateway, p.transaction_ref, p.payment_status
         FROM orders o
         LEFT JOIN payments p ON p.order_id = o.id
         WHERE o.user_id = ?
         ORDER BY o.created_at DESC'
    );
    $ostmt->execute([$_SESSION['user_id']]);
    $orders = $ostmt->fetchAll();
}

require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container">
    <?php if ($confirmedOrder): ?>
      <div class="panel" style="margin-bottom:32px; border-color:#a7f3d0; background:#ecfdf5;">
        <div class="hero-kicker" style="color:#065f46;">Order Confirmation</div>
        <h1 class="section-title">Order <?= e($confirmedOrder['order_number']) ?> Confirmed</h1>
        <p style="margin-bottom:12px;">
          Thank you, <strong><?= e($confirmedOrder['customer_name']) ?></strong>. Your order total of
          <strong class="price-mono"><?= formatPrice($confirmedOrder['total_amount']) ?></strong> was recorded under
          <strong><?= e($confirmedOrder['gateway'] ?? 'Sandbox Demo') ?></strong>
          (Ref: <code class="price-mono"><?= e($confirmedOrder['transaction_ref'] ?? 'N/A') ?></code>).
        </p>
        <a href="<?= BASE_URL ?>/explore.php" class="btn btn-primary btn-sm">Continue Exploring</a>
      </div>
    <?php endif; ?>

    <div class="section-header">
      <div>
        <h2 class="section-title">Order History</h2>
        <p class="section-sub">View your past marketplace orders and demo transaction references.</p>
      </div>
    </div>

    <?php if (!isLoggedIn()): ?>
      <div class="panel">
        <p class="muted-meta">Sign in to view your saved customer order history across sessions.</p>
        <a href="<?= BASE_URL ?>/login.php" class="btn btn-primary btn-sm">Sign In</a>
      </div>
    <?php elseif (empty($orders)): ?>
      <div class="panel">
        <p class="muted-meta">You have not placed any orders yet.</p>
        <a href="<?= BASE_URL ?>/explore.php" class="btn btn-secondary btn-sm">Browse Marketplace</a>
      </div>
    <?php else: ?>
      <table class="data-table">
        <thead>
          <tr>
            <th>Order #</th>
            <th>Date</th>
            <th>Payment Mode</th>
            <th>Status</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($orders as $ord): ?>
            <tr>
              <td class="price-mono"><?= e($ord['order_number']) ?></td>
              <td><?= e($ord['created_at']) ?></td>
              <td><?= e($ord['gateway'] ?? $ord['payment_method']) ?></td>
              <td><?= e(ucfirst($ord['order_status'])) ?></td>
              <td class="price-mono"><?= formatPrice($ord['total_amount']) ?></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    <?php endif; ?>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

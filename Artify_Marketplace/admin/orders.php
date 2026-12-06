<?php
require_once __DIR__ . '/../includes/config.php';
$pageTitle = 'Customer Orders — Artify Admin';
$adminHeading = 'Customer Orders';
$pdo = getDB();
requireAdmin();

if ($_SERVER['REQUEST_METHOD'] === 'POST' && verifyCsrfToken($_POST['csrf_token'] ?? '')) {
    $orderId = (int) ($_POST['order_id'] ?? 0);
    $status = $_POST['order_status'] ?? 'confirmed';
    if (in_array($status, ['pending', 'confirmed', 'completed', 'cancelled'], true) && $orderId > 0) {
        $upd = $pdo->prepare('UPDATE orders SET order_status = ? WHERE id = ?');
        $upd->execute([$status, $orderId]);
        flashSet('success', 'Order status updated.');
    }
    header('Location: ' . BASE_URL . '/admin/orders.php');
    exit;
}

$orders = $pdo->query(
    'SELECT o.*, p.gateway, p.transaction_ref, p.payment_mode
     FROM orders o
     LEFT JOIN payments p ON p.order_id = o.id
     ORDER BY o.created_at DESC'
)->fetchAll();

require __DIR__ . '/../includes/admin_header.php';
?>

<table class="data-table">
  <thead>
    <tr>
      <th>Order #</th>
      <th>Customer</th>
      <th>Phone / Email</th>
      <th>Payment Mode</th>
      <th>Total</th>
      <th>Status</th>
      <th>Update</th>
    </tr>
  </thead>
  <tbody>
    <?php foreach ($orders as $o): ?>
      <tr>
        <td class="price-mono"><?= e($o['order_number']) ?></td>
        <td><strong><?= e($o['customer_name']) ?></strong></td>
        <td>
          <div><?= e($o['customer_email']) ?></div>
          <div class="muted-meta"><?= e($o['customer_phone']) ?></div>
        </td>
        <td>
          <div><?= e($o['gateway'] ?? $o['payment_method']) ?></div>
          <div class="muted-meta price-mono"><?= e($o['transaction_ref'] ?? '') ?></div>
        </td>
        <td class="price-mono"><?= formatPrice($o['total_amount']) ?></td>
        <td><?= e(ucfirst($o['order_status'])) ?></td>
        <td>
          <form method="POST" action="<?= BASE_URL ?>/admin/orders.php" style="display:flex; gap:6px;">
            <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
            <input type="hidden" name="order_id" value="<?= (int) $o['id'] ?>">
            <select name="order_status" class="form-control" style="padding:6px 8px;">
              <?php foreach (['pending', 'confirmed', 'completed', 'cancelled'] as $st): ?>
                <option value="<?= $st ?>" <?= $o['order_status'] === $st ? 'selected' : '' ?>><?= ucfirst($st) ?></option>
              <?php endforeach; ?>
            </select>
            <button type="submit" class="btn btn-secondary btn-sm">Save</button>
          </form>
        </td>
      </tr>
    <?php endforeach; ?>
  </tbody>
</table>

<?php require __DIR__ . '/../includes/admin_footer.php'; ?>

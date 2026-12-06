<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'Checkout — Artify';
$pdo = getDB();

if (isLoggedIn()) {
    $stmt = $pdo->prepare(
        'SELECT c.id AS cart_id, c.quantity, p.id AS product_id, p.name, p.price
         FROM cart c
         INNER JOIN products p ON p.id = c.product_id
         WHERE c.user_id = ?'
    );
    $stmt->execute([$_SESSION['user_id']]);
} else {
    $stmt = $pdo->prepare(
        'SELECT c.id AS cart_id, c.quantity, p.id AS product_id, p.name, p.price
         FROM cart c
         INNER JOIN products p ON p.id = c.product_id
         WHERE c.session_token = ?'
    );
    $stmt->execute([session_id()]);
}
$cartItems = $stmt->fetchAll();

if (empty($cartItems)) {
    flashSet('info', 'Add at least one design to your cart before checking out.');
    header('Location: ' . BASE_URL . '/explore.php');
    exit;
}

$total = 0.0;
foreach ($cartItems as $item) {
    $total += ((float) $item['price']) * ((int) $item['quantity']);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
        flashSet('error', 'Invalid security token.');
        header('Location: ' . BASE_URL . '/checkout.php');
        exit;
    }

    $customerName = trim($_POST['customer_name'] ?? '');
    $customerEmail = trim($_POST['customer_email'] ?? '');
    $customerPhone = trim($_POST['customer_phone'] ?? '');
    $billingNotes = trim($_POST['billing_notes'] ?? '');
    $paymentMethod = $_POST['payment_method'] === 'manual_invoice' ? 'manual_invoice' : 'jazzcash_sandbox';

    if ($customerName === '' || !filter_var($customerEmail, FILTER_VALIDATE_EMAIL) || $customerPhone === '') {
        flashSet('error', 'Please enter a valid name, email address, and phone number.');
    } else {
        $pdo->beginTransaction();
        try {
            $orderNumber = 'ART-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
            $userId = isLoggedIn() ? (int) $_SESSION['user_id'] : null;

            $ordStmt = $pdo->prepare(
                'INSERT INTO orders (order_number, user_id, customer_name, customer_email, customer_phone, billing_notes, total_amount, payment_method, order_status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $ordStmt->execute([
                $orderNumber,
                $userId,
                $customerName,
                $customerEmail,
                $customerPhone,
                $billingNotes,
                $total,
                $paymentMethod,
                'confirmed',
            ]);
            $orderId = (int) $pdo->lastInsertId();

            $itemStmt = $pdo->prepare(
                'INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)'
            );
            foreach ($cartItems as $item) {
                $itemStmt->execute([
                    $orderId,
                    $item['product_id'],
                    $item['name'],
                    $item['price'],
                    $item['quantity'],
                ]);
            }

            $txRef = ($paymentMethod === 'jazzcash_sandbox' ? 'JC-DEMO-' : 'INV-DEMO-') . strtoupper(bin2hex(random_bytes(4)));
            $payStmt = $pdo->prepare(
                'INSERT INTO payments (order_id, gateway, transaction_ref, amount, currency, payment_mode, payment_status)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $payStmt->execute([
                $orderId,
                $paymentMethod === 'jazzcash_sandbox' ? 'JazzCash Sandbox Demo' : 'Direct Studio Invoice Demo',
                $txRef,
                $total,
                'USD',
                'sandbox_demo',
                'simulated_paid',
            ]);

            if (isLoggedIn()) {
                $pdo->prepare('DELETE FROM cart WHERE user_id = ?')->execute([$_SESSION['user_id']]);
            } else {
                $pdo->prepare('DELETE FROM cart WHERE session_token = ?')->execute([session_id()]);
            }

            $pdo->commit();
            $_SESSION['last_order_number'] = $orderNumber;
            flashSet('success', 'Order ' . $orderNumber . ' placed successfully in Sandbox/Demo Mode.');
            header('Location: ' . BASE_URL . '/orders.php?confirmed=' . urlencode($orderNumber));
            exit;
        } catch (Throwable $e) {
            $pdo->rollBack();
            flashSet('error', 'Unable to place order right now. Please try again.');
        }
    }
}

require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container hero-grid" style="align-items:start;">
    <div class="panel">
      <div class="hero-kicker">Sandbox / Demo Checkout</div>
      <h1 class="section-title">Complete Your Order</h1>
      <div class="alert alert-info">
        <strong>Testing / Academic Demo Notice:</strong> Payment options below run in clearly labelled <strong>Sandbox Demo Mode</strong>. No real money is charged, and JazzCash PINs or passwords are never collected or stored.
      </div>

      <form method="POST" action="<?= BASE_URL ?>/checkout.php" class="form-grid">
        <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">

        <div class="form-group">
          <label for="customer_name">Full Name</label>
          <input type="text" id="customer_name" name="customer_name" class="form-control" value="<?= e($_SESSION['user_name'] ?? '') ?>" required>
        </div>
        <div class="form-group">
          <label for="customer_email">Email Address</label>
          <input type="email" id="customer_email" name="customer_email" class="form-control" value="<?= e($_SESSION['user_email'] ?? '') ?>" required>
        </div>
        <div class="form-group">
          <label for="customer_phone">Phone / WhatsApp Number</label>
          <input type="text" id="customer_phone" name="customer_phone" class="form-control" placeholder="e.g., 03467467950" required>
        </div>
        <div class="form-group">
          <label for="payment_method">Payment Method (Demo / Testing)</label>
          <select id="payment_method" name="payment_method" class="form-control">
            <option value="jazzcash_sandbox">JazzCash Sandbox Demo (Simulated Confirmation)</option>
            <option value="manual_invoice">Manual Studio Invoice (Pay via WhatsApp / Bank)</option>
          </select>
        </div>
        <div class="form-group">
          <label for="billing_notes">Project Notes (Optional)</label>
          <textarea id="billing_notes" name="billing_notes" rows="3" class="form-control" placeholder="Any delivery notes or brand customization preferences..."></textarea>
        </div>

        <button type="submit" class="btn btn-primary">Confirm Demo Order (<?= formatPrice($total) ?>)</button>
      </form>
    </div>

    <div class="panel">
      <h2>Order Summary</h2>
      <div style="display:grid; gap:12px; margin-top:16px;">
        <?php foreach ($cartItems as $item): ?>
          <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:10px;">
            <div>
              <div style="font-weight:600;"><?= e($item['name']) ?></div>
              <div class="muted-meta">Qty: <?= (int) $item['quantity'] ?></div>
            </div>
            <div class="price-mono"><?= formatPrice((float) $item['price'] * (int) $item['quantity']) ?></div>
          </div>
        <?php endforeach; ?>
        <div style="display:flex; justify-content:space-between; padding-top:8px; font-weight:700; font-size:1.15rem;">
          <span>Total</span>
          <span class="price-mono"><?= formatPrice($total) ?></span>
        </div>
      </div>
    </div>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

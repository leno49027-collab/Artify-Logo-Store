<?php
require_once __DIR__ . '/../includes/config.php';
$pageTitle = 'Admin Dashboard — Artify';
$adminHeading = 'Dashboard & Product Catalog';
$pdo = getDB();

$totalProducts = (int) $pdo->query('SELECT COUNT(*) FROM products')->fetchColumn();
$totalUsers = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'customer'")->fetchColumn();
$totalOrders = (int) $pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn();
$totalMessages = (int) $pdo->query('SELECT COUNT(*) FROM messages')->fetchColumn();

$products = $pdo->query(
    'SELECT p.*, c.name AS category_name
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     ORDER BY p.created_at DESC'
)->fetchAll();

require __DIR__ . '/../includes/admin_header.php';
?>

<div class="stats-grid">
  <div class="stat-box">
    <div class="stat-label">Published Products</div>
    <div class="stat-value"><?= $totalProducts ?></div>
  </div>
  <div class="stat-box">
    <div class="stat-label">Registered Customers</div>
    <div class="stat-value"><?= $totalUsers ?></div>
  </div>
  <div class="stat-box">
    <div class="stat-label">Customer Orders</div>
    <div class="stat-value"><?= $totalOrders ?></div>
  </div>
  <div class="stat-box">
    <div class="stat-label">Contact Messages</div>
    <div class="stat-value"><?= $totalMessages ?></div>
  </div>
</div>

<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;">
  <h2>All Uploaded Products</h2>
  <a href="<?= BASE_URL ?>/admin/add-product.php" class="btn btn-primary btn-sm">+ Add New Product</a>
</div>

<table class="data-table">
  <thead>
    <tr>
      <th>Preview</th>
      <th>Product Name</th>
      <th>Category</th>
      <th>Price</th>
      <th>Featured</th>
      <th>Actions</th>
    </tr>
  </thead>
  <tbody>
    <?php foreach ($products as $p): ?>
      <tr>
        <td>
          <img src="<?= BASE_URL . '/' . e($p['image_path']) ?>" alt="<?= e($p['name']) ?>" style="width:68px; height:50px; object-fit:cover; border-radius:6px; border:1px solid var(--border);">
        </td>
        <td><strong><?= e($p['name']) ?></strong></td>
        <td><?= e($p['category_name']) ?></td>
        <td class="price-mono"><?= formatPrice($p['price']) ?></td>
        <td><?= $p['is_featured'] ? 'Yes' : 'No' ?></td>
        <td>
          <div style="display:flex; gap:8px;">
            <a href="<?= BASE_URL ?>/admin/edit-product.php?id=<?= (int) $p['id'] ?>" class="btn btn-secondary btn-sm">Edit</a>
            <form method="POST" action="<?= BASE_URL ?>/admin/delete-product.php" onsubmit="return confirm('Delete this product permanently?');">
              <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
              <input type="hidden" name="product_id" value="<?= (int) $p['id'] ?>">
              <button type="submit" class="btn btn-danger btn-sm">Delete</button>
            </form>
          </div>
        </td>
      </tr>
    <?php endforeach; ?>
  </tbody>
</table>

<?php require __DIR__ . '/../includes/admin_footer.php'; ?>

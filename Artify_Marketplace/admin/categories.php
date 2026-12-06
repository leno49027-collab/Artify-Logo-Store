<?php
require_once __DIR__ . '/../includes/config.php';
$pageTitle = 'Manage Categories — Artify Admin';
$adminHeading = 'Manage Categories';
$pdo = getDB();
requireAdmin();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
        flashSet('error', 'Invalid security token.');
        header('Location: ' . BASE_URL . '/admin/categories.php');
        exit;
    }

    $action = $_POST['action'] ?? '';
    if ($action === 'add') {
        $name = trim($_POST['name'] ?? '');
        $desc = trim($_POST['description'] ?? '');
        $slug = strtolower(trim(preg_replace('/[^a-zA-Z0-9]+/', '-', $name), '-'));
        if ($name === '' || $slug === '') {
            flashSet('error', 'Category name is required.');
        } else {
            $stmt = $pdo->prepare('INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)');
            $stmt->execute([$name, $slug, $desc]);
            flashSet('success', 'Category added.');
        }
    } elseif ($action === 'delete') {
        $catId = (int) ($_POST['category_id'] ?? 0);
        try {
            $del = $pdo->prepare('DELETE FROM categories WHERE id = ?');
            $del->execute([$catId]);
            flashSet('success', 'Category deleted.');
        } catch (Throwable $e) {
            flashSet('error', 'Cannot delete a category that still has products assigned.');
        }
    }
    header('Location: ' . BASE_URL . '/admin/categories.php');
    exit;
}

$categories = $pdo->query(
    'SELECT c.*, COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.id ASC'
)->fetchAll();

require __DIR__ . '/../includes/admin_header.php';
?>

<div class="hero-grid" style="align-items:start;">
  <div class="panel">
    <h2>Add Category</h2>
    <form method="POST" action="<?= BASE_URL ?>/admin/categories.php" class="form-grid" style="margin-top:16px;">
      <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
      <input type="hidden" name="action" value="add">
      <div class="form-group">
        <label for="catName">Category Name</label>
        <input type="text" id="catName" name="name" class="form-control" required>
      </div>
      <div class="form-group">
        <label for="catDesc">Short Description</label>
        <textarea id="catDesc" name="description" rows="3" class="form-control"></textarea>
      </div>
      <button type="submit" class="btn btn-primary">Add Category</button>
    </form>
  </div>

  <div>
    <table class="data-table">
      <thead>
        <tr>
          <th>Category</th>
          <th>Slug</th>
          <th>Products</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($categories as $cat): ?>
          <tr>
            <td><strong><?= e($cat['name']) ?></strong></td>
            <td class="price-mono"><?= e($cat['slug']) ?></td>
            <td class="price-mono"><?= (int) $cat['product_count'] ?></td>
            <td>
              <?php if ((int) $cat['product_count'] === 0): ?>
                <form method="POST" action="<?= BASE_URL ?>/admin/categories.php">
                  <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
                  <input type="hidden" name="action" value="delete">
                  <input type="hidden" name="category_id" value="<?= (int) $cat['id'] ?>">
                  <button type="submit" class="btn btn-danger btn-sm">Delete</button>
                </form>
              <?php else: ?>
                <span class="muted-meta">In use</span>
              <?php endif; ?>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>

<?php require __DIR__ . '/../includes/admin_footer.php'; ?>

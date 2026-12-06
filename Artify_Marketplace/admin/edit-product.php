<?php
require_once __DIR__ . '/../includes/config.php';
$pageTitle = 'Edit Product — Artify Admin';
$adminHeading = 'Edit Product';
$pdo = getDB();
requireAdmin();

$id = (int) ($_GET['id'] ?? $_POST['id'] ?? 0);
$stmt = $pdo->prepare('SELECT * FROM products WHERE id = ?');
$stmt->execute([$id]);
$product = $stmt->fetch();

if (!$product) {
    flashSet('error', 'Product not found.');
    header('Location: ' . BASE_URL . '/admin/dashboard.php');
    exit;
}

$categories = $pdo->query('SELECT * FROM categories ORDER BY id ASC')->fetchAll();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
        flashSet('error', 'Invalid security token.');
        header('Location: ' . BASE_URL . '/admin/edit-product.php?id=' . $id);
        exit;
    }

    $name = trim($_POST['name'] ?? '');
    $description = trim($_POST['description'] ?? '');
    $categoryId = (int) ($_POST['category_id'] ?? 0);
    $price = (float) ($_POST['price'] ?? 0);
    $fileFormat = trim($_POST['file_format'] ?? 'PNG, SVG, AI, PDF');
    $isFeatured = isset($_POST['is_featured']) ? 1 : 0;
    $imagePath = $product['image_path'];

    if (!empty($_FILES['product_image']['name'])) {
        $uploadRes = validateAndStoreImageUpload($_FILES['product_image'], __DIR__ . '/../uploads');
        if (!$uploadRes['ok']) {
            flashSet('error', $uploadRes['error']);
            header('Location: ' . BASE_URL . '/admin/edit-product.php?id=' . $id);
            exit;
        }
        $imagePath = $uploadRes['path'];
    }

    if ($name === '' || $description === '' || $categoryId <= 0 || $price < 0) {
        flashSet('error', 'Please fill in all required product fields.');
    } else {
        $upd = $pdo->prepare(
            'UPDATE products
             SET category_id = ?, name = ?, description = ?, price = ?, image_path = ?, file_format = ?, is_featured = ?
             WHERE id = ?'
        );
        $upd->execute([$categoryId, $name, $description, $price, $imagePath, $fileFormat, $isFeatured, $id]);

        flashSet('success', 'Product updated successfully.');
        header('Location: ' . BASE_URL . '/admin/dashboard.php');
        exit;
    }
}

require __DIR__ . '/../includes/admin_header.php';
?>

<div class="panel" style="max-width:780px;">
  <form method="POST" action="<?= BASE_URL ?>/admin/edit-product.php?id=<?= (int) $product['id'] ?>" enctype="multipart/form-data" class="form-grid">
    <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
    <input type="hidden" name="id" value="<?= (int) $product['id'] ?>">

    <div class="form-group">
      <label>Current Image</label>
      <img id="productImagePreview" src="<?= BASE_URL . '/' . e($product['image_path']) ?>" alt="<?= e($product['name']) ?>" style="max-width:260px; border-radius:8px; border:1px solid var(--border);">
    </div>

    <div class="form-group">
      <label for="productImageInput">Replace Product Image (Optional)</label>
      <input type="file" id="productImageInput" name="product_image" accept="image/*" class="form-control">
    </div>

    <div class="form-group">
      <label for="productNameInput">Product Name</label>
      <input type="text" id="productNameInput" name="name" class="form-control" value="<?= e($product['name']) ?>" required>
    </div>

    <div class="form-group">
      <label for="productCategoryInput">Product Category</label>
      <select id="productCategoryInput" name="category_id" class="form-control" required>
        <?php foreach ($categories as $cat): ?>
          <option value="<?= (int) $cat['id'] ?>" <?= (int) $cat['id'] === (int) $product['category_id'] ? 'selected' : '' ?>>
            <?= e($cat['name']) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
      <div class="form-group">
        <label for="price">Product Price (USD)</label>
        <input type="number" id="price" name="price" step="0.01" min="0" class="form-control" value="<?= e((string) $product['price']) ?>" required>
      </div>
      <div class="form-group">
        <label for="file_format">Included File Formats</label>
        <input type="text" id="file_format" name="file_format" class="form-control" value="<?= e($product['file_format']) ?>">
      </div>
    </div>

    <div class="form-group">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <label for="productDescInput">Product Description</label>
        <div style="display:flex; align-items:center; gap:10px;">
          <label style="font-size:0.8rem; font-weight:400; display:flex; align-items:center; gap:4px;">
            <input type="checkbox" id="aiDemoToggle"> Demo Mode
          </label>
          <button type="button" id="aiWriteDescBtn" class="btn btn-secondary btn-sm">Suggest Description with AI</button>
        </div>
      </div>
      <textarea id="productDescInput" name="description" rows="5" class="form-control" required><?= e($product['description']) ?></textarea>
      <small id="aiDescStatus" class="muted-meta" style="display:none;"></small>
    </div>

    <label style="display:flex; align-items:center; gap:8px; font-size:0.92rem;">
      <input type="checkbox" name="is_featured" value="1" <?= $product['is_featured'] ? 'checked' : '' ?>> Feature on Homepage
    </label>

    <div style="display:flex; gap:12px;">
      <button type="submit" class="btn btn-primary">Save Changes</button>
      <a href="<?= BASE_URL ?>/admin/dashboard.php" class="btn btn-secondary">Back to Dashboard</a>
    </div>
  </form>
</div>

<?php require __DIR__ . '/../includes/admin_footer.php'; ?>

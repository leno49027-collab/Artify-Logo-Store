<?php
require_once __DIR__ . '/../includes/config.php';
$pageTitle = 'Add New Product — Artify Admin';
$adminHeading = 'Add New Digital Product';
$pdo = getDB();
requireAdmin();

$categories = $pdo->query('SELECT * FROM categories ORDER BY id ASC')->fetchAll();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
        flashSet('error', 'Invalid security token.');
        header('Location: ' . BASE_URL . '/admin/add-product.php');
        exit;
    }

    $name = trim($_POST['name'] ?? '');
    $description = trim($_POST['description'] ?? '');
    $categoryId = (int) ($_POST['category_id'] ?? 0);
    $price = (float) ($_POST['price'] ?? 0);
    $fileFormat = trim($_POST['file_format'] ?? 'PNG, SVG, AI, PDF');
    $isFeatured = isset($_POST['is_featured']) ? 1 : 0;

    if ($name === '' || $description === '' || $categoryId <= 0 || $price < 0) {
        flashSet('error', 'Please enter product name, description, category, and a valid price.');
    } else {
        $uploadRes = validateAndStoreImageUpload($_FILES['product_image'] ?? [], __DIR__ . '/../uploads');
        if (!$uploadRes['ok']) {
            flashSet('error', $uploadRes['error']);
        } else {
            $stmt = $pdo->prepare(
                'INSERT INTO products (category_id, admin_id, name, description, price, image_path, file_format, is_featured)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $categoryId,
                $_SESSION['user_id'],
                $name,
                $description,
                $price,
                $uploadRes['path'],
                $fileFormat !== '' ? $fileFormat : 'PNG, SVG, AI, PDF',
                $isFeatured,
            ]);

            flashSet('success', 'Product "' . $name . '" published to the marketplace.');
            header('Location: ' . BASE_URL . '/admin/dashboard.php');
            exit;
        }
    }
}

require __DIR__ . '/../includes/admin_header.php';
?>

<div class="panel" style="max-width:780px;">
  <p class="muted-meta" style="margin-bottom:18px;">
    Upload your artwork or logo directly from your computer, enter your own title, description, and price, and publish when ready.
  </p>

  <form method="POST" action="<?= BASE_URL ?>/admin/add-product.php" enctype="multipart/form-data" class="form-grid">
    <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">

    <div class="form-group">
      <label for="productImageInput">Product Image Upload (JPG, PNG, WEBP, GIF — max 5 MB)</label>
      <input type="file" id="productImageInput" name="product_image" accept="image/*" class="form-control" required>
      <img id="productImagePreview" src="#" alt="Preview" style="display:none; max-width:260px; margin-top:10px; border-radius:8px; border:1px solid var(--border);">
    </div>

    <div class="form-group">
      <label for="productNameInput">Product Name</label>
      <input type="text" id="productNameInput" name="name" class="form-control" placeholder="e.g., Minimalist Coffee Roastery Logo" required>
    </div>

    <div class="form-group">
      <label for="productCategoryInput">Product Category</label>
      <select id="productCategoryInput" name="category_id" class="form-control" required>
        <?php foreach ($categories as $cat): ?>
          <option value="<?= (int) $cat['id'] ?>"><?= e($cat['name']) ?></option>
        <?php endforeach; ?>
      </select>
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
      <div class="form-group">
        <label for="price">Product Price (USD)</label>
        <input type="number" id="price" name="price" step="0.01" min="0" class="form-control" placeholder="25.00" required>
      </div>
      <div class="form-group">
        <label for="file_format">Included File Formats</label>
        <input type="text" id="file_format" name="file_format" class="form-control" value="SVG, AI, EPS, PNG">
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
      <textarea id="productDescInput" name="description" rows="5" class="form-control" placeholder="Write your description manually, or click 'Suggest Description with AI' to generate an editable draft..." required></textarea>
      <small id="aiDescStatus" class="muted-meta" style="display:none;"></small>
    </div>

    <label style="display:flex; align-items:center; gap:8px; font-size:0.92rem;">
      <input type="checkbox" name="is_featured" value="1"> Feature on Homepage
    </label>

    <div style="display:flex; gap:12px;">
      <button type="submit" class="btn btn-primary">Publish Product</button>
      <a href="<?= BASE_URL ?>/admin/dashboard.php" class="btn btn-secondary">Cancel</a>
    </div>
  </form>
</div>

<?php require __DIR__ . '/../includes/admin_footer.php'; ?>

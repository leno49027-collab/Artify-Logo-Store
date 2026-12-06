<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'Explore Designs — Artify';
$pdo = getDB();

$q = trim($_GET['q'] ?? '');
$categorySlug = trim($_GET['category'] ?? '');

$categories = $pdo->query('SELECT * FROM categories ORDER BY id ASC')->fetchAll();

$sql = 'SELECT p.*, c.name AS category_name, c.slug AS category_slug
        FROM products p
        INNER JOIN categories c ON c.id = p.category_id
        WHERE 1=1';
$params = [];

if ($categorySlug !== '') {
    $sql .= ' AND c.slug = ?';
    $params[] = $categorySlug;
}

if ($q !== '') {
    $sql .= ' AND (p.name LIKE ? OR p.description LIKE ? OR c.name LIKE ?)';
    $like = '%' . $q . '%';
    $params[] = $like;
    $params[] = $like;
    $params[] = $like;
}

$sql .= ' ORDER BY p.created_at DESC';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$products = $stmt->fetchAll();

require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title">Explore Designs</h1>
        <p class="section-sub">Search by product name, description, or filter by category.</p>
      </div>
      <span class="muted-meta"><?= count($products) ?> design(s) available</span>
    </div>

    <form action="<?= BASE_URL ?>/explore.php" method="GET" class="search-bar" style="max-width:640px;">
      <?php if ($categorySlug !== ''): ?>
        <input type="hidden" name="category" value="<?= e($categorySlug) ?>">
      <?php endif; ?>
      <input type="text" name="q" value="<?= e($q) ?>" placeholder="Search by title, style, or category...">
      <button type="submit" class="btn btn-primary">Search</button>
      <?php if ($q !== '' || $categorySlug !== ''): ?>
        <a href="<?= BASE_URL ?>/explore.php" class="btn btn-secondary">Reset</a>
      <?php endif; ?>
    </form>

    <div class="filter-tabs">
      <a href="<?= BASE_URL ?>/explore.php<?= $q !== '' ? '?q=' . urlencode($q) : '' ?>" class="filter-tab <?= $categorySlug === '' ? 'active' : '' ?>">All Categories</a>
      <?php foreach ($categories as $cat): ?>
        <a href="<?= BASE_URL ?>/explore.php?category=<?= urlencode($cat['slug']) ?><?= $q !== '' ? '&q=' . urlencode($q) : '' ?>" class="filter-tab <?= $categorySlug === $cat['slug'] ? 'active' : '' ?>">
          <?= e($cat['name']) ?>
        </a>
      <?php endforeach; ?>
    </div>

    <?php if (empty($products)): ?>
      <div class="panel">
        <h3>No matching designs found</h3>
        <p class="muted-meta">Try clearing your search filter or exploring all seven design categories.</p>
        <a href="<?= BASE_URL ?>/explore.php" class="btn btn-primary btn-sm">View All Products</a>
      </div>
    <?php else: ?>
      <div class="product-grid">
        <?php foreach ($products as $item): ?>
          <article class="product-card">
            <div class="product-thumb">
              <img src="<?= BASE_URL . '/' . e($item['image_path']) ?>" alt="<?= e($item['name']) ?>">
            </div>
            <div class="product-body">
              <div class="product-meta"><?= e($item['category_name']) ?> &middot; <?= e($item['file_format']) ?></div>
              <h3 class="product-title"><?= e($item['name']) ?></h3>
              <p class="muted-meta" style="margin:0 0 12px 0;"><?= e(mb_strimwidth($item['description'], 0, 96, '...')) ?></p>
              <div class="product-footer">
                <span class="price-mono"><?= formatPrice($item['price']) ?></span>
                <div style="display:flex; gap:8px;">
                  <button type="button" class="btn btn-secondary btn-sm js-add-to-cart" data-product-id="<?= (int) $item['id'] ?>">Add to Cart</button>
                  <a href="<?= BASE_URL ?>/product.php?id=<?= (int) $item['id'] ?>" class="btn btn-primary btn-sm">View Details</a>
                </div>
              </div>
            </div>
          </article>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

<?php
require_once __DIR__ . '/includes/config.php';
$pdo = getDB();

$id = (int) ($_GET['id'] ?? 0);
$stmt = $pdo->prepare(
    'SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     WHERE p.id = ?'
);
$stmt->execute([$id]);
$product = $stmt->fetch();

if (!$product) {
    flashSet('error', 'The requested design could not be found.');
    header('Location: ' . BASE_URL . '/explore.php');
    exit;
}

$pageTitle = $product['name'] . ' — Artify';

$relStmt = $pdo->prepare(
    'SELECT p.*, c.name AS category_name
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     WHERE p.category_id = ? AND p.id != ?
     ORDER BY p.created_at DESC
     LIMIT 3'
);
$relStmt->execute([$product['category_id'], $product['id']]);
$related = $relStmt->fetchAll();

require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container">
    <p class="muted-meta" style="margin-bottom:20px;">
      <a href="<?= BASE_URL ?>/explore.php">Explore</a> &middot;
      <a href="<?= BASE_URL ?>/explore.php?category=<?= urlencode($product['category_slug']) ?>"><?= e($product['category_name']) ?></a> &middot;
      <?= e($product['name']) ?>
    </p>

    <div class="hero-grid" style="align-items:start;">
      <div class="hero-image-frame" style="aspect-ratio:4/3;">
        <img src="<?= BASE_URL . '/' . e($product['image_path']) ?>" alt="<?= e($product['name']) ?>">
      </div>

      <div class="panel">
        <div class="hero-kicker"><?= e($product['category_name']) ?></div>
        <h1 class="section-title" style="margin-bottom:10px;"><?= e($product['name']) ?></h1>
        <div class="price-mono" style="font-size:1.75rem; margin-bottom:18px;"><?= formatPrice($product['price']) ?></div>
        <p style="color:var(--text-muted); margin-bottom:20px;"><?= nl2br(e($product['description'])) ?></p>

        <div style="border-top:1px solid var(--border); border-bottom:1px solid var(--border); padding:14px 0; margin-bottom:22px; font-size:0.9rem;">
          <div><strong>Deliverable Formats:</strong> <?= e($product['file_format']) ?></div>
          <div style="margin-top:6px;"><strong>License:</strong> Commercial &amp; Personal Use</div>
        </div>

        <div style="display:flex; gap:12px; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary js-add-to-cart" data-product-id="<?= (int) $product['id'] ?>">Add to Cart</button>
          <a href="<?= BASE_URL ?>/cart.php" class="btn btn-secondary">Go to Cart</a>
        </div>
      </div>
    </div>

    <?php if (!empty($related)): ?>
      <div style="margin-top:56px;">
        <h2 class="section-title" style="margin-bottom:20px;">Recommended in <?= e($product['category_name']) ?></h2>
        <div class="product-grid">
          <?php foreach ($related as $item): ?>
            <article class="product-card">
              <div class="product-thumb">
                <img src="<?= BASE_URL . '/' . e($item['image_path']) ?>" alt="<?= e($item['name']) ?>">
              </div>
              <div class="product-body">
                <div class="product-meta"><?= e($item['category_name']) ?></div>
                <h3 class="product-title"><?= e($item['name']) ?></h3>
                <div class="product-footer">
                  <span class="price-mono"><?= formatPrice($item['price']) ?></span>
                  <a href="<?= BASE_URL ?>/product.php?id=<?= (int) $item['id'] ?>" class="btn btn-secondary btn-sm">View Details</a>
                </div>
              </div>
            </article>
          <?php endforeach; ?>
        </div>
      </div>
    <?php endif; ?>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

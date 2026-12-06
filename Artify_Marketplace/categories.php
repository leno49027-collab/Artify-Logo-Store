<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'Categories — Artify';
$pdo = getDB();

$categories = $pdo->query(
    'SELECT c.*, COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.id ASC'
)->fetchAll();

require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title">Design Categories</h1>
        <p class="section-sub">Select a creative discipline to browse matching marketplace assets.</p>
      </div>
    </div>

    <div class="product-grid">
      <?php foreach ($categories as $cat): ?>
        <article class="panel" style="display:flex; flex-direction:column; gap:12px;">
          <div class="muted-meta"><?= (int) $cat['product_count'] ?> item(s)</div>
          <h3><?= e($cat['name']) ?></h3>
          <p class="muted-meta" style="margin:0; flex:1;"><?= e($cat['description']) ?></p>
          <a href="<?= BASE_URL ?>/explore.php?category=<?= urlencode($cat['slug']) ?>" class="btn btn-secondary btn-sm" style="align-self:flex-start;">
            Browse <?= e($cat['name']) ?>
          </a>
        </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

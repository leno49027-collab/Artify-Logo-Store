<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'Artify — Digital Art and Logo Marketplace';
$pdo = getDB();

$featuredProducts = $pdo->query(
    'SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     WHERE p.is_featured = 1
     ORDER BY p.created_at DESC
     LIMIT 3'
)->fetchAll();

$latestProducts = $pdo->query(
    'SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     ORDER BY p.created_at DESC
     LIMIT 6'
)->fetchAll();

$categories = $pdo->query(
    'SELECT c.*, COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.id ASC'
)->fetchAll();

require __DIR__ . '/includes/header.php';
?>

<section class="hero-section">
  <div class="container hero-grid">
    <div>
      <div class="hero-kicker">Curated Digital Design Marketplace</div>
      <h1 class="hero-title">Original logos, artwork, and brand kits ready for launch.</h1>
      <p class="hero-desc">
        Browse studio-crafted logos, botanical digital art, social media templates, and full business identity suites curated on Artify.
      </p>

      <form action="<?= BASE_URL ?>/explore.php" method="GET" class="search-bar">
        <input type="text" name="q" placeholder="Search logos, posters, templates, or styles...">
        <button type="submit" class="btn btn-primary">Search</button>
      </form>

      <div style="display:flex; gap:12px; flex-wrap:wrap;">
        <a href="<?= BASE_URL ?>/explore.php" class="btn btn-primary">Explore Designs</a>
        <a href="<?= BASE_URL ?>/ai-assistant.php" class="btn btn-secondary">Open AI Design Studio</a>
      </div>
    </div>

    <div class="hero-image-frame">
      <img src="<?= BASE_URL ?>/uploads/artify_hero_showcase.jpg" alt="Artify Digital Art and Logo Studio Showcase">
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h2 class="section-title">Featured Designs</h2>
        <p class="section-sub">Hand-picked releases curated and published by the Artify studio.</p>
      </div>
      <a href="<?= BASE_URL ?>/explore.php" class="btn btn-secondary btn-sm">View All</a>
    </div>

    <div class="product-grid">
      <?php foreach ($featuredProducts as $item): ?>
        <article class="product-card">
          <div class="product-thumb">
            <img src="<?= BASE_URL . '/' . e($item['image_path']) ?>" alt="<?= e($item['name']) ?>">
          </div>
          <div class="product-body">
            <div class="product-meta"><?= e($item['category_name']) ?> &middot; <?= e($item['file_format']) ?></div>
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
</section>

<section class="section section-muted">
  <div class="container">
    <div class="section-header">
      <div>
        <h2 class="section-title">Popular Categories</h2>
        <p class="section-sub">Explore seven core creative disciplines across the catalog.</p>
      </div>
      <a href="<?= BASE_URL ?>/categories.php" class="btn btn-secondary btn-sm">All Categories</a>
    </div>

    <div class="filter-tabs">
      <?php foreach ($categories as $cat): ?>
        <a href="<?= BASE_URL ?>/explore.php?category=<?= urlencode($cat['slug']) ?>" class="filter-tab">
          <?= e($cat['name']) ?> (<?= (int) $cat['product_count'] ?>)
        </a>
      <?php endforeach; ?>
    </div>

    <div class="section-header" style="margin-top:32px;">
      <div>
        <h2 class="section-title">Latest Designs</h2>
        <p class="section-sub">Newest additions uploaded directly from the Admin studio.</p>
      </div>
    </div>

    <div class="product-grid">
      <?php foreach ($latestProducts as $item): ?>
        <article class="product-card">
          <div class="product-thumb">
            <img src="<?= BASE_URL . '/' . e($item['image_path']) ?>" alt="<?= e($item['name']) ?>">
          </div>
          <div class="product-body">
            <div class="product-meta"><?= e($item['category_name']) ?></div>
            <h3 class="product-title"><?= e($item['name']) ?></h3>
            <div class="product-footer">
              <span class="price-mono"><?= formatPrice($item['price']) ?></span>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn btn-secondary btn-sm js-add-to-cart" data-product-id="<?= (int) $item['id'] ?>">Add to Cart</button>
                <a href="<?= BASE_URL ?>/product.php?id=<?= (int) $item['id'] ?>" class="btn btn-primary btn-sm">Details</a>
              </div>
            </div>
          </div>
        </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<section class="section">
  <div class="container hero-grid">
    <div class="panel">
      <div class="hero-kicker">AI Design Assistant</div>
      <h2 class="section-title">Brainstorm concepts, color palettes, and tailored matches.</h2>
      <p class="section-sub" style="margin-bottom:20px;">
        Use the Artify AI Studio to explore logo concepts, HEX color palettes, creative briefs, and catalog recommendations tailored to your project.
      </p>
      <a href="<?= BASE_URL ?>/ai-assistant.php" class="btn btn-primary">Launch AI Design Studio</a>
    </div>

    <div class="panel">
      <div class="hero-kicker">About Artify</div>
      <h2 class="section-title">Built for independent creators and growing brands.</h2>
      <p class="section-sub" style="margin-bottom:20px;">
        Every design on Artify is curated, priced, and published directly by our studio administrator to ensure authentic craftsmanship and reliable licensing.
      </p>
      <div style="display:flex; gap:12px;">
        <a href="<?= BASE_URL ?>/about.php" class="btn btn-secondary">Read Our Story</a>
        <a href="<?= BASE_URL ?>/contact.php" class="btn btn-secondary">Contact Us</a>
      </div>
    </div>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

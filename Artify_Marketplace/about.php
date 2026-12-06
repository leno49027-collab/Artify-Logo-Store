<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'About Us — Artify';
require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container">
    <div class="hero-grid">
      <div>
        <div class="hero-kicker">About Artify</div>
        <h1 class="hero-title">A student-friendly digital art and branding marketplace.</h1>
        <p class="hero-desc">
          Artify connects businesses, founders, and creators with original logos, digital paintings, illustrations, templates, and complete business identity kits.
        </p>
        <p style="color:var(--text-muted);">
          Unlike automated asset dumps, every artwork published on Artify is personally reviewed, titled, priced, and uploaded by the marketplace administrator. Built-in AI tools assist visitors with brainstorming concepts and palettes without ever replacing human creative control.
        </p>
      </div>

      <div class="panel">
        <h3>What You Will Find</h3>
        <ul style="color:var(--text-muted); display:grid; gap:10px; padding-left:18px;">
          <li>Logo Designs &amp; Monograms</li>
          <li>Original Digital Art &amp; Botanical Prints</li>
          <li>Editorial &amp; Vector Illustrations</li>
          <li>Social Media Design Suites &amp; Templates</li>
          <li>Business Branding &amp; Stationery Kits</li>
          <li>Exhibition Posters &amp; Creative Graphics</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

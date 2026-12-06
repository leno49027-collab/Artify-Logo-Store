</main>

<footer class="site-footer">
  <div class="container footer-grid">
    <div>
      <div class="brand-wordmark">Artify</div>
      <p class="footer-copy">
        Curated digital art, custom logos, illustrations, brand kits, and graphic templates crafted for students, creators, and studios.
      </p>
    </div>

    <div>
      <h4>Marketplace</h4>
      <ul>
        <li><a href="<?= BASE_URL ?>/explore.php">Explore Designs</a></li>
        <li><a href="<?= BASE_URL ?>/categories.php">Browse Categories</a></li>
        <li><a href="<?= BASE_URL ?>/ai-assistant.php">AI Design Studio</a></li>
        <li><a href="<?= BASE_URL ?>/cart.php">Shopping Cart</a></li>
      </ul>
    </div>

    <div>
      <h4>Company &amp; Admin</h4>
      <ul>
        <li><a href="<?= BASE_URL ?>/about.php">About Us</a></li>
        <li><a href="<?= BASE_URL ?>/contact.php">Contact Us</a></li>
        <li><a href="<?= BASE_URL ?>/orders.php">Order History</a></li>
        <li><a href="<?= BASE_URL ?>/admin/login.php">Admin Portal</a></li>
      </ul>
    </div>

    <div>
      <h4>Direct Contact</h4>
      <ul>
        <li>Aleena Zainab</li>
        <li>Phone: <a href="tel:03467467950">03467467950</a></li>
        <li><a href="https://wa.me/923467467950" target="_blank" rel="noopener noreferrer">WhatsApp Chat</a></li>
      </ul>
    </div>
  </div>

  <div class="container footer-bottom">
    <span>&copy; <?= date('Y') ?> Artify — Digital Art &amp; Logo Marketplace.</span>
    <span><a href="<?= BASE_URL ?>/login.php">Customer Login</a> &middot; <a href="<?= BASE_URL ?>/register.php">Register</a></span>
  </div>
</footer>

<script>
  window.ARTIFY_BASE_URL = <?= json_encode(BASE_URL) ?>;
  window.ARTIFY_CSRF = <?= json_encode(csrfToken()) ?>;
</script>
<script src="<?= BASE_URL ?>/assets/js/main.js"></script>
</body>
</html>

<?php
$pdo = getDB();
$cartCount = getCartCount($pdo);
$flash = flashGet();
$currentPage = basename($_SERVER['PHP_SELF'] ?? 'index.php');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= e($pageTitle ?? 'Artify — Digital Art and Logo Marketplace') ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="<?= BASE_URL ?>/assets/css/style.css">
  <script src="https://code.jquery.com/jquery-3.7.1.min.js" integrity="sha256-/JqT3SQfawRcv/BIHPThkBvs0OEvtFFmqPF/lYI/Cxo=" crossorigin="anonymous"></script>
</head>
<body>
<header class="site-header">
  <div class="container header-inner">
    <a href="<?= BASE_URL ?>/index.php" class="brand-wordmark">Artify</a>

    <nav class="main-nav" aria-label="Primary Navigation">
      <a href="<?= BASE_URL ?>/explore.php" class="<?= $currentPage === 'explore.php' ? 'active' : '' ?>">Explore</a>
      <a href="<?= BASE_URL ?>/categories.php" class="<?= $currentPage === 'categories.php' ? 'active' : '' ?>">Categories</a>
      <a href="<?= BASE_URL ?>/ai-assistant.php" class="<?= $currentPage === 'ai-assistant.php' ? 'active' : '' ?>">AI Studio</a>
      <a href="<?= BASE_URL ?>/contact.php" class="<?= $currentPage === 'contact.php' ? 'active' : '' ?>">Contact</a>
      <a href="<?= BASE_URL ?>/cart.php" class="<?= $currentPage === 'cart.php' ? 'active' : '' ?>">
        Cart (<span id="nav-cart-count"><?= $cartCount ?></span>)
      </a>
    </nav>

    <div class="header-actions">
      <?php if (isLoggedIn()): ?>
        <a href="<?= isAdmin() ? BASE_URL . '/admin/dashboard.php' : BASE_URL . '/orders.php' ?>" class="btn btn-primary btn-sm">
          <?= isAdmin() ? 'Admin Panel' : 'My Orders' ?>
        </a>
      <?php else: ?>
        <a href="<?= BASE_URL ?>/login.php" class="btn btn-primary btn-sm">Sign In</a>
      <?php endif; ?>
      <button type="button" class="mobile-menu-btn" id="mobileMenuToggle" aria-label="Toggle Menu">&#9776;</button>
    </div>
  </div>
  <div class="mobile-nav" id="mobileNav">
    <a href="<?= BASE_URL ?>/explore.php">Explore Designs</a>
    <a href="<?= BASE_URL ?>/categories.php">Categories</a>
    <a href="<?= BASE_URL ?>/ai-assistant.php">AI Design Studio</a>
    <a href="<?= BASE_URL ?>/about.php">About Us</a>
    <a href="<?= BASE_URL ?>/contact.php">Contact Us</a>
    <a href="<?= BASE_URL ?>/cart.php">Shopping Cart (<?= $cartCount ?>)</a>
    <?php if (isLoggedIn()): ?>
      <a href="<?= BASE_URL ?>/orders.php">My Orders</a>
      <?php if (isAdmin()): ?><a href="<?= BASE_URL ?>/admin/dashboard.php">Admin Dashboard</a><?php endif; ?>
      <a href="<?= BASE_URL ?>/logout.php">Logout</a>
    <?php else: ?>
      <a href="<?= BASE_URL ?>/login.php">Login</a>
      <a href="<?= BASE_URL ?>/register.php">Register</a>
      <a href="<?= BASE_URL ?>/admin/login.php">Admin Login</a>
    <?php endif; ?>
  </div>
</header>

<main class="site-main">
  <?php if ($flash): ?>
    <div class="container">
      <div class="alert alert-<?= e($flash['type']) ?>"><?= e($flash['message']) ?></div>
    </div>
  <?php endif; ?>

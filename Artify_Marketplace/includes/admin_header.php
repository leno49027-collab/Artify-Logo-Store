<?php
requireAdmin();
$flash = flashGet();
$currentAdminPage = basename($_SERVER['PHP_SELF'] ?? 'dashboard.php');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= e($pageTitle ?? 'Admin Dashboard — Artify') ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="<?= BASE_URL ?>/assets/css/style.css">
  <script src="https://code.jquery.com/jquery-3.7.1.min.js" integrity="sha256-/JqT3SQfawRcv/BIHPThkBvs0OEvtFFmqPF/lYI/Cxo=" crossorigin="anonymous"></script>
</head>
<body class="admin-body">
<div class="admin-layout">
  <aside class="admin-sidebar">
    <div class="admin-brand">
      <a href="<?= BASE_URL ?>/admin/dashboard.php" class="brand-wordmark">Artify</a>
      <span class="admin-sub">Admin Console</span>
    </div>
    <nav class="admin-nav">
      <a href="<?= BASE_URL ?>/admin/dashboard.php" class="<?= $currentAdminPage === 'dashboard.php' ? 'active' : '' ?>">Dashboard &amp; Products</a>
      <a href="<?= BASE_URL ?>/admin/add-product.php" class="<?= $currentAdminPage === 'add-product.php' ? 'active' : '' ?>">Add New Product</a>
      <a href="<?= BASE_URL ?>/admin/categories.php" class="<?= $currentAdminPage === 'categories.php' ? 'active' : '' ?>">Manage Categories</a>
      <a href="<?= BASE_URL ?>/admin/orders.php" class="<?= $currentAdminPage === 'orders.php' ? 'active' : '' ?>">Customer Orders</a>
      <a href="<?= BASE_URL ?>/admin/users.php" class="<?= $currentAdminPage === 'users.php' ? 'active' : '' ?>">Registered Users</a>
      <a href="<?= BASE_URL ?>/admin/messages.php" class="<?= $currentAdminPage === 'messages.php' ? 'active' : '' ?>">Contact Messages</a>
      <hr class="admin-divider">
      <a href="<?= BASE_URL ?>/index.php">View Live Storefront</a>
      <a href="<?= BASE_URL ?>/admin/logout.php">Logout</a>
    </nav>
  </aside>

  <div class="admin-content">
    <div class="admin-topbar">
      <h1><?= e($adminHeading ?? 'Admin Dashboard') ?></h1>
      <span class="muted-meta">Signed in as <?= e($_SESSION['user_name'] ?? 'Admin') ?></span>
    </div>

    <?php if ($flash): ?>
      <div class="alert alert-<?= e($flash['type']) ?>"><?= e($flash['message']) ?></div>
    <?php endif; ?>

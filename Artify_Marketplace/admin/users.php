<?php
require_once __DIR__ . '/../includes/config.php';
$pageTitle = 'Registered Users — Artify Admin';
$adminHeading = 'Registered Users';
$pdo = getDB();
requireAdmin();

$users = $pdo->query('SELECT id, full_name, email, phone, role, created_at FROM users ORDER BY created_at DESC')->fetchAll();

require __DIR__ . '/../includes/admin_header.php';
?>

<table class="data-table">
  <thead>
    <tr>
      <th>ID</th>
      <th>Full Name</th>
      <th>Email</th>
      <th>Phone</th>
      <th>Role</th>
      <th>Joined</th>
    </tr>
  </thead>
  <tbody>
    <?php foreach ($users as $u): ?>
      <tr>
        <td class="price-mono"><?= (int) $u['id'] ?></td>
        <td><strong><?= e($u['full_name']) ?></strong></td>
        <td><?= e($u['email']) ?></td>
        <td><?= e($u['phone'] ?: '—') ?></td>
        <td><?= e(ucfirst($u['role'])) ?></td>
        <td><?= e($u['created_at']) ?></td>
      </tr>
    <?php endforeach; ?>
  </tbody>
</table>

<?php require __DIR__ . '/../includes/admin_footer.php'; ?>

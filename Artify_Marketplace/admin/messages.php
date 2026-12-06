<?php
require_once __DIR__ . '/../includes/config.php';
$pageTitle = 'Contact Messages — Artify Admin';
$adminHeading = 'Contact Messages';
$pdo = getDB();
requireAdmin();

if ($_SERVER['REQUEST_METHOD'] === 'POST' && verifyCsrfToken($_POST['csrf_token'] ?? '')) {
    $msgId = (int) ($_POST['message_id'] ?? 0);
    if ($msgId > 0) {
        $pdo->prepare('UPDATE messages SET is_read = 1 WHERE id = ?')->execute([$msgId]);
        flashSet('success', 'Message marked as read.');
    }
    header('Location: ' . BASE_URL . '/admin/messages.php');
    exit;
}

$messages = $pdo->query('SELECT * FROM messages ORDER BY created_at DESC')->fetchAll();

require __DIR__ . '/../includes/admin_header.php';
?>

<table class="data-table">
  <thead>
    <tr>
      <th>Sender</th>
      <th>Subject</th>
      <th>Message</th>
      <th>Received</th>
      <th>Status</th>
    </tr>
  </thead>
  <tbody>
    <?php if (empty($messages)): ?>
      <tr>
        <td colspan="5" class="muted-meta">No contact messages received yet.</td>
      </tr>
    <?php else: ?>
      <?php foreach ($messages as $m): ?>
        <tr>
          <td>
            <strong><?= e($m['name']) ?></strong>
            <div class="muted-meta"><?= e($m['email']) ?></div>
          </td>
          <td><?= e($m['subject']) ?></td>
          <td><?= nl2br(e($m['message'])) ?></td>
          <td><?= e($m['created_at']) ?></td>
          <td>
            <?php if ($m['is_read']): ?>
              <span class="muted-meta">Read</span>
            <?php else: ?>
              <form method="POST" action="<?= BASE_URL ?>/admin/messages.php">
                <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
                <input type="hidden" name="message_id" value="<?= (int) $m['id'] ?>">
                <button type="submit" class="btn btn-secondary btn-sm">Mark Read</button>
              </form>
            <?php endif; ?>
          </td>
        </tr>
      <?php endforeach; ?>
    <?php endif; ?>
  </tbody>
</table>

<?php require __DIR__ . '/../includes/admin_footer.php'; ?>

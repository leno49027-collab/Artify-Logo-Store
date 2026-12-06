<?php
require_once __DIR__ . '/../includes/config.php';
$pdo = getDB();

if (isAdmin()) {
    header('Location: ' . BASE_URL . '/admin/dashboard.php');
    exit;
}

// Check if an admin user already exists in the database
$adminCount = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn();
$needsSetup = ($adminCount === 0);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
        flashSet('error', 'Invalid security token.');
    } elseif ($needsSetup && ($_POST['action'] ?? '') === 'setup_admin') {
        $fullName = trim($_POST['full_name'] ?? 'Aleena Zainab');
        $email = trim($_POST['email'] ?? '');
        $password = (string) ($_POST['password'] ?? '');

        if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
            flashSet('error', 'Enter a valid name, email, and a strong admin password (at least 8 characters).');
        } else {
            // Re-check atomically inside transaction
            $pdo->beginTransaction();
            $checkCount = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin' FOR UPDATE")->fetchColumn();
            if ($checkCount === 0) {
                $hash = password_hash($password, PASSWORD_DEFAULT);
                $ins = $pdo->prepare('INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)');
                $ins->execute([$fullName, $email, $hash, 'admin']);
                $adminId = (int) $pdo->lastInsertId();
                $pdo->commit();

                session_regenerate_id(true);
                $_SESSION['user_id'] = $adminId;
                $_SESSION['user_name'] = $fullName;
                $_SESSION['user_email'] = $email;
                $_SESSION['user_role'] = 'admin';

                flashSet('success', 'Primary Admin account initialized. Welcome to the Artify Dashboard.');
                header('Location: ' . BASE_URL . '/admin/dashboard.php');
                exit;
            } else {
                $pdo->rollBack();
                flashSet('error', 'Admin account has already been initialized. Please sign in.');
                $needsSetup = false;
            }
        }
    } else {
        $email = trim($_POST['email'] ?? '');
        $password = (string) ($_POST['password'] ?? '');

        $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ? AND role = 'admin' LIMIT 1");
        $stmt->execute([$email]);
        $admin = $stmt->fetch();

        if ($admin && password_verify($password, $admin['password_hash'])) {
            session_regenerate_id(true);
            $_SESSION['user_id'] = (int) $admin['id'];
            $_SESSION['user_name'] = $admin['full_name'];
            $_SESSION['user_email'] = $admin['email'];
            $_SESSION['user_role'] = 'admin';

            flashSet('success', 'Signed in to Admin Console.');
            header('Location: ' . BASE_URL . '/admin/dashboard.php');
            exit;
        } else {
            flashSet('error', 'Invalid admin credentials.');
        }
    }
}

$flash = flashGet();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Login — Artify</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="<?= BASE_URL ?>/assets/css/style.css">
</head>
<body>
<section class="section">
  <div class="container" style="max-width:480px;">
    <div style="margin-bottom:20px;">
      <a href="<?= BASE_URL ?>/index.php" class="brand-wordmark">Artify</a>
    </div>

    <?php if ($flash): ?>
      <div class="alert alert-<?= e($flash['type']) ?>"><?= e($flash['message']) ?></div>
    <?php endif; ?>

    <div class="panel">
      <?php if ($needsSetup): ?>
        <div class="hero-kicker">First-Run Admin Setup</div>
        <h1 class="section-title">Initialize Primary Admin</h1>
        <p class="muted-meta" style="margin-bottom:18px;">
          Create your personal Admin account to manage products, uploads, pricing, orders, and messages. This setup locks automatically after creation.
        </p>
        <form method="POST" action="<?= BASE_URL ?>/admin/login.php" class="form-grid">
          <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
          <input type="hidden" name="action" value="setup_admin">
          <div class="form-group">
            <label for="full_name">Admin Name</label>
            <input type="text" id="full_name" name="full_name" class="form-control" value="Aleena Zainab" required>
          </div>
          <div class="form-group">
            <label for="email">Admin Email</label>
            <input type="email" id="email" name="email" class="form-control" placeholder="admin@artify.local" required>
          </div>
          <div class="form-group">
            <label for="password">Admin Password (min 8 characters)</label>
            <input type="password" id="password" name="password" minlength="8" class="form-control" required>
          </div>
          <button type="submit" class="btn btn-primary">Create Admin Account</button>
        </form>
      <?php else: ?>
        <div class="hero-kicker">Restricted Area</div>
        <h1 class="section-title">Admin Login</h1>
        <p class="muted-meta" style="margin-bottom:18px;">Sign in with your administrator credentials.</p>
        <form method="POST" action="<?= BASE_URL ?>/admin/login.php" class="form-grid">
          <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
          <div class="form-group">
            <label for="email">Admin Email</label>
            <input type="email" id="email" name="email" class="form-control" required>
          </div>
          <div class="form-group">
            <label for="password">Password</label>
            <input type="password" id="password" name="password" class="form-control" required>
          </div>
          <button type="submit" class="btn btn-primary">Sign In to Dashboard</button>
        </form>
      <?php endif; ?>

      <p class="muted-meta" style="margin-top:18px;">
        <a href="<?= BASE_URL ?>/index.php">&larr; Return to Marketplace</a>
      </p>
    </div>
  </div>
</section>
</body>
</html>

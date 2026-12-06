<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'Customer Login — Artify';
$pdo = getDB();

if (isLoggedIn()) {
    header('Location: ' . BASE_URL . '/index.php');
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
        flashSet('error', 'Invalid form token.');
    } else {
        $email = trim($_POST['email'] ?? '');
        $password = (string) ($_POST['password'] ?? '');

        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if ($user && password_verify($password, $user['password_hash'])) {
            session_regenerate_id(true);
            $_SESSION['user_id'] = (int) $user['id'];
            $_SESSION['user_name'] = $user['full_name'];
            $_SESSION['user_email'] = $user['email'];
            $_SESSION['user_role'] = $user['role'];

            flashSet('success', 'Welcome back, ' . $user['full_name'] . '!');
            header('Location: ' . ($user['role'] === 'admin' ? BASE_URL . '/admin/dashboard.php' : BASE_URL . '/index.php'));
            exit;
        } else {
            flashSet('error', 'Incorrect email address or password.');
        }
    }
}

require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container" style="max-width:480px;">
    <div class="panel">
      <div class="hero-kicker">Customer Account</div>
      <h1 class="section-title">Sign In to Artify</h1>
      <p class="muted-meta" style="margin-bottom:20px;">Access your cart, checkout details, and order history.</p>

      <form method="POST" action="<?= BASE_URL ?>/login.php" class="form-grid">
        <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
        <div class="form-group">
          <label for="email">Email Address</label>
          <input type="email" id="email" name="email" class="form-control" required>
        </div>
        <div class="form-group">
          <label for="password">Password</label>
          <input type="password" id="password" name="password" class="form-control" required>
        </div>
        <button type="submit" class="btn btn-primary">Sign In</button>
      </form>

      <p class="muted-meta" style="margin-top:18px;">
        New to Artify? <a href="<?= BASE_URL ?>/register.php" style="color:var(--accent); font-weight:600;">Create a customer account</a>
      </p>
    </div>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

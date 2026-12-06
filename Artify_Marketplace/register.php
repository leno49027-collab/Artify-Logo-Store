<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'Create Account — Artify';
$pdo = getDB();

if (isLoggedIn()) {
    header('Location: ' . BASE_URL . '/index.php');
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
        flashSet('error', 'Invalid form token.');
    } else {
        $fullName = trim($_POST['full_name'] ?? '');
        $email = trim($_POST['email'] ?? '');
        $phone = trim($_POST['phone'] ?? '');
        $password = (string) ($_POST['password'] ?? '');

        if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
            flashSet('error', 'Enter your full name, a valid email, and a password of at least 6 characters.');
        } else {
            $check = $pdo->prepare('SELECT id FROM users WHERE email = ?');
            $check->execute([$email]);
            if ($check->fetch()) {
                flashSet('error', 'An account with this email already exists.');
            } else {
                $hash = password_hash($password, PASSWORD_DEFAULT);
                $ins = $pdo->prepare('INSERT INTO users (full_name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)');
                $ins->execute([$fullName, $email, $hash, 'customer', $phone]);

                session_regenerate_id(true);
                $_SESSION['user_id'] = (int) $pdo->lastInsertId();
                $_SESSION['user_name'] = $fullName;
                $_SESSION['user_email'] = $email;
                $_SESSION['user_role'] = 'customer';

                flashSet('success', 'Account created! Welcome to Artify.');
                header('Location: ' . BASE_URL . '/index.php');
                exit;
            }
        }
    }
}

require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container" style="max-width:480px;">
    <div class="panel">
      <div class="hero-kicker">New Customer</div>
      <h1 class="section-title">Create Your Account</h1>
      <p class="muted-meta" style="margin-bottom:20px;">Register to save your cart and track your digital purchases.</p>

      <form method="POST" action="<?= BASE_URL ?>/register.php" class="form-grid">
        <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
        <div class="form-group">
          <label for="full_name">Full Name</label>
          <input type="text" id="full_name" name="full_name" class="form-control" required>
        </div>
        <div class="form-group">
          <label for="email">Email Address</label>
          <input type="email" id="email" name="email" class="form-control" required>
        </div>
        <div class="form-group">
          <label for="phone">Phone Number (Optional)</label>
          <input type="text" id="phone" name="phone" class="form-control">
        </div>
        <div class="form-group">
          <label for="password">Password (min 6 characters)</label>
          <input type="password" id="password" name="password" minlength="6" class="form-control" required>
        </div>
        <button type="submit" class="btn btn-primary">Register</button>
      </form>

      <p class="muted-meta" style="margin-top:18px;">
        Already registered? <a href="<?= BASE_URL ?>/login.php" style="color:var(--accent); font-weight:600;">Sign in here</a>
      </p>
    </div>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

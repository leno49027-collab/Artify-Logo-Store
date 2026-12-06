<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'Contact Us — Artify';
$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verifyCsrfToken($_POST['csrf_token'] ?? '')) {
        flashSet('error', 'Invalid form submission token. Please try again.');
    } else {
        $name = trim($_POST['name'] ?? '');
        $email = trim($_POST['email'] ?? '');
        $subject = trim($_POST['subject'] ?? '');
        $message = trim($_POST['message'] ?? '');

        if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $subject === '' || $message === '') {
            flashSet('error', 'Please fill in all fields with a valid email address.');
        } else {
            $stmt = $pdo->prepare('INSERT INTO messages (name, email, subject, message) VALUES (?, ?, ?, ?)');
            $stmt->execute([$name, $email, $subject, $message]);
            flashSet('success', 'Thank you! Your message has been saved and will be reviewed in the Admin Dashboard.');
            header('Location: ' . BASE_URL . '/contact.php');
            exit;
        }
    }
}

require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container hero-grid" style="align-items:start;">
    <div class="panel">
      <div class="hero-kicker">Direct Support</div>
      <h1 class="section-title">Contact Artify</h1>
      <p class="muted-meta" style="margin-bottom:24px;">
        Reach out for custom design inquiries, order assistance, or licensing questions.
      </p>

      <div style="display:grid; gap:14px; font-size:0.95rem;">
        <div><strong>Contact Person:</strong> Aleena Zainab</div>
        <div><strong>Phone:</strong> <a href="tel:03467467950" style="color:var(--accent);">03467467950</a></div>
        <div>
          <strong>WhatsApp:</strong>
          <a href="https://wa.me/923467467950" target="_blank" rel="noopener noreferrer" style="color:var(--accent);">
            https://wa.me/923467467950
          </a>
        </div>
      </div>

      <div style="margin-top:24px;">
        <a href="https://wa.me/923467467950" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
          Message on WhatsApp
        </a>
      </div>
    </div>

    <div class="panel">
      <h2>Send a Message</h2>
      <form method="POST" action="<?= BASE_URL ?>/contact.php" class="form-grid" style="margin-top:16px;">
        <input type="hidden" name="csrf_token" value="<?= e(csrfToken()) ?>">
        <div class="form-group">
          <label for="contactName">Name</label>
          <input type="text" id="contactName" name="name" class="form-control" required>
        </div>
        <div class="form-group">
          <label for="contactEmail">Email</label>
          <input type="email" id="contactEmail" name="email" class="form-control" required>
        </div>
        <div class="form-group">
          <label for="contactSubject">Subject</label>
          <input type="text" id="contactSubject" name="subject" class="form-control" required>
        </div>
        <div class="form-group">
          <label for="contactMessage">Message</label>
          <textarea id="contactMessage" name="message" rows="5" class="form-control" required></textarea>
        </div>
        <button type="submit" class="btn btn-primary" style="justify-self:start;">Submit Message</button>
      </form>
    </div>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

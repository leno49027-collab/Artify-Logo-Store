  </div>
</div>
<script>
  window.ARTIFY_BASE_URL = <?= json_encode(BASE_URL) ?>;
  window.ARTIFY_CSRF = <?= json_encode(csrfToken()) ?>;
</script>
<script src="<?= BASE_URL ?>/assets/js/main.js"></script>
</body>
</html>
